import { ArrowLeft, Ghost } from 'lucide-react'
import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="page not-found">
      <span className="not-found__icon">
        <Ghost size={30} />
      </span>
      <span className="eyebrow">404</span>
      <h1>这里没有声音</h1>
      <p>页面可能已经移动，或者从未存在过。</p>
      <Link to="/" className="button button--primary">
        <ArrowLeft size={16} />
        返回声音档案
      </Link>
    </div>
  )
}
