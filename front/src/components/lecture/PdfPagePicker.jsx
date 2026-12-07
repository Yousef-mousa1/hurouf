import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { pick } from '../../i18n/useI18n'
import { openPdfPages } from '../../lib/pdfText'

export default function PdfPagePicker({ file, lang, selectedSpeaker, onChoose }) {
  const L = (ar, en) => pick(lang, ar, en)
  const [book, setBook] = useState(null)
  const [number, setNumber] = useState(1)
  const [page, setPage] = useState(null)
  const [problem, setProblem] = useState('')
  const [openError, setOpenError] = useState(null)
  const [openAttempt, setOpenAttempt] = useState(0)
  const [busy, setBusy] = useState(true)
  const [ocrProgress, setOcrProgress] = useState(null)
  const [request, setRequest] = useState({ revision: 0, forceOcr: false })
  // Arabic when the app is in Arabic or the book's own text is Arabic; otherwise both scripts.
  const [ocrLanguage, setOcrLanguage] = useState(() => lang === 'ar' ? 'ara' : 'ara+eng')
  const languageChosen = useRef(false)
  const [edits, setEdits] = useState({})

  useEffect(() => {
    let alive = true
    let current
    openPdfPages(file).then(opened => {
      current = opened
      if (alive) setBook(opened)
      else void opened.close()
    }).catch(error => {
      if (!alive) return
      setOpenError(error?.name || 'UnknownError')
      setBusy(false)
    })
    return () => {
      alive = false
      if (current) void current.close().catch(() => {})
    }
  }, [file, openAttempt])

  useEffect(() => {
    if (!book) return
    const controller = new AbortController()
    setBusy(true)
    setOcrProgress(null)
    setProblem('')
    book.read(number, {
      forceOcr: request.forceOcr,
      ocrLanguage,
      signal: controller.signal,
      onOcrProgress: (progress) => {
        if (!controller.signal.aborted) setOcrProgress(progress)
      },
    }).then(result => {
      if (controller.signal.aborted) return
      setPage(result)
      // The page's text layer says the book is Arabic: OCR this book in Arabic too.
      const arabic = (String(result?.text || '').match(/[\u0600-\u06ff]/g) || []).length
      const latin = (String(result?.text || '').match(/[A-Za-z]/g) || []).length
      if (!result?.ocr && !languageChosen.current && arabic > 20 && arabic > latin * 3) setOcrLanguage('ara')
    }).catch(() => {
      if (!controller.signal.aborted) {
        setPage(null)
        setProblem(lang === 'ar' ? 'تعذّر قراءة الصفحة دي. جرّب تاني أو اختار صفحة تانية.' : 'Could not read this page. Try again or choose another page.')
      }
    }).finally(() => {
      if (!controller.signal.aborted) setBusy(false)
    })
    return () => controller.abort()
  }, [book, number, request, ocrLanguage, lang])

  const goTo = (target) => {
    if (target === number) return
    setRequest({ revision: 0, forceOcr: false })
    setNumber(target)
  }
  const reread = (forceOcr) => setRequest(previous => ({ revision: previous.revision + 1, forceOcr }))
  const ready = !busy && page?.number === number
  const editKey = `${number}:${ocrLanguage}`
  const editedText = edits[editKey] ?? page?.text ?? ''
  const openMessage = openError === 'PasswordException'
    ? L('الملف مقفول بكلمة سر. اختار نسخة مفتوحة منه.', 'This PDF requires a password. Choose an unlocked copy.')
    : openError === 'InvalidPDFException' || openError === 'MissingPDFException'
      ? L('الملف ناقص أو مش بصيغة PDF سليمة. جرّب تختار نسخة تانية.', 'This file is incomplete or is not a valid PDF. Choose another copy.')
      : L('قارئ الـPDF ما قدرش يفتح الملف. جرّب تاني.', 'The PDF reader could not open the file. Try again.')
  return (
    <section className="soft-panel w-full max-w-3xl p-5" aria-labelledby="pdf-page-heading">
      <h1 id="pdf-page-heading" className="text-2xl font-bold text-ink">{L('اختار صفحة من الكتاب', 'Choose a page')}</h1>
      <p className="mt-1 break-words text-sm text-inkSoft" dir="auto">{file.name}</p>
      {book && (
        <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={event => {
          event.preventDefault()
          const target = Number(new FormData(event.currentTarget).get('page'))
          if (Number.isInteger(target) && target >= 1 && target <= book.count) goTo(target)
        }}>
          <label className="grid gap-1 text-sm" key={number}>
            <span>{L('رقم الصفحة', 'Page number')}</span>
            <input name="page" type="number" min="1" max={book.count} defaultValue={number}
              className="focus-ring h-12 w-24 rounded-xl border border-ink/15 bg-paper px-3" required />
          </label>
          <span className="pb-3 text-sm">{L('من', 'of')} {book.count}</span>
          <label className="grid gap-1 text-sm">
            <span>{L('لغة الـOCR', 'OCR language')}</span>
            <select value={ocrLanguage} disabled={busy} onChange={event => { languageChosen.current = true; setOcrLanguage(event.target.value) }}
              className="focus-ring h-12 rounded-xl border border-ink/15 bg-paper px-3">
              <option value="ara">{L('العربي', 'Arabic')}</option>
              <option value="eng">{L('الإنجليزي', 'English')}</option>
              <option value="ara+eng">{L('عربي وإنجليزي', 'Arabic and English')}</option>
            </select>
          </label>
          <button type="submit" disabled={busy} className="focus-ring h-12 rounded-xl bg-sky/65 px-4 font-bold disabled:opacity-50">
            {L('اعرض الصفحة', 'Show page')}
          </button>
          <button type="button" disabled={busy || number <= 1} onClick={() => goTo(number - 1)}
            className="focus-ring h-12 rounded-xl bg-cream px-3 disabled:opacity-50">{L('السابقة', 'Previous')}</button>
          <button type="button" disabled={busy || number >= book.count} onClick={() => goTo(number + 1)}
            className="focus-ring h-12 rounded-xl bg-cream px-3 disabled:opacity-50">{L('التالية', 'Next')}</button>
        </form>
      )}
      <div role="status" className="mt-3 text-sm text-inkSoft">
        {busy ? (
          <span className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            {ocrProgress === null ? L('بنقرأ الصفحة…', 'Reading the page…')
              : L(`بنقرأ صورة الصفحة بـ OCR… ${ocrProgress}٪`, `Reading the scanned page with OCR… ${ocrProgress}%`)}
          </span>
        ) : openError ? openMessage : problem}
        {ready && !page.text && L('الـOCR ملقاش نص واضح. ممكن تكتبه من الصورة أو تجرّب صفحة تانية.', 'OCR found no clear text. You can type it from the image or try another page.')}
      </div>
      {!busy && ((problem && book) || (openError && !['PasswordException', 'InvalidPDFException', 'MissingPDFException'].includes(openError))) && (
        <button type="button" onClick={() => {
          if (book) reread(request.forceOcr)
          else {
            setOpenError(null)
            setBusy(true)
            setOpenAttempt(attempt => attempt + 1)
          }
        }} className="focus-ring mt-2 rounded-xl bg-cream px-4 py-2 font-bold">
          {L('جرّب تاني', 'Try again')}
        </button>
      )}
      {ready && (
        <div className="mt-4 grid items-start gap-5 sm:grid-cols-2">
          <img src={page.image} alt={L('معاينة الصفحة المختارة', 'Selected page preview')} className="mx-auto max-h-[310px] rounded-xl border border-ink/10 bg-white object-contain" />
          <div className="grid min-w-0 gap-3">
            {page.ocr ? (
              <label className="grid gap-2">
                <span className="text-sm font-bold">{L('النص اللي قرأه الـOCR', 'Text recognized by OCR')}</span>
                <span className="text-xs text-inkSoft">{L('راجع النص مع صورة الصفحة. تقدر تصلّح أي كلمة قبل ما الرفيق يقراها.', 'Compare the text with the page. You can fix any word before the companion reads it.')}</span>
                <textarea dir="auto" rows={7} value={editedText}
                  onChange={event => setEdits({ ...edits, [editKey]: event.target.value })}
                  className="focus-ring w-full rounded-xl border border-ink/15 bg-paper p-3 text-base leading-relaxed text-ink" />
              </label>
            ) : (
              <>
                <p dir="auto" className="max-h-[200px] overflow-auto whitespace-pre-wrap break-words text-base leading-relaxed text-ink">{page.text}</p>
                <button type="button" onClick={() => reread(true)}
                  className="focus-ring justify-self-start rounded-xl bg-cream px-3 py-2 text-sm font-bold">
                  {L('اقرأ الصورة بـ OCR', 'Read the image with OCR')}
                </button>
              </>
            )}
            {editedText.trim() && (
              <>
                <p className="text-xs text-inkSoft">{L('الـPDF بيبقى على جهازك. بنبعت نص الشرح لخدمة الصوت ElevenLabs أو Gemini.', 'The PDF stays on this device. The narration text is sent to ElevenLabs or Gemini for voice generation.')}</p>
                <button type="button" onClick={() => onChoose({ ...page, text: editedText.trim(), count: book.count })}
                  className="focus-ring min-h-[72px] rounded-2xl bg-mint/75 px-4 font-bold text-ink">
                  {(selectedSpeaker ? selectedSpeaker === 'adam' : /\p{Script=Arabic}/u.test(editedText))
                    ? L('حوّل الصفحة لدرس مع آدم', 'Make this page a lesson with Adam')
                    : L('حوّل الصفحة لدرس مع نورا', 'Make this page a lesson with Nora')}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
