export type Page = 'scan' | 'devices' | 'history' | 'settings' | 'about'

export interface PageDefinition {
  id: Page
  icon: 'scan' | 'devices' | 'history' | 'settings' | 'about'
  labelKey: string
  titleKey: string
  subtitleKey: string
}

export const PRIMARY_PAGES: PageDefinition[] = [
  {
    id: 'scan',
    icon: 'scan',
    labelKey: 'nav.scan',
    titleKey: 'topbar.scan.title',
    subtitleKey: 'topbar.scan.subtitle'
  },
  {
    id: 'devices',
    icon: 'devices',
    labelKey: 'nav.devices',
    titleKey: 'topbar.devices.title',
    subtitleKey: 'topbar.devices.subtitle'
  },
  {
    id: 'history',
    icon: 'history',
    labelKey: 'nav.history',
    titleKey: 'topbar.history.title',
    subtitleKey: 'topbar.history.subtitle'
  },
  {
    id: 'settings',
    icon: 'settings',
    labelKey: 'nav.settings',
    titleKey: 'topbar.settings.title',
    subtitleKey: 'topbar.settings.subtitle'
  }
]

export const SUPPORT_PAGE: PageDefinition = {
  id: 'about',
  icon: 'about',
  labelKey: 'nav.about',
  titleKey: 'topbar.about.title',
  subtitleKey: 'topbar.about.subtitle'
}

export const ALL_PAGES: PageDefinition[] = [...PRIMARY_PAGES, SUPPORT_PAGE]

export function pageDefinition(page: Page): PageDefinition {
  return ALL_PAGES.find((entry) => entry.id === page) ?? PRIMARY_PAGES[0]!
}
