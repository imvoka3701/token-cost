// Pure Vector Japanese Anime / Wibu SD Chibi SVG Engine (v2 — Studio Nendoroid Craft)
// Zero dependencies, works identically in Browser (live SVG & custom builder) and Node (build-time rasterization).
// Authentic Japanese SD/Nendoroid proportions, clipped jewel anime eyes, silky curved bangs,
// hand-tracked props, left-balanced tails, 6 distinct Japanese anime head styles, 5 outfits, and 12 lively poses.

export const ANIME_POSES = [
  'idle', 'walk1', 'walk2', 'typing', 'peek',
  'thinking', 'working', 'happy', 'alert', 'sleep',
  'butt', 'shy'
];

export const ANIME_BUILTIN_SPECS = {
  'anime-yuki': {
    id: 'anime-yuki',
    nameVi: 'Yuki Cyber',
    nameEn: 'Yuki Cyber',
    titleVi: 'Idol Twintail · Anime SVG',
    titleEn: 'Cyber Twintail · Anime SVG',
    taglineVi: 'Idol Anime tóc hai bím cyan đội tai nghe cyber (Vector SVG thuần), canh chuẩn cache hit và token.',
    taglineEn: 'Pure Vector SVG neon twintail cyber idol guarding cache hit rate and session spend.',
    headStyle: 'twintail',
    outfitStyle: 'sailor',
    eyeStyle: 'idol',
    mouthStyle: 'cat',
    gearProp: 'holo-kb',
    skinTone: '#FFE9DC',
    hairColor: '#22D3EE',
    hairTipColor: '#EC4899',
    suitColor: '#1E293B',
    eyeColor: '#06B6D4',
    accentColor: '#22D3EE',
    chipBg: '#CFFAFE',
    catchphraseVi: 'Mạch cache xanh lè! Yuki canh quota cực nét!',
    catchphraseEn: 'Cache stream glowing cyan! Yuki has your quota locked!'
  },
  'anime-ren': {
    id: 'anime-ren',
    nameVi: 'Ren Kitsune',
    nameEn: 'Ren Kitsune',
    titleVi: 'Hồ Ly Đền Thờ · Anime SVG',
    titleEn: 'Shrine Kitsune · Anime SVG',
    taglineVi: 'Hồ ly tóc bạc mặt nạ đền thờ mặc Haori đỏ đen (Vector SVG thuần), vung kiếm cắt sạch prompt thừa.',
    taglineEn: 'Pure Vector SVG silver-haired shrine kitsune samurai slicing bloated prompts and guarding quota.',
    headStyle: 'kitsune',
    outfitStyle: 'haori',
    eyeStyle: 'sharp',
    mouthStyle: 'smirk',
    gearProp: 'katana',
    skinTone: '#FFF0E6',
    hairColor: '#F1F5F9',
    hairTipColor: '#F43F5E',
    suitColor: '#B91C1C',
    eyeColor: '#F59E0B',
    accentColor: '#F43F5E',
    chipBg: '#FFE4E6',
    catchphraseVi: 'Một đường kiếm cắt sạch token thừa cho huynh đài!',
    catchphraseEn: 'One clean slash to trim every wasted token!'
  }
};

export const AVATAR_PRESETS = [
  {
    id: 'yuki-idol',
    nameVi: 'Yuki Idol',
    nameEn: 'Yuki Idol',
    tagVi: 'Twintail',
    tagEn: 'Twintail',
    archetype: 'yuki',
    headStyle: 'twintail',
    outfitStyle: 'sailor',
    eyeStyle: 'idol',
    mouthStyle: 'cat',
    gearProp: 'holo-kb',
    skinTone: '#FFE9DC',
    hairColor: '#22D3EE',
    hairTipColor: '#EC4899',
    suitColor: '#1E293B',
    eyeColor: '#06B6D4'
  },
  {
    id: 'ren-kitsune',
    nameVi: 'Ren Hồ Ly',
    nameEn: 'Ren Kitsune',
    tagVi: 'Shrine',
    tagEn: 'Shrine',
    archetype: 'kitsune',
    headStyle: 'kitsune',
    outfitStyle: 'haori',
    eyeStyle: 'sharp',
    mouthStyle: 'smirk',
    gearProp: 'katana',
    skinTone: '#FFF0E6',
    hairColor: '#F1F5F9',
    hairTipColor: '#F43F5E',
    suitColor: '#B91C1C',
    eyeColor: '#F59E0B'
  },
  {
    id: 'mimi-neko',
    nameVi: 'Mimi Neko',
    nameEn: 'Mimi Neko',
    tagVi: 'Gen Z',
    tagEn: 'Gen Z',
    archetype: 'neko',
    headStyle: 'neko',
    outfitStyle: 'hoodie',
    eyeStyle: 'cat',
    mouthStyle: 'cat',
    gearProp: 'boba',
    skinTone: '#FFE7D8',
    hairColor: '#F472B6',
    hairTipColor: '#A855F7',
    suitColor: '#4C1D95',
    eyeColor: '#EC4899'
  },
  {
    id: 'kuro-shonen',
    nameVi: 'Kuro Shonen',
    nameEn: 'Kuro Shonen',
    tagVi: 'Shonen',
    tagEn: 'Shonen',
    archetype: 'coder',
    headStyle: 'spiky',
    outfitStyle: 'hoodie',
    eyeStyle: 'sharp',
    mouthStyle: 'grin',
    gearProp: 'katana',
    skinTone: '#FCE2CE',
    hairColor: '#334155',
    hairTipColor: '#38BDF8',
    suitColor: '#1E293B',
    eyeColor: '#38BDF8'
  },
  {
    id: 'hana-hime',
    nameVi: 'Hana Hime',
    nameEn: 'Hana Hime',
    tagVi: 'Maid',
    tagEn: 'Maid',
    archetype: 'neko',
    headStyle: 'hime',
    outfitStyle: 'maid',
    eyeStyle: 'gentle',
    mouthStyle: 'smile',
    gearProp: 'boba',
    skinTone: '#FFF0E6',
    hairColor: '#7C3AED',
    hairTipColor: '#F472B6',
    suitColor: '#3B0764',
    eyeColor: '#EC4899'
  },
  {
    id: 'aegis-pilot',
    nameVi: 'Zero Mecha',
    nameEn: 'Zero Mecha',
    tagVi: 'Pilot',
    tagEn: 'Pilot',
    archetype: 'mecha',
    headStyle: 'mecha',
    outfitStyle: 'mecha',
    eyeStyle: 'cyber',
    mouthStyle: 'smirk',
    gearProp: 'foxfire',
    skinTone: '#FFE4D0',
    hairColor: '#E2E8F0',
    hairTipColor: '#38BDF8',
    suitColor: '#2563EB',
    eyeColor: '#22D3EE'
  }
];

export const AVATAR_ARCHETYPES = [
  { id: 'yuki', nameVi: 'Idol Anime', nameEn: 'Anime Idol', defaultHead: 'twintail', defaultOutfit: 'sailor' },
  { id: 'kitsune', nameVi: 'Hồ Ly Đền', nameEn: 'Shrine Kitsune', defaultHead: 'kitsune', defaultOutfit: 'haori' },
  { id: 'neko', nameVi: 'Neko Gen Z', nameEn: 'Gen Z Neko', defaultHead: 'neko', defaultOutfit: 'hoodie' },
  { id: 'mecha', nameVi: 'Cơ Giáp Pilot', nameEn: 'Mecha Pilot', defaultHead: 'mecha', defaultOutfit: 'mecha' }
];

export const AVATAR_HEAD_STYLES = [
  { id: 'twintail', nameVi: 'Hai Bím Idol', nameEn: 'Idol Twintails' },
  { id: 'kitsune', nameVi: 'Tai Hồ Ly', nameEn: 'Kitsune Mask' },
  { id: 'neko', nameVi: 'Tai Mèo Cyber', nameEn: 'Cyber Neko' },
  { id: 'spiky', nameVi: 'Tóc Shonen', nameEn: 'Shonen Spiky' },
  { id: 'hime', nameVi: 'Tóc Hime Maid', nameEn: 'Hime Maid' },
  { id: 'mecha', nameVi: 'Giáp V-Fin', nameEn: 'Mecha V-Fin' }
];

export const AVATAR_OUTFITS = [
  { id: 'sailor', nameVi: 'Sailor Tech', nameEn: 'Tech Sailor' },
  { id: 'haori', nameVi: 'Áo Haori', nameEn: 'Shrine Haori' },
  { id: 'hoodie', nameVi: 'Hoodie Gen Z', nameEn: 'Street Hoodie' },
  { id: 'maid', nameVi: 'Cyber Maid', nameEn: 'Cyber Maid' },
  { id: 'mecha', nameVi: 'Giáp Plugsuit', nameEn: 'Mecha Plugsuit' }
];

export const AVATAR_EYE_STYLES = [
  { id: 'idol', nameVi: 'Mắt Sao Idol', nameEn: 'Starry Idol' },
  { id: 'sharp', nameVi: 'Mắt Sắc Ngầu', nameEn: 'Sharp Shonen' },
  { id: 'cat', nameVi: 'Mắt Mèo Wibu', nameEn: 'Playful Cat' },
  { id: 'gentle', nameVi: 'Mắt Dịu Dàng', nameEn: 'Gentle Shoujo' },
  { id: 'cyber', nameVi: 'Kính Visor', nameEn: 'Cyber Visor' }
];

export const AVATAR_MOUTH_STYLES = [
  { id: 'cat', nameVi: 'Miệng Mèo :3', nameEn: 'Cat :3' },
  { id: 'smile', nameVi: 'Cười Tươi', nameEn: 'Warm Smile' },
  { id: 'grin', nameVi: 'Răng Nanh', nameEn: 'Cute Fang' },
  { id: 'smirk', nameVi: 'Nhếch Mép', nameEn: 'Cool Smirk' },
  { id: 'o', nameVi: 'Ngạc Nhiên', nameEn: 'Cute O' }
];

export const AVATAR_GEAR_PROPS = [
  { id: 'katana', nameVi: 'Kiếm Katana', nameEn: 'Spirit Katana' },
  { id: 'holo-kb', nameVi: 'Phím Holo', nameEn: 'Holo Deck' },
  { id: 'boba', nameVi: 'Trà Sữa', nameEn: 'Boba Milk Tea' },
  { id: 'foxfire', nameVi: 'Hồ Ly Hỏa', nameEn: 'Spirit Flame' },
  { id: 'none', nameVi: 'Tay Không', nameEn: 'No Prop' }
];

