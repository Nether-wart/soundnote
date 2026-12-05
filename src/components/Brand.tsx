export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span className={`brand__mark ${className}`.trim()} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  )
}
