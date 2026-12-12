import { makeStyles, tokens } from '@fluentui/react-components'
import { useMemo } from 'react'
import { escapeRegExp } from '../lib/format'

export { ReadOnlyNotice } from './ui'

const useStyles = makeStyles({
  mark: {
    paddingLeft: '1px',
    paddingRight: '1px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: '3px',
    fontWeight: tokens.fontWeightSemibold,
  },
})

export function Highlight({ text, term }: { text: string; term: string }) {
  const styles = useStyles()
  const parts = useMemo(() => {
    if (!term.trim()) return [text]
    const regex = new RegExp(`(${escapeRegExp(term.trim())})`, 'gi')
    return text.split(regex)
  }, [text, term])

  if (!term.trim()) return <>{text}</>
  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === term.trim().toLowerCase() ? (
          <mark key={`${part}-${index}`} className={styles.mark}>
            {part}
          </mark>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        ),
      )}
    </>
  )
}
