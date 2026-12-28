import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from './Button'

export function Pagination({
  page,
  pageCount,
  onChange
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
}): React.ReactNode {
  const { t } = useTranslation()
  if (pageCount <= 1) return null
  return (
    <nav className="pagination" aria-label={t('results.pagination')}>
      <Button size="sm" variant="ghost" onClick={() => onChange(page - 1)} disabled={page <= 1}>
        <ChevronLeft size={15} className="pagination__chevron" aria-hidden="true" />
        {t('results.previous')}
      </Button>
      <span className="pagination__label">
        {t('results.page', { current: page, total: pageCount })}
      </span>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => onChange(page + 1)}
        disabled={page >= pageCount}
      >
        {t('results.next')}
        <ChevronRight size={15} className="pagination__chevron" aria-hidden="true" />
      </Button>
    </nav>
  )
}
