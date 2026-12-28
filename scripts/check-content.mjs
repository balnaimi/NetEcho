#!/usr/bin/env node
/**
 * Repository content guard. It checks files that would be visible in the
 * public repository for accidental Arabic text, legacy branding, credentials
 * and files that should never be committed.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const ignoredNames = new Set(['public/locales/ar.json'])

const textExtensions = new Set([
  '.cjs',
  '.css',
  '.html',
  '.js',
  '.json',
  '.jsx',
  '.md',
  '.mjs',
  '.sh',
  '.svg',
  '.toml',
  '.ts',
  '.tsx',
  '.txt',
  '.yaml',
  '.yml'
])

const binaryExtensions = new Set([
  '.AppImage',
  '.ico',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.woff',
  '.woff2'
])

function repositoryFiles() {
  try {
    const output = execFileSync(
      'git',
      ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
      { cwd: root, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
    )
    return output
      .split('\0')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => entry.replaceAll('\\', '/'))
  } catch {
    throw new Error('Content guard requires a Git working tree.')
  }
}

function isTextFile(file) {
  const extension = path.extname(file).toLowerCase()
  if (binaryExtensions.has(extension)) return false
  if (!textExtensions.has(extension)) return false
  const absolute = path.join(root, file)
  if (!existsSync(absolute) || statSync(absolute).size > 5 * 1024 * 1024) return false
  return !readFileSync(absolute).includes(0)
}

function fail(errors) {
  for (const error of errors) console.error(`- ${error}`)
  console.error(`\nContent guard failed with ${errors.length} problem(s).`)
  process.exit(1)
}

const files = repositoryFiles()
const errors = []
const sensitiveNames = [
  /(^|\/)\.env(?:\.|$)/,
  /(^|\/)github-token$/i,
  /(^|\/)id_rsa$/,
  /(^|\/).+\.(?:pem|key|p12|pfx)$/i,
  /(^|\/).*secret.*\.(?:json|txt|env|pem)$/i
]
const forbiddenPaths = ['.cache/', '.sources/', 'node_modules/', 'out/', 'site/dist/', 'dist/']
const forbiddenFragments = [
  ['majlis', '7.net'].join(''),
  ['doha', '.', 'os', '@', 'balnaimi.com'].join(''),
  ['ip', '-scanner'].join('')
]
const allowedEmails = new Set([
  'bghub@balnaimi.com',
  'someone@example.com',
  'henrik@joreteg.com',
  'thekashey@gmail.com'
])
const emailExemptFiles = new Set(['package-lock.json'])
const emailPattern = /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g
const arabicPattern = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/
const secretPatterns = [
  new RegExp(['gh', '[pousr]_[A-Za-z0-9]{20,}'].join('')),
  new RegExp(['github', '_pat_[A-Za-z0-9_]{20,}'].join('')),
  new RegExp(['AKIA', '[0-9A-Z]{16}'].join('')),
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/
]

for (const file of files) {
  if (forbiddenPaths.some((prefix) => file.startsWith(prefix))) {
    errors.push(`ignored or sensitive path is tracked: ${file}`)
  }
  for (const pattern of sensitiveNames) {
    if (pattern.test(file)) errors.push(`sensitive file name is tracked: ${file}`)
  }
}

for (const file of files) {
  if (!isTextFile(file)) continue
  if (!existsSync(path.join(root, file))) continue
  const content = readFileSync(path.join(root, file), 'utf8')

  if (!ignoredNames.has(file) && arabicPattern.test(content)) {
    errors.push(`Arabic characters outside public/locales/ar.json: ${file}`)
  }
  for (const fragment of forbiddenFragments) {
    if (content.toLowerCase().includes(fragment.toLowerCase())) {
      errors.push(`legacy identifier or contact found in ${file}: ${fragment}`)
    }
  }
  for (const pattern of secretPatterns) {
    if (pattern.test(content)) errors.push(`possible credential in ${file}`)
  }
  if (!emailExemptFiles.has(file)) {
    const emails = content.match(emailPattern) ?? []
    for (const email of emails) {
      if (!allowedEmails.has(email.toLowerCase())) {
        errors.push(`unexpected email address in ${file}: ${email}`)
      }
    }
  }
}

const packageJson = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const lock = JSON.parse(readFileSync(path.join(root, 'package-lock.json'), 'utf8'))
if (packageJson.author !== 'balnaimi <bghub@balnaimi.com>') {
  errors.push('package.json author must be balnaimi <bghub@balnaimi.com>')
}
if (packageJson.version !== lock.version || packageJson.version !== lock.packages?.['']?.version) {
  errors.push('package.json, package-lock.json and lock root versions must match')
}
if (!existsSync(path.join(root, 'public/locales/ar.json'))) {
  errors.push('the external Arabic locale file is missing')
}

if (errors.length > 0) fail(errors)

console.log(
  `Content guard passed: ${files.length} visible files, ${files.filter(isTextFile).length} text files inspected.`
)
