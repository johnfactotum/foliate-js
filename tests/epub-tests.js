import { EPUB } from '../epub.js'

const fontHeader = async identifiers => {
    const files = {
        'META-INF/container.xml': `
            <container xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
                <rootfiles><rootfile full-path="book.opf"
                    media-type="application/oebps-package+xml"/></rootfiles>
            </container>`,
        'META-INF/encryption.xml': `
            <EncryptedData xmlns="http://www.w3.org/2001/04/xmlenc#">
                <EncryptionMethod Algorithm="http://ns.adobe.com/pdf/enc#RC"/>
                <CipherData><CipherReference URI="font.otf"/></CipherData>
            </EncryptedData>`,
        'book.opf': `
            <package xmlns="http://www.idpf.org/2007/opf" unique-identifier="book">
                <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
                    ${identifiers}
                </metadata>
                <manifest>
                    <item id="text" href="text.xhtml" media-type="application/xhtml+xml"/>
                    <item id="font" href="font.otf" media-type="font/otf"/>
                </manifest>
                <spine><itemref idref="text"/></spine>
            </package>`,
        'text.xhtml': `<html xmlns="http://www.w3.org/1999/xhtml">
            <head><style>@font-face { font-family: Test; src: url(font.otf) }</style></head>
            <body/></html>`,
    }
    const book = await new EPUB({
        loadText: path => files[path],
        // The OpenType signature "OTTO" obfuscated with the UUID below.
        loadBlob: () => new Blob(['^EE^']),
        getSize: path => files[path].length,
    }).init()
    let font
    book.transformTarget.addEventListener('data', ({ detail }) => {
        if (detail.name === 'font.otf') font = detail.data
    })
    await book.sections[0].load()
    book.destroy()
    return (await font).text()
}

const uuid = '11111111-abcd-4000-8000-111111111111'
const retailer = '<dc:identifier>22222222-abcd-4000-8000-222222222222</dc:identifier>'

console.assert(await fontHeader(`
    ${retailer}
    <dc:identifier id="book">urn:uuid:${uuid}</dc:identifier>`) === 'OTTO',
'Prefer the package UUID over an earlier retailer UUID')

console.assert(await fontHeader(`
    <dc:identifier id="book">urn:isbn:9780000000002</dc:identifier>
    <dc:identifier>${uuid.toUpperCase()}</dc:identifier>
    ${retailer}`) === 'OTTO', 'Fall back to the first UUID for an ISBN package identifier')

console.assert(await fontHeader(`
    <dc:identifier id="book">vendor-22222222-abcd-4000-8000-222222222222</dc:identifier>
    <dc:identifier>${uuid}</dc:identifier>`) === 'OTTO', 'Ignore embedded UUID substrings')
