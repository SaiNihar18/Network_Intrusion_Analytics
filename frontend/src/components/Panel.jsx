export default function Panel({ title, subtitle, tools, foot, flush = false, className = '', bodyRef, children }) {
  return (
    <section className={`panel ${className}`}>
      {(title || tools) && (
        <header className="panel-head">
          <div>
            {title && <h2 className="panel-title">{title}</h2>}
            {subtitle && <p className="panel-sub">{subtitle}</p>}
          </div>
          {tools && <div className="panel-tools">{tools}</div>}
        </header>
      )}
      <div ref={bodyRef} className={`panel-body ${flush ? 'flush' : ''}`}>
        {children}
      </div>
      {foot && <footer className="panel-foot">{foot}</footer>}
    </section>
  )
}

export function PageHead({ title, description, actions }) {
  return (
    <header className="page-head">
      <div>
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-desc">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}
