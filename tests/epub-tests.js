import { EPUB } from '../epub.js'

const files = new Map([
    ['META-INF/container.xml', `<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles><rootfile full-path="OPS/book%23.opf"
            media-type="application/oebps-package+xml"/></rootfiles>
    </container>`],
    ['OPS/book%23.opf', `<package xmlns="http://www.idpf.org/2007/opf" version="3.0">
        <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
            <dc:title>Test</dc:title>
            <dc:identifier>test</dc:identifier>
            <dc:language>en</dc:language>
        </metadata>
        <manifest>
            <item id="a" href="part%231.xhtml" media-type="application/xhtml+xml"/>
            <item id="b" href="part%25231.xhtml" media-type="application/xhtml+xml"/>
        </manifest>
        <spine><itemref idref="a"/><itemref idref="b"/></spine>
    </package>`],
    ['OPS/part#1.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><p id="end">A</p></html>'],
    ['OPS/part%231.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><p id="end">BB</p></html>'],
])

const book = await new EPUB({
    loadText: path => files.get(path),
    getSize: path => files.get(path)?.length ?? 0,
}).init()

console.assert(book.sections.length === 2)
for (const [index, section] of book.sections.entries()) {
    const path = ['OPS/part#1.xhtml', 'OPS/part%231.xhtml'][index]
    console.assert(section.size === files.get(path).length)
    const href = section.resolveHref('#end')
    const target = book.resolveHref(href)
    console.assert(target.index === index)
    const doc = await section.createDocument()
    console.assert(target.anchor(doc).textContent === ['A', 'BB'][index])
}
book.destroy()
