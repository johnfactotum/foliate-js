import { TTS } from '../tts.js'
import { textWalker } from '../text-walker.js'

const parser = new DOMParser()
const XHTML = (str, lang) => parser.parseFromString(`<html xmlns="http://www.w3.org/1999/xhtml" lang="${lang}"><head><title/></head><body>${str}</body></html>`, 'application/xhtml+xml')

const speak = (body, lang = 'en') => {
    const doc = XHTML(body, lang)
    const highlighted = []
    const tts = new TTS(doc, textWalker, range => highlighted.push(range.toString()), 'word')
    const ssml = tts.start()
    const text = parser.parseFromString(ssml, 'application/xml').documentElement.textContent
    const marks = [...ssml.matchAll(/<mark name="([^"]+)"/g)].map(m => m[1])
    for (const mark of marks) tts.setMark(mark)
    return { ssml, text, marks, highlighted }
}

{
    // ruby annotations are not read aloud
    const { text, marks, highlighted } = speak('<p>私は<ruby>漢字<rp>(</rp><rt>かんじ</rt><rp>)</rp></ruby>を読む。</p>', 'ja')
    console.assert(!text.includes('かんじ'), 'tts reads rt text', text)
    console.assert(!text.includes('('), 'tts reads rp text', text)
    console.assert(text.includes('漢字'), 'tts drops the ruby base', text)
    console.assert(marks.length === highlighted.length, 'every mark has a range', marks, highlighted)
    console.assert(highlighted.every(x => !x.includes('かんじ') && !x.includes('(')),
        'a word range includes annotation text', highlighted)
}

{
    // bopomofo on each character, word spans several bases
    const { text } = speak('<p><ruby>注<rt>ㄓㄨˋ</rt>音<rt>ㄧㄣ</rt></ruby>符號</p>', 'zh-TW')
    console.assert(text === '注音符號', 'tts reads bopomofo', text)
}

{
    // rtc containers are skipped too
    const { text } = speak('<p><ruby><rb>東</rb><rb>京</rb><rtc><rt>とう</rt><rt>きょう</rt></rtc></ruby>へ</p>', 'ja')
    console.assert(text === '東京へ', 'tts reads rtc text', text)
}

{
    // XHTML with a namespace prefix: nodeName is `h:rt`, localName is `rt`
    const { text, highlighted } = speak('<p xmlns:h="http://www.w3.org/1999/xhtml">私は<h:ruby>漢字<h:rp>(</h:rp><h:rt>かんじ</h:rt><h:rp>)</h:rp></h:ruby>を読む。</p>', 'ja')
    console.assert(!text.includes('かんじ') && !text.includes('('), 'tts reads prefixed rt text', text)
    console.assert(highlighted.every(x => !x.includes('かんじ')), 'a word range includes prefixed rt text', highlighted)
}

{
    // text without ruby is unchanged
    const { text, marks } = speak('<p>Hello <em>brave</em> world.</p>')
    console.assert(text === 'Hello brave world.', 'plain text changed', text)
    console.assert(marks.length === 3, 'plain text marks changed', marks)
}
