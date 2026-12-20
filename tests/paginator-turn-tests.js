import '../paginator.js'

const chapterURL = text => URL.createObjectURL(new Blob([
    '<!doctype html><html><head><meta charset="utf-8"></head><body><p>' +
        text + '</p></body></html>',
], { type: 'text/html' }))

const nextFrame = () => new Promise(requestAnimationFrame)
const createPaginator = sections => {
    const paginator = document.createElement('foliate-paginator')
    paginator.style.cssText = 'width: 390px; height: 600px;'
    paginator.setAttribute('max-column-count', '1')
    document.body.append(paginator)
    paginator.open({ dir: 'ltr', sections })
    return paginator
}
const cleanUp = async (paginator, urls) => {
    await nextFrame()
    await nextFrame()
    paginator.destroy()
    paginator.remove()
    urls.forEach(url => URL.revokeObjectURL(url))
}
const completes = async promise => {
    let timer
    try {
        return await Promise.race([
            promise.then(() => true),
            new Promise(resolve => timer = setTimeout(() => resolve(false), 2500)),
        ])
    } finally {
        clearTimeout(timer)
    }
}

const urls = ['first', 'second', 'third', 'fourth'].map(chapterURL)

let count = 0
let signalStarted
const started = new Promise(resolve => signalStarted = resolve)
let finish
const pendingURL = new Promise(resolve => finish = resolve)

const paginator = createPaginator([
    { load: () => urls[0] },
    { load: () => urls[1] },
    { load: () => {
        if (++count === 1) signalStarted()
        return pendingURL
    } },
    { load: () => urls[3] },
])

try {
    await nextFrame()
    await nextFrame()
    await paginator.goTo({ index: 1 })
    const turn = paginator.next()
    await started
    paginator.snap(1, 0)
    // The snap settles via a promise. Check before the pending section can load.
    await nextFrame()
    console.assert(count === 1, 'A pending turn must not request its section twice')
    finish(urls[2])
    // When the first iframe is replaced, its load promise can stay pending.
    const result = await completes(turn)
    console.assert(result, 'The turn must complete')
    if (result) {
        console.assert(paginator.getContents()[0].index === 2, 'The intended chapter must be shown')
        await paginator.goTo({ index: 3 })
        console.assert(paginator.getContents()[0].index === 3, 'Navigation must remain usable')
    }
} finally {
    await cleanUp(paginator, urls)
}

for (const dir of [-1, 1]) {
    const chapters = ['previous chapter', 'A lamp shines by the sea. '.repeat(400), 'next chapter']
    const chapterURLs = chapters.map(chapterURL)
    const reader = createPaginator(chapterURLs.map(url => ({ load: () => url })))
    try {
        await nextFrame()
        await nextFrame()
        await reader.goTo({ index: 1 })
        const { pages } = reader
        console.assert(pages > 4, 'The middle chapter must have at least three text pages')
        const page = dir < 0 ? 2 : pages - 3
        await reader.scrollToAnchor((page - 1) / (pages - 3))
        const visible = new Promise(resolve => reader.addEventListener('relocate', ({ detail }) => {
            if (detail.index === 1 + dir && detail.range.toString().includes(chapters[1 + dir]))
                resolve()
        }))
        // The button stays within the section, while the pending swipe reaches the boundary.
        const turn = dir < 0 ? reader.prev() : reader.next()
        reader.snap(dir * 2, 0)
        await turn
        console.assert(await completes(visible), 'A swipe during the page cooldown must show text')
    } finally {
        await cleanUp(reader, chapterURLs)
    }
}
