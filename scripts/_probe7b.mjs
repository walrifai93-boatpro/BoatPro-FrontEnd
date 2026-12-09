import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const storage = new Map([['boatpro.portal.language', 'ar']])
globalThis.window = { localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) } }
const de = { lang:'', dir:'', setAttribute(){}, classList:{add(){}} }
globalThis.document = { documentElement: de }
const server = await createServer({ root, configFile: path.join(root,'vite.config.ts'), server:{middlewareMode:true}, appType:'custom', logLevel:'error' })
try {
  const rt = await server.ssrLoadModule('/src/i18n/runtime.ts')
  await rt.bootstrapPortalLanguage()
  const lines = readFileSync(process.argv[2], 'utf8').split('\n').map(s=>s.replace(/\r$/,'')).filter(Boolean)
  for (const l of lines) { const t = rt.translatePortalText(l); const bad = !/[؀-ۿ]/.test(t) ; console.log((bad?'MISS ':'ok   ')+l+'  =>  '+t) }
} finally { await server.close() }
