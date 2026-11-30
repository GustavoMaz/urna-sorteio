// Gera o sorteio do Anime Secreto e um link individual para cada participante.
//
// Uso:
//   node gerar-links.js [URL_BASE] [--novo]
//
//   URL_BASE  endereço onde o site está publicado (padrão: https://gustavomaz.github.io/urna-sorteio/)
//   --novo    descarta o sorteio salvo em sorteio.json e sorteia de novo
//
// Os links ficam no formato URL_BASE/<pessoa>/<id>. No GitHub Pages esse caminho
// não existe como arquivo: o 404.html recebe o acesso e redireciona para
// index.html#<pessoa>/<id>, que é onde a página lê o resultado.
//
// O resultado do sorteio nunca é impresso: sorteio.json guarda só os códigos
// embaralhados, e links.txt traz um link por pessoa. Cada link revela apenas
// quem aquela pessoa tirou.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const NAMES = ['Luis', 'Christian', 'LnDKTS', 'Gonça', 'Murilo', 'GustavoMaz', 'Vini', 'Tiago', 'Álvaro'];
const KEY = 'anime-secreto'; // precisa ser igual ao LINK_KEY do index.html

const args = process.argv.slice(2);
const fresh = args.includes('--novo');
let base = args.find((a) => !a.startsWith('--')) || 'https://gustavomaz.github.io/urna-sorteio/';
if (!base.endsWith('/')) base += '/';

const DRAW_FILE = path.join(__dirname, 'sorteio.json');
const LINKS_FILE = path.join(__dirname, 'links.txt');

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Todo ciclo com tamanho >= 3: ninguém tira a si mesmo e não existe A -> B e B -> A.
function allCyclesAtLeast3(p) {
  const seen = new Array(p.length).fill(false);
  for (let i = 0; i < p.length; i++) {
    if (seen[i]) continue;
    let len = 0, j = i;
    while (!seen[j]) { seen[j] = true; j = p[j]; len++; }
    if (len < 3) return false;
  }
  return true;
}

function makeAssignment(n) {
  let p;
  do { p = shuffle([...Array(n).keys()]); } while (!allCyclesAtLeast3(p));
  return p;
}

function encode(obj) {
  const data = Buffer.from(JSON.stringify(obj), 'utf8');
  const key = Buffer.from(KEY, 'utf8');
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i++) out[i] = data[i] ^ key[i % key.length];
  return out.toString('base64url');
}

function slug(name) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

let draw;
if (!fresh && fs.existsSync(DRAW_FILE)) {
  draw = JSON.parse(fs.readFileSync(DRAW_FILE, 'utf8'));
  console.log('Usando o sorteio já salvo em sorteio.json (use --novo para sortear de novo).');
} else {
  const target = makeAssignment(NAMES.length);
  draw = NAMES.map((g, i) => ({ name: g, code: encode({ g, t: NAMES[target[i]] }) }));
  fs.writeFileSync(DRAW_FILE, JSON.stringify(draw, null, 2) + '\n');
  console.log('Novo sorteio feito e salvo em sorteio.json.');
}

const lines = draw.map(({ name, code }) => `${name}: ${base}${slug(name)}/${code}`);
fs.writeFileSync(LINKS_FILE, lines.join('\n') + '\n');
console.log(`${lines.length} links gravados em links.txt`);
