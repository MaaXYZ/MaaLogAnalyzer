import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const readRepositoryFile = (relativePath: string) =>
  readFileSync(new URL(`../../../${relativePath}`, import.meta.url), 'utf8')

describe('large browser dependency loading', () => {
  it('allows blob web workers in the VS Code webview CSP', () => {
    const extension = readRepositoryFile('src-vscode/src/extension.ts')
    expect(extension).toContain('worker-src ${webview.cspSource} blob:')
  })

  it('allows blob web workers in the Tauri desktop CSP', () => {
    const config = JSON.parse(readRepositoryFile('src-tauri/tauri.conf.json'))
    for (const key of ['csp', 'devCsp'] as const) {
      expect(config.app.security[key]['worker-src']).toEqual(
        expect.arrayContaining(["'self'", 'blob:']),
      )
    }
  })
})
