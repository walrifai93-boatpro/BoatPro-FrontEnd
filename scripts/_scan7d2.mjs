import path from 'node:path'
import fs from 'node:fs'
import ts from 'typescript'
const dirs = ['shared','components','async','utils','api','constants','payments']
const files = []
const walk = d => { for (const e of fs.readdirSync(d,{withFileTypes:true})) { const p = path.join(d,e.name); if (e.isDirectory()) walk(p); else if (/\.tsx$/.test(e.name)) files.push(p) } }
dirs.forEach(d => fs.existsSync(path.join('src',d)) && walk(path.join('src',d)))
const SKIP_ATTR = new Set(['className','type','key','id','htmlFor','name','href','src','to','role','style','value','target','rel','inputMode','autoComplete','dir','lang','viewBox','d','fill','stroke','width','height','accept','pattern','tone','variant','size','color','kind','mode','format','action','method','data-testid','tabIndex','align','strokeLinecap','strokeLinejoin','xmlns','controls','preload','poster','loading','as','scope','aria-live','aria-haspopup','aria-current','aria-sort','aria-orientation','aria-autocomplete','autoCapitalize','spellCheck','crossOrigin','referrerPolicy','sandbox','allow','content','media','icon','shape','rows','cols','step','min','max','minLength','maxLength','position','side','placement','status','state','level','kindOf','accent','accentClass','tab','tabKey','view','portal','theme','layout','orientation','direction','weight','sizes','srcSet','list','form','wrap','headers','colSpan','rowSpan','cx','cy','r','x','y','x1','x2','y1','y2','points','offset','stopColor','transform','clipPath','mask','filter','opacity'])
const out=[]
for (const f of files) {
  const src = fs.readFileSync(f,'utf8')
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const rel = f.split(path.sep).join('/')
  const lit = (n, why) => {
    const t = (n.text ?? '').replace(/\s+/g,' ').trim()
    if (!/[A-Za-z]{3,}/.test(t) || /[؀-ۿ]/.test(t)) return
    if (/^[\w.\-/:#@%$]+$/.test(t) && !/\s/.test(t) && !/^[A-Z][a-z]+$/.test(t)) return
    if (/(^|\s)(bg|text|border|px|py|mt|mb|ml|mr|flex|grid|rounded|w|h|gap|ring|shadow|hover|focus|space|items|justify|min|max|font|opacity|transition)-/.test(t)) return
    out.push(`${rel}:${sf.getLineAndCharacterOfPosition(n.getStart()).line+1}\t[${why}]\t${t.slice(0,120)}`)
  }
  const exprLits = (e, why) => {
    if (!e) return
    if (ts.isParenthesizedExpression(e)) return exprLits(e.expression, why)
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return lit(e, why)
    if (ts.isTemplateExpression(e)) { lit({text:e.head.text+e.templateSpans.map(s=>'{}'+s.literal.text).join(''), getStart:()=>e.getStart()}, why+':tpl'); return }
    if (ts.isConditionalExpression(e)) { exprLits(e.whenTrue, why); exprLits(e.whenFalse, why); return }
    if (ts.isBinaryExpression(e) && ['&&','||','??'].includes(e.operatorToken.getText())) { exprLits(e.right, why); if (e.operatorToken.getText()!=='&&') exprLits(e.left, why); return }
  }
  const visit = n => {
    if (ts.isJsxExpression(n) && n.expression && !ts.isJsxAttribute(n.parent)) exprLits(n.expression, 'jsx-expr')
    if (ts.isJsxAttribute(n) && n.initializer) {
      const name = n.name.getText()
      if (!SKIP_ATTR.has(name) && name!=='className') {
        if (ts.isStringLiteral(n.initializer)) lit(n.initializer, 'attr:'+name)
        else if (ts.isJsxExpression(n.initializer) && n.initializer.expression) exprLits(n.initializer.expression, 'attr:'+name)
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
}
fs.writeFileSync(process.argv[2], out.join('\n'))
console.log(out.length)
