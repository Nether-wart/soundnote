import { Eye } from 'lucide-react'
import { useMemo } from 'react'
import { escapeRegExp } from '../lib/format'

export function Highlight({ text, term }: { text: string; term: string }) {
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
          <mark key={`${part}-${index}`}>{part}</mark>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        ),
      )}
    </>
  )
}

export function ReadOnlyNotice({ message }: { message?: string }) {
  return (
    <div className="readonly-notice">
      <Eye size={17} />
      <span>{message || '当前为公开只读模式，登录后即可录音、转写和编辑。'}</span>
    </div>
  )
}
