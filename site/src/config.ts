import { APP_META } from '../../src/shared/constants'

export const APP_VERSION = __APP_VERSION__
export const REPOSITORY_URL = APP_META.repositoryUrl
export const RELEASES_URL = APP_META.releasesUrl
export const RELEASE_URL = `${APP_META.releasesUrl}/tag/v${APP_VERSION}`
export const DOWNLOAD_URL = `${APP_META.releasesUrl}/download/v${APP_VERSION}/NetEcho-${APP_VERSION}.AppImage`
export const CHECKSUMS_URL = `${APP_META.releasesUrl}/download/v${APP_VERSION}/SHA256SUMS.txt`
export const SBOM_URL = `${APP_META.releasesUrl}/download/v${APP_VERSION}/sbom.cdx.json`
export const LICENSE_URL = `${APP_META.repositoryUrl}/blob/main/LICENSE`
export const SECURITY_URL = `${APP_META.repositoryUrl}/blob/main/SECURITY.md`
export const ISSUES_URL = APP_META.issuesUrl
export const CONTACT_EMAIL = APP_META.contactEmail
export const WEBSITE_URL = APP_META.websiteUrl
