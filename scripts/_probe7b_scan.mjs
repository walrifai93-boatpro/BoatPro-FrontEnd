import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { createServer } from 'vite'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const storage = new Map([['boatpro.portal.language', 'ar']])
globalThis.window = { localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) } }
globalThis.document = { documentElement: { lang:'', dir:'', setAttribute(){}, classList:{add(){}} } }
const server = await createServer({ root, configFile: path.join(root,'vite.config.ts'), server:{middlewareMode:true}, appType:'custom', logLevel:'error' })
const keep = /\b(BoatPro|GPS|QR|CSV|PDF|API|SWIFT|IBAN|SAR|CSAT|HyperPay|SKU|SMS|OCR|AI|VAT|CR|KYC|URL|VHF|MB|PNG|JPG|WebP|SVG|HP|kWh|USD|ID|UTC|IP|OK|Excel|Google|iOS|Android|Apple|ft|km|kg|L|m)\b/g
try {
  const rt = await server.ssrLoadModule('/src/i18n/runtime.ts')
  await rt.bootstrapPortalLanguage()
  for (const f of process.argv.slice(2)) {
    const src = readFileSync(f, 'utf8')
    const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const seen = new Set()
    const visit = n => {
      let text = null
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) text = n.text
      else if (ts.isJsxText(n)) text = n.text.replace(/\s+/g, ' ').trim()
      else if (ts.isTemplateExpression(n)) text = n.head.text + n.templateSpans.map(s => '{{x}}' + s.literal.text).join('')
      if (text && /[A-Za-z]{3,}/.test(text) && /[A-Z][a-z]|\s/.test(text) && !/^[\w\-:./#\[\]()%!&*,'" ]*$/.test(text.replace(/\s/g,'')) === false || (text && /\s/.test(text.trim()) && /[A-Za-z]{3,}/.test(text))) {
        if (!seen.has(text) && !/^(?:[a-z0-9\-:\[\]\/.!#%_()@&>+~ ]+)$/.test(text) && !/(?:^|\s)(?:flex|grid|text-|bg-|px-|py-|rounded|border|font-|gap-|items-|justify-|w-|h-|min-|max-|absolute|relative|hover:|disabled:)/.test(text)) {
          seen.add(text)
          const out = rt.translatePortalText(text.replace(/\{\{x\}\}/g, '5'))
          const latin = (out.replace(keep, '').match(/[A-Za-z]{3,}/g) || [])
          if (latin.length) console.log(`${path.basename(f)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line+1}  ${JSON.stringify(text).slice(0,120)}  =>  ${out.slice(0,100)}`)
        }
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }
} finally { await server.close() }
