// 生成字库数据片段：拼音/声调/声母韵母/笔画/结构
// 用法：在 /tmp/namegen_npm 下 `node tools/gen_hanzi_data.mjs`（需 cnchar + cnchar-radical）
// 产出 tools/hanzi_data_snippet.js，由 index.html 内嵌使用
import fs from 'node:fs';
import { createRequire } from 'node:module';

// 优先用项目本地 node_modules；未安装时回退到 CNCHAR_NODE_MODULES 或本机临时目录
const localRequire = createRequire(import.meta.url);
function loadLibs(){
  try { return [localRequire('cnchar'), localRequire('cnchar-radical')]; }
  catch {
    const base = process.env.CNCHAR_NODE_MODULES || '/tmp/namegen_npm';
    const r = createRequire(base + '/');
    return [r('cnchar'), r('cnchar-radical')];
  }
}
const [cnchar, radical] = loadLibs();
cnchar.use(radical);

const TONE = { 'ā':1,'á':2,'ǎ':3,'à':4,'ē':1,'é':2,'ě':3,'è':4,
  'ī':1,'í':2,'ǐ':3,'ì':4,'ō':1,'ó':2,'ǒ':3,'ò':4,'ū':1,'ú':2,'ǔ':3,'ù':4,
  'ǖ':1,'ǘ':2,'ǚ':3,'ǜ':4,'ê':4,'ń':2,'ň':3,'ǹ':4 };
const PLAIN = { 'ā':'a','á':'a','ǎ':'a','à':'a','ē':'e','é':'e','ě':'e','è':'e',
  'ī':'i','í':'i','ǐ':'i','ì':'i','ō':'o','ó':'o','ǒ':'o','ò':'o','ū':'u','ú':'u','ǔ':'u','ù':'u',
  'ǖ':'v','ǘ':'v','ǚ':'v','ǜ':'v','ü':'v' };

function splitTone(raw) {
  let tone = 0, plain = '';
  for (const ch of raw) {
    if (TONE[ch]) { tone = TONE[ch]; plain += PLAIN[ch] || ch; }
    else if (PLAIN[ch]) plain += PLAIN[ch];
    else plain += ch;
  }
  return [plain, tone];
}

const INITIALS = ['zh','ch','sh','b','p','m','f','d','t','n','l','g','k','h','j','q','x','r','z','c','s'];
function splitInitialFinal(plain) {
  for (const i of INITIALS) if (plain.startsWith(i)) return [i, plain.slice(i.length)];
  return ['', plain];
}

const STRUCT = { '左右结构':'L','上下结构':'U','独体结构':'D','半包围结构':'S',
  '全包围结构':'S','镶嵌结构':'O','穿插结构':'O','品字结构':'U' };

const chars = fs.readFileSync(new URL('./hanzi_set.txt', import.meta.url), 'utf8').trim();
const data = {};
let miss = 0;
for (const ch of chars) {
  let raw;
  try { raw = cnchar.spell(ch, 'array', 'low', 'tone')[0]; } catch { miss++; continue; }
  if (!raw) { miss++; continue; }
  const [plain, tone] = splitTone(raw);
  const [initial, final] = splitInitialFinal(plain);
  let strokes = 0;
  try { strokes = cnchar.stroke(ch) || 0; } catch {}
  let struct = 'O';
  try {
    const r = cnchar.radical(ch);
    if (Array.isArray(r) && r[0]?.struct) struct = STRUCT[r[0].struct] || 'O';
  } catch {}
  // [拼音, 声调, 声母, 韵母, 笔画, 结构]
  data[ch] = [plain, tone, initial, final, strokes, struct];
}

// 常见多音姓氏读音覆盖（姓氏位置专用）
const SURNAME = {
  '曾':'zēng','单':'shàn','解':'xiè','区':'ōu','查':'zhā','仇':'qiú','朴':'piáo',
  '覃':'qín','乐':'yuè','尉':'yù','缪':'miào','燕':'yān','华':'huà','过':'guō',
  '任':'rén','那':'nā','折':'shé','召':'shào','种':'chóng','繁':'pó','员':'yùn',
  '句':'gōu','黑':'hè','盖':'gě','阚':'kàn','乜':'niè','都':'dū','秘':'bì',
  '钭':'tǒu','隗':'kuí','并':'bīng','郗':'xī','冼':'xiǎn','牟':'mù','於':'yū'
};
const poly = {};
for (const ch of Object.keys(SURNAME)) {
  const [plain, tone] = splitTone(SURNAME[ch]);
  poly[ch] = [plain, tone, ...splitInitialFinal(plain)];
  try {
    const all = cnchar.spell(ch, 'array', 'tone', 'poly');
    const readings = [];
    for (const x of all) {
      for (const piece of x.replace(/[()]/g, '').toLowerCase().split('|')) {
        const [pl, t] = splitTone(piece);
        if (pl) readings.push([pl, t]);
      }
    }
    poly[ch].push(readings);
  } catch { poly[ch].push([]); }
}

const out = 'window.HANZI_DATA=' + JSON.stringify(data) + ';\nwindow.SURNAME_READING=' + JSON.stringify(poly) + ';\n';
fs.writeFileSync(new URL('./hanzi_data_snippet.js', import.meta.url), out);
console.log('chars:', Object.keys(data).length, 'missing:', miss, 'bytes:', out.length);
console.log('samples:', JSON.stringify(['画','鹿','桃','予','栀','落','巷'].map(c => [c, data[c]])));
