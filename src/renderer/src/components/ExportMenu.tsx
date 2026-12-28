import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Copy, Download, FileJson, FileSpreadsheet } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from './Button'

interface ExportMenuProps {
  disabled: boolean
  onSaveCsv: () => void
  onSaveJson: () => void
  onCopyCsv: () => void
}

export function ExportMenu({
  disabled,
  onSaveCsv,
  onSaveJson,
  onCopyCsv
}: ExportMenuProps): React.ReactNode {
  const { t } = useTranslation()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="secondary" disabled={disabled} title={t('results.export')}>
          <Download size={16} aria-hidden="true" />
          {t('results.export')}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu" align="end" sideOffset={6}>
          <DropdownMenu.Item className="menu__item" onSelect={onSaveCsv}>
            <FileSpreadsheet size={16} aria-hidden="true" />
            {t('results.exportCsv')}
          </DropdownMenu.Item>
          <DropdownMenu.Item className="menu__item" onSelect={onSaveJson}>
            <FileJson size={16} aria-hidden="true" />
            {t('results.exportJson')}
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="menu__separator" />
          <DropdownMenu.Item className="menu__item" onSelect={onCopyCsv}>
            <Copy size={16} aria-hidden="true" />
            {t('results.copyCsv')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
