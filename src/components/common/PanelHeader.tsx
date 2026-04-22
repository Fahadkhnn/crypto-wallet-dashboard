import type { ReactNode } from 'react'

type PanelHeaderProps = {
  kicker: string
  title: string
  actions?: ReactNode
}

function PanelHeader({ kicker, title, actions }: PanelHeaderProps) {
  return (
    <div className="dashboard-panel-head">
      <div>
        <p className="dashboard-kicker">{kicker}</p>
        <h2>{title}</h2>
      </div>
      {actions}
    </div>
  )
}

export default PanelHeader
