import { readFile, access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = name => readFile(join(root, name), 'utf8');
const html = await read('3d.html');

const checks = [
  ['единая глубина банкетки и стеллажа', /colDepth=benD=v/],
  ['вариант 450 мм', /id="depth450"/],
  ['вариант 600 мм', /id="depth600"/],
  ['глухой низ стеллажа', /function solidBase/],
  ['электрика правого стеллажа 600 — на передней грани по центру колонны', /function electricOnShelf\(side,depth\)\{ return side==='right' && depth>=0\.55; \}[\s\S]*if\(electricOnShelf\(shelfSide,colDepth\)\)[\s\S]*const x=xCol\+COLW\/2, zf=colDepth\+0\.001;[\s\S]*box\(panelWidth,0\.09,0\.012, M\.black, x, 1\.24,[\s\S]*box\(outletWidth,0\.085,0\.012, M\.white, x, 0\.825,[\s\S]*box\(outletWidth,0\.085,0\.012, M\.white, x, 0\.30,/],
  ['левые края панели и розетки совпадают при 450', /panelZ=outletZ-outletWidth\/2\+panelWidth\/2/],
  ['стеллаж перестраивается слева или справа', /id="shelfLeft"[\s\S]*id="shelfRight"[\s\S]*function syncFurnitureLayout\(\)\{ xCol=shelfSide==='right'\?WALL-COLW:xBen; \}/],
  ['полки стеллажа открыты только к банкетке', /const outerSideX=shelfSide==='right'\?x0\+w-0\.01:x0\+0\.01/],
  ['антресоль над дверью равна ширине стеллажа', /benchDep=benD, doorDep=COLW[\s\S]*box\(doorDep,t,len/],
  ['изменение ширины перестраивает антресоль', /COLW=\(\+id\.slice\(2\)\)\/1000; syncFurnitureLayout\(\);[\s\S]*buildColumn\(\); buildBench\(\); buildBelt\(\); refreshDims\(\);/],
  ['торцевые ручки без накладной планки', /Профиль закрывает торец фасада;[\s\S]*лицевой плоскости остаётся только тонкая кромка/],
  ['потолок не включён в mono bench', /monoMode==='all'\?M\.bluePanel:M\.wood/],
  ['боковая подсветка ниш', /id="lightShelf"/],
  ['локальный Three.js', /src="\.\/vendor\/three\.min\.js"/],
  ['мобильные касания', /activeTouchPointers/],
  ['перегородки большого стеллажа чередуются лесенкой 2/3 и 1/3', /const dividerX=i%2===0\?x0\+w\*2\/3:x0\+w\/3/],
  ['верхние ячейки большого стеллажа равны', /const upperYs=evenShelfCenters\(tableShelfY\+t\/2,H-t,5,t\)/],
  ['столешница большого стеллажа на высоте 750 мм', /const tableShelfY=0\.75-t\/2/],
  ['равный шаг полок стеллажа банкетки', /const ys=evenShelfCenters\(0\.44,CH-t,5,t\)/],
  ['зум только над canvas', /cvs\.addEventListener\('wheel',[\s\S]*passive:false/],
  ['кровать отодвинута от радиатора', /const BED_X=RADIATOR_RIGHT\+BED_CLEARANCE\+HEAD_W\/2/],
  ['изголовье вплотную к стене', /const HEAD_Z=HEAD_D\/2/],
  ['габарит кровати по размерному плану', /HEAD_W=1\.51, HEAD_D=0\.12, BED_W=1\.51, BED_D=2\.00/],
  ['матрас 1400×2000', /MATTRESS_W=1\.40, MATTRESS_D=2\.00/],
  ['розетка находится выше изголовья', /const BED_OUTLET_Y=1\.35[\s\S]*xShf-0\.35, BED_OUTLET_Y/],
  ['ручки являются видимым торцевым профилем', /function makeEdgeProfile\(h,edgeX,edgeDir,y,g\)[\s\S]*edgeX\+edgeDir\*profileW\/2,y,0\.019,g/],
  ['нижние торцевые профили соответствуют референсу', /const referenceH=0\.96[\s\S]*referenceEdgeHandles\.push\(makeEdgeProfile\(referenceH,freeEdge,edgeDir,referenceY,g\)\)/],
  ['режим единой линии использует отдельные профили', /continuousEdgeHandles\.forEach\(m=>m\.visible=handleMode==='line'\)/],
];

const obsolete = /bd400|bd450|bd500|cd500|cw250|bBench|bRoom|grpRoom|smallHandles|profHandles|shortEdgeHandles|lowerEdgeHandles|upperEdgeHandles|box\(0\.012,0\.20,0\.006/;
if (obsolete.test(html)) throw new Error('Найдены устаревшие переключатели или ручки');
for (const [name, pattern] of checks) if (!pattern.test(html)) throw new Error(`Не пройдена проверка: ${name}`);

const electricPolicySource = html.match(/function electricOnShelf\(side,depth\)\{[^}]+\}/)?.[0];
if (!electricPolicySource) throw new Error('Не найдено правило размещения электрики');
const electricOnShelf = new Function(`return (${electricPolicySource})`)();
for (const [side,depth,want] of [
  ['left',0.45,false], ['left',0.60,false], ['right',0.45,false], ['right',0.60,true],
]) if (electricOnShelf(side,depth)!==want) throw new Error(`Неверное размещение электрики: ${side} ${depth*1000}`);

if (!/function syncDepthAvailability\(\)\{[\s\S]*const lock450 = shelfSide==='left';[\s\S]*b600\.disabled = lock450;[\s\S]*if\(lock450 && colDepth>0\.45\)\{[\s\S]*setDepth\(0\.45\)/.test(html))
  throw new Error('Не найдено ограничение глубины 450 при стеллаже слева');

const shelfHelperSource = html.match(/function evenShelfCenters\(bottomSurface,topSurface,count,thickness\)\{[\s\S]*?\n\}/)?.[0];
if (!shelfHelperSource) throw new Error('Не найдена функция равного распределения полок');
const evenShelfCenters = new Function(`return (${shelfHelperSource})`)();
const thickness=0.018, bottom=0.44, top=2.10-thickness;
const centers=evenShelfCenters(bottom,top,5,thickness);
const openings=[centers[0]-thickness/2-bottom];
for(let i=1;i<centers.length;i++) openings.push(centers[i]-centers[i-1]-thickness);
openings.push(top-centers.at(-1)-thickness/2);
if(Math.max(...openings)-Math.min(...openings)>1e-9) throw new Error('Просветы полок стеллажа банкетки не равны');

const tableShelfY=0.75-thickness/2;
const upperCenters=evenShelfCenters(tableShelfY+thickness/2,2.80-thickness,5,thickness);
const upperOpenings=[upperCenters[0]-thickness/2-(tableShelfY+thickness/2)];
for(let i=1;i<upperCenters.length;i++) upperOpenings.push(upperCenters[i]-upperCenters[i-1]-thickness);
upperOpenings.push(2.80-thickness-upperCenters.at(-1)-thickness/2);
if(Math.max(...upperOpenings)-Math.min(...upperOpenings)>1e-9) throw new Error('Верхние ячейки большого стеллажа не равны');

const bedClearance=Number(html.match(/RADIATOR_RIGHT=0\.11, BED_CLEARANCE=([0-9.]+)/)?.[1]);
if(!(bedClearance>=0.03)) throw new Error('Кровать пересекает радиатор или не имеет требуемого зазора');

for (const file of ['index.html','3d.html','moodboard.html','decisions.html','vendor/three.min.js','refs/wardrobe-bench-reference-1.png','refs/wardrobe-bench-reference-2.png']) await access(join(root, file));

for (const name of ['index.html','3d.html','moodboard.html','decisions.html']) {
  const source = await read(name);
  for (const match of source.matchAll(/(?:href|src)="(\.\/[^"#?]+)"/g)) {
    await access(join(root, match[1])).catch(() => { throw new Error(`${name}: отсутствует ${match[1]}`); });
  }
}

const decisions = await read('decisions.html');
for (const [name, pattern] of [
  ['решение для электрики 450', /левые кромки панели и розеток идут по одной вертикали/],
  ['решение для левого стеллажа', /При левом положении стеллажа все три элемента всегда остаются на стене/],
  ['решение для правого стеллажа 600', /Только при правом стеллаже глубиной 600 мм/],
  ['электрика правого стеллажа 600 на передней грани', /выносятся на переднюю грань стеллажа/],
  ['ограничение глубины при левом стеллаже', /глубина ограничивается 450 мм/],
  ['решение о полках только к банкетке', /верхние полки всегда открыты только к банкетке/],
  ['решение о положении стеллажа', /Стеллаж может стоять слева или справа от банкетки/],
  ['решение о глубине антресоли', /Глубина антресоли над дверью равна ширине стеллажа/],
  ['решение для ручек по референсу', /длинный профиль идёт от нижней части дверцы примерно до её середины/],
  ['решение по розетке у кровати', /на отметке 1350 мм от пола/],
]) if (!pattern.test(decisions)) throw new Error(`Не пройдена проверка журнала решений: ${name}`);

console.log(`OK – ${checks.length} регрессионных проверок и локальные ссылки`);
