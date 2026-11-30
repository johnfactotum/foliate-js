import '../paginator.js'

const testMarginals = async ({ bookDir, dir, writingMode = 'horizontal-tb', expected }) => {
    const src = URL.createObjectURL(new Blob([
        `<html dir="${dir}" style="writing-mode: ${writingMode}"><body>Text</body></html>`,
    ], { type: 'text/html' }))
    const paginator = document.createElement('foliate-paginator')
    paginator.style.width = '480px'
    paginator.style.height = '360px'
    paginator.setAttribute('max-inline-size', '200px')
    document.body.append(paginator)
    try {
        paginator.open({ dir: bookDir, sections: [{ load: () => src }] })
        await paginator.goTo({ index: 0 })
        for (const [name, marginals] of [['heads', paginator.heads], ['feet', paginator.feet]]) {
            const [first, second] = marginals.map(el => el.getBoundingClientRect().left)
            const direction = first > second ? 'rtl' : first < second ? 'ltr' : null
            console.assert(direction === expected,
                `${name}: ${writingMode}, book ${bookDir}, content ${dir}, expected ${expected}, got ${direction}`)
        }
        await new Promise(resolve => requestAnimationFrame(resolve))
    } finally {
        paginator.destroy()
        paginator.remove()
        URL.revokeObjectURL(src)
    }
}

await testMarginals({ dir: 'rtl', expected: 'rtl' })
await testMarginals({ bookDir: 'default', dir: 'rtl', expected: 'rtl' })
await testMarginals({ bookDir: 'ltr', dir: 'rtl', expected: 'rtl' })
await testMarginals({ bookDir: 'rtl', dir: 'ltr', expected: 'ltr' })
await testMarginals({ bookDir: 'ltr', dir: 'ltr', expected: 'ltr' })
await testMarginals({ bookDir: 'rtl', dir: 'ltr', writingMode: 'vertical-rl', expected: 'rtl' })