export const AVATAR_COLOR_PRESETS = [
  { nameVi: 'Miku Neon', hairColor: '#22D3EE', hairTipColor: '#EC4899', suitColor: '#1E293B', eyeColor: '#06B6D4', skinTone: '#FFE9DC' },
  { nameVi: 'Kitsune Đỏ', hairColor: '#F1F5F9', hairTipColor: '#F43F5E', suitColor: '#B91C1C', eyeColor: '#F59E0B', skinTone: '#FFF0E6' },
  { nameVi: 'Sakura Hime', hairColor: '#F472B6', hairTipColor: '#FB7185', suitColor: '#3B0764', eyeColor: '#EC4899', skinTone: '#FFF0E6' },
  { nameVi: 'Gojo Trắng', hairColor: '#E2E8F0', hairTipColor: '#60A5FA', suitColor: '#1E293B', eyeColor: '#38BDF8', skinTone: '#FFE9DC' },
  { nameVi: 'Matcha Vibe', hairColor: '#34D399', hairTipColor: '#10B981', suitColor: '#064E3B', eyeColor: '#FBBF24', skinTone: '#FFE7D8' },
  { nameVi: 'Crimson Dark', hairColor: '#334155', hairTipColor: '#EF4444', suitColor: '#7F1D1D', eyeColor: '#FB7185', skinTone: '#FCE2CE' }
];

export const SKIN_SWATCHES = ['#FFF2EA', '#FFE9DC', '#FCE0CA', '#F2C6A6', '#D9A077'];
export const HAIR_SWATCHES = ['#22D3EE', '#F1F5F9', '#F472B6', '#334155', '#7C3AED', '#F59E0B', '#EF4444', '#34D399'];
export const SUIT_SWATCHES = ['#1E293B', '#B91C1C', '#4C1D95', '#0F172A', '#2563EB', '#065F46', '#BE185D', '#F8FAFC'];
export const EYE_SWATCHES = ['#06B6D4', '#F59E0B', '#EC4899', '#38BDF8', '#A855F7', '#EF4444', '#10B981', '#FDE047'];

export const GENZ_VIBE_CHIPS = [
  { id: 'vibe-kitsune', labelVi: 'Hồ Ly Đền Thờ', labelEn: 'Shrine Kitsune', promptVi: 'hồ ly tóc trắng mắt vàng áo haori đỏ cầm kiếm katana' },
  { id: 'vibe-miku', labelVi: 'Idol Twintail', labelEn: 'Neon Twintail', promptVi: 'idol tóc hai bím xanh cyan mặc sailor cầm phím holo' },
  { id: 'vibe-boba', labelVi: 'Neko Trà Sữa', labelEn: 'Boba Neko', promptVi: 'mèo hồng gen z mặc hoodie tím miệng :3 cầm trà sữa' },
  { id: 'vibe-gojo', labelVi: 'Shonen Tóc Trắng', labelEn: 'White-Hair Shonen', promptVi: 'shonen tóc gai trắng mắt xanh băng áo đen cầm hồ ly hỏa' },
  { id: 'vibe-maid', labelVi: 'Hime Cyber Maid', labelEn: 'Cyber Hime Maid', promptVi: 'tóc hime tím mặc cyber maid mắt dịu cầm trà sữa' },
  { id: 'vibe-mecha', labelVi: 'Mecha Neon', labelEn: 'Mecha Pilot', promptVi: 'giáp mecha v-fin kính visor xanh cầm kiếm katana' }
];

