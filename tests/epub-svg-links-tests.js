import { EPUB } from '../epub.js'

const XLINK = 'http://www.w3.org/1999/xlink'
const chapter = contents => `<html xmlns="http://www.w3.org/1999/xhtml">
    <head><title>SVG links</title></head><body>${contents}</body></html>`

export const svgLinksFiles = {
    'mimetype': 'application/epub+zip',
    'META-INF/container.xml': `<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"
        version="1.0"><rootfiles><rootfile full-path="EPUB/book.opf"
        media-type="application/oebps-package+xml"/></rootfiles></container>`,
    'EPUB/book.opf': `<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="id" version="3.0">
        <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
            <dc:title>SVG links</dc:title><dc:identifier id="id">svg-links-test</dc:identifier>
            <dc:language>zh-Hant</dc:language>
            <meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>
        </metadata>
        <manifest>
            <item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>
            <item id="one" href="chapters/one.xhtml" properties="svg" media-type="application/xhtml+xml"/>
            <item id="two" href="two.xhtml" media-type="application/xhtml+xml"/>
            <item id="dot" href="dot.svg" media-type="image/svg+xml"/>
        </manifest>
        <spine><itemref idref="one"/><itemref idref="two"/></spine></package>`,
    'EPUB/nav.xhtml': chapter(`<nav xmlns:epub="http://www.idpf.org/2007/ops" epub:type="toc">
        <ol><li><a href="chapters/one.xhtml">第一章</a></li><li><a href="two.xhtml">第二章</a></li></ol></nav>`),
    'EPUB/chapters/one.xhtml': chapter(`<p><a id="html" href="../two.xhtml#target">一般書籤</a></p>
        <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="${XLINK}" xmlns:legacy="${XLINK}"
            xmlns:other="urn:example:other" width="180" height="240">
            <a id="legacy" xlink:href="../two.xhtml">
                <g><rect id="legacy-target" y="0" width="100" height="23"/></g></a>
            <a id="alternate" legacy:href="../two.xhtml#target">
                <rect id="alternate-target" y="26" width="100" height="23"/></a>
            <a id="modern" href="../two.xhtml#target">
                <rect id="modern-target" y="52" width="100" height="23"/></a>
            <a id="both" href="../two.xhtml#target" xlink:href="../missing.xhtml">
                <rect id="both-target" y="78" width="100" height="23"/></a>
            <a id="external" xlink:href="https://example.invalid/reference">
                <rect id="external-target" y="104" width="100" height="23"/></a>
            <a id="other" other:href="../two.xhtml">
                <rect id="other-target" y="130" width="100" height="23"/></a>
            <image id="image" xlink:href="../dot.svg" y="156" width="24" height="24"/>
            <defs><circle id="shape" cx="12" cy="12" r="9"/></defs>
            <use id="shape-use" xlink:href="#shape" y="182"/>
        </svg>`),
    'EPUB/two.xhtml': chapter('<p id="target">第二章：目的地</p>'),
    'EPUB/dot.svg': '<svg xmlns="http://www.w3.org/2000/svg"><circle cx="4" cy="4" r="3"/></svg>',
}

export const testSVGLinks = async () => {
    const reads = {}
    const book = await new EPUB({
        loadText: path => {
            reads[path] = (reads[path] ?? 0) + 1
            return svgLinksFiles[path]
        },
        loadBlob: path => new Blob([svgLinksFiles[path]]),
        getSize: path => svgLinksFiles[path]?.length ?? 0,
    }).init()
    try {
        const src = await book.sections[0].load()
        const xml = await (await fetch(src)).text()
        const doc = new DOMParser().parseFromString(xml, 'application/xhtml+xml')
        const getHref = (id, ns = null) => doc.getElementById(id).getAttributeNS(ns, 'href')
        console.assert(getHref('legacy', XLINK) === '../two.xhtml', 'SVG XLink chapter address')
        console.assert(!reads['EPUB/two.xhtml'], 'No second chapter load before navigation')
        console.assert(getHref('alternate', XLINK) === '../two.xhtml#target', 'Alternate XLink prefix')
        console.assert(getHref('modern') === '../two.xhtml#target', 'SVG2 chapter address')
        console.assert(getHref('html') === '../two.xhtml#target', 'HTML chapter address')
        console.assert(getHref('both') === '../two.xhtml#target', 'SVG2 href when XLink is also present')
        console.assert(getHref('external', XLINK) === 'https://example.invalid/reference', 'External URL')
        console.assert(getHref('image', XLINK).startsWith('blob:'), 'SVG image replaced')
        console.assert((await (await fetch(getHref('image', XLINK))).text()).includes('<circle'), 'SVG image contents')
        console.assert(getHref('shape-use', XLINK) === '#shape', 'In-document SVG use unchanged')
    } finally {
        book.sections[0].unload()
    }
}
