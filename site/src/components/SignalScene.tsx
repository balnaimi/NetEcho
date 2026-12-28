import { Laptop, Printer, Router, Server } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function SignalScene(): React.ReactNode {
  const { t } = useTranslation()
  const nodes = [
    { id: 'router', label: t('site.hero.nodeRouter'), ip: '192.168.1.1', icon: Router },
    { id: 'laptop', label: t('site.hero.nodeLaptop'), ip: '192.168.1.24', icon: Laptop },
    { id: 'server', label: t('site.hero.nodeServer'), ip: '192.168.1.40', icon: Server },
    { id: 'printer', label: t('site.hero.nodePrinter'), ip: '192.168.1.62', icon: Printer }
  ]

  return (
    <div className="signal-scene">
      <span className="scene-preview">{t('site.hero.scenePreview')}</span>
      <div className="scene-panel" role="img" aria-label={t('site.hero.sceneLabel')}>
        <div className="scene-topbar" aria-hidden="true">
          <span className="scene-window-dots">
            <span />
            <span />
            <span />
          </span>
          <span className="scene-title">
            <span className="scene-title__pulse" />
            {t('site.hero.sceneTopbar')}
          </span>
          <span className="scene-complete">{t('site.hero.scanComplete')}</span>
          <span className="scene-range">{t('site.hero.sceneRange')}</span>
        </div>
        <div className="scene-map" aria-hidden="true">
          <div className="scene-grid" />
          <div className="scene-rings">
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className="scene-sweep" />
          <svg
            className="scene-links"
            viewBox="0 0 520 360"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <line x1="260" y1="176" x2="108" y2="70" />
            <line x1="260" y1="176" x2="448" y2="48" />
            <line x1="260" y1="176" x2="456" y2="250" />
            <line x1="260" y1="176" x2="104" y2="266" />
          </svg>
          <div className="scene-hub">
            <img src="./logo-mark.svg" alt="" width="34" height="34" />
            <span>{t('site.hero.hub')}</span>
          </div>
          {nodes.map((node) => {
            const Icon = node.icon
            return (
              <div key={node.id} className={`scene-node scene-node--${node.id}`}>
                <span className="scene-node__icon">
                  <Icon size={14} />
                </span>
                <span className="scene-node__copy">
                  <strong>{node.label}</strong>
                  <small>{node.ip}</small>
                </span>
              </div>
            )
          })}
        </div>
        <div className="scene-summary" aria-hidden="true">
          <div>
            <strong>14</strong>
            <span>{t('site.hero.summaryDevices')}</span>
          </div>
          <div>
            <strong>05</strong>
            <span>{t('site.hero.summaryPorts')}</span>
          </div>
          <div>
            <strong>00:08</strong>
            <span>{t('site.hero.summaryTime')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
