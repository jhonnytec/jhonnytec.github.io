// Gera o versoes.json: as três versões mais novas de cada app, por sistema.
// Existe porque o GitHub só aceita 60 consultas por hora de quem não tem login: passando disso, o site não acharia as antigas.
// Uso: GH_TOKEN=... node scripts/versoes.mjs   (o robô em .github/workflows/versoes.yml roda sozinho)
import { writeFileSync } from 'node:fs';

const APPS = { novacam: 'NovaCam', novaidm: 'NovaIDM', novatv: 'NovaTV', novaclear: 'NovaClear' };
const MAX = 3;
const NOMES = { windows: 'Windows', android: 'Android', mac: 'Mac', linux: 'Linux' };
const EXT = { windows: /\.(exe|msi)$/i, android: /\.apk$/i };

const saida = {};
for (const [id, nome] of Object.entries(APPS)) {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'site-versoes' };
  if (process.env.GH_TOKEN) headers.authorization = `Bearer ${process.env.GH_TOKEN}`;
  const r = await fetch(`https://api.github.com/repos/jhonnytec/${nome}-releases/releases?per_page=50`, { headers });
  // Falhar inteiro é melhor que gravar uma lista pela metade por cima da boa.
  if (!r.ok) throw new Error(`${nome}: ${r.status}`);
  const rels = (await r.json()).filter(x => !x.draft && !x.prerelease)
    .sort((x, y) => new Date(y.published_at) - new Date(x.published_at));
  const grupos = {};
  for (const x of rels) {
    const m = /^([a-z]+)-v?(.+)$/i.exec(x.tag_name || '');
    if (!m) continue;
    const so = m[1].toLowerCase();
    // Versões "-B" são as do emulador (BlueStacks): o site mostra só a do celular.
    const arq = (x.assets || []).find(f => (!EXT[so] || EXT[so].test(f.name)) && !/-B\.apk$/i.test(f.name));
    if (!arq) continue;
    const g = grupos[so] ||= { sistema: NOMES[so] || m[1], itens: [] };
    if (g.itens.length < MAX) g.itens.push({ versao: m[2], url: arq.browser_download_url, tamanho: arq.size, data: x.published_at, notas: (x.body || '').trim() });
  }
  // Windows antes de Android, como nos botões do site.
  saida[id] = Object.keys(grupos).sort().reverse().map(k => grupos[k]);
  if (!saida[id].length) throw new Error(`${nome}: nenhuma versão`);
}
writeFileSync(new URL('../versoes.json', import.meta.url), JSON.stringify(saida, null, 1) + '\n');
console.log(Object.entries(saida).map(([k, g]) => `${k}: ${g.map(x => `${x.sistema} ${x.itens.map(i => i.versao).join(', ')}`).join(' | ')}`).join('\n'));
