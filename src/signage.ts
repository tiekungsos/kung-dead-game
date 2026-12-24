const malls: Record<string, [string, string, string, string?]> = {
  'สยามพารากอน': ['SIAM PARAGON', '#201b17', '#ffdfa0', 'Georgia'],
  'สยามเซ็นเตอร์': ['SIAM CENTER', '#191a1c', '#f7f7f4'],
  'สยามดิสคัฟเวอรี่': ['SIAM DISCOVERY', '#ecece7', '#202225'],
  'สยามสแควร์วัน': ['SIAM SQUARE ONE', '#17191a', '#fafafa'],
  'สยามสเคป': ['SIAMSCAPE', '#24252a', '#ffd396'],
  'เซ็นทรัลเวิลด์': ['centralWorld', '#fafafa', '#181818'],
  'เอ็ม บี เค เซ็นเตอร์': ['MBK CENTER', '#143c71', '#fff'],
  'ลิโด้ คอนเน็คท์': ['LIDO', '#a82b36', '#fff5d9', 'Georgia'],
  'หอศิลป์กรุงเทพ': ['bacc', '#f6f6f3', '#18191b'],
  'สยามสแควร์': ['SIAM SQUARE', '#14161c', '#fff'],
};
const shops: Record<string, string> = {
  'ยาดีเภสัช': 'PHARMACY', 'ร้านทองเจริญชัย': 'CHAROENCHAI  •  GOLD', 'ร้านตัดผมลุงชัย': 'CHAI   BARBER SHOP',
  'แว่นตาสยามใส': 'SIAMSAI   OPTICAL', 'กล้องมือสอง': 'USED CAMERAS   &   LENSES', 'ขนมปังอบใหม่': 'BAKERY   &   PASTRY',
  'นวดแผนไทย': 'TRADITIONAL THAI MASSAGE', 'คลินิกฟันดี': 'DENTAL CLINIC', 'คาเฟ่ฝนพรำ': 'FONPRAM  /  COFFEE',
  'แผ่นเสียงมือสอง': 'VINYL RECORDS', 'สตูดิโอถ่ายรูป': 'PHOTO STUDIO', 'ซ่อมมือถือด่วน': 'MOBILE SERVICE',
};
const campaigns = ['scent', 'phone', 'noodle', 'soda', 'show', 'watch', 'lips', 'fashion'];

