import type { PortInfo, PortMode } from '../shared/types'

/**
 * TCP services used to tell whether a host is alive. This is a discovery
 * probe, not a service enumerator: the service name is a stable fallback
 * label and localized names come from the external locale files.
 */
export const COMMON_PORTS: PortInfo[] = [
  { port: 21, service: 'FTP' },
  { port: 22, service: 'SSH' },
  { port: 23, service: 'Telnet' },
  { port: 25, service: 'SMTP' },
  { port: 53, service: 'DNS' },
  { port: 80, service: 'HTTP' },
  { port: 110, service: 'POP3' },
  { port: 111, service: 'RPC' },
  { port: 135, service: 'RPC (Windows)' },
  { port: 139, service: 'NetBIOS' },
  { port: 143, service: 'IMAP' },
  { port: 161, service: 'SNMP' },
  { port: 443, service: 'HTTPS' },
  { port: 445, service: 'SMB' },
  { port: 548, service: 'AFP' },
  { port: 554, service: 'RTSP' },
  { port: 993, service: 'IMAPS' },
  { port: 995, service: 'POP3S' },
  { port: 1433, service: 'MSSQL' },
  { port: 1521, service: 'Oracle' },
  { port: 2049, service: 'NFS' },
  { port: 2222, service: 'SSH (alt)' },
  { port: 3306, service: 'MySQL' },
  { port: 3389, service: 'RDP' },
  { port: 5000, service: 'HTTP (alt)' },
  { port: 5432, service: 'PostgreSQL' },
  { port: 5900, service: 'VNC' },
  { port: 6379, service: 'Redis' },
  { port: 8000, service: 'HTTP (alt)' },
  { port: 8080, service: 'HTTP (alt)' },
  { port: 8443, service: 'HTTPS (alt)' },
  { port: 9090, service: 'Web (alt)' },
  { port: 9200, service: 'Elasticsearch' },
  { port: 10000, service: 'Webmin' },
  { port: 27017, service: 'MongoDB' },
  { port: 32400, service: 'Plex' },
  { port: 62078, service: 'Apple (lockd)' }
]

export const FAST_PORT_NUMBERS: number[] = [
  22, 53, 80, 135, 139, 443, 445, 3389, 5900, 62078, 8080, 8443
]

export const FAST_PORTS: PortInfo[] = COMMON_PORTS.filter((entry) =>
  FAST_PORT_NUMBERS.includes(entry.port)
)

export function portList(mode: PortMode): PortInfo[] {
  return mode === 'fast' ? FAST_PORTS : COMMON_PORTS
}
