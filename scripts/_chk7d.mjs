import path from 'node:path'
import fs from 'node:fs'
import { createServer } from 'vite'
const root = path.resolve('.')
const storage = new Map([['boatpro.portal.language', 'ar']])
globalThis.window = { localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) } }
globalThis.document = { documentElement: { lang:'', dir:'', setAttribute(){}, classList:{add(){}} } }
const server = await createServer({ root, configFile: path.join(root,'vite.config.ts'), server:{middlewareMode:true, hmr:false, ws:false}, appType:'custom', logLevel:'error' })
const rt = await server.ssrLoadModule('/src/i18n/runtime.ts')
await rt.bootstrapPortalLanguage()
const lines = fs.readFileSync(process.argv[2],'utf8').split('\n').map(s=>s.trim()).filter(Boolean)
for (const l of lines) {
  const a = rt.translatePortalText(l), b = rt.translatePortalStaticText ? rt.translatePortalStaticText(l) : a
  const ok = /[؀-ۿ]/.test(a) || /[؀-ۿ]/.test(b)
  if (!ok || process.argv[3]==='all') console.log((ok?'OK  ':'MISS')+'\t'+l+(ok?'  =>  '+(/[؀-ۿ]/.test(a)?a:b):''))
}
await server.close(); process.exit(0)
