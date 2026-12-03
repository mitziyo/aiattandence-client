import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
// Original, procedurally authored artwork. No real people, stock photos, or biometric data.
const palettes = [
  ['#244d58', '#c99772', '#352c27'],
  ['#d4c3a4', '#d5a487', '#34292b'],
  ['#557b6d', '#ad795d', '#292925'],
  ['#74758e', '#dbb093', '#4a3329'],
  ['#b48264', '#b98362', '#252b30'],
  ['#58718b', '#e1b295', '#3d2b26'],
];
function student(x, y, i) {
  const [shirt, skin, hair] = palettes[i];
  return `<g transform="translate(${x} ${y})"><rect x="-87" y="67" width="174" height="132" rx="30" fill="#263b3f" opacity=".35"/><path d="M-75 88 Q-71 43 -33 39 L33 39 Q72 43 76 88 L91 153 L-88 153Z" fill="${shirt}"/><path d="M-20 26H20V59Q0 75 -20 59Z" fill="${skin}"/><ellipse cy="-6" rx="44" ry="53" fill="${skin}"/><path d="M-45 -7Q-54 -67 -5 -66Q49 -68 47 -8L35 -25Q12 -23 -7 -42Q-19 -22 -42 -19Z" fill="${hair}"/><path d="M-42 -11L-39 13M41 -13L39 13" stroke="${hair}" stroke-width="8" stroke-linecap="round"/><path d="M-22 -3h7m25 0h7" stroke="#40372e" stroke-width="3" stroke-linecap="round"/><path d="M-7 25Q1 30 9 24" fill="none" stroke="#9d6c59" stroke-width="2"/><path d="M-65 93L-103 147L-35 154M65 94L100 144L35 153" fill="none" stroke="${shirt}" stroke-width="33" stroke-linecap="round"/><path d="M-36 151H-10M36 151H12" stroke="${skin}" stroke-width="16" stroke-linecap="round"/><path d="M-18 75V145" stroke="#fff" stroke-width="2" opacity=".13"/></g>`;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><defs><linearGradient id="wall" x2="0" y2="1"><stop stop-color="#c6d7d1"/><stop offset="1" stop-color="#e8e8d9"/></linearGradient><linearGradient id="glass" x2="0" y2="1"><stop stop-color="#b7dbe0"/><stop offset="1" stop-color="#e4f1df"/></linearGradient><linearGradient id="floor" x2="0" y2="1"><stop stop-color="#a6b2a7"/><stop offset="1" stop-color="#6d8583"/></linearGradient></defs><rect width="1280" height="720" fill="url(#wall)"/><rect y="365" width="1280" height="355" fill="url(#floor)"/><path d="M0 365H1280" stroke="#b3bdb0" stroke-width="9"/><rect x="48" y="49" width="532" height="230" rx="4" fill="#59776b" stroke="#c0ad8c" stroke-width="12"/><rect x="66" y="66" width="496" height="196" fill="#335c52"/><text x="94" y="105" font-family="sans-serif" font-size="18" fill="#e5eee1" opacity=".8">COMPUTER VISION LAB</text><path d="M94 121H346M94 159H202M94 181H250M94 204H179" stroke="#b6cec0" stroke-width="3" opacity=".48"/><rect x="373" y="133" width="56" height="56" fill="none" stroke="#b2d2b9" stroke-width="2"/><circle cx="401" cy="161" r="15" fill="none" stroke="#b2d2b9" stroke-width="2"/><path d="M439 161H465M457 153L465 161L457 169" fill="none" stroke="#b2d2b9" stroke-width="2"/><rect x="478" y="141" width="53" height="40" fill="none" stroke="#b2d2b9" stroke-width="2"/><rect x="695" y="27" width="541" height="305" fill="#f2f0df"/><rect x="707" y="39" width="517" height="281" fill="url(#glass)"/><path d="M710 205Q770 139 815 197Q871 122 926 187Q999 102 1065 171Q1160 91 1224 174V320H710Z" fill="#9eb9a1" opacity=".6"/><path d="M710 264Q811 195 896 263Q1003 172 1094 247Q1176 193 1224 242V320H710Z" fill="#8ba996" opacity=".5"/><path d="M875 33V325M1055 33V325M700 175H1230" stroke="#f4f2df" stroke-width="12"/><path d="M723 40L966 319M908 40L1151 319" stroke="#ffffff" stroke-width="50" opacity=".14"/><rect x="679" y="325" width="570" height="13" fill="#a7b4a5"/><rect x="609" y="93" width="42" height="82" fill="#eae3cf" transform="rotate(3 609 93)"/><path d="M620 111H642M620 124H637M620 137H643M620 151H636" stroke="#a9b4a3" stroke-width="3"/><rect x="32" y="294" width="94" height="129" fill="#a69f87"/><rect x="41" y="305" width="76" height="46" fill="#717d70"/><path d="M49 308v40m10-37v37m12-42v42m14-35v35m16-41v41" stroke="#c5c7ac" stroke-width="7"/><rect x="41" y="363" width="76" height="47" fill="#7e8878"/><rect x="53" y="371" width="52" height="30" rx="3" fill="#c8c4a7"/>${[0, 1, 2].map((i) => student(227 + i * 397, 277, i)).join('')}<path d="M70 431H1223L1262 480H30Z" fill="#bdad8d"/><path d="M30 480H1262V494H30Z" fill="#8f8871"/><path d="M116 494V602M1168 494V602" stroke="#536965" stroke-width="13"/><g fill="#e8e9d9"><path d="M122 451L209 443L248 472L151 477Z"/><path d="M533 448L617 443L649 471L558 477Z"/><path d="M928 446L1010 441L1049 472L953 476Z"/></g>${[3, 4, 5].map((n, i) => student(227 + i * 397, 479, n)).join('')}<path d="M52 634H1233L1280 696H0Z" fill="#c9b999"/><path d="M0 696H1280V720H0Z" fill="#a49a80"/><g fill="#eeecdf"><path d="M105 658L222 648L274 690L148 695Z"/><path d="M511 657L630 647L679 689L556 694Z"/><path d="M916 658L1035 647L1084 689L961 694Z"/></g><path d="M136 669l65-7m-52 17l65-7m328-2l65-7m-52 17l65-7m340-3l65-7" stroke="#c0c8c0" stroke-width="2"/><rect x="362" y="618" width="24" height="64" rx="7" fill="#81a7a2"/><rect x="367" y="611" width="14" height="10" rx="3" fill="#557d79"/><rect x="1116" y="627" width="25" height="52" rx="5" fill="#bbc8a7"/><rect x="1121" y="620" width="15" height="9" rx="3" fill="#7d927c"/><rect width="1280" height="720" fill="#c6e3d9" opacity=".04"/></svg>`;
await mkdir('public', { recursive: true });
await writeFile('public/classroom-poster.svg', svg);
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge',
  headless: true,
});
const page = await browser.newPage();
const result = await page.evaluate(async (source) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const context = canvas.getContext('2d');
  const img = new Image();
  img.src = 'data:image/svg+xml;base64,' + btoa(source);
  await img.decode();
  const stream = canvas.captureStream(24);
  const recorder = new MediaRecorder(stream, {
    mimeType: 'video/webm;codecs=vp9',
    videoBitsPerSecond: 1200000,
  });
  const chunks = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const finished = new Promise((resolve) => (recorder.onstop = resolve));
  recorder.start();
  const start = performance.now();
  await new Promise((resolve) => {
    function frame() {
      const elapsed = performance.now() - start;
      context.drawImage(img, 0, 0);
      context.fillStyle = 'rgba(232,249,229,' + (0.012 + Math.sin(elapsed / 2000) * 0.01) + ')';
      context.fillRect(0, 0, 1280, 720);
      context.fillStyle = 'rgba(255,255,255,.18)';
      for (let i = 0; i < 8; i++) {
        context.beginPath();
        context.arc(
          730 + i * 67 + Math.sin(elapsed / 3000 + i) * 8,
          70 + ((i * 31 + elapsed / 130) % 250),
          1.5,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
      if (elapsed >= 20000) {
        resolve();
        return;
      }
      requestAnimationFrame(frame);
    }
    frame();
  });
  recorder.stop();
  await finished;
  const blob = new Blob(chunks, { type: 'video/webm' });
  return Array.from(new Uint8Array(await blob.arrayBuffer()));
}, svg);
await writeFile(path.join('public', 'demo-classroom.webm'), Buffer.from(result));
await browser.close();
console.log('Created original 20-second synthetic classroom video and SVG poster.');