export function paintSign(g: CanvasRenderingContext2D, W: number, H: number, text: string, bg: string, fg: string, border: boolean, ads: HTMLImageElement) {
  const w = W * 100 / H, mid = w / 2, white = '#fff', navy = '#102643';
  g.scale(H / 100, H / 100);
  const box = (color: string | CanvasGradient, x = 0, y = 0, a = w, b = 100) => {
    g.fillStyle = color; g.fillRect(x, y, a, b);
  };
  const label = (s: string, x: number, y: number, max: number, size: number, color = fg, font = 'Athiti, sans-serif', weight = 600) => {
    g.font = `${weight} ${size}px ${font}`;
    const m = g.measureText(s), k = Math.min(1, max / m.width);
    g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = color;
    g.fillText(s, -m.width / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); g.restore();
  };
  const bilingual = (th: string, en: string, start = 0, end = w) => {
    const x = (end + start) / 2, width = (end - start) * 0.9;
    label(th, x, 34, width, 46, white);
    label(en, x, 76, width, 24, white, 'Arial');
  };
  box(bg);
  if (text.startsWith('art:')) {
    const [kind, title, sub] = text.slice(4).split('|'), i = campaigns.indexOf(kind), wide = w > 125;
    const a = wide ? Math.max(75, w * 0.57) : w, b = wide ? 100 : Math.max(75, w * 4 / 3);
    const tile = ads.naturalWidth / 4, scale = Math.max(a / tile, b / (ads.naturalHeight / 2));
    box('#100f15');
    if (tile && i >= 0) {
      const sw = a / scale, sh = b / scale;
      g.drawImage(ads, (i % 4 + 0.5) * tile - sw / 2, (Math.floor(i / 4) + 0.5) * ads.naturalHeight / 2 - sh / 2, sw, sh, w - a, (100 - b) * 0.3, a, b);
    }
    const wash = wide ? g.createLinearGradient(w - a, 0, w - a * 0.6, 0) : g.createLinearGradient(0, 92, 0, 48);
    wash.addColorStop(0, '#100f15'); wash.addColorStop(1, '#100f1500'); box(wash);
    const x = wide ? w * 0.26 : mid, span = wide ? w * 0.43 : w * 0.88;
    label(title, x, wide ? 42 : 76, span, wide ? 33 : 15, white, kind === 'fashion' ? 'Georgia' : 'Athiti');
    label(sub, x, wide ? 69 : 91, span, wide ? 15 : 7, '#f5dfbf');
    return;
  }
  const mall = malls[text];
  if (mall) {
    const [name, base, ink, font] = mall;
    box(base);
    g.shadowColor = '#0006'; g.shadowOffsetY = H * 0.022;
    label(name, mid, 40, w * 0.88, name === 'bacc' ? 64 : 50, ink, font || 'Arial', font ? 400 : 700);
    g.shadowOffsetY = 0;
    label(name === 'LIDO' ? 'CONNECT' : text, mid, 79, w * 0.84, 21, ink);
  } else if (text.includes('Siam Station') || text === 'สยาม\nSiam' || text === 'รถไฟฟ้า สยาม') {
    box(navy); box('#8cc644', 0, 0, w, 5); box('#009889', 0, 95, w, 5);
    g.fillStyle = white; g.beginPath(); g.arc(54, 50, 36, 0, Math.PI * 2); g.fill();
    label('CEN', 54, 50, 58, 25, navy, 'Arial');
    bilingual(text.includes('Station') ? 'สถานีสยาม' : 'สยาม', text.includes('Station') ? 'Siam Station' : 'Siam', 90, w - 8);
  } else if (/^[1-4]\|/.test(text)) {
    const [n, th, en] = text.split('|'), color = Number(n) <= 2 ? '#86bf39' : '#008475';
    box(navy); box(color, 0, 0, 80); box(color, 80, 95, w - 80, 5);
    label(n, 40, 50, 65, 86, Number(n) <= 2 ? navy : white, 'Arial'); bilingual(th, en, 80);
  } else if (text.startsWith('ชานชาลา')) {
    box(navy); bilingual('ชานชาลา', 'Platforms', 0, w * 0.48);
    text.match(/\d/g)?.forEach((n, i) => {
      const x = w * 0.48 + i * 79; box(i ? '#008475' : '#86bf39', x, 14, 72, 72);
      label(n, x + 36, 50, 60, 62, i ? white : navy, 'Arial');
    });
    label('↑', w - 40, 50, 70, 86, white, 'Arial');
  } else if (text.startsWith('ทางออก') || text === 'ทางเข้า ชั้น M') {
    const down = text.includes('↓'), entry = text.includes('เข้า'), soi = text.includes('ซอย');
    box('#006a50'); box(white, 8, 8, 84, 84);
    label(down ? '↓' : entry ? 'M' : '→', 50, 50, 68, 82, '#006a50', 'Arial');
    bilingual(text.replace(/[↓→]/g, '').trim(), down ? 'Exit   /   Ticket Hall' : entry ? 'Entrance' : soi ? 'Exit   /   Siam Square Soi 2–6' : 'Exit', 92);
  } else if (text.startsWith('← สยาม')) {
    box(navy); bilingual('←   สยามเซ็นเตอร์', 'Siam Center', 0, mid); box('#ffffff88', mid, 14, 1, 72);
    bilingual('สยามพารากอน   →', 'Siam Paragon', mid);
  } else if (text === 'ลดทั้งห้าง 70%') {
    box('#b41226');
    label('SALE', mid, 20, w * 0.75, 22, white, 'Arial');
    label('70%', mid, 51, w * 0.9, 51, '#ffebae', 'Arial');
    label('ลดทั้งห้าง', mid, 84, w * 0.85, 19, white);
  } else if (text.startsWith('สยามสแควร์ ซอย')) {
    box('#143a78'); box('#fff', w - 95, 6, 89, 88);
    label('5', w - 50, 50, 70, 84, navy, 'Arial');
    bilingual('สยามสแควร์', 'Siam Square Soi', 0, w - 95);
  } else if (w < 90 && text.length > 2) {
    const parts = text.split(/\s+/);
    box(fg, w * 0.14, 10, w * 0.72, 1);
    box(fg, w * 0.14, 89, w * 0.72, 1);
    if (parts.length === 1) {
      g.save(); g.translate(mid, 50); g.rotate(Math.PI / 2);
      label(text, 0, 0, 72, w * 0.66); g.restore();
    } else {
      parts.forEach((s, j) => label(s, mid, 18 + 64 * (j + 0.5) / parts.length, w * 0.9, 28));
    }
  } else if (shops[text] && w > 140) {
    const rx = text === 'ยาดีเภสัช';
    if (rx) { box(white, 16, 41, 60, 18); box(white, 37, 20, 18, 60); }
    const x = rx ? mid + 38 : mid;
    label(text, x, 36, w * 0.9 - (rx ? 76 : 0), 53);
    label(shops[text], x, 80, w * 0.77 - (rx ? 76 : 0), 17, fg, 'Arial');
  } else {
    const lines = text.split('\n');
    if (border) {
      g.strokeStyle = fg; g.lineWidth = 1.8; g.strokeRect(5, 5, w - 10, 90);
    }
    lines.forEach((s, i) => label(s, mid, (i + 0.5) * 100 / lines.length, w * 0.9, 73 / lines.length, fg, text === 'SIAM PARAGON' ? 'Georgia' : 'Athiti, sans-serif'));
  }
  const film = g.createLinearGradient(0, 0, 0, 100);
  film.addColorStop(0, '#0006'); film.addColorStop(0.055, '#ffffff21'); film.addColorStop(0.5, '#ffffff00'); film.addColorStop(0.95, '#0001'); film.addColorStop(1, '#0008');
  box(film);
}
