//Genera tools/bootstrapIconCategories.ts dalla sorgente ufficiale bootstrap-icons
const res = await fetch('https://icons.getbootstrap.com/icons/index.json')
if (!res.ok) throw new Error(`HTTP ${res.status}`)
const catalog = await res.json()

// mappa nome icona -> slug categoria
const map = {}
for (const item of catalog) {
  if (item.c?.length) map[item.n] = item.c[0]
}

const out = `// generato da https://icons.getbootstrap.com/icons/index.json
// categoria ufficiale di ogni icona bootstrap-icons (slug)
export const iconCategories: Record<string, string> = ${JSON.stringify(map, null, 2)}
`

await import('node:fs/promises').then(fs =>
  fs.writeFile('tools/bootstrapIconCategories.ts', out)
)
console.log('icone mappate:', Object.keys(map).length)
