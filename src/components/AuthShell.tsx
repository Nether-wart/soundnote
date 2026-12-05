import { CalendarDays, Mic, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { BrandMark } from './Brand'

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="auth-page">
      <section className="auth-aside">
        <Link to="/" className="auth-brand">
          <BrandMark />
          <span>
            <strong>声笺</strong>
            <small>SOUNDNOTE</small>
          </span>
        </Link>

        <div className="auth-aside__content">
          <span className="eyebrow eyebrow--light">
            <Sparkles size={14} />
            YOUR VOICE, KEPT
          </span>
          <h1>
            把说过的话，
            <br />
            留在时间里。
          </h1>
          <p>录音、转写、分组与搜索。声音不再是一段无法检索的空白。</p>

          <div className="auth-wave" aria-hidden="true">
            {Array.from({ length: 42 }, (_, index) => (
              <i key={index} style={{ height: `${18 + Math.abs(Math.sin(index * 0.72)) * 62}%`, animationDelay: `${index * 38}ms` }} />
            ))}
          </div>

          <ul className="auth-features">
            <li>
              <Mic size={16} /> 直接录制，或上传已有音频
            </li>
            <li>
              <Search size={16} /> 在每一句话里全文搜索
            </li>
            <li>
              <CalendarDays size={16} /> 日历回看每一天的声音
            </li>
          </ul>
        </div>

        <div className="auth-aside__foot">
          <ShieldCheck size={15} />
          单用户 · 数据保存在你自己的服务器
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <span className="eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
          <p className="auth-card__subtitle">{subtitle}</p>
          {children}
          {footer && <div className="auth-card__footer">{footer}</div>}
        </div>
        <p className="auth-copyright">声笺 Soundnote · 你的私人声音档案</p>
      </section>
    </div>
  )
}
