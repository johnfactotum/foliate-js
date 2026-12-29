import { EPUB } from '../epub.js'

const container = `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
    <rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`
const ncx = `<?xml version="1.0"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
    <head><meta name="dtb:uid" content="urn:uuid:12345678-1234-1234-1234-123456789abc"/></head>
    <docTitle><text>Example book</text></docTitle>
    <navMap><navPoint id="chapter" playOrder="1"><navLabel><text>Chapter</text></navLabel>
        <content src="chapter.xhtml"/></navPoint></navMap>
</ncx>`
const chapter = `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Chapter</title></head>
<body><p>Example paragraph.</p></body></html>`
const nav = `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Contents</title></head><body><nav epub:type="toc"><ol>
<li><a href="chapter.xhtml">Chapter</a></li></ol></nav></body></html>`
const identifier = 'urn:uuid:12345678-1234-1234-1234-123456789abc'
const dc = `<dc:title id="title">Example book</dc:title>
    <dc:identifier id="bookid">${identifier}</dc:identifier>
    <dc:language>en</dc:language><dc:language>fr</dc:language>
    <dc:creator opf:role="aut">First author</dc:creator>
    <dc:creator opf:role="aut">Second author</dc:creator>`
const legacy = '<meta name="calibre:title_sort" content="Example book, The"/>'

const open = async (metadata, version = '2.0') => {
    const opf = `<package version="${version}" unique-identifier="bookid"
        xmlns="http://www.idpf.org/2007/opf" xmlns:opf="http://www.idpf.org/2007/opf"
        xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:other="urn:example">
        <metadata>${metadata}${version === '3.0' ?
            '<meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>' : ''}</metadata>
        <manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
        <item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/>
        ${version === '3.0' ? '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>' : ''}</manifest>
        <spine toc="ncx"><itemref idref="chapter"/></spine>
    </package>`
    const files = new Map([
        ['META-INF/container.xml', container], ['book.opf', opf],
        ['toc.ncx', ncx], ['chapter.xhtml', chapter], ['nav.xhtml', nav],
    ])
    const book = await new EPUB({
        loadText: name => files.get(name),
        loadBlob: name => new Blob([files.get(name)]),
        getSize: name => files.get(name)?.length ?? 0,
    }).init()
    return book
}

const test = async (name, f) => {
    try { await f() }
    catch (e) { console.assert(false, `${name}: ${e}`) }
}
const equal = (actual, expected, message) => console.assert(
    JSON.stringify(actual) === JSON.stringify(expected),
    `${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
const authors = ['First author', 'Second author'].map(name => ({ name, role: 'aut' }))
const checkMetadata = (metadata, sortAs) => {
    equal(metadata.identifier, identifier, 'identifier')
    equal(metadata.title, 'Example book', 'title')
    equal(metadata.language, ['en', 'fr'], 'languages and order')
    equal(metadata.author, authors, 'authors and order')
    equal(metadata.sortAs, sortAs, 'legacy/modern title sort')
}

await test('EPUB 2 direct metadata', async () => {
    const book = await open(`${dc}${legacy}`)
    checkMetadata(book.metadata, 'Example book, The')
    book.destroy()
})

await test('EPUB 2 wrapped metadata', async () => {
    // OPF 2.0.1 section 2.2 permits these deprecated wrappers.
    const book = await open(`<dc-metadata>${dc}</dc-metadata><x-metadata>${legacy}</x-metadata>`)
    checkMetadata(book.metadata, 'Example book, The')
    const doc = await book.sections[0].createDocument()
    equal(doc.querySelector('p')?.textContent, 'Example paragraph.', 'readable chapter')
    book.destroy()
})

await test('EPUB 2 prefixed wrapper without optional x-metadata', async () => {
    const book = await open(`<opf:dc-metadata>${dc}</opf:dc-metadata>`)
    checkMetadata(book.metadata, undefined)
    book.destroy()
})

await test('EPUB 3 direct metadata with refinement', async () => {
    const book = await open(`${dc}<meta refines="#title" property="file-as">Sorted title</meta>`, '3.0')
    checkMetadata(book.metadata, 'Sorted title')
    book.destroy()
})

await test('mixed legacy/direct metadata remains ordered; foreign wrappers ignored', async () => {
    const book = await open(`<other:dc-metadata><dc:creator>Not an author</dc:creator></other:dc-metadata>
        <dc:creator>Before</dc:creator><dc-metadata>${dc}</dc-metadata>
        <dc:creator>After</dc:creator><other:x-metadata>${legacy}</other:x-metadata>`)
    equal(book.metadata.author, ['Before', ...authors, 'After'], 'mixed author order')
    equal(book.metadata.sortAs, undefined, 'foreign supplemental metadata')
    book.destroy()
})

await test('missing Dublin Core fields do not crash metadata parsing', async () => {
    const book = await open(legacy)
    equal(book.metadata.title, undefined, 'missing title')
    equal(book.metadata.language, undefined, 'missing language')
    equal(book.metadata.sortAs, 'Example book, The', 'supplemental metadata still parsed')
    book.destroy()
})
