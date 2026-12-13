import { useI18n } from '../i18n'

/* Renders a translated "by @{author}" style sentence with the @username as a tappable link that opens
   that user's page. The surrounding words come from the translation, so every language keeps its own
   word order ("by @x", "par @x", "Original recipe by @x edited by you"…).
   Without onOpen (or an author) it is plain text. Pass stopPropagation on cards so tapping the name
   does not also open the recipe. */
const MARK = '\u0001'

export default function AuthorText({ tkey, author, onOpen, stopPropagation = false, linkStyle, linkRef }) {
  const { t } = useI18n()
  if (!author || !onOpen) return <>{t(tkey, { author })}</>

  const raw = t(tkey, { author: MARK })
  const withAt = raw.indexOf('@' + MARK)
  const at = withAt >= 0 ? withAt : raw.indexOf(MARK)
  if (at < 0) return <>{raw}</>
  const skip = withAt >= 0 ? 2 : 1
  const label = withAt >= 0 ? `@${author}` : author

  return (
    <>
      {raw.slice(0, at)}
      <button
        type="button"
        ref={linkRef}
        onClick={e => { if (stopPropagation) e.stopPropagation(); onOpen(author) }}
        style={{
          background: 'none', border: 'none', padding: 0, margin: 0, cursor: 'pointer',
          font: 'inherit', color: 'inherit', letterSpacing: 'inherit', textAlign: 'inherit',
          textDecoration: 'underline', textUnderlineOffset: 2, textDecorationThickness: '1px',
          ...linkStyle,
        }}
      >{label}</button>
      {raw.slice(at + skip)}
    </>
  )
}
