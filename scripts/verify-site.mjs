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
  ['торцевые ручки без накладной планки', /Профиль закрывает торец фасада;[\s\S]*лицевой плоскости остаётся только тонкая кромка/],
  ['потолок не включён в mono bench', /monoMode==='all'\?M\.bluePanel:M\.wood/],
  ['боковая подсветка ниш', /id="lightShelf"/],
  ['локальный Three.js', /src="\.\/vendor\/three\.min\.js"/],
  ['мобильные касания', /activeTouchPointers/],
  ['одинаковая ширина ячеек большого стеллажа', /const dividerX=x0\+w\/2/],
  ['равный шаг полок стеллажа банкетки', /const ys=evenShelfCenters\(0\.44,CH-t,5,t\)/],
  ['зум только над canvas', /cvs\.addEventListener\('wheel',[\s\S]*passive:false/],
  ['кровать отодвинута от радиатора', /const BED_X=RADIATOR_RIGHT\+BED_CLEARANCE\+HEAD_W\/2/],
  ['изголовье вплотную к стене', /const HEAD_Z=HEAD_D\/2/],
  ['габарит кровати по размерному плану', /HEAD_W=1\.51, HEAD_D=0\.12, BED_W=1\.51, BED_D=2\.00/],
  ['матрас 1400×2000', /MATTRESS_W=1\.40, MATTRESS_D=2\.00/],
  ['ручки являются торцевым профилем', /function makeEdgeProfile\(h,edgeX,g\)[\s\S]*box\(0\.004,h,0\.018,M\.handle,edgeX,0,0\.009,g\)/],
];

const obsolete = /bd400|bd450|bd500|cd500|cw250|smallHandles|profHandles|shortEdgeHandles|box\(0\.012,0\.20,0\.006/;
if (obsolete.test(html)) throw new Error('Найдены устаревшие переключатели или ручки');
for (const [name, pattern] of checks) if (!pattern.test(html)) throw new Error(`Не пройдена проверка: ${name}`);

const shelfHelperSource = html.match(/function evenShelfCenters\(bottomSurface,topSurface,count,thickness\)\{[\s\S]*?\n\}/)?.[0];
if (!shelfHelperSource) throw new Error('Не найдена функция равного распределения полок');
const evenShelfCenters = new Function(`return (${shelfHelperSource})`)();
const thickness=0.018, bottom=0.44, top=2.10-thickness;
const centers=evenShelfCenters(bottom,top,5,thickness);
const openings=[centers[0]-thickness/2-bottom];
for(let i=1;i<centers.length;i++) openings.push(centers[i]-centers[i-1]-thickness);
openings.push(top-centers.at(-1)-thickness/2);
if(Math.max(...openings)-Math.min(...openings)>1e-9) throw new Error('Просветы полок стеллажа банкетки не равны');

const bedClearance=Number(html.match(/RADIATOR_RIGHT=0\.11, BED_CLEARANCE=([0-9.]+)/)?.[1]);
if(!(bedClearance>=0.03)) throw new Error('Кровать пересекает радиатор или не имеет требуемого зазора');

for (const file of ['index.html','3d.html','moodboard.html','decisions.html','vendor/three.min.js','refs/wardrobe-bench-reference-1.png','refs/wardrobe-bench-reference-2.png']) await access(join(root, file));

for (const name of ['index.html','3d.html','moodboard.html','decisions.html']) {
  const source = await read(name);
  for (const match of source.matchAll(/(?:href|src)="(\.\/[^"#?]+)"/g)) {
    await access(join(root, match[1])).catch(() => { throw new Error(`${name}: отсутствует ${match[1]}`); });
  }
}

console.log(`OK – ${checks.length} регрессионных проверок и локальные ссылки`);
