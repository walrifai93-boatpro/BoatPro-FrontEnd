import path from 'node:path'
import fs from 'node:fs'
import ts from 'typescript'
import { createServer } from 'vite'
const root = path.resolve('.')
const storage = new Map([['boatpro.portal.language', 'ar']])
globalThis.window = { localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) } }
const de = { lang:'', dir:'', setAttribute(){}, classList:{add(){}} }
globalThis.document = { documentElement: de }
const server = await createServer({ root, configFile: path.join(root,'vite.config.ts'), server:{middlewareMode:true, hmr:false, ws:false}, appType:'custom', logLevel:'error' })
const rt = await server.ssrLoadModule('/src/i18n/runtime.ts')
await rt.bootstrapPortalLanguage()
const dirs = ['shared','components','async','utils','api','constants','payments']
const files = []
const walk = d => { for (const e of fs.readdirSync(d,{withFileTypes:true})) { const p = path.join(d,e.name); if (e.isDirectory()) walk(p); else if (/\.tsx?$/.test(e.name)) files.push(p) } }
dirs.forEach(d => fs.existsSync(path.join('src',d)) && walk(path.join('src',d)))
const out = []
for (const f of files) {
  const src = fs.readFileSync(f,'utf8')
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
  const seen = new Set()
  const check = (text, node) => {
    const t = text.replace(/\s+/g,' ').trim()
    if (t.length < 3 || !/[A-Za-z]{3,}/.test(t) || /[؀-ۿ]/.test(t)) return
    if (/^[\w.\-/:#@%$[\]()*+?^|\{}<>=!,;&~`'"]+$/.test(t) && !/\s/.test(t) && !/^[A-Z][a-z]+$/.test(t)) return // identifier-like
    if (/^(https?:|\/|\.|#|@|data:|bg-|text-|border-|flex|grid|rounded|px-|py-|hover:|focus:|min-|max-|w-|h-|absolute|relative|font-|ring-|shadow|transition|animate|sm:|md:|lg:)/.test(t)) return
    if (/(^|\s)(bg|text|border|px|py|mt|mb|ml|mr|flex|grid|rounded|w|h|gap|ring|shadow|hover|focus|space|items|justify|min|max)-/.test(t)) return
    const tr = rt.translatePortalText(t)
    if (tr !== t) return
    const line = sf.getLineAndCharacterOfPosition(node.getStart()).line+1
    const k = line+t; if (seen.has(k)) return; seen.add(k)
    out.push(`${f.split(path.sep).join('/')}:${line}\t${t.slice(0,140)}`)
  }
  const visit = n => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const p = n.parent
      if (!(ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || (ts.isLiteralTypeNode(p)) || (ts.isPropertyAssignment(p)&&p.name===n&&false))) check(n.text,n)
    } else if (ts.isTemplateExpression(n)) {
      let s = n.head.text; n.templateSpans.forEach((sp,i)=>{ s += `5` + sp.literal.text }); check(s,n)
    } else if (ts.isJsxText(n)) check(n.text,n)
    ts.forEachChild(n, visit)
  }
  visit(sf)
}
fs.writeFileSync(process.argv[2], out.join('\n'))
console.log(files.length, 'files', out.length, 'hits')
await server.close(); process.exit(0)
