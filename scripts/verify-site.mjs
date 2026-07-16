import { readFile, access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = name => readFile(join(root, name), 'utf8');
const html = await read('3d.html');

const checks = [
  ['единая глубина', /colDepth=benD=beltDep=v/],
  ['вариант 450 мм', /id="depth450"/],
  ['вариант 600 мм', /id="depth600"/],
  ['глухой низ стеллажа', /function solidBase/],
  ['вынос электрики при 600', /if\(colDepth>=0\.55\)[\s\S]*наружную боковину/],
  ['торцевые ручки', /торцевой профиль:[\s\S]*без накладной/],
  ['потолок не включён в mono bench', /monoMode==='all'\?M\.bluePanel:M\.wood/],
  ['боковая подсветка ниш', /id="lightShelf"/],
  ['локальный Three.js', /src="\.\/vendor\/three\.min\.js"/],
  ['мобильные касания', /activeTouchPointers/],
];

const obsolete = /bd400|bd450|bd500|cd500|cw250|smallHandles|profHandles/;
if (obsolete.test(html)) throw new Error('Найдены устаревшие переключатели или ручки');
for (const [name, pattern] of checks) if (!pattern.test(html)) throw new Error(`Не пройдена проверка: ${name}`);

for (const file of ['index.html','3d.html','moodboard.html','decisions.html','vendor/three.min.js','refs/wardrobe-bench-reference-1.png','refs/wardrobe-bench-reference-2.png']) await access(join(root, file));

for (const name of ['index.html','3d.html','moodboard.html','decisions.html']) {
  const source = await read(name);
  for (const match of source.matchAll(/(?:href|src)="(\.\/[^"#?]+)"/g)) {
    await access(join(root, match[1])).catch(() => { throw new Error(`${name}: отсутствует ${match[1]}`); });
  }
}

console.log(`OK – ${checks.length} регрессионных проверок и локальные ссылки`);