function clamp255(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex) {
  const s = String(hex || '#38BDF8').replace('#', '');
  const full = s.length === 3 ? s.split('').map((c) => c + c).join('') : s.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function shadeHex(hex, delta) {
  const { r, g, b } = hexToRgb(hex);
  const toH = (v) => clamp255(v).toString(16).padStart(2, '0');
  return `#${toH(r + delta)}${toH(g + delta)}${toH(b + delta)}`;
}

function mixHex(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = Math.max(0, Math.min(1, t));
  const toH = (v) => clamp255(v).toString(16).padStart(2, '0');
  return `#${toH(a.r + (b.r - a.r) * k)}${toH(a.g + (b.g - a.g) * k)}${toH(a.b + (b.b - a.b) * k)}`;
}

function normalizeSpec(raw = {}) {
  const headLegacyMap = { bob: 'neko', hood: 'hime' };
  const outfitLegacyMap = { jacket: 'sailor', onesie: 'maid' };
  const eyeLegacyMap = { spark: 'idol', visor: 'cyber', happy: 'gentle' };
  const mouthLegacyMap = { calm: 'o' };
  const propLegacyMap = { core: 'foxfire', coffee: 'boba' };

  const headStyle = headLegacyMap[raw.headStyle] || (AVATAR_HEAD_STYLES.some((x) => x.id === raw.headStyle) ? raw.headStyle : 'twintail');
  const outfitStyle = outfitLegacyMap[raw.outfitStyle] || (AVATAR_OUTFITS.some((x) => x.id === raw.outfitStyle) ? raw.outfitStyle : 'sailor');
  const eyeStyle = eyeLegacyMap[raw.eyeStyle] || (AVATAR_EYE_STYLES.some((x) => x.id === raw.eyeStyle) ? raw.eyeStyle : 'idol');
  const mouthStyle = mouthLegacyMap[raw.mouthStyle] || (AVATAR_MOUTH_STYLES.some((x) => x.id === raw.mouthStyle) ? raw.mouthStyle : 'cat');
  const gearProp = propLegacyMap[raw.gearProp] || (AVATAR_GEAR_PROPS.some((x) => x.id === raw.gearProp) ? raw.gearProp : 'holo-kb');

  const hairColor = /^#[0-9a-fA-F]{6}$/.test(raw.hairColor || '') ? raw.hairColor : '#22D3EE';
  const suitColor = /^#[0-9a-fA-F]{6}$/.test(raw.suitColor || '') ? raw.suitColor : '#1E293B';
  const eyeColor = /^#[0-9a-fA-F]{6}$/.test(raw.eyeColor || '') ? raw.eyeColor : '#06B6D4';
  const skinTone = /^#[0-9a-fA-F]{6}$/.test(raw.skinTone || '') ? raw.skinTone : '#FFE9DC';
  const hairTipColor = /^#[0-9a-fA-F]{6}$/.test(raw.hairTipColor || '')
    ? raw.hairTipColor
    : mixHex(hairColor, eyeColor, 0.45);

  return {
    headStyle,
    outfitStyle,
    eyeStyle,
    mouthStyle,
    gearProp,
    skinTone,
    hairColor,
    hairTipColor,
    suitColor,
    eyeColor
  };
}

export function parseGenZVibeToSpec(rawInput) {
  const text = String(rawInput || '').trim();
  const low = text.toLowerCase().normalize('NFC');
  const spec = {
    headStyle: 'twintail',
    outfitStyle: 'sailor',
    eyeStyle: 'idol',
    mouthStyle: 'cat',
    gearProp: 'holo-kb',
    skinTone: '#FFE9DC',
    hairColor: '#22D3EE',
    hairTipColor: '#EC4899',
    suitColor: '#1E293B',
    eyeColor: '#06B6D4'
  };

  let name = 'Yuki GenZ';
  let catchphrase = 'Bật vibe anime, chốt gọn từng dòng code!';

  if (/(hồ ly|ho ly|kitsune|cáo|cao|đền|den|shrine|samurai|ronin|yokai)/i.test(low)) {
    spec.headStyle = 'kitsune';
    spec.outfitStyle = 'haori';
    spec.eyeStyle = 'sharp';
    spec.mouthStyle = 'smirk';
    spec.gearProp = 'katana';
    spec.hairColor = '#F1F5F9';
    spec.hairTipColor = '#F43F5E';
    spec.suitColor = '#B91C1C';
    spec.eyeColor = '#F59E0B';
    name = 'Ren Kitsune';
    catchphrase = 'Hồ ly xuất trận, cắt sạch prompt thừa!';
  } else if (/(mèo|meo|neko|cat|gen z|genz|cute|dễ thương|de thuong)/i.test(low)) {
    spec.headStyle = 'neko';
    spec.outfitStyle = 'hoodie';
    spec.eyeStyle = 'cat';
    spec.mouthStyle = 'cat';
    spec.gearProp = 'boba';
    spec.hairColor = '#F472B6';
    spec.hairTipColor = '#A855F7';
    spec.suitColor = '#4C1D95';
    spec.eyeColor = '#EC4899';
    name = 'Mimi Neko';
    catchphrase = 'Hút trà sữa, soi cache cực chill!';
  } else if (/(mecha|robot|giáp|giap|gundam|pilot|eva|cyberpunk)/i.test(low)) {
    spec.headStyle = 'mecha';
    spec.outfitStyle = 'mecha';
    spec.eyeStyle = 'cyber';
    spec.mouthStyle = 'smirk';
    spec.gearProp = 'holo-kb';
    spec.hairColor = '#E2E8F0';
    spec.hairTipColor = '#38BDF8';
    spec.suitColor = '#2563EB';
    spec.eyeColor = '#22D3EE';
    name = 'Zero Mecha';
    catchphrase = 'Hệ thống giáp sẵn sàng, tối ưu 98% cache!';
  } else if (/(hime|maid|lolita|công chúa|cong chua|nơ|no|pastel|shoujo)/i.test(low)) {
    spec.headStyle = 'hime';
    spec.outfitStyle = 'maid';
    spec.eyeStyle = 'gentle';
    spec.mouthStyle = 'smile';
    spec.gearProp = 'boba';
    spec.hairColor = '#7C3AED';
    spec.hairTipColor = '#F472B6';
    spec.suitColor = '#3B0764';
    spec.eyeColor = '#EC4899';
    name = 'Hana Hime';
    catchphrase = 'Chủ nhân ơi, quota 5h vẫn còn dư lắm nè!';
  } else if (/(shonen|gojo|ninja|sát thủ|sat thu|ngầu|ngau|dark|cool|naruto|luffy|gai)/i.test(low)) {
    spec.headStyle = 'spiky';
    spec.outfitStyle = 'hoodie';
    spec.eyeStyle = 'sharp';
    spec.mouthStyle = 'grin';
    spec.gearProp = 'katana';
    spec.hairColor = '#334155';
    spec.hairTipColor = '#38BDF8';
    spec.suitColor = '#1E293B';
    spec.eyeColor = '#38BDF8';
    name = 'Kuro Shonen';
    catchphrase = 'Bật lãnh địa vô cực — code một phát ăn ngay!';
  } else if (/(miku|idol|twintail|hai bím|hai bim|vtuber|waifu)/i.test(low)) {
    spec.headStyle = 'twintail';
    spec.outfitStyle = 'sailor';
    spec.eyeStyle = 'idol';
    spec.mouthStyle = 'cat';
    spec.gearProp = 'holo-kb';
    spec.hairColor = '#22D3EE';
    spec.hairTipColor = '#EC4899';
    spec.suitColor = '#1E293B';
    spec.eyeColor = '#06B6D4';
    name = 'Yuki Idol';
    catchphrase = 'Idol trực chiến! Canh sát từng đồng token!';
  }

  if (/(haori|kimono|yukata|samurai)/i.test(low)) spec.outfitStyle = 'haori';
  else if (/(maid|váy|vay|lolita)/i.test(low)) spec.outfitStyle = 'maid';
  else if (/(sailor|học sinh|hoc sinh|đồng phục|dong phuc)/i.test(low)) spec.outfitStyle = 'sailor';
  else if (/(hoodie|street|áo khoác|ao khoac)/i.test(low)) spec.outfitStyle = 'hoodie';
  else if (/(plugsuit|giáp|giap|mecha)/i.test(low)) spec.outfitStyle = 'mecha';

  if (/(kiếm|kiem|katana|đao|dao|sword)/i.test(low)) spec.gearProp = 'katana';
  else if (/(trà sữa|tra sua|boba|milk tea|matcha|cafe|cà phê)/i.test(low)) spec.gearProp = 'boba';
  else if (/(phím|phim|keyboard|holo|code|laptop)/i.test(low)) spec.gearProp = 'holo-kb';
  else if (/(lửa|lua|hỏa|hoa|flame|phép|phep|magic|orb)/i.test(low)) spec.gearProp = 'foxfire';
  else if (/(tay không|tay khong|no prop|không cầm)/i.test(low)) spec.gearProp = 'none';

  if (/(visor|kính|kinh|cyber)/i.test(low)) spec.eyeStyle = 'cyber';
  if (/(:3|mèo|meo)/i.test(low)) spec.mouthStyle = 'cat';
  else if (/(nanh|fang|cười toe|cuoi toe)/i.test(low)) spec.mouthStyle = 'grin';

  const colorRules = [
    { re: /(tóc trắng|toc trang|tóc bạc|toc bac|white hair|silver hair|gojo)/i, target: 'hair', val: '#F1F5F9', tip: '#60A5FA' },
    { re: /(tóc hồng|toc hong|pink hair|sakura)/i, target: 'hair', val: '#F472B6', tip: '#FB7185' },
    { re: /(tóc xanh lá|toc xanh la|matcha|green hair)/i, target: 'hair', val: '#34D399', tip: '#10B981' },
    { re: /(tóc xanh|toc xanh|cyan|miku|blue hair)/i, target: 'hair', val: '#22D3EE', tip: '#3B82F6' },
    { re: /(tóc tím|toc tim|purple hair|violet)/i, target: 'hair', val: '#7C3AED', tip: '#F472B6' },
    { re: /(tóc đỏ|toc do|red hair|crimson)/i, target: 'hair', val: '#EF4444', tip: '#F97316' },
    { re: /(tóc vàng|toc vang|blonde|gold hair)/i, target: 'hair', val: '#FBBF24', tip: '#F97316' },
    { re: /(tóc đen|toc den|black hair)/i, target: 'hair', val: '#334155', tip: '#38BDF8' },
    { re: /(áo đỏ|ao do|đỏ đen|do den|red suit|crimson)/i, target: 'suit', val: '#B91C1C' },
    { re: /(áo tím|ao tim|purple|violet)/i, target: 'suit', val: '#4C1D95' },
    { re: /(áo đen|ao den|dark|đen|den)/i, target: 'suit', val: '#1E293B' },
    { re: /(áo trắng|ao trang|white)/i, target: 'suit', val: '#F8FAFC' },
    { re: /(áo hồng|ao hong|pastel|pink)/i, target: 'suit', val: '#BE185D' },
    { re: /(áo xanh lá|matcha|emerald)/i, target: 'suit', val: '#065F46' },
    { re: /(áo xanh|blue)/i, target: 'suit', val: '#2563EB' },
    { re: /(mắt vàng|mat vang|gold eye|amber)/i, target: 'eye', val: '#F59E0B' },
    { re: /(mắt đỏ|mat do|red eye)/i, target: 'eye', val: '#EF4444' },
    { re: /(mắt hồng|mat hong|pink eye)/i, target: 'eye', val: '#EC4899' },
    { re: /(mắt tím|mat tim|purple eye)/i, target: 'eye', val: '#A855F7' },
    { re: /(mắt xanh|mat xanh|blue eye|cyan eye)/i, target: 'eye', val: '#38BDF8' }
  ];
  for (const rule of colorRules) {
    if (rule.re.test(low)) {
      if (rule.target === 'hair') {
        spec.hairColor = rule.val;
        if (rule.tip) spec.hairTipColor = rule.tip;
      } else if (rule.target === 'suit') {
        spec.suitColor = rule.val;
      } else if (rule.target === 'eye') {
        spec.eyeColor = rule.val;
      }
    }
  }

  return {
    spec: normalizeSpec(spec),
    name,
    catchphrase
  };
}

/**
 * Correct right-handed SVG arm rotation kinematics (pivot at shoulders (120,210) & (200,210), arms grow +Y):
 *  - Left arm:  armL > 0 swings OUTWARD-LEFT & UP;  armL < 0 swings INWARD-RIGHT across chest.
 *  - Right arm: armR < 0 swings OUTWARD-RIGHT & UP; armR > 0 swings INWARD-LEFT toward chin/chest.
 */
function getPoseDynamics(pose) {
  const p = {
    pose,
    bodyY: 0,
    headTilt: -2,
    bodyTilt: 0,
    hairSway: 3,
    legL: -3,
    legR: 3,
    armL: 24,
    armR: -28,
    armsInFront: false,
    showProp: true,
    eyeExpr: 'normal',
    mouthExpr: 'normal',
    blushStrength: 0.56,
    fx: null
  };

  switch (pose) {
    case 'walk1':
      p.bodyY = -7; p.headTilt = -4; p.bodyTilt = -2.5; p.hairSway = -9;
      p.legL = -16; p.legR = 14; p.armL = 38; p.armR = -14;
      p.fx = 'walk-left';
      break;
    case 'walk2':
      p.bodyY = -4; p.headTilt = 4; p.bodyTilt = 2.5; p.hairSway = 9;
      p.legL = 14; p.legR = -16; p.armL = 14; p.armR = -38;
      p.fx = 'walk-right';
      break;
    case 'typing':
      p.bodyY = 4; p.headTilt = 4; p.bodyTilt = 2; p.hairSway = 3;
      p.armL = -26; p.armR = 26; p.armsInFront = true;
      p.eyeExpr = 'focus'; p.fx = 'typing';
      break;
    case 'peek':
      p.bodyY = -2; p.headTilt = 8; p.bodyTilt = 3.5; p.hairSway = 7;
      p.armL = 20; p.armR = -112; p.showProp = false;
      p.eyeExpr = 'sparkle'; p.mouthExpr = 'o'; p.fx = 'peek';
      break;
    case 'thinking':
      p.bodyY = 1; p.headTilt = -8; p.bodyTilt = -2; p.hairSway = -6;
      p.armL = 16; p.armR = 138; p.armsInFront = true; p.showProp = false;
      p.eyeExpr = 'think'; p.mouthExpr = 'small'; p.fx = 'thinking';
      break;
    case 'working':
      p.bodyY = -4; p.headTilt = -3; p.bodyTilt = -3; p.hairSway = -10;
      p.armL = 32; p.armR = -52; p.eyeExpr = 'determined'; p.mouthExpr = 'grin'; p.fx = 'working';
      break;
    case 'happy':
      p.bodyY = -14; p.headTilt = -5; p.bodyTilt = 0; p.hairSway = -11;
      p.legL = -10; p.legR = 10; p.armL = 136; p.armR = -136; p.showProp = false;
      p.eyeExpr = 'happy'; p.mouthExpr = 'open-happy'; p.blushStrength = 0.86; p.fx = 'happy';
      break;
    case 'alert':
      p.bodyY = -8; p.headTilt = 2; p.bodyTilt = 0; p.hairSway = 10;
      p.armL = 114; p.armR = -114; p.showProp = false;
      p.eyeExpr = 'shock'; p.mouthExpr = 'shock'; p.blushStrength = 0.32; p.fx = 'alert';
      break;
    case 'sleep':
      p.bodyY = 9; p.headTilt = -9; p.bodyTilt = -3.5; p.hairSway = -4;
      p.armL = 12; p.armR = -12; p.showProp = false;
      p.eyeExpr = 'sleep'; p.mouthExpr = 'sleep'; p.blushStrength = 0.48; p.fx = 'sleep';
      break;
    case 'butt':
      p.bodyY = -8; p.headTilt = 7; p.bodyTilt = 5.5; p.hairSway = 13;
      p.legL = -12; p.legR = 16; p.armL = 124; p.armR = -30; p.showProp = false;
      p.eyeExpr = 'wink'; p.mouthExpr = 'cat'; p.blushStrength = 0.8; p.fx = 'groove';
      break;
    case 'shy':
      p.bodyY = 3; p.headTilt = -6; p.bodyTilt = -2; p.hairSway = -3;
      p.armL = -28; p.armR = 28; p.armsInFront = true; p.showProp = false;
      p.legL = 6; p.legR = -6;
      p.eyeExpr = 'shy'; p.mouthExpr = 'wavy'; p.blushStrength = 1.0; p.fx = 'shy';
      break;
    default:
      break;
  }
  return p;
}

function getRightHandWorld(armR) {
  const rad = (armR * Math.PI) / 180;
  // Local arm vector (0, 38) rotated clockwise by rad around (200, 210)
  return {
    x: 200 - Math.sin(rad) * 38,
    y: 210 + Math.cos(rad) * 38
  };
}

function renderBackHairAndTail(spec, dyn, uid) {
  const ink = '#211528';
  const sway = dyn.hairSway;
  const hairMid = spec.hairColor;
  const hairDark = shadeHex(hairMid, -42);
  const parts = [];

  // LEFT-BALANCED lush Kitsune fox tail with smooth crimson-white ombre + fluffy fur tufts
  if (spec.headStyle === 'kitsune') {
    parts.push(`
      <g transform="translate(${136 + sway * 0.35}, 250) rotate(${sway * 0.85})">
        <path d="M -6 10 C -58 6 -96 -24 -88 -70 C -84 -92 -62 -98 -48 -84
                 C -44 -90 -34 -88 -34 -72 C -34 -56 -36 -42 -22 -28 C -10 -16 0 -6 -2 10 Z"
              fill="url(#${uid}-tail)" stroke="${ink}" stroke-width="3.1" stroke-linejoin="round"/>
        <path d="M -52 -78 C -64 -90 -82 -82 -84 -64 C -86 -52 -80 -40 -70 -32 C -64 -44 -56 -54 -48 -64 Z"
              fill="#FFFFFF" opacity="0.28"/>
        <path d="M -28 -16 C -48 -28 -62 -46 -66 -66" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" opacity="0.24"/>
        <path d="M -42 -34 C -54 -46 -60 -58 -60 -72" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.55"/>
      </g>
    `);
  }

  // LEFT-BALANCED curled cyber cat tail for Neko (balances right-hand boba cup!)
  if (spec.headStyle === 'neko') {
    parts.push(`
      <g transform="translate(${134 + sway * 0.3}, 252) rotate(${sway * 0.95})">
        <path d="M -10 6 C -54 4 -80 -20 -70 -50 C -64 -66 -46 -62 -48 -46 C -50 -34 -36 -14 -10 -6"
              fill="none" stroke="${ink}" stroke-width="12.5" stroke-linecap="round"/>
        <path d="M -10 6 C -54 4 -80 -20 -70 -50 C -64 -66 -46 -62 -48 -46 C -50 -34 -36 -14 -10 -6"
              fill="none" stroke="${hairMid}" stroke-width="7" stroke-linecap="round"/>
        <circle cx="-70" cy="-50" r="5.2" fill="${spec.hairTipColor}" stroke="${ink}" stroke-width="2"/>
      </g>
    `);
  }

  // HIGH-MOUNTED silky anime Twin-Tails with smooth ombre gradient + sculpted flowing strands
  if (spec.headStyle === 'twintail') {
    const tie = spec.hairTipColor;
    const accent = spec.eyeColor;
    parts.push(`
      <g transform="translate(94, 86) rotate(${12 + sway * 0.75})">
        <path d="M 4 -4 C -38 4 -60 66 -55 136 C -51 158 -40 176 -28 184
                 C -33 164 -28 150 -20 168 C -13 154 -11 134 -7 112 C -1 74 7 34 16 8 Z"
              fill="url(#${uid}-twintail)" stroke="${ink}" stroke-width="3.1" stroke-linejoin="round"/>
        <path d="M -14 18 C -30 56 -38 98 -34 148" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" opacity="0.52"/>
        <path d="M -6 34 C -18 70 -22 106 -18 144" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" opacity="0.22"/>
        <!-- Cyber Idol neon ribbon cuff -->
        <rect x="-9" y="-12" width="20" height="17" rx="5.5" transform="rotate(-16)" fill="#0F172A" stroke="${ink}" stroke-width="2.5"/>
        <rect x="-5.5" y="-8" width="13" height="9" rx="3" transform="rotate(-16)" fill="${tie}"/>
        <circle cx="1" cy="-3.5" r="2.1" transform="rotate(-16)" fill="${accent}"/>
      </g>
      <g transform="translate(226, 86) rotate(${-12 + sway * 0.75})">
        <path d="M -4 -4 C 38 4 60 66 55 136 C 51 158 40 176 28 184
                 C 33 164 28 150 20 168 C 13 154 11 134 7 112 C 1 74 -7 34 -16 8 Z"
              fill="url(#${uid}-twintail)" stroke="${ink}" stroke-width="3.1" stroke-linejoin="round"/>
        <path d="M 14 18 C 30 56 38 98 34 148" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" opacity="0.52"/>
        <path d="M 6 34 C 18 70 22 106 18 144" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" opacity="0.22"/>
        <rect x="-11" y="-12" width="20" height="17" rx="5.5" transform="rotate(16)" fill="#0F172A" stroke="${ink}" stroke-width="2.5"/>
        <rect x="-7.5" y="-8" width="13" height="9" rx="3" transform="rotate(16)" fill="${tie}"/>
        <circle cx="-1" cy="-3.5" r="2.1" transform="rotate(16)" fill="${accent}"/>
      </g>
    `);
  }

  // Back hair silhouette tailored specifically to each headStyle
  if (spec.headStyle === 'hime') {
    parts.push(`
      <path d="M 88 120 C 74 172 74 226 90 258 C 122 270 198 270 230 258 C 246 226 246 172 232 120 Z"
            fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M 96 232 C 126 244 194 244 224 232 L 230 256 C 198 268 122 268 90 256 Z"
            fill="${spec.hairTipColor}" opacity="0.34"/>
    `);
  } else if (spec.headStyle === 'spiky') {
    // Short masculine spiky shonen nape — NO long female back hair!
    parts.push(`
      <path d="M 98 134 L 84 162 L 102 168 L 94 188 L 122 184 L 160 192 L 198 184 L 226 188 L 218 168 L 236 162 L 222 134 Z"
            fill="${hairDark}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
    `);
  } else if (spec.headStyle !== 'mecha') {
    parts.push(`
      <path d="M 94 126 C 83 158 86 194 103 210 C 132 218 188 218 217 210 C 234 194 237 158 226 126 Z"
            fill="url(#${uid}-backhair)" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
    `);
  }

  return parts.join('');
}

function renderArms(spec, dyn) {
  const ink = '#211528';
  const outfit = spec.outfitStyle;
  const sleeveCol = outfit === 'maid' ? '#2E1065' : spec.suitColor;
  const cuffCol = outfit === 'haori' ? '#F8FAFC' : outfit === 'maid' ? '#FFFFFF' : spec.eyeColor;
  const skin = spec.skinTone;

  return `
    <g transform="translate(120, 210) rotate(${dyn.armL})">
      <path d="M -9 -4 C -16 10 -16 30 -7 39 C 2 43 11 37 11 22 C 11 9 8 -4 2 -8 Z"
            fill="${sleeveCol}" stroke="${ink}" stroke-width="2.9" stroke-linejoin="round"/>
      <path d="M -10 25 Q 0 30 9 25" fill="none" stroke="${cuffCol}" stroke-width="3.8" stroke-linecap="round"/>
      <circle cx="0" cy="38" r="8" fill="${skin}" stroke="${ink}" stroke-width="2.6"/>
    </g>
    <g transform="translate(200, 210) rotate(${dyn.armR})">
      <path d="M 9 -4 C 16 10 16 30 7 39 C -2 43 -11 37 -11 22 C -11 9 -8 -4 -2 -8 Z"
            fill="${sleeveCol}" stroke="${ink}" stroke-width="2.9" stroke-linejoin="round"/>
      <path d="M -9 25 Q 0 30 10 25" fill="none" stroke="${cuffCol}" stroke-width="3.8" stroke-linecap="round"/>
      <circle cx="0" cy="38" r="8" fill="${skin}" stroke="${ink}" stroke-width="2.6"/>
    </g>
  `;
}

function renderOutfitBody(spec, dyn, uid) {
  const ink = '#211528';
  const suit = spec.suitColor;
  const suitLight = shadeHex(suit, 28);
  const suitDark = shadeHex(suit, -36);
  const accent = spec.eyeColor;
  const skin = spec.skinTone;
  const skinShadow = shadeHex(skin, -22);
  const outfit = spec.outfitStyle;

  const sockCol = outfit === 'haori' ? '#FFFFFF' : outfit === 'maid' ? '#FFFFFF' : '#1E1B4B';
  const shoeCol = outfit === 'haori' ? '#7F1D1D' : outfit === 'mecha' ? suitDark : '#18181B';
  const legsSvg = `
    <g transform="translate(141, 266) rotate(${dyn.legL})">
      <rect x="-11" y="0" width="22" height="24" rx="9" fill="${sockCol}" stroke="${ink}" stroke-width="2.9"/>
      <path d="M -13 20 C -14 34 14 34 13 20 Z" fill="${shoeCol}" stroke="${ink}" stroke-width="2.9" stroke-linejoin="round"/>
      <path d="M -7 23 L 7 23" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>
    </g>
    <g transform="translate(179, 266) rotate(${dyn.legR})">
      <rect x="-11" y="0" width="22" height="24" rx="9" fill="${sockCol}" stroke="${ink}" stroke-width="2.9"/>
      <path d="M -13 20 C -14 34 14 34 13 20 Z" fill="${shoeCol}" stroke="${ink}" stroke-width="2.9" stroke-linejoin="round"/>
      <path d="M -7 23 L 7 23" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>
    </g>
  `;

  let torsoSvg = '';
  if (outfit === 'sailor') {
    torsoSvg = `
      <path d="M 122 248 L 198 248 L 210 278 C 180 284 140 284 110 278 Z"
            fill="${suitDark}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 134 250 L 128 279 M 152 250 L 150 281 M 168 250 L 170 281 M 186 250 L 192 279"
            stroke="${ink}" stroke-width="1.8" opacity="0.55"/>
      <path d="M 114 272 C 142 278 178 278 206 272" fill="none" stroke="${accent}" stroke-width="2.8"/>
      <path d="M 126 196 C 142 190 178 190 194 196 L 200 252 L 120 252 Z"
            fill="url(#${uid}-suit)" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 122 198 L 160 226 L 198 198 L 190 192 L 160 206 L 130 192 Z"
            fill="#F8FAFC" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M 130 200 L 160 220 L 190 200" fill="none" stroke="${accent}" stroke-width="2.6"/>
      <path d="M 160 218 L 146 212 L 149 226 Z M 160 218 L 174 212 L 171 226 Z"
            fill="${spec.hairTipColor}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M 157 222 L 152 245 L 160 240 L 168 245 L 163 222 Z"
            fill="${spec.hairTipColor}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="160" cy="219" r="3.8" fill="#FFFFFF" stroke="${ink}" stroke-width="2"/>
    `;
  } else if (outfit === 'haori') {
    torsoSvg = `
      <path d="M 122 242 L 198 242 L 208 278 C 180 284 140 284 112 278 Z"
            fill="#1E1B2E" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 126 196 C 142 190 178 190 194 196 L 204 268 L 116 268 Z"
            fill="#FFFDF9" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 136 195 L 166 232 M 184 195 L 154 232" stroke="#F43F5E" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M 124 196 L 149 202 L 147 272 L 114 266 Z" fill="url(#${uid}-suit)" stroke="${ink}" stroke-width="2.9" stroke-linejoin="round"/>
      <path d="M 196 196 L 171 202 L 173 272 L 206 266 Z" fill="url(#${uid}-suit)" stroke="${ink}" stroke-width="2.9" stroke-linejoin="round"/>
      <path d="M 116 260 L 147 265 M 204 260 L 173 265" stroke="#FBBF24" stroke-width="3.2" stroke-linecap="round"/>
      <rect x="122" y="236" width="76" height="14" rx="4" fill="#F59E0B" stroke="${ink}" stroke-width="2.5"/>
      <path d="M 124 243 L 196 243" stroke="#FEF3C7" stroke-width="2" stroke-dasharray="6 4"/>
      <circle cx="160" cy="243" r="5.8" fill="#F43F5E" stroke="${ink}" stroke-width="2.2"/>
      <circle cx="158.5" cy="241.5" r="1.8" fill="#FFFFFF" opacity="0.8"/>
      <path d="M 157 248 L 152 267 M 163 248 L 168 267" stroke="#F59E0B" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="152" cy="268" r="2.6" fill="#FDE047" stroke="${ink}" stroke-width="1.3"/>
      <circle cx="168" cy="268" r="2.6" fill="#FDE047" stroke="${ink}" stroke-width="1.3"/>
    `;
  } else if (outfit === 'maid') {
    torsoSvg = `
      <path d="M 124 236 L 196 236 L 214 276 C 182 284 138 284 106 276 Z"
            fill="url(#${uid}-suit)" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 108 274 Q 118 283 128 275 Q 138 284 148 276 Q 160 285 172 276 Q 182 284 192 275 Q 202 283 212 274"
            fill="none" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M 128 196 C 146 190 174 190 192 196 L 196 244 L 124 244 Z"
            fill="url(#${uid}-suit)" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 140 202 L 180 202 L 188 272 C 170 278 150 278 132 272 Z"
            fill="#FFFFFF" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M 160 208 L 146 202 L 150 218 Z M 160 208 L 174 202 L 170 218 Z"
            fill="${accent}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="160" cy="209" r="3.8" fill="#FFFFFF" stroke="${ink}" stroke-width="2"/>
    `;
  } else if (outfit === 'mecha') {
    torsoSvg = `
      <path d="M 124 196 C 142 190 178 190 196 196 L 204 264 C 178 274 142 274 116 264 Z"
            fill="url(#${uid}-suit)" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 124 202 L 158 214 L 158 238 L 122 228 Z" fill="#F8FAFC" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M 196 202 L 162 214 L 162 238 L 198 228 Z" fill="#F8FAFC" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="160,210 170,224 160,238 150,224" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
      <polygon points="160,215 165,224 160,233 155,224" fill="#FFFFFF" opacity="0.82"/>
      <rect x="122" y="246" width="76" height="10" rx="4" fill="#0F172A" stroke="${ink}" stroke-width="2.4"/>
      <rect x="150" y="244" width="20" height="14" rx="3" fill="${accent}" stroke="${ink}" stroke-width="2"/>
    `;
  } else {
    torsoSvg = `
      <path d="M 120 196 C 140 188 180 188 200 196 L 208 264 C 180 274 140 274 112 264 Z"
            fill="url(#${uid}-suit)" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 128 196 Q 160 216 192 196" fill="${suitLight}" stroke="${ink}" stroke-width="2.6"/>
      <path d="M 149 208 C 147 222 146 232 148 238 M 171 208 C 173 222 174 232 172 238"
            fill="none" stroke="#F8FAFC" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="148" cy="239" r="3" fill="${accent}" stroke="${ink}" stroke-width="1.6"/>
      <circle cx="172" cy="239" r="3" fill="${accent}" stroke="${ink}" stroke-width="1.6"/>
      <path d="M 136 244 L 184 244 L 189 262 L 131 262 Z" fill="${suitDark}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="148" y="220" width="24" height="10" rx="5" fill="${accent}" opacity="0.9" stroke="${ink}" stroke-width="1.8"/>
    `;
  }

  const neckSvg = `
    <rect x="151" y="180" width="18" height="18" rx="7" fill="${skin}" stroke="${ink}" stroke-width="2.6"/>
    <path d="M 152 186 Q 160 193 168 186" fill="${skinShadow}" opacity="0.65"/>
  `;

  return `${legsSvg}${torsoSvg}${neckSvg}`;
}

function renderAnimeEyes(spec, dyn, uid) {
  const ink = '#1F1229';
  const eyeCol = spec.eyeColor;
  const eyeDeep = shadeHex(eyeCol, -68);
  const eyeBright = mixHex(eyeCol, '#FFFFFF', 0.56);
  const expr = dyn.eyeExpr;
  const ey = 149; // Nendoroid lower eye placement for moe balance

  if (expr === 'happy') {
    return `
      <path d="M 114 ${ey + 2} Q 129 ${ey - 15} 144 ${ey + 2}" fill="none" stroke="${ink}" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M 176 ${ey + 2} Q 191 ${ey - 15} 206 ${ey + 2}" fill="none" stroke="${ink}" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M 112 ${ey - 1} L 106 ${ey - 6} M 208 ${ey - 1} L 214 ${ey - 6}" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
    `;
  }

  if (expr === 'sleep') {
    return `
      <path d="M 115 ${ey} Q 129 ${ey + 11} 143 ${ey}" fill="none" stroke="${ink}" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M 177 ${ey} Q 191 ${ey + 11} 205 ${ey}" fill="none" stroke="${ink}" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M 117 ${ey + 4} L 113 ${ey + 8} M 203 ${ey + 4} L 207 ${ey + 8}" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>
    `;
  }

  if (spec.eyeStyle === 'cyber' && expr !== 'shock') {
    return `
      <g>
        <path d="M 102 ${ey - 14} Q 160 ${ey - 22} 218 ${ey - 14} L 214 ${ey + 10} Q 160 ${ey + 18} 106 ${ey + 10} Z"
              fill="#0B1328" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M 108 ${ey - 10} Q 160 ${ey - 17} 212 ${ey - 10} L 209 ${ey + 6} Q 160 ${ey + 13} 111 ${ey + 6} Z"
              fill="${eyeCol}" opacity="0.30"/>
        <path d="M 118 ${ey - 2} L 140 ${ey - 2} M 180 ${ey - 2} L 202 ${ey - 2}" stroke="${eyeBright}" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M 116 ${ey - 11} L 142 ${ey - 13}" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity="0.72"/>
      </g>
    `;
  }

  const drawSingleEye = (cx, isRight) => {
    const dir = isRight ? 1 : -1;
    const clipId = `${uid}-eclip-${isRight ? 'r' : 'l'}`;

    if (expr === 'wink' && isRight) {
      return `
        <path d="M 176 ${ey + 1} Q 191 ${ey - 11} 206 ${ey + 2}" fill="none" stroke="${ink}" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M 178 ${ey + 4} Q 191 ${ey - 2} 204 ${ey + 5}" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" opacity="0.45"/>
      `;
    }

    // Strict arch-clipped anime eye shape — ZERO white sclera poking above the upper eyelash!
    const topY = spec.eyeStyle === 'sharp' ? ey - 13 : ey - 15;
    const botY = ey + 15;
    const innerX = cx - 14.5 * dir;
    const outerX = cx + 15.5 * dir;
    const eyeShapePath = `M ${innerX} ${ey - 6} Q ${cx} ${topY - 4} ${outerX} ${ey - 8} Q ${outerX + 1 * dir} ${ey + 10} ${cx} ${botY} Q ${innerX - 1 * dir} ${ey + 10} ${innerX} ${ey - 6} Z`;
    const lashPath = `M ${innerX - 1.5 * dir} ${ey - 6} Q ${cx} ${topY - 5} ${outerX + 2.5 * dir} ${ey - 9}`;

    if (expr === 'shock') {
      // Authentic anime shock eyes: curved upper lash arch + bright shrunk anime iris (NOT 1930s circles!)
      return `
        <g>
          <path d="${eyeShapePath}" fill="#FFFFFF"/>
          <circle cx="${cx}" cy="${ey + 1}" r="5.2" fill="${eyeCol}" stroke="${eyeDeep}" stroke-width="1.6"/>
          <circle cx="${cx}" cy="${ey + 1}" r="2.2" fill="${ink}"/>
          <circle cx="${cx - 1.8}" cy="${ey - 1.2}" r="1.8" fill="#FFFFFF"/>
          <path d="${lashPath}" fill="none" stroke="${ink}" stroke-width="4.4" stroke-linecap="round"/>
          <path d="M ${cx - 8} ${botY + 1} Q ${cx} ${botY + 3} ${cx + 8} ${botY + 1}" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>
        </g>
      `;
    }

    const irisR = expr === 'shy' ? 11.4 : 10.6;
    const gazeY = expr === 'think' ? -2.5 : expr === 'focus' ? 1.5 : 0;
    const gazeX = expr === 'think' ? 3 : 0;

    const starCatch = (spec.eyeStyle === 'idol' || expr === 'sparkle' || expr === 'shy')
      ? `<path d="M ${cx + 3.2 * dir} ${ey + 4 + gazeY} l 1.4 -3.8 l 1.4 3.8 l 3.8 1.4 l -3.8 1.4 l -1.4 3.8 l -1.4 -3.8 l -3.8 -1.4 Z" fill="#FFFFFF" opacity="0.94"/>`
      : `<circle cx="${cx + 4.4 * dir}" cy="${ey + 6 + gazeY}" r="2.4" fill="#FFFFFF" opacity="0.92"/>`;

    return `
      <g>
        <defs><clipPath id="${clipId}"><path d="${eyeShapePath}"/></clipPath></defs>
        <path d="${eyeShapePath}" fill="#FFFDFD"/>
        <g clip-path="url(#${clipId})">
          <rect x="${cx - 18}" y="${ey - 18}" width="36" height="10" fill="#6366F1" opacity="0.18"/>
          <ellipse cx="${cx + gazeX}" cy="${ey + 1 + gazeY}" rx="${irisR + 0.6}" ry="${irisR * 1.18}" fill="url(#${uid}-eye)" stroke="${eyeDeep}" stroke-width="1.4"/>
          <path d="M ${cx + gazeX - irisR - 0.5} ${ey - 0.5 + gazeY} A ${irisR} ${irisR} 0 0 1 ${cx + gazeX + irisR + 0.5} ${ey - 0.5 + gazeY} Q ${cx + gazeX} ${ey - 4.5 + gazeY} ${cx + gazeX - irisR - 0.5} ${ey - 0.5 + gazeY} Z" fill="${eyeDeep}" opacity="0.78"/>
          <ellipse cx="${cx + gazeX}" cy="${ey + 1.4 + gazeY}" rx="4.7" ry="5.7" fill="#180D24"/>
          <path d="M ${cx + gazeX - 6.8} ${ey + 7.2 + gazeY} Q ${cx + gazeX} ${ey + 13 + gazeY} ${cx + gazeX + 6.8} ${ey + 7.2 + gazeY}" fill="none" stroke="${eyeBright}" stroke-width="3.2" stroke-linecap="round"/>
          <ellipse cx="${cx - 4.6 * dir + gazeX}" cy="${ey - 5.6 + gazeY}" rx="4.4" ry="3.5" fill="#FFFFFF"/>
          <circle cx="${cx - 6.2 * dir + gazeX}" cy="${ey + 2.2 + gazeY}" r="1.5" fill="#FFFFFF" opacity="0.88"/>
          ${starCatch}
        </g>
        <!-- Crisp thick upper anime eyelash + double idol flick (ZERO tired under-eye bags!) -->
        <path d="${lashPath}" fill="none" stroke="${ink}" stroke-width="5.1" stroke-linecap="round"/>
        <path d="M ${outerX} ${ey - 8} L ${outerX + 5.8 * dir} ${ey - 13} M ${outerX - 1 * dir} ${ey - 4} L ${outerX + 4.4 * dir} ${ey - 6.5}" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
      </g>
    `;
  };

  let browSvg = `
    <path d="M 117 126 Q 129 122 141 125" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M 179 125 Q 191 122 203 126" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
  `;
  if (expr === 'determined' || expr === 'focus') {
    browSvg = `
      <path d="M 116 123 L 142 129" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M 204 123 L 178 129" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
    `;
  } else if (expr === 'shy' || expr === 'shock') {
    browSvg = `
      <path d="M 116 128 Q 129 121 141 122" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M 204 128 Q 191 121 179 122" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
    `;
  }

  return `${drawSingleEye(129, false)}${drawSingleEye(191, true)}${browSvg}`;
}

function renderAnimeMouth(spec, dyn) {
  const ink = '#2A1628';
  const my = 169;
  const mExpr = dyn.mouthExpr;
  if (mExpr === 'open-happy') {
    return `
      <path d="M 150 ${my - 2} Q 160 ${my + 13} 170 ${my - 2} Q 160 ${my} 150 ${my - 2} Z" fill="#F43F5E" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M 154 ${my + 4} Q 160 ${my + 9} 166 ${my + 4}" fill="#FDA4AF"/>
    `;
  }
  if (mExpr === 'shock') {
    return `<ellipse cx="160" cy="${my + 2}" rx="5.2" ry="6.5" fill="#F43F5E" stroke="${ink}" stroke-width="2.4"/>`;
  }
  if (mExpr === 'sleep') {
    return `<ellipse cx="160" cy="${my + 1}" rx="3.8" ry="2.8" fill="#FB7185" stroke="${ink}" stroke-width="2"/>`;
  }
  if (mExpr === 'wavy') {
    return `<path d="M 152 ${my + 1} Q 156 ${my - 3} 160 ${my + 1} Q 164 ${my + 5} 168 ${my}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  if (mExpr === 'small') {
    return `<path d="M 156 ${my + 1} Q 160 ${my + 3} 164 ${my}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  if (mExpr === 'o' || spec.mouthStyle === 'o') {
    return `<circle cx="160" cy="${my + 1}" r="4.2" fill="#FB7185" stroke="${ink}" stroke-width="2.2"/>`;
  }
  if (mExpr === 'grin' || spec.mouthStyle === 'grin') {
    return `
      <path d="M 150 ${my - 1} Q 160 ${my + 9} 170 ${my - 1} Z" fill="#FFFFFF" stroke="${ink}" stroke-width="2.3" stroke-linejoin="round"/>
      <polygon points="164,${my - 1} 168,${my - 1} 166,${my + 4}" fill="#FFFFFF" stroke="${ink}" stroke-width="1.3"/>
    `;
  }
  if (spec.mouthStyle === 'cat') {
    return `<path d="M 150 ${my} Q 155 ${my + 5.5} 160 ${my} Q 165 ${my + 5.5} 170 ${my}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  if (spec.mouthStyle === 'smirk') {
    return `<path d="M 153 ${my + 1} Q 162 ${my + 4} 169 ${my - 3}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`;
  }
  return `<path d="M 152 ${my} Q 160 ${my + 7} 168 ${my}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`;
}

function renderFrontHairAndHeadgear(spec, dyn, uid) {
  const ink = '#211528';
  const hair = spec.hairColor;
  const tip = spec.hairTipColor;
  const accent = spec.eyeColor;
  const sway = dyn.hairSway * 0.32;
  const hs = spec.headStyle;

  if (hs === 'mecha') {
    // Sleek Pilot Helmet — ZERO shark-tooth zigzags! Just 2 soft anime temple wisps.
    return `
      <g>
        <path d="M 90 138 C 88 76 122 52 160 52 C 198 52 232 76 230 138 L 220 120 C 198 100 122 100 100 120 Z"
              fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Soft temple hair wisps peeking cleanly under helmet -->
        <path d="M 96 124 C 92 146 96 164 104 170 C 106 154 106 138 104 122 Z" fill="${shadeHex(hair, -28)}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M 224 124 C 228 146 224 164 216 170 C 214 154 214 138 216 122 Z" fill="${shadeHex(hair, -28)}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
        <!-- Ear comms pods -->
        <rect x="80" y="130" width="16" height="30" rx="7" fill="${spec.suitColor}" stroke="${ink}" stroke-width="2.8"/>
        <rect x="224" y="130" width="16" height="30" rx="7" fill="${spec.suitColor}" stroke="${ink}" stroke-width="2.8"/>
        <circle cx="88" cy="145" r="4" fill="${accent}"/>
        <circle cx="232" cy="145" r="4" fill="${accent}"/>
        <!-- Iconic Mecha V-Fin Antenna -->
        <path d="M 160 72 L 106 38 L 122 66 L 160 84 L 198 66 L 214 38 Z"
              fill="#FBBF24" stroke="${ink}" stroke-width="2.9" stroke-linejoin="round"/>
        <polygon points="160,64 169,78 160,92 151,78" fill="${accent}" stroke="${ink}" stroke-width="2.5"/>
      </g>
    `;
  }

  // Unified Masculine Shonen Spiky Hair (NO horizontal seam, NO long female hime cheek-locks!)
  if (hs === 'spiky') {
    return `
      <g>
        <path d="M 92 148
                 C 86 126 84 104 92 92
                 L 74 70 L 104 72 L 108 42 L 138 58 L 162 30 L 184 58 L 214 42 L 218 72 L 246 70 L 228 92
                 C 236 104 234 126 228 148
                 C 224 132 216 118 206 112
                 C 202 126 196 132 190 120
                 C 182 132 174 136 168 118
                 C 162 134 152 136 146 118
                 C 138 132 130 130 122 114
                 C 114 126 104 132 92 148 Z"
              fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Short masculine sideburns -->
        <path d="M 92 134 C 90 150 94 162 100 166 C 102 154 102 142 100 132 Z" fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M 228 134 C 230 150 226 162 220 166 C 218 154 218 142 220 132 Z" fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
        <!-- Subtle highlight & accent streak -->
        <path d="M 118 88 Q 140 78 160 86 Q 182 78 202 88" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" opacity="0.48"/>
        <path d="M 142 58 L 162 35 L 176 56" fill="none" stroke="${tip}" stroke-width="3.2" stroke-linecap="round" opacity="0.78"/>
      </g>
    `;
  }

  // Authentic Blunt Curved Hime-Cut Fringe (`pattsun`) + White Ruffled Maid Headband (`kachuusha`)
  if (hs === 'hime') {
    return `
      <g>
        <!-- Crisp white ruffled lace Maid headband (separates silhouette cleanly on Dark mode!) -->
        <path d="M 96 100 C 104 54 132 42 160 42 C 188 42 216 54 224 100"
              fill="none" stroke="${ink}" stroke-width="14" stroke-linecap="round"/>
        <path d="M 96 100 C 104 54 132 42 160 42 C 188 42 216 54 224 100"
              fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/>
        <path d="M 104 82 Q 112 68 122 66 Q 134 54 146 56 Q 160 48 174 56 Q 186 54 198 66 Q 208 68 216 82"
              fill="none" stroke="${ink}" stroke-width="1.8" opacity="0.4"/>
        <!-- Smooth glossy Hime dome + blunt straight-cut curved fringe -->
        <path d="M 90 144 C 86 82 118 54 160 54 C 202 54 234 82 230 144
                 L 216 126 C 184 131 136 131 104 126 Z"
              fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Iconic straight-cut Hime cheek sidelocks -->
        <path d="M 88 122 L 86 196 L 106 194 L 105 124 Z" fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M 232 122 L 234 196 L 214 194 L 215 124 Z" fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
        <!-- Subtle inner bang wisps -->
        <path d="M 140 124 L 142 132 M 160 124 L 160 133 M 180 124 L 178 132" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" opacity="0.5"/>
        <!-- Angel-ring specular highlight -->
        <path d="M 110 92 Q 134 80 160 88 Q 186 80 210 92" fill="none" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round" opacity="0.62"/>
        <!-- Cute Maid ribbon bow -->
        <g transform="translate(160, 48)">
          <path d="M -5 0 C -22 -14 -36 -6 -30 8 C -25 18 -10 12 -3 3 Z" fill="${tip}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M 5 0 C 22 -14 36 -6 30 8 C 25 18 10 12 3 3 Z" fill="${tip}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="0" cy="2" r="6" fill="#FFFFFF" stroke="${ink}" stroke-width="2.2"/>
        </g>
      </g>
    `;
  }

  // Silky Curved Anime Crown & Flowing Swept Bangs (for `twintail`, `kitsune`, `neko` — ZERO sawtooth!)
  const showAhoge = hs !== 'neko'; // Keep ahoge off `neko` so it never collides with cat-ear headphone band!
  const silkyCrown = `
    <!-- Soft cel-shaded bang shadow cast onto forehead -->
    <path d="M 102 126 Q 130 138 160 135 Q 190 138 218 126 L 216 116 L 104 116 Z" fill="#9D7A8C" opacity="0.22"/>
    <path d="M 88 144
             C 84 82 116 54 160 54 C 204 54 236 82 232 144
             C 226 126 218 118 210 116
             C 208 126 202 132 195 130
             C 192 120 186 114 180 112
             C 178 126 172 134 164 136
             C 162 122 158 114 154 112
             C 150 126 144 134 136 132
             C 134 120 130 114 124 114
             C 120 126 112 130 104 124
             C 98 124 92 132 88 144 Z"
          fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
    <!-- Delicate face-framing curved side locks -->
    <path d="M 88 126 C 83 152 86 176 96 190 C 102 174 102 152 101 128 Z"
          fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M 232 126 C 237 152 234 176 224 190 C 218 174 218 152 219 128 Z"
          fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
    <!-- Anime Angel-Ring Specular Highlight -->
    <path d="M 110 92 Q 134 79 160 88 Q 186 79 210 92" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.62"/>
    <path d="M 124 96 Q 140 89 152 94 M 168 94 Q 182 89 196 96" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity="0.82"/>
    ${showAhoge ? `<path d="M 160 55 C 155 36 174 28 184 40 C 173 38 168 45 166 55" fill="${hair}" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
  `;

  let extra = '';
  if (hs === 'kitsune') {
    // Sharp pointed Japanese Kitsune fox ears (NOT bunny domes!) + high-contrast shrine mask + crimson tassel
    extra = `
      <g transform="translate(106, 76) rotate(${-14 + sway * 0.4})">
        <path d="M -22 14 C -24 -12 -14 -36 -4 -48 C 10 -34 22 -10 18 14 Z" fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M -12 6 C -13 -10 -7 -26 -2 -34 C 6 -22 11 -6 8 8 Z" fill="#FDA4AF"/>
        <path d="M -13 -26 L -4 -48 L 6 -26 Q -4 -22 -13 -26 Z" fill="${tip}"/>
        <!-- Inner fluffy fur tufts -->
        <path d="M -9 4 L -3 0 L -7 -4" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <g transform="translate(214, 76) rotate(${14 + sway * 0.4})">
        <path d="M 22 14 C 24 -12 14 -36 4 -48 C -10 -34 -22 -10 -18 14 Z" fill="url(#${uid}-hair)" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M 12 6 C 13 -10 7 -26 2 -34 C -6 -22 -11 -6 -8 8 Z" fill="#FDA4AF"/>
        <path d="M 13 -26 L 4 -48 L -6 -26 Q 4 -22 13 -26 Z" fill="${tip}"/>
        <path d="M 9 4 L 3 0 L 7 -4" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <!-- Kitsune Shrine Festival Mask shifted clear of right ear with crimson cord + tassel -->
      <g transform="translate(212, 92) rotate(24)">
        <path d="M 12 12 C 18 22 16 32 10 38" fill="none" stroke="#E11D48" stroke-width="3" stroke-linecap="round"/>
        <circle cx="10" cy="39" r="3.4" fill="#F59E0B" stroke="${ink}" stroke-width="1.6"/>
        <path d="M -17 -6 L -14 -22 L -4 -12 L 4 -12 L 14 -22 L 17 -6 C 19 8 8 18 0 20 C -8 18 -19 8 -17 -6 Z"
              fill="#FFFDF9" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M -13 -19 L -11 -12 M 13 -19 L 11 -12" stroke="#E11D48" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M -11 -1 Q -6 -5 -3 -1 M 3 -1 Q 6 -5 11 -1" fill="none" stroke="#E11D48" stroke-width="2.3" stroke-linecap="round"/>
        <path d="M -4 8 L 0 11.5 L 4 8" fill="none" stroke="#E11D48" stroke-width="2" stroke-linecap="round"/>
        <circle cx="0" cy="-6" r="2.2" fill="#E11D48"/>
      </g>
    `;
  } else if (hs === 'twintail') {
    // Sleek Idol Cyber Hairclips + Ear-Level Headset Mic (distinct from `neko` cat-ear headphones!)
    extra = `
      <!-- Glowing neon star + bar cyber hairclips on left bangs -->
      <g transform="translate(110, 101) rotate(-14)">
        <rect x="-11" y="-2.5" width="22" height="5" rx="2.5" fill="${tip}" stroke="${ink}" stroke-width="1.9"/>
        <rect x="-8" y="4" width="16" height="4" rx="2" fill="${accent}" stroke="${ink}" stroke-width="1.7"/>
        <path d="M 14 -6 l 2.2 -5.5 l 2.2 5.5 l 5.5 2.2 l -5.5 2.2 l -2.2 5.5 l -2.2 -5.5 l -5.5 -2.2 Z" fill="#FDE047" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>
      </g>
      <!-- Ear-level cyber idol headset & mic seated accurately at ear y=146 -->
      <rect x="82" y="134" width="13" height="24" rx="6" fill="#0F172A" stroke="${ink}" stroke-width="2.6"/>
      <rect x="85" y="139" width="5" height="14" rx="2.5" fill="${accent}"/>
      <rect x="225" y="134" width="13" height="24" rx="6" fill="#0F172A" stroke="${ink}" stroke-width="2.6"/>
      <rect x="230" y="139" width="5" height="14" rx="2.5" fill="${accent}"/>
      <path d="M 88 156 Q 100 172 126 172" fill="none" stroke="#0F172A" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="127" cy="172" r="3" fill="${accent}" stroke="${ink}" stroke-width="1.5"/>
    `;
  } else if (hs === 'neko') {
    // Full-scale Cyber Cat-Ear Headphones seated properly at actual ear level (y=134..160)
    extra = `
      <g>
        <path d="M 88 136 C 84 66 120 46 160 46 C 200 46 236 66 232 136"
              fill="none" stroke="${ink}" stroke-width="8" stroke-linecap="round"/>
        <path d="M 88 136 C 84 66 120 46 160 46 C 200 46 236 66 232 136"
              fill="none" stroke="#1E293B" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M 96 76 L 92 34 L 128 54 Z" fill="#1E293B" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M 101 69 L 99 44 L 120 57 Z" fill="${accent}"/>
        <path d="M 224 76 L 228 34 L 192 54 Z" fill="#1E293B" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M 219 69 L 221 44 L 200 57 Z" fill="${accent}"/>
        <rect x="78" y="132" width="16" height="28" rx="7" fill="#1E293B" stroke="${ink}" stroke-width="2.8"/>
        <rect x="82" y="138" width="6" height="16" rx="3" fill="${accent}"/>
        <rect x="226" y="132" width="16" height="28" rx="7" fill="#1E293B" stroke="${ink}" stroke-width="2.8"/>
        <rect x="232" y="138" width="6" height="16" rx="3" fill="${accent}"/>
      </g>
    `;
  }

  return `${silkyCrown}${extra}`;
}

function renderProp(spec, dyn) {
  const ink = '#211528';
  const prop = spec.gearProp;
  const accent = spec.eyeColor;
  if (!prop || prop === 'none' || !dyn.showProp) return '';

  const hand = getRightHandWorld(dyn.armR);

  if (prop === 'holo-kb') {
    // Deploy wide holographic keyboard ONLY when actively typing/working — keep skirt & ribbon 100% visible in idle/walk!
    if (dyn.pose === 'typing' || dyn.pose === 'working') {
      return `
        <g transform="translate(160, 244)">
          <rect x="-50" y="-10" width="100" height="22" rx="7" fill="#0F172A" fill-opacity="0.92" stroke="${accent}" stroke-width="2.5"/>
          <rect x="-42" y="-4" width="13" height="5" rx="2" fill="${accent}"/>
          <rect x="-25" y="-4" width="13" height="5" rx="2" fill="#F472B6"/>
          <rect x="-8" y="-4" width="16" height="5" rx="2" fill="${accent}"/>
          <rect x="12" y="-4" width="13" height="5" rx="2" fill="#A855F7"/>
          <rect x="29" y="-4" width="13" height="5" rx="2" fill="${accent}"/>
          <rect x="-32" y="4" width="64" height="4" rx="2" fill="#E0F2FE" opacity="0.88"/>
        </g>
      `;
    }
    // In idle/walk: compact angled mini cyber-tablet held cleanly in right hand (does NOT block pleated skirt/ribbon!)
    return `
      <g transform="translate(${(hand.x + 12).toFixed(1)}, ${(hand.y - 4).toFixed(1)}) rotate(16)">
        <rect x="-15" y="-18" width="30" height="24" rx="5" fill="#0F172A" stroke="${accent}" stroke-width="2.4"/>
        <rect x="-10" y="-13" width="20" height="4" rx="1.5" fill="${accent}"/>
        <rect x="-10" y="-6" width="13" height="3.5" rx="1.5" fill="#F472B6"/>
        <rect x="-10" y="0" width="16" height="3" rx="1.5" fill="#E0F2FE" opacity="0.8"/>
      </g>
    `;
  }

  if (prop === 'katana') {
    const rot = dyn.pose === 'working' ? 14 : 26;
    return `
      <g transform="translate(${(hand.x + 2).toFixed(1)}, ${(hand.y - 2).toFixed(1)}) rotate(${rot})">
        <path d="M -2 -16 L 9 -16 L 12 -104 L 4 -118 L -2 -104 Z"
              fill="#F8FAFC" stroke="${ink}" stroke-width="2.7" stroke-linejoin="round"/>
        <path d="M 3.5 -20 L 3.5 -106" stroke="${accent}" stroke-width="2.8" opacity="0.86"/>
        <ellipse cx="3.5" cy="-14" rx="13" ry="4.5" fill="#F59E0B" stroke="${ink}" stroke-width="2.5"/>
        <rect x="-1" y="-10" width="9" height="30" rx="4" fill="#1E1B4B" stroke="${ink}" stroke-width="2.5"/>
        <path d="M 0 -2 L 7 4 M 0 6 L 7 12 M 0 14 L 7 20" stroke="#F43F5E" stroke-width="2.2"/>
      </g>
    `;
  }

  if (prop === 'boba') {
    return `
      <g transform="translate(${(hand.x + 6).toFixed(1)}, ${(hand.y - 8).toFixed(1)}) rotate(10)">
        <path d="M 2 -24 L 7 -42" stroke="#EC4899" stroke-width="5" stroke-linecap="round"/>
        <path d="M -14 -14 C -14 -26 14 -26 14 -14 Z" fill="#FFFFFF" fill-opacity="0.88" stroke="${ink}" stroke-width="2.3"/>
        <path d="M -15 -14 L 15 -14 L 11 16 C 7 20 -7 20 -11 16 Z" fill="#FDE68A" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M -13 -5 Q 0 0 13 -5 L 11 14 C 7 18 -7 18 -11 14 Z" fill="#D97706" opacity="0.45"/>
        <circle cx="-5" cy="10" r="3" fill="#27130A"/>
        <circle cx="1" cy="12" r="3" fill="#27130A"/>
        <circle cx="6" cy="9" r="3" fill="#27130A"/>
        <circle cx="-2" cy="5" r="2.6" fill="#27130A"/>
      </g>
    `;
  }

  if (prop === 'foxfire') {
    // Dynamic 3-tongue curving Japanese kitsune-bi spirit flame hovering over right hand!
    return `
      <g transform="translate(${(hand.x + 12).toFixed(1)}, ${(hand.y - 24).toFixed(1)})">
        <path d="M 0 18 C -18 14 -22 -4 -10 -16 C -12 -6 -6 -4 -4 -14 C -2 -28 8 -34 6 -16 C 14 -24 22 -14 14 -2 C 20 8 12 18 0 18 Z"
              fill="${accent}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M 0 13 C -9 10 -10 -2 -2 -10 C 2 -16 6 -8 4 -2 C 10 2 8 12 0 13 Z" fill="#FFFFFF" opacity="0.9"/>
        <circle cx="15" cy="-22" r="3.4" fill="${spec.hairTipColor}"/>
        <circle cx="-16" cy="-12" r="2.4" fill="#FDE047"/>
      </g>
    `;
  }

  return '';
}

function renderAnimePoseFx(spec, dyn) {
  const ink = '#1F1229';
  const accent = spec.eyeColor;
  switch (dyn.fx) {
    case 'thinking':
      return `
        <g transform="translate(248, 72)">
          <circle cx="-14" cy="36" r="4.2" fill="#FFFFFF" stroke="${ink}" stroke-width="2.2"/>
          <circle cx="-5" cy="24" r="5.6" fill="#FFFFFF" stroke="${ink}" stroke-width="2.2"/>
          <path d="M -4 -2 C -4 -14 14 -14 14 -2 C 14 5 5 7 5 13" fill="none" stroke="${ink}" stroke-width="7.2" stroke-linecap="round"/>
          <path d="M -4 -2 C -4 -14 14 -14 14 -2 C 14 5 5 7 5 13" fill="none" stroke="#FBBF24" stroke-width="4" stroke-linecap="round"/>
          <circle cx="5" cy="21" r="3.3" fill="#FBBF24" stroke="${ink}" stroke-width="2"/>
        </g>
      `;
    case 'alert':
      return `
        <g>
          <g transform="translate(252, 64) rotate(10)">
            <rect x="-5" y="-22" width="10" height="28" rx="5" fill="#F43F5E" stroke="${ink}" stroke-width="2.6"/>
            <circle cx="0" cy="15" r="5.2" fill="#F43F5E" stroke="${ink}" stroke-width="2.6"/>
          </g>
          <path d="M 224 106 C 230 116 232 126 224 130 C 216 126 218 116 224 106 Z" fill="#38BDF8" stroke="${ink}" stroke-width="2.3"/>
          <circle cx="222" cy="120" r="2" fill="#FFFFFF"/>
        </g>
      `;
    case 'happy':
      return `
        <g>
          <path d="M 56 68 l 3.8 -10.5 l 3.8 10.5 l 10.5 3.8 l -10.5 3.8 l -3.8 10.5 l -3.8 -10.5 l -10.5 -3.8 Z" fill="#FDE047" stroke="${ink}" stroke-width="2.1" stroke-linejoin="round"/>
          <path d="M 244 46 l 2.8 -8 l 2.8 8 l 8 2.8 l -8 2.8 l -2.8 8 l -2.8 -8 l -8 -2.8 Z" fill="#F472B6" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>
          <!-- Music note shifted cleanly outward-up clear of twin-tails and ears -->
          <g transform="translate(262, 72)">
            <path d="M 0 18 L 0 -4 L 16 -8 L 16 12" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            <ellipse cx="-5" cy="19" rx="5.2" ry="3.8" fill="${accent}" stroke="${ink}" stroke-width="2.1"/>
            <ellipse cx="11" cy="13" rx="5.2" ry="3.8" fill="${accent}" stroke="${ink}" stroke-width="2.1"/>
          </g>
        </g>
      `;
    case 'sleep':
      // Crisp pure-SVG vector `z Z Z` paths (zero OS font rendering glitches on Light/Dark!)
      return `
        <g stroke-linecap="round" stroke-linejoin="round" fill="none">
          <!-- Small z -->
          <path d="M 218 90 L 230 90 L 218 102 L 230 102" stroke="${ink}" stroke-width="7"/>
          <path d="M 218 90 L 230 90 L 218 102 L 230 102" stroke="#FFFFFF" stroke-width="3.4"/>
          <!-- Medium Z -->
          <path d="M 235 66 L 251 66 L 235 83 L 251 83" stroke="${ink}" stroke-width="7.8"/>
          <path d="M 235 66 L 251 66 L 235 83 L 251 83" stroke="#E0F2FE" stroke-width="4"/>
          <!-- Large Z -->
          <path d="M 255 40 L 275 40 L 255 61 L 275 61" stroke="${ink}" stroke-width="8.4"/>
          <path d="M 255 40 L 275 40 L 255 61 L 275 61" stroke="#38BDF8" stroke-width="4.4"/>
        </g>
      `;
    case 'working':
      // Crisp floating `>_` holo-terminal badge positioned cleanly upper-left (zero katana/hair collision!)
      return `
        <g transform="translate(56, 76)">
          <rect x="-24" y="-15" width="48" height="30" rx="8" fill="#0F172A" stroke="${accent}" stroke-width="2.6"/>
          <path d="M -13 -5 L -4 0 L -13 5" fill="none" stroke="${accent}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 2 5 L 13 5" stroke="#F472B6" stroke-width="3.2" stroke-linecap="round"/>
        </g>
      `;
    case 'typing':
      return `
        <g>
          <path d="M 118 228 L 106 220 M 202 228 L 214 220 M 160 224 L 160 214" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
        </g>
      `;
    case 'peek':
      return `
        <path d="M 250 76 l 3.5 -10 l 3.5 10 l 10 3.5 l -10 3.5 l -3.5 10 l -3.5 -10 l -10 -3.5 Z" fill="#FDE047" stroke="${ink}" stroke-width="2.1"/>
      `;
    case 'groove':
      return `
        <g>
          <path d="M 56 80 l 3 -8 l 3 8 l 8 3 l -8 3 l -3 8 l -3 -8 l -8 -3 Z" fill="#F472B6" stroke="${ink}" stroke-width="2"/>
          <path d="M 256 84 l 3 -8 l 3 8 l 8 3 l -8 3 l -3 8 l -3 -8 l -8 -3 Z" fill="${accent}" stroke="${ink}" stroke-width="2"/>
        </g>
      `;
    case 'shy':
      return `
        <path d="M 242 84 C 242 76 254 76 254 84 C 254 76 266 76 266 84 C 266 94 254 102 254 102 C 254 102 242 94 242 84 Z"
              fill="#FB7185" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      `;
    case 'walk-left':
      return `<path d="M 206 294 Q 218 292 226 286 M 212 300 Q 222 299 229 295" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>`;
    case 'walk-right':
      return `<path d="M 114 294 Q 102 292 94 286 M 108 300 Q 98 299 91 295" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>`;
    default:
      return '';
  }
}

export function renderAnimeChibiSvg(rawSpec, pose = 'idle', opts = {}) {
  const spec = normalizeSpec(rawSpec);
  const dyn = getPoseDynamics(pose);
  const uid = String(opts.uid || `ac${Math.abs(hashStr(JSON.stringify(spec) + pose))}`).replace(/[^a-zA-Z0-9_-]/g, '');
  const viewBox = opts.viewBox || '0 0 320 320';
  const ink = '#211528';
  const skin = spec.skinTone;
  const skinShade = shadeHex(skin, -18);
  const hairTop = shadeHex(spec.hairColor, 26);
  const hairBot = mixHex(spec.hairColor, spec.hairTipColor, 0.36);
  const suitTop = shadeHex(spec.suitColor, 24);
  const suitBot = shadeHex(spec.suitColor, -28);
  const eyeTop = shadeHex(spec.eyeColor, -55);
  const eyeBot = mixHex(spec.eyeColor, '#FFFFFF', 0.35);

  const hideHead = Boolean(opts.cleanBodyCrop);
  const effectiveSpec = hideHead ? { ...spec, gearProp: 'none' } : spec;
  const blushOp = dyn.blushStrength.toFixed(2);

  // Nendoroid soft rounded cheeks + cute petite chin (y=184 instead of long 190!)
  const headGroup = hideHead ? '' : `
    <g transform="translate(160, 146) rotate(${dyn.headTilt}) translate(-160, -146)">
      <ellipse cx="94" cy="148" rx="8" ry="11" fill="${skin}" stroke="${ink}" stroke-width="2.6"/>
      <ellipse cx="226" cy="148" rx="8" ry="11" fill="${skin}" stroke="${ink}" stroke-width="2.6"/>
      <path d="M 96 132 C 94 84 122 64 160 64 C 198 64 226 84 224 132
               C 224 164 202 183 160 185 C 118 183 96 164 96 132 Z"
            fill="url(#${uid}-skin)" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <g opacity="${blushOp}">
        <ellipse cx="113" cy="163" rx="15" ry="7.8" fill="url(#${uid}-blush)"/>
        <ellipse cx="207" cy="163" rx="15" ry="7.8" fill="url(#${uid}-blush)"/>
        <path d="M 108 165.5 L 111.5 160.5 M 114.5 165.5 L 118 160.5 M 202 165.5 L 205.5 160.5 M 208.5 165.5 L 212 160.5"
              stroke="#F43F5E" stroke-width="1.4" stroke-linecap="round" opacity="0.52"/>
      </g>
      <path d="M 159 158.5 L 160.6 160.2" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" opacity="0.34"/>
      ${renderAnimeEyes(spec, dyn, uid)}
      ${renderAnimeMouth(spec, dyn)}
      ${renderFrontHairAndHeadgear(spec, dyn, uid)}
    </g>
  `;

  const armsMarkup = renderArms(effectiveSpec, dyn);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="320" height="320">
  <defs>
    <linearGradient id="${uid}-skin" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skin}"/>
      <stop offset="100%" stop-color="${skinShade}"/>
    </linearGradient>
    <linearGradient id="${uid}-hair" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${hairTop}"/>
      <stop offset="68%" stop-color="${spec.hairColor}"/>
      <stop offset="100%" stop-color="${hairBot}"/>
    </linearGradient>
    <linearGradient id="${uid}-twintail" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${hairTop}"/>
      <stop offset="52%" stop-color="${spec.hairColor}"/>
      <stop offset="78%" stop-color="${mixHex(spec.hairColor, spec.hairTipColor, 0.55)}"/>
      <stop offset="100%" stop-color="${spec.hairTipColor}"/>
    </linearGradient>
    <linearGradient id="${uid}-backhair" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${mixHex(spec.hairColor, '#64748B', 0.24)}"/>
      <stop offset="70%" stop-color="${mixHex(spec.hairColor, '#475569', 0.34)}"/>
      <stop offset="100%" stop-color="${mixHex(spec.hairTipColor, '#334155', 0.48)}"/>
    </linearGradient>
    <radialGradient id="${uid}-blush" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FB7185" stop-opacity="0.72"/>
      <stop offset="62%" stop-color="#FDA4AF" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#FDA4AF" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${uid}-tail" x1="1" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="${shadeHex(spec.hairColor, -14)}"/>
      <stop offset="56%" stop-color="${spec.hairColor}"/>
      <stop offset="100%" stop-color="${spec.hairTipColor}"/>
    </linearGradient>
    <linearGradient id="${uid}-suit" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${suitTop}"/>
      <stop offset="100%" stop-color="${suitBot}"/>
    </linearGradient>
    <linearGradient id="${uid}-eye" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${eyeTop}"/>
      <stop offset="55%" stop-color="${spec.eyeColor}"/>
      <stop offset="100%" stop-color="${eyeBot}"/>
    </linearGradient>
  </defs>
  <g transform="translate(160, ${306 + dyn.bodyY}) rotate(${dyn.bodyTilt}) translate(-160, -306)">
    ${hideHead ? '' : renderBackHairAndTail(spec, dyn, uid)}
    ${dyn.armsInFront ? '' : armsMarkup}
    ${renderOutfitBody(effectiveSpec, dyn, uid)}
    ${headGroup}
    ${dyn.armsInFront ? armsMarkup : ''}
    ${hideHead ? '' : renderProp(spec, dyn)}
  </g>
  ${hideHead ? '' : renderAnimePoseFx(spec, dyn)}
</svg>`;
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

export function svgToDataUrl(svgString) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
}

export function buildAnimeSvgSpriteStrip(rawSpec) {
  const cell = 224;
  const totalW = cell * ANIME_POSES.length;
  const spec = normalizeSpec(rawSpec);
  const framesXml = ANIME_POSES.map((pose, idx) => {
    const innerSvg = renderAnimeChibiSvg(spec, pose, { uid: `sp${idx}` });
    const innerContent = innerSvg
      .replace(/^<svg[^>]*>/, '')
      .replace(/<\/svg>\s*$/, '');
    return `<svg x="${idx * cell}" y="0" width="${cell}" height="${cell}" viewBox="0 0 320 320">${innerContent}</svg>`;
  }).join('');
  const fullStrip = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${cell}" viewBox="0 0 ${totalW} ${cell}">${framesXml}</svg>`;
  return svgToDataUrl(fullStrip);
}

const _svgThumbCache = new Map();
export function renderAnimeThumbSvgUrl(rawSpec, cropMode = 'full') {
  const spec = normalizeSpec(rawSpec);
  const key = `${cropMode}|${spec.headStyle}|${spec.outfitStyle}|${spec.eyeStyle}|${spec.mouthStyle}|${spec.gearProp}|${spec.skinTone}|${spec.hairColor}|${spec.hairTipColor}|${spec.suitColor}|${spec.eyeColor}`;
  if (_svgThumbCache.has(key)) return _svgThumbCache.get(key);

  let viewBox = '32 22 256 290';
  let cleanBodyCrop = false;
  if (cropMode === 'head') viewBox = '54 16 212 184';
  else if (cropMode === 'face') viewBox = '90 106 140 90';
  else if (cropMode === 'body') {
    viewBox = '84 182 152 114';
    cleanBodyCrop = true;
  } else if (cropMode === 'prop') {
    viewBox = '84 112 206 192';
  }

  const svg = renderAnimeChibiSvg(spec, 'idle', { viewBox, cleanBodyCrop });
  const url = svgToDataUrl(svg);
  if (_svgThumbCache.size > 220) _svgThumbCache.clear();
  _svgThumbCache.set(key, url);
  return url;
}
