// Ember Atlas — a roguelike deckbuilder.
// You are Wren, cartographer of the Ashen Reaches. Chart a branching route
// across nine floors of cinder and tide, build a deck card by card, read
// every enemy's intent, and put out the Lantern Tyrant at the summit.
// Everything is seeded: the same seed always charts the same run.

const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- seeded RNG (mulberry32) ----------
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function makeRng(seedStr) {
  let a = hashSeed(seedStr) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    shuffle(arr) {
      const a2 = arr.slice();
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    },
  };
}

// ---------- cards ----------
// fx keys: dmg, hits, block, draw, energy, burn, weak, exposed, might,
// heal, gold, selfDmg, exhaust, all (hits every enemy), retainBlock(power)
const CARDS = {
  jab:      { name: 'Ember Jab', cost: 1, type: 'Attack', rarity: 'starter', icon: '🗡️', hue: '#f2a65a', text: 'Deal <b>7</b> damage.', fx: { dmg: 7 }, up: { text: 'Deal <b>10</b> damage.', fx: { dmg: 10 } } },
  chart:    { name: 'Chart a Guard', cost: 1, type: 'Skill', rarity: 'starter', icon: '🛡️', hue: '#57c7b8', text: 'Gain <b>6</b> Block.', fx: { block: 6 }, up: { text: 'Gain <b>9</b> Block.', fx: { block: 9 } } },
  survey:   { name: 'Quick Survey', cost: 0, type: 'Skill', rarity: 'starter', icon: '🧭', hue: '#e3b341', text: 'Draw <b>1</b> card. Gain <b>2</b> Block.', fx: { draw: 1, block: 2 }, up: { text: 'Draw <b>2</b> cards. Gain <b>2</b> Block.', fx: { draw: 2, block: 2 } } },
  kindle:   { name: 'Kindle', cost: 1, type: 'Attack', rarity: 'common', icon: '🔥', hue: '#ff7a2f', text: 'Deal <b>5</b> damage. Apply <b>3</b> Burn.', fx: { dmg: 5, burn: 3 }, up: { text: 'Deal <b>7</b> damage. Apply <b>5</b> Burn.', fx: { dmg: 7, burn: 5 } } },
  tidewall: { name: 'Tidewall', cost: 1, type: 'Skill', rarity: 'common', icon: '🌊', hue: '#3d8fc9', text: 'Gain <b>9</b> Block.', fx: { block: 9 }, up: { text: 'Gain <b>13</b> Block.', fx: { block: 13 } } },
  twin:     { name: 'Twin Pencils', cost: 1, type: 'Attack', rarity: 'common', icon: '✏️', hue: '#d9c27a', text: 'Deal <b>4</b> damage <b>twice</b>.', fx: { dmg: 4, hits: 2 }, up: { text: 'Deal <b>6</b> damage <b>twice</b>.', fx: { dmg: 6, hits: 2 } } },
  ink:      { name: 'Ink Splash', cost: 1, type: 'Skill', rarity: 'common', icon: '🖋️', hue: '#7a5fc0', text: 'Apply <b>2</b> Weak and <b>2</b> Exposed.', fx: { weak: 2, exposed: 2 }, up: { text: 'Apply <b>3</b> Weak and <b>3</b> Exposed.', fx: { weak: 3, exposed: 3 } } },
  stride:   { name: 'Long Stride', cost: 1, type: 'Skill', rarity: 'common', icon: '🥾', hue: '#7fc96b', text: 'Draw <b>2</b> cards.', fx: { draw: 2 }, up: { cost: 0, text: 'Draw <b>2</b> cards.', fx: { draw: 2 } } },
  ration:   { name: 'Trail Ration', cost: 1, type: 'Skill', rarity: 'common', icon: '🍞', hue: '#c98a4b', text: 'Heal <b>5</b>. Exhaust.', fx: { heal: 5, exhaust: 1 }, up: { text: 'Heal <b>9</b>. Exhaust.', fx: { heal: 9, exhaust: 1 } } },
  spark:    { name: 'Pocket Spark', cost: 0, type: 'Attack', rarity: 'common', icon: '⚡', hue: '#ffd94d', text: 'Deal <b>4</b> damage.', fx: { dmg: 4 }, up: { text: 'Deal <b>7</b> damage.', fx: { dmg: 7 } } },
  bulwark:  { name: 'Atlas Bulwark', cost: 2, type: 'Skill', rarity: 'uncommon', icon: '🏰', hue: '#57c7b8', text: 'Gain <b>16</b> Block.', fx: { block: 16 }, up: { text: 'Gain <b>22</b> Block.', fx: { block: 22 } } },
  wildfire: { name: 'Wildfire Page', cost: 2, type: 'Attack', rarity: 'uncommon', icon: '🌋', hue: '#e2543e', text: 'Deal <b>8</b> damage to <b>ALL</b> enemies. Apply <b>2</b> Burn to all.', fx: { dmg: 8, burn: 2, all: 1 }, up: { text: 'Deal <b>11</b> damage to <b>ALL</b> enemies. Apply <b>3</b> Burn to all.', fx: { dmg: 11, burn: 3, all: 1 } } },
  whet:     { name: 'Whet the Nib', cost: 1, type: 'Power', rarity: 'uncommon', icon: '💪', hue: '#e3b341', text: 'Gain <b>2</b> Might for this fight.', fx: { might: 2 }, up: { text: 'Gain <b>3</b> Might for this fight.', fx: { might: 3 } } },
  second:   { name: 'Second Wind', cost: 1, type: 'Skill', rarity: 'uncommon', icon: '🌬️', hue: '#9fd8cf', text: 'Gain <b>2</b> Energy. Exhaust.', fx: { energy: 2, exhaust: 1 }, up: { text: 'Gain <b>3</b> Energy. Exhaust.', fx: { energy: 3, exhaust: 1 } } },
  riposte:  { name: 'Riposte Ruler', cost: 1, type: 'Attack', rarity: 'uncommon', icon: '📐', hue: '#d9c27a', text: 'Deal <b>6</b> damage. Gain <b>6</b> Block.', fx: { dmg: 6, block: 6 }, up: { text: 'Deal <b>9</b> damage. Gain <b>9</b> Block.', fx: { dmg: 9, block: 9 } } },
  siphon:   { name: 'Cinder Siphon', cost: 1, type: 'Attack', rarity: 'uncommon', icon: '🩸', hue: '#c93b3b', text: 'Deal <b>8</b> damage. Heal <b>3</b>.', fx: { dmg: 8, heal: 3 }, up: { text: 'Deal <b>11</b> damage. Heal <b>5</b>.', fx: { dmg: 11, heal: 5 } } },
  anchor:   { name: 'Drop Anchor', cost: 2, type: 'Power', rarity: 'uncommon', icon: '⚓', hue: '#3d8fc9', text: 'Your Block no longer expires at turn start.', fx: { retainBlock: 1 }, up: { cost: 1, text: 'Your Block no longer expires at turn start.', fx: { retainBlock: 1 } } },
  barrage:  { name: 'Meteor Margin', cost: 2, type: 'Attack', rarity: 'rare', icon: '☄️', hue: '#ff7a2f', text: 'Deal <b>5</b> damage <b>4 times</b> to random enemies.', fx: { dmg: 5, hits: 4, random: 1 }, up: { text: 'Deal <b>7</b> damage <b>4 times</b> to random enemies.', fx: { dmg: 7, hits: 4, random: 1 } } },
  nova:     { name: 'Cartographer’s Nova', cost: 3, type: 'Attack', rarity: 'rare', icon: '💥', hue: '#ffd94d', text: 'Deal <b>24</b> damage. Apply <b>4</b> Burn.', fx: { dmg: 24, burn: 4 }, up: { text: 'Deal <b>32</b> damage. Apply <b>6</b> Burn.', fx: { dmg: 32, burn: 6 } } },
  phoenix:  { name: 'Phoenix Draft', cost: 2, type: 'Skill', rarity: 'rare', icon: '🦅', hue: '#ff9a4d', text: 'Heal <b>12</b>. Draw <b>2</b>. Exhaust.', fx: { heal: 12, draw: 2, exhaust: 1 }, up: { text: 'Heal <b>18</b>. Draw <b>3</b>. Exhaust.', fx: { heal: 18, draw: 3, exhaust: 1 } } },
  master:   { name: 'Master’s Compass', cost: 1, type: 'Power', rarity: 'rare', icon: '🧲', hue: '#e3b341', text: 'At the start of each turn, draw <b>1</b> extra card.', fx: { extraDraw: 1 }, up: { cost: 0, text: 'At the start of each turn, draw <b>1</b> extra card.', fx: { extraDraw: 1 } } },
  bargain:  { name: 'Ashen Bargain', cost: 0, type: 'Skill', rarity: 'uncommon', icon: '🤝', hue: '#7a5fc0', text: 'Lose <b>4</b> HP. Gain <b>2</b> Energy and draw <b>2</b>.', fx: { selfDmg: 4, energy: 2, draw: 2 }, up: { text: 'Lose <b>2</b> HP. Gain <b>2</b> Energy and draw <b>2</b>.', fx: { selfDmg: 2, energy: 2, draw: 2 } } },
  gild:     { name: 'Gilded Margin', cost: 1, type: 'Attack', rarity: 'uncommon', icon: '🪙', hue: '#e3b341', text: 'Deal <b>6</b> damage. Gain <b>12</b> cinders.', fx: { dmg: 6, gold: 12 }, up: { text: 'Deal <b>9</b> damage. Gain <b>20</b> cinders.', fx: { dmg: 9, gold: 20 } } },
  soot:     { name: 'Soot in the Pages', cost: 1, type: 'Curse', rarity: 'curse', icon: '🌑', hue: '#4a3a5e', text: 'Unplayable. At end of turn, lose <b>2</b> HP.', fx: { curse: 1 }, up: { text: 'Unplayable.', fx: { curse: 1 } } },
};
const REWARD_POOL = Object.keys(CARDS).filter((id) => !['starter', 'curse'].includes(CARDS[id].rarity));
let uidCounter = 1;
function makeCard(id, upgraded = false) { return { uid: uidCounter++, id, upgraded }; }
function cardDef(card) {
  const base = CARDS[card.id];
  if (!card.upgraded || !base.up) return base;
  return { ...base, ...base.up, name: base.name + '+', fx: base.up.fx };
}
function starterDeck() {
  return ['jab', 'jab', 'jab', 'jab', 'chart', 'chart', 'chart', 'chart', 'survey', 'kindle']
    .map((id) => makeCard(id));
}

// ---------- enemies ----------
// moves: {kind:'attack'|'multi'|'block'|'buff'|'debuff'|'burn', n, hits, label}
const ENEMIES = {
  sootling: { name: 'Sootling', role: 'a cough with ambitions', hp: [26, 32], art: 'soot', moves: [
    { kind: 'attack', n: 7 }, { kind: 'attack', n: 5, hits: 2 }, { kind: 'debuff', n: 1, what: 'weak' } ] },
  tideImp: { name: 'Tide Imp', role: 'splashes first, asks never', hp: [30, 38], art: 'imp', moves: [
    { kind: 'attack', n: 9 }, { kind: 'block', n: 9 }, { kind: 'attack', n: 6 }, { kind: 'buff', n: 2 } ] },
  kilnHound: { name: 'Kiln Hound', role: 'good boy, bad furnace', hp: [38, 46], art: 'hound', moves: [
    { kind: 'attack', n: 11 }, { kind: 'burn', n: 3 }, { kind: 'attack', n: 7, hits: 2 } ] },
  paperWraith: { name: 'Paper Wraith', role: 'unfinished maps, unfinished business', hp: [34, 42], art: 'wraith', moves: [
    { kind: 'attack', n: 8 }, { kind: 'debuff', n: 2, what: 'exposed' }, { kind: 'attack', n: 13 } ] },
  brassTortoise: { name: 'Brass Tortoise', role: 'slow, armoured, smug', hp: [52, 62], art: 'tortoise', moves: [
    { kind: 'block', n: 14 }, { kind: 'attack', n: 10 }, { kind: 'block', n: 8 }, { kind: 'attack', n: 15 } ] },
  cinderMoth: { name: 'Cinder Moth', role: 'drawn to your lantern. and you', hp: [28, 34], art: 'moth', moves: [
    { kind: 'attack', n: 5, hits: 3 }, { kind: 'buff', n: 2 }, { kind: 'attack', n: 10 } ] },
  bellGolem: { name: 'Bell Golem', role: 'it tolls, therefore it is', hp: [66, 78], art: 'golem', elite: true, moves: [
    { kind: 'attack', n: 16 }, { kind: 'block', n: 16 }, { kind: 'attack', n: 9, hits: 2 }, { kind: 'buff', n: 3 } ] },
  widow: { name: 'The Chart Widow', role: 'she collects routes home', hp: [72, 84], art: 'widow', elite: true, moves: [
    { kind: 'debuff', n: 2, what: 'weak' }, { kind: 'attack', n: 14 }, { kind: 'burn', n: 4 }, { kind: 'attack', n: 8, hits: 3 } ] },
  tyrant: { name: 'THE LANTERN TYRANT', role: 'keeper of every road not taken', hp: [138, 138], art: 'tyrant', boss: true, moves: [
    { kind: 'attack', n: 15 }, { kind: 'burn', n: 5 }, { kind: 'block', n: 20 },
    { kind: 'attack', n: 9, hits: 3 }, { kind: 'buff', n: 3 }, { kind: 'attack', n: 22 } ] },
};
const RELICS = {
  emberHeart: { name: 'Ember Heart', icon: '❤️‍🔥', text: 'Heal 4 HP after every combat.' },
  brassKey:   { name: 'Brass Key', icon: '🗝️', text: 'Start each combat with 8 Block.' },
  wideMargin: { name: 'Wide Margin', icon: '📖', text: 'Draw 1 extra card on turn 1.' },
  luckyCoin:  { name: 'Lucky Cinder', icon: '🪙', text: 'Gain 25% more cinders.' },
  thornInk:   { name: 'Thorn Ink', icon: '🌵', text: 'Attackers take 3 damage back.' },
  secondLamp: { name: 'Second Lamp', icon: '🏮', text: '+1 Energy on turn 1 of each combat.' },
};
const TONICS = {
  heal:   { name: 'Mending Tonic', icon: '🧪', text: 'Heal 14 HP.' },
  energy: { name: 'Spark Tonic', icon: '🍶', text: 'Gain 2 Energy (combat).' },
  fire:   { name: 'Ember Tonic', icon: '🏺', text: 'Deal 14 damage to a random enemy (combat).' },
};
const NODE_META = {
  combat: { icon: '⚔️', label: 'Fight' }, elite: { icon: '💀', label: 'Elite' },
  rest: { icon: '🔥', label: 'Rest' }, shop: { icon: '🛒', label: 'Shop' },
  event: { icon: '❓', label: 'Event' }, boss: { icon: '🏮', label: 'BOSS' },
  start: { icon: '🧭', label: 'Start' },
};

// ---------- original SVG creature art ----------
function creatureArt(kind, size = 170) {
  const body = {
    soot: `<ellipse cx="100" cy="118" rx="58" ry="50" fill="#3a3230"/><ellipse cx="100" cy="118" rx="58" ry="50" fill="url(#g)"/>
      <circle cx="78" cy="108" r="10" fill="#ffd94d"/><circle cx="122" cy="108" r="10" fill="#ffd94d"/>
      <circle cx="78" cy="108" r="4" fill="#1d140d"/><circle cx="122" cy="108" r="4" fill="#1d140d"/>
      <path d="M78 140 Q100 126 122 140" stroke="#ffb347" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M52 84 q-16-22-4-38 M148 84 q16-22 4-38" stroke="#5a4a42" stroke-width="9" fill="none" stroke-linecap="round"/>`,
    imp: `<path d="M100 30 Q150 70 142 128 Q136 168 100 168 Q64 168 58 128 Q50 70 100 30Z" fill="#2e8f86"/>
      <path d="M100 30 Q150 70 142 128 Q136 168 100 168 Q120 110 100 30Z" fill="#57c7b8" opacity=".65"/>
      <circle cx="80" cy="104" r="9" fill="#fff"/><circle cx="120" cy="104" r="9" fill="#fff"/>
      <circle cx="80" cy="106" r="4" fill="#123"/><circle cx="120" cy="106" r="4" fill="#123"/>
      <path d="M76 138 Q100 152 124 136" stroke="#0f3d38" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M62 62 q-24-6-30-28 M138 62 q24-6 30-28" stroke="#57c7b8" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    hound: `<ellipse cx="102" cy="122" rx="62" ry="42" fill="#8a4a20"/><circle cx="52" cy="96" r="34" fill="#a85a28"/>
      <path d="M34 74 L22 38 L52 58Z" fill="#5f2d0f"/><path d="M70 70 L76 34 L92 62Z" fill="#5f2d0f"/>
      <ellipse cx="30" cy="108" rx="18" ry="13" fill="#c97a3a"/><circle cx="16" cy="104" r="6" fill="#241407"/>
      <circle cx="52" cy="92" r="6" fill="#ffd94d"/><path d="M158 104 q30-14 26-44" stroke="#8a4a20" stroke-width="11" fill="none" stroke-linecap="round"/>
      <circle cx="186" cy="54" r="13" fill="#ff7a2f"/><circle cx="186" cy="54" r="7" fill="#ffd94d"/>
      <path d="M74 156 v22 M128 156 v22" stroke="#5f2d0f" stroke-width="13" stroke-linecap="round"/>
      <path d="M84 104 q10 16 0 32 M110 100 q10 18 0 36" stroke="#ffb347" stroke-width="5" fill="none"/>`,
    wraith: `<path d="M100 24 Q152 44 148 110 L140 172 L122 146 L104 174 L88 148 L70 172 L58 140 Q48 52 100 24Z" fill="#e8dcc0"/>
      <path d="M100 24 Q152 44 148 110 L140 172 L122 146 L116 52Z" fill="#d8c9a4"/>
      <ellipse cx="80" cy="88" rx="9" ry="14" fill="#2c2138"/><ellipse cx="120" cy="88" rx="9" ry="14" fill="#2c2138"/>
      <ellipse cx="100" cy="124" rx="11" ry="17" fill="#2c2138"/>
      <path d="M62 58 q38-18 76 0 M66 150 q34 12 68 0" stroke="#a8845a" stroke-width="3" stroke-dasharray="6 5" fill="none"/>`,
    tortoise: `<path d="M28 140 Q34 66 100 60 Q166 66 172 140Z" fill="#b08a3e"/>
      <path d="M52 132 Q58 84 100 78 Q142 84 148 132Z" fill="#c9a24d"/>
      <path d="M100 78 v54 M64 96 l72 26 M136 96 l-72 26" stroke="#7a5a24" stroke-width="4"/>
      <circle cx="182" cy="122" r="19" fill="#8a9a5b"/><circle cx="188" cy="118" r="4" fill="#1d140d"/>
      <path d="M52 146 v24 M140 146 v24" stroke="#8a9a5b" stroke-width="15" stroke-linecap="round"/>
      <circle cx="100" cy="52" r="12" fill="#e3b341"/><path d="M100 34 v-14 M84 40 l-10-10 M116 40 l10-10" stroke="#e3b341" stroke-width="5" stroke-linecap="round"/>`,
    moth: `<ellipse cx="52" cy="86" rx="48" ry="30" fill="#7a5fc0" transform="rotate(-28 52 86)"/>
      <ellipse cx="148" cy="86" rx="48" ry="30" fill="#9378d8" transform="rotate(28 148 86)"/>
      <ellipse cx="60" cy="134" rx="38" ry="22" fill="#5e469e" transform="rotate(24 60 134)"/>
      <ellipse cx="140" cy="134" rx="38" ry="22" fill="#6d54b4" transform="rotate(-24 140 134)"/>
      <circle cx="48" cy="80" r="11" fill="#ffb347"/><circle cx="152" cy="80" r="11" fill="#ffb347"/>
      <ellipse cx="100" cy="116" rx="17" ry="46" fill="#3a2a18"/><circle cx="100" cy="66" r="19" fill="#4a341c"/>
      <circle cx="93" cy="62" r="5" fill="#ffd94d"/><circle cx="107" cy="62" r="5" fill="#ffd94d"/>
      <path d="M88 50 q-16-24-34-26 M112 50 q16-24 34-26" stroke="#3a2a18" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    golem: `<path d="M62 62 Q100 30 138 62 L148 150 Q100 172 52 150Z" fill="#c9a24d"/>
      <path d="M62 62 Q100 30 138 62 L142 104 Q100 88 58 104Z" fill="#e3b341"/>
      <rect x="88" y="18" width="24" height="22" rx="6" fill="#8a6a2e"/>
      <circle cx="80" cy="104" r="8" fill="#241407"/><circle cx="120" cy="104" r="8" fill="#241407"/>
      <circle cx="80" cy="104" r="3" fill="#ffd94d"/><circle cx="120" cy="104" r="3" fill="#ffd94d"/>
      <path d="M64 138 Q100 154 136 138" stroke="#7a5a24" stroke-width="6" fill="none"/>
      <path d="M54 92 q-34 16-30 58 M146 92 q34 16 30 58" stroke="#a8843a" stroke-width="17" fill="none" stroke-linecap="round"/>
      <circle cx="100" cy="128" r="10" fill="#7a5a24"/>`,
    widow: `<path d="M100 20 L146 176 L54 176Z" fill="#2c2138"/><path d="M100 20 L146 176 L100 176Z" fill="#3d2f4e"/>
      <circle cx="100" cy="62" r="27" fill="#e8dcc0"/>
      <path d="M72 56 Q100 22 128 56 L122 40 Q100 26 78 40Z" fill="#1d1428"/>
      <circle cx="90" cy="62" r="4.5" fill="#2c2138"/><circle cx="110" cy="62" r="4.5" fill="#2c2138"/>
      <path d="M90 80 Q100 74 110 80" stroke="#8a2a3a" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M66 120 q-30 8-38 36 M134 120 q30 8 38 36" stroke="#2c2138" stroke-width="13" fill="none" stroke-linecap="round"/>
      <path d="M78 130 h44 M84 148 h32" stroke="#b7a6e8" stroke-width="3" stroke-dasharray="5 4"/>`,
    tyrant: `<path d="M58 46 h84 l12 112 q-54 22-108 0Z" fill="#4a2c14"/>
      <path d="M66 58 h68 l8 92 q-42 16-84 0Z" fill="#ff9a3d"/>
      <path d="M74 66 h52 l6 76 q-32 12-64 0Z" fill="#ffd94d"/>
      <circle cx="88" cy="98" r="7" fill="#5a2404"/><circle cx="112" cy="98" r="7" fill="#5a2404"/>
      <path d="M82 126 Q100 112 118 126" stroke="#5a2404" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M52 46 h96 M62 30 h76" stroke="#2c1a0c" stroke-width="11" stroke-linecap="round"/>
      <circle cx="100" cy="16" r="11" fill="#e3b341"/>
      <path d="M50 92 q-36 10-42 48 M150 92 q36 10 42 48" stroke="#4a2c14" stroke-width="16" fill="none" stroke-linecap="round"/>
      <circle cx="8" cy="146" r="12" fill="#ff7a2f"/><circle cx="192" cy="146" r="12" fill="#ff7a2f"/>`,
    hero: `<path d="M100 34 Q138 52 134 104 L142 176 L58 176 L66 104 Q62 52 100 34Z" fill="#2e6f68"/>
      <path d="M100 34 Q138 52 134 104 L142 176 L100 176Z" fill="#35907f"/>
      <circle cx="100" cy="62" r="26" fill="#f0c8a0"/>
      <path d="M70 58 Q74 28 104 30 Q130 32 130 60 Q116 44 100 46 Q82 44 70 58Z" fill="#5a3418"/>
      <circle cx="91" cy="62" r="3.6" fill="#241407"/><circle cx="109" cy="62" r="3.6" fill="#241407"/>
      <path d="M92 76 Q100 81 108 76" stroke="#8a4a20" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M68 108 q-26 14-24 44 M132 108 q26 6 34-16" stroke="#2e6f68" stroke-width="15" fill="none" stroke-linecap="round"/>
      <rect x="152" y="66" width="30" height="42" rx="7" fill="#4a2c14"/><rect x="158" y="73" width="18" height="28" rx="4" fill="#ffd94d"/>
      <path d="M167 66 v-12 M156 54 h22" stroke="#4a2c14" stroke-width="6" stroke-linecap="round"/>
      <rect x="76" y="118" width="48" height="36" rx="5" fill="#f3e5c8" transform="rotate(-5 100 136)"/>
      <path d="M84 130 q14-8 30 0 M84 142 q14-8 30 0" stroke="#a8845a" stroke-width="3" fill="none"/>`,
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" role="img" aria-label="${kind}">
    <defs><radialGradient id="g" cx="38%" cy="30%"><stop offset="0%" stop-color="#ffffff" stop-opacity=".28"/>
    <stop offset="60%" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>${body[kind] || body.soot}</svg>`;
}

// ---------- sound (WebAudio, no assets) ----------
let audioCtx = null, soundOn = true;
function beep(freq, dur = 0.12, type = 'triangle', gain = 0.08, slide = 0) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* sound is optional */ }
}
const sfx = {
  play: () => beep(520, 0.1, 'triangle', 0.07, 240),
  hit: () => beep(160, 0.16, 'sawtooth', 0.09, -90),
  block: () => beep(300, 0.12, 'square', 0.05, -60),
  hurt: () => beep(220, 0.2, 'sawtooth', 0.09, -120),
  coin: () => { beep(880, 0.09, 'sine', 0.08); setTimeout(() => beep(1320, 0.14, 'sine', 0.08), 70); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'triangle', 0.09), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.26, 'triangle', 0.09), i * 160)),
  turn: () => beep(440, 0.09, 'sine', 0.06, 110),
};

// ---------- game state ----------
const FLOORS = 9; // 8 charted floors + the Tyrant
let G = null;
function newRun(seedStr) {
  const rng = makeRng(seedStr);
  G = {
    seed: seedStr, rng, screen: 'map', floor: 0, nodeId: 'start',
    hp: 72, maxHp: 72, gold: 90, deck: starterDeck(), relics: [], tonics: ['heal', null],
    map: genMap(rng), combat: null, reward: null, shop: null, event: null,
    stats: { fights: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, turns: 0 },
    log: [], selected: null, busy: false, over: null,
  };
  log(`A new atlas opens. Seed “${seedStr}” — chart a route to the Lantern Tyrant.`, 'sys');
  render();
}
function genMap(rng) {
  const floors = [[{ id: 'start', type: 'start', x: 50, next: [] }]];
  for (let f = 1; f < FLOORS; f++) {
    const count = f === FLOORS - 1 ? 1 : rng.int(2, 4);
    const row = [];
    for (let i = 0; i < count; i++) {
      let type;
      if (f === FLOORS - 1) type = 'boss';
      else if (f === 1) type = 'combat';
      else if (f === FLOORS - 2) type = rng.pick(['rest', 'shop', 'elite']);
      else {
        const r = rng.next();
        type = r < 0.46 ? 'combat' : r < 0.60 ? 'event' : r < 0.73 ? 'elite' : r < 0.87 ? 'rest' : 'shop';
      }
      row.push({ id: `f${f}n${i}`, type, x: count === 1 ? 50 : 16 + (68 * i) / (count - 1) + rng.int(-4, 4), next: [] });
    }
    floors.push(row);
  }
  for (let f = 0; f < FLOORS - 1; f++) {
    const cur = floors[f], nxt = floors[f + 1];
    for (const node of cur) {
      const sorted = nxt.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.62)) node.next.push(sorted[1].id);
    }
    for (const node of nxt) { // every node reachable from somewhere
      if (!cur.some((c) => c.next.includes(node.id))) {
        const near = cur.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x))[0];
        near.next.push(node.id);
      }
    }
  }
  return floors;
}
function nodeById(id) { for (const row of G.map) for (const n of row) if (n.id === id) return n; return null; }
function log(msg, cls = '') { G.log.push({ msg, cls }); if (G.log.length > 60) G.log.shift(); }
function hasRelic(id) { return G.relics.includes(id); }
function gainGold(n) { const got = Math.round(n * (hasRelic('luckyCoin') ? 1.25 : 1)); G.gold += got; return got; }

// ---------- combat ----------
function encounterFor(node) {
  const f = G.floor;
  if (node.type === 'boss') return ['tyrant'];
  if (node.type === 'elite') return [G.rng.pick(['bellGolem', 'widow'])];
  const pool = f <= 2 ? ['sootling', 'tideImp', 'cinderMoth']
    : f <= 5 ? ['sootling', 'tideImp', 'kilnHound', 'paperWraith', 'cinderMoth']
    : ['kilnHound', 'paperWraith', 'brassTortoise', 'cinderMoth', 'tideImp'];
  const n = f <= 1 ? 1 : G.rng.chance(0.45) ? 2 : 1;
  return Array.from({ length: n }, () => G.rng.pick(pool));
}
function startCombat(node) {
  const enemies = encounterFor(node).map((id, i) => {
    const def = ENEMIES[id];
    const hp = G.rng.int(def.hp[0], def.hp[1]) + (def.boss ? 0 : Math.max(0, G.floor - 3) * 2);
    return { key: `${id}-${i}`, id, def, hp, maxHp: hp, block: 0, burn: 0, weak: 0, exposed: 0, might: 0, intent: null, moveIdx: G.rng.int(0, def.moves.length - 1) };
  });
  G.combat = {
    node, enemies, turn: 0, energy: 0, maxEnergy: 3,
    drawPile: G.rng.shuffle(G.deck.map((c) => ({ ...c }))), hand: [], discard: [], exhaust: [],
    block: hasRelic('brassKey') ? 8 : 0, might: 0, weak: 0, exposed: 0, burn: 0,
    retainBlock: false, extraDraw: 0, over: false,
  };
  G.screen = 'combat'; G.selected = null; G.stats.fights++;
  if (node.type === 'elite') G.stats.elites++;
  log(node.type === 'boss' ? '🏮 The Lantern Tyrant unfolds every road you never took.'
    : `⚔️ ${enemies.map((e) => e.def.name).join(' and ')} block${enemies.length > 1 ? '' : 's'} the path!`, 'sys');
  for (const e of enemies) rollIntent(e);
  startTurn(true);
}
function rollIntent(e) {
  e.intent = e.def.moves[e.moveIdx % e.def.moves.length];
  e.moveIdx++;
}
function intentView(e) {
  const m = e.intent;
  const atk = (n) => Math.max(0, Math.floor((n + e.might) * (e.weak > 0 ? 0.75 : 1)));
  if (m.kind === 'attack') return { icon: '⚔️', label: m.hits ? `Attack ${atk(m.n)}×${m.hits}` : `Attack ${atk(m.n)}`, sub: 'intent' };
  if (m.kind === 'block') return { icon: '🛡️', label: `Block ${m.n}`, sub: 'intent' };
  if (m.kind === 'buff') return { icon: '💪', label: `+${m.n} Might`, sub: 'intent' };
  if (m.kind === 'burn') return { icon: '🔥', label: `Burn ${m.n}`, sub: 'intent' };
  return { icon: '🖋️', label: `${m.what === 'weak' ? 'Weak' : 'Exposed'} ${m.n}`, sub: 'intent' };
}
function drawCards(n) {
  const c = G.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discard.length) break;
      c.drawPile = G.rng.shuffle(c.discard); c.discard = [];
      log('Discard pile shuffled back into the deck.', 'sys');
    }
    if (c.hand.length < 10) c.hand.push(c.drawPile.pop());
    else c.discard.push(c.drawPile.pop());
  }
}
function startTurn(first = false) {
  const c = G.combat;
  c.turn++; G.stats.turns++;
  if (!first && !c.retainBlock) c.block = 0;
  c.energy = c.maxEnergy + (first && hasRelic('secondLamp') ? 1 : 0);
  if (c.burn > 0) { hurtHero(c.burn, 'Burn'); c.burn = Math.max(0, c.burn - 1); if (checkEnd()) return; }
  drawCards(5 + c.extraDraw + (first && hasRelic('wideMargin') ? 1 : 0));
  log(`— Turn ${c.turn}: draw up, ${c.energy} energy. Read the intents! —`, 'sys');
  sfx.turn(); render();
}
function needsTarget(card) {
  const fx = cardDef(card).fx;
  return !fx.curse && (fx.dmg || fx.burn || fx.weak || fx.exposed) && !fx.all && !fx.random;
}
function playable(card) {
  const c = G.combat;
  return c && !c.over && !G.busy && !cardDef(card).fx.curse && cardDef(card).cost <= c.energy;
}
function damageEnemy(e, raw, source) {
  const c = G.combat;
  let dmg = Math.max(0, raw + c.might);
  if (e.exposed > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(e.block, dmg);
  e.block -= blocked; dmg -= blocked;
  e.hp -= dmg; G.stats.damageDealt += dmg;
  floaterAt(`[data-enemy="${e.key}"]`, dmg > 0 ? `-${dmg}` : 'Blocked!', dmg > 0 ? 'hurt' : 'block');
  flash(`[data-enemy="${e.key}"]`, 'hit');
  log(`${source} hits ${e.def.name} for ${dmg}${blocked ? ` (${blocked} blocked)` : ''}.`, 'dmg');
  if (e.hp <= 0) log(`💀 ${e.def.name} crumbles into loose pages.`, 'sys');
  sfx.hit();
}
function hurtHero(raw, source) {
  const c = G.combat;
  let dmg = raw;
  if (c && c.exposed > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = c ? Math.min(c.block, dmg) : 0;
  if (c) c.block -= blocked;
  dmg -= blocked;
  G.hp -= dmg;
  floaterAt('#hero-box', dmg > 0 ? `-${dmg}` : 'Blocked!', dmg > 0 ? 'hurt' : 'block');
  flash('#hero-box', 'hit');
  log(`${source} hits Wren for ${dmg}${blocked ? ` (${blocked} blocked)` : ''}.`, 'dmg');
  if (dmg > 0) sfx.hurt(); else sfx.block();
  return dmg;
}
function healHero(n) {
  const got = Math.min(n, G.maxHp - G.hp);
  G.hp += got;
  if (got > 0) { log(`Wren heals ${got} HP.`, 'heal'); floaterAt('#hero-box', `+${got}`, 'heal'); }
  return got;
}
function playCard(card, target) {
  const c = G.combat, def = cardDef(card), fx = def.fx;
  if (!playable(card)) return;
  c.energy -= def.cost;
  c.hand = c.hand.filter((h) => h.uid !== card.uid);
  G.selected = null; G.stats.cardsPlayed++;
  sfx.play();
  const foes = c.enemies.filter((e) => e.hp > 0);
  const targets = fx.all ? foes : fx.random ? [] : target ? [target] : foes.slice(0, 1);
  if (fx.selfDmg) { G.hp -= fx.selfDmg; log(`The bargain bites: Wren loses ${fx.selfDmg} HP.`); floaterAt('#hero-box', `-${fx.selfDmg}`, 'hurt'); }
  if (fx.block) { c.block += fx.block; log(`${def.name}: +${fx.block} Block.`); floaterAt('#hero-box', `🛡️ ${c.block}`, 'block small'); sfx.block(); }
  if (fx.might) { c.might += fx.might; log(`${def.name}: +${fx.might} Might — every attack hits harder.`); }
  if (fx.retainBlock) { c.retainBlock = true; log('Anchor dropped: Block will persist between turns.'); }
  if (fx.extraDraw) { c.extraDraw += fx.extraDraw; log('The compass spins: +1 card each turn.'); }
  if (fx.energy) { c.energy += fx.energy; log(`${def.name}: +${fx.energy} Energy.`); }
  if (fx.gold) { const g = gainGold(fx.gold); log(`Gilded! +${g} cinders.`); sfx.coin(); }
  if (fx.heal) healHero(fx.heal);
  if (fx.dmg) {
    const hits = fx.hits || 1;
    for (let h = 0; h < hits; h++) {
      if (fx.random) {
        const alive = c.enemies.filter((e) => e.hp > 0);
        if (!alive.length) break;
        damageEnemy(G.rng.pick(alive), fx.dmg, def.name);
      } else for (const t of targets) if (t.hp > 0) damageEnemy(t, fx.dmg, def.name);
    }
  }
  for (const t of targets) {
    if (t.hp <= 0) continue;
    if (fx.burn) { t.burn += fx.burn; log(`${t.def.name} catches ${fx.burn} Burn 🔥 (ticks each turn).`); }
    if (fx.weak) { t.weak += fx.weak; log(`${t.def.name} is Weakened — attacks deal 25% less.`); }
    if (fx.exposed) { t.exposed += fx.exposed; log(`${t.def.name} is Exposed — takes 50% more damage.`); }
  }
  if (fx.draw) drawCards(fx.draw);
  (fx.exhaust || def.type === 'Power' ? c.exhaust : c.discard).push(card);
  render();
  checkEnd();
}
function endTurn() {
  const c = G.combat;
  if (!c || c.over || G.busy) return;
  G.busy = true; G.selected = null;
  for (const card of c.hand) if (cardDef(card).fx.curse) { G.hp -= 2; log('Soot in the Pages stings for 2 HP.'); }
  c.discard.push(...c.hand); c.hand = [];
  if (c.weak > 0) c.weak--;
  if (c.exposed > 0) c.exposed--;
  render();
  if (checkEnd()) { G.busy = false; return; }
  let delay = 420;
  for (const e of c.enemies.filter((x) => x.hp > 0)) {
    setTimeout(() => { if (G.combat === c && !c.over) enemyAct(e); }, delay);
    delay += 620;
  }
  setTimeout(() => {
    G.busy = false;
    if (G.combat !== c || c.over) return;
    if (checkEnd()) return;
    for (const e of c.enemies) { if (e.weak > 0) e.weak--; if (e.exposed > 0) e.exposed--; if (e.hp > 0) rollIntent(e); }
    startTurn();
  }, delay + 260);
}
function enemyAct(e) {
  const c = G.combat, m = e.intent;
  flash(`[data-enemy="${e.key}"]`, 'lunge');
  if (e.burn > 0) {
    e.hp -= e.burn;
    log(`🔥 Burn ticks on ${e.def.name} for ${e.burn}.`, 'dmg');
    floaterAt(`[data-enemy="${e.key}"]`, `🔥-${e.burn}`, 'hurt small');
    e.burn = Math.max(0, e.burn - 1);
    if (e.hp <= 0) { log(`💀 ${e.def.name} burns down to a bookmark.`); render(); checkEnd(); return; }
  }
  e.block = 0;
  if (m.kind === 'attack') {
    const per = Math.max(0, Math.floor((m.n + e.might) * (e.weak > 0 ? 0.75 : 1)));
    for (let h = 0; h < (m.hits || 1); h++) {
      const dealt = hurtHero(per, e.def.name);
      if (dealt > 0 && hasRelic('thornInk') && e.hp > 0) { e.hp -= 3; log(`🌵 Thorn Ink pricks ${e.def.name} for 3.`); }
      if (G.hp <= 0) break;
    }
  } else if (m.kind === 'block') { e.block += m.n; log(`${e.def.name} braces behind ${m.n} Block.`); sfx.block(); }
  else if (m.kind === 'buff') { e.might += m.n; log(`${e.def.name} swells with +${m.n} Might.`); }
  else if (m.kind === 'burn') { c.burn += m.n; log(`${e.def.name} sets Wren smouldering: ${m.n} Burn.`); }
  else if (m.kind === 'debuff') { c[m.what] += m.n; log(`${e.def.name} leaves Wren ${m.what === 'weak' ? 'Weak' : 'Exposed'} (${m.n}).`); }
  render();
  checkEnd();
}
function checkEnd() {
  const c = G.combat;
  if (!c || c.over) return false;
  if (G.hp <= 0) {
    c.over = true; G.hp = 0; G.over = 'dead'; G.screen = 'end'; sfx.lose(); render();
    return true;
  }
  if (c.enemies.every((e) => e.hp <= 0)) {
    c.over = true;
    if (hasRelic('emberHeart')) healHero(4);
    if (c.node.type === 'boss') { G.over = 'won'; G.screen = 'end'; sfx.win(); render(); return true; }
    const gold = gainGold(c.node.type === 'elite' ? G.rng.int(45, 70) : G.rng.int(16, 32));
    G.reward = { gold, cards: rollRewardCards(c.node.type === 'elite'), node: c.node };
    G.screen = 'reward'; sfx.coin(); render();
    return true;
  }
  return false;
}
function rollRewardCards(elite) {
  const picks = [];
  const weights = REWARD_POOL.map((id) => {
    const r = CARDS[id].rarity;
    return { id, w: r === 'rare' ? (elite ? 3 : 1) : r === 'uncommon' ? 3 : 6 };
  });
  while (picks.length < 3) {
    let total = weights.reduce((s, x) => s + x.w, 0), roll = G.rng.next() * total, chosen = weights[0].id;
    for (const x of weights) { roll -= x.w; if (roll <= 0) { chosen = x.id; break; } }
    if (!picks.includes(chosen)) picks.push(chosen);
  }
  return picks;
}

// ---------- map nodes: rest / shop / event ----------
function visitNode(node) {
  G.nodeId = node.id;
  G.floor = G.map.findIndex((row) => row.includes(node));
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') return startCombat(node);
  if (node.type === 'rest') { G.screen = 'rest'; return render(); }
  if (node.type === 'shop') {
    const cards = rollRewardCards(false).map((id) => ({ id, price: CARDS[id].rarity === 'rare' ? 150 : CARDS[id].rarity === 'uncommon' ? 95 : 60 }));
    const relicPool = Object.keys(RELICS).filter((r) => !G.relics.includes(r));
    G.shop = { cards, relic: relicPool.length ? G.rng.pick(relicPool) : null, relicPrice: 170, removed: false };
    G.screen = 'shop'; return render();
  }
  if (node.type === 'event') { G.event = rollEvent(); G.screen = 'event'; return render(); }
  render();
}
function backToMap() { G.screen = 'map'; G.combat = null; G.reward = null; G.shop = null; G.event = null; render(); }
function rollEvent() {
  return G.rng.pick([
    { icon: '🗿', title: 'The Tolling Statue', text: 'A stone cartographer holds out a palm worn smooth by a thousand travellers. “A memory for a road,” it rumbles.',
      choices: [
        { label: '🪙 Pay 40 cinders', sub: 'Gain a random relic', ok: () => G.gold >= 40, run: () => { G.gold -= 40; const pool = Object.keys(RELICS).filter((r) => !G.relics.includes(r)); if (pool.length) { const r = G.rng.pick(pool); G.relics.push(r); return `The statue bows. You gain ${RELICS[r].icon} ${RELICS[r].name}.`; } healHero(15); return 'It has nothing left to give but warmth. Heal 15.'; } },
        { label: '🩸 Offer a memory', sub: 'Lose 8 HP, upgrade a random card', run: () => { G.hp = Math.max(1, G.hp - 8); const c = G.rng.pick(G.deck.filter((x) => !x.upgraded)); if (c) c.upgraded = true; return c ? `It forgets your name; your ${CARDS[c.id].name} remembers more. Upgraded!` : 'It takes the memory and shrugs.'; } },
        { label: '🚶 Walk on', sub: 'Nothing happens', run: () => 'The statue watches you go. Probably.' },
      ] },
    { icon: '📚', title: 'A Library of Burned Books', text: 'Every spine is legible for exactly one heartbeat. One book is warm. One is humming. One is yours.',
      choices: [
        { label: '🔥 Take the warm book', sub: 'Add a random rare card', run: () => { const id = G.rng.pick(REWARD_POOL.filter((x) => CARDS[x].rarity === 'rare')); G.deck.push(makeCard(id)); return `${CARDS[id].icon} ${CARDS[id].name} joins your deck.`; } },
        { label: '🌑 Take your own book', sub: 'Heal 18, but add Soot in the Pages', run: () => { healHero(18); G.deck.push(makeCard('soot')); return 'You read how it ends. Comforting. Mostly. (+Soot curse)'; } },
        { label: '🚶 Walk on', sub: 'Nothing happens', run: () => 'Some shelves are best left shut.' },
      ] },
    { icon: '⛲', title: 'The Upside-Down Fountain', text: 'Water falls upward into a basin of sky. Pilgrims swear it mends whatever you dip in it — for a price in cinders.',
      choices: [
        { label: '🪙 Dip 30 cinders', sub: 'Heal 22 HP', ok: () => G.gold >= 30, run: () => { G.gold -= 30; healHero(22); return 'The water remembers being rain. You feel mended.'; } },
        { label: '🧪 Bottle some', sub: 'Gain a random tonic', run: () => { const t = G.rng.pick(Object.keys(TONICS)); const slot = G.tonics.indexOf(null); if (slot >= 0) G.tonics[slot] = t; return slot >= 0 ? `You bottle a ${TONICS[t].icon} ${TONICS[t].name}.` : 'Your tonic belt is full; you splash your boots instead.'; } },
        { label: '🚶 Walk on', sub: 'Nothing happens', run: () => 'Gravity files a complaint.' },
      ] },
  ]);
}
function useTonic(i) {
  const t = G.tonics[i];
  if (!t) return;
  if (t === 'heal') { healHero(14); }
  else if (!G.combat || G.screen !== 'combat') { flashHint('That tonic only works in combat.'); return; }
  else if (t === 'energy') { G.combat.energy += 2; log('Spark Tonic: +2 Energy.'); }
  else if (t === 'fire') {
    const alive = G.combat.enemies.filter((e) => e.hp > 0);
    if (!alive.length) return;
    damageEnemy(G.rng.pick(alive), 14, 'Ember Tonic');
  }
  G.tonics[i] = null; sfx.coin(); render();
  if (G.combat) checkEnd();
}

// ---------- rendering ----------
const stage = $('#stage'), hud = $('#hud'), hintbar = $('#hintbar');
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function render() {
  renderHud();
  ({ map: renderMap, combat: renderCombat, reward: renderReward, rest: renderRest,
     shop: renderShop, event: renderEvent, end: renderEnd }[G.screen] || renderMap)();
  $('#deck-count').textContent = G.deck.length;
}
function renderHud() {
  const relics = G.relics.map((r) => `<span class="hud-chip relic-chip" title="${esc(RELICS[r].name)} — ${esc(RELICS[r].text)}">${RELICS[r].icon}</span>`).join('');
  hud.innerHTML = `
    <span class="hud-chip" title="Health"><small>HP</small> ❤️ ${G.hp}/${G.maxHp}
      <span class="bar"><i style="width:${clamp((G.hp / G.maxHp) * 100, 0, 100)}%"></i></span></span>
    <span class="hud-chip" title="Cinders — spend them in shops"><small>Cinders</small> 🪙 ${G.gold}</span>
    <span class="hud-chip" title="Floor"><small>Floor</small> 🗺️ ${Math.max(1, G.floor)}/${FLOORS - 1}${G.floor >= FLOORS - 1 ? ' · BOSS' : ''}</span>
    <span class="hud-chip" title="Run seed — same seed, same chart"><small>Seed</small> 🌱 ${esc(G.seed)}</span>${relics}`;
}
function hint(html) { hintbar.innerHTML = html; }
function flashHint(msg) { hint(`⚠️ ${esc(msg)}`); }
function cardHtml(card, opts = {}) {
  const def = cardDef(card);
  const rarityIcon = { starter: '·', common: '◆', uncommon: '◆◆', rare: '★', curse: '☠' }[def.rarity];
  return `<div class="card r-${def.rarity} ${opts.cls || ''}" ${opts.attrs || ''}
      title="${esc(def.name)} — ${esc(def.type)} (${def.rarity})">
    <span class="cost">${def.cost}</span>${opts.key ? `<span class="key">${opts.key}</span>` : ''}
    <h4>${esc(def.name)}</h4>
    <div class="art" style="background:linear-gradient(160deg,${def.hue}55,${def.hue}cc)">${def.icon}</div>
    <div class="type">${def.type} · ${def.rarity}</div>
    <div class="text">${def.text}</div>
    <span class="rarity" style="color:${def.hue}">${rarityIcon}</span></div>`;
}
function statusChips(f, isHero) {
  const chips = [];
  if (f.block > 0) chips.push(`<span class="status-chip block" title="Block absorbs damage">🛡️ ${f.block} Block</span>`);
  if (f.might) chips.push(`<span class="status-chip good" title="Attacks deal +${f.might} damage">💪 ${f.might} Might</span>`);
  if (f.burn > 0) chips.push(`<span class="status-chip bad" title="Takes ${f.burn} damage each turn, then Burn drops by 1">🔥 ${f.burn} Burn</span>`);
  if (f.weak > 0) chips.push(`<span class="status-chip bad" title="Attacks deal 25% less for ${f.weak} turn(s)">🖋️ ${f.weak} Weak</span>`);
  if (f.exposed > 0) chips.push(`<span class="status-chip bad" title="Takes 50% more damage for ${f.exposed} turn(s)">🎯 ${f.exposed} Exposed</span>`);
  if (isHero && f.retainBlock) chips.push('<span class="status-chip good">⚓ Anchored</span>');
  if (isHero && f.extraDraw) chips.push(`<span class="status-chip good">🧲 +${f.extraDraw} draw</span>`);
  return chips.join('') || '<span class="status-chip" style="opacity:.55">no statuses</span>';
}
function tonicsHtml() {
  return `<div class="tonics">${G.tonics.map((t, i) => t
    ? `<button class="tonic" data-tonic="${i}" title="${esc(TONICS[t].name)} — ${esc(TONICS[t].text)}">${TONICS[t].icon}</button>`
    : '<span class="tonic empty" title="Empty tonic slot">·</span>').join('')}</div>`;
}

function renderMap() {
  const cur = nodeById(G.nodeId);
  const reachable = new Set(cur ? cur.next : []);
  const y = (f) => 94 - (f / (FLOORS - 1)) * 88; // % from top, boss at summit
  let paths = '';
  for (let f = 0; f < FLOORS - 1; f++) for (const n of G.map[f]) for (const id of n.next) {
    const t = nodeById(id);
    const lit = n.id === G.nodeId;
    paths += `<path class="path ${lit ? 'lit' : ''}" d="M ${n.x} ${y(f)} Q ${(n.x + t.x) / 2} ${(y(f) + y(f + 1)) / 2} ${t.x} ${y(f + 1)}" vector-effect="non-scaling-stroke"/>`;
  }
  let nodes = '';
  for (let f = 0; f < FLOORS; f++) {
    nodes += `<span class="floor-label" style="top:${y(f)}%">${f === 0 ? 'BASE' : f === FLOORS - 1 ? 'SUMMIT' : 'FLOOR ' + f}</span>`;
    for (const n of G.map[f]) {
      const meta = NODE_META[n.type];
      const cls = ['node', n.type === 'boss' ? 'boss' : '', n.type === 'elite' ? 'elite' : '',
        n.id === G.nodeId ? 'current' : '', reachable.has(n.id) ? 'reachable' : '',
        f < G.floor ? 'done' : ''].join(' ');
      nodes += `<button class="${cls}" style="left:${n.x}%;top:${y(f)}%" data-node="${n.id}"
        ${reachable.has(n.id) ? '' : 'disabled'} title="${meta.label} — floor ${f}">${meta.icon}<small>${meta.label}</small></button>`;
    }
  }
  const rank = { rare: 0, uncommon: 1, common: 2, starter: 3, curse: 4 };
  const preview = G.deck.slice().sort((a, b) => rank[cardDef(a).rarity] - rank[cardDef(b).rarity]).slice(0, 8).map((c) => {
    const d = cardDef(c);
    return `<div class="mini-card" title="${esc(d.name)}"><span class="mc-cost">${d.cost}</span><b>${d.icon} ${esc(d.name)}</b>${d.type}</div>`;
  }).join('');
  stage.innerHTML = `<div id="map-wrap">
    <aside id="map-side" class="panel">
      <h2>Chart your<br>route, Wren 🧭</h2>
      <p class="lore">Nine floors of cinder and tide stand between you and the
      <b>Lantern Tyrant</b>. Every room is a choice: fight for cards, rest to mend,
      gamble on the unknown — then put out the light at the summit.</p>
      <div class="legend">
        ${Object.entries(NODE_META).filter(([k]) => k !== 'start').map(([, m]) => `<span>${m.icon} ${m.label}</span>`).join('')}
      </div>
      <p class="lore">❤️ ${G.hp}/${G.maxHp} HP · 🪙 ${G.gold} cinders · 🂠 ${G.deck.length}-card deck
      ${G.relics.length ? '· relics ' + G.relics.map((r) => RELICS[r].icon).join(' ') : ''}</p>
      <div class="deck-strip"><h3>YOUR DECK (${G.deck.length} CARDS) — CLICK DECK, TOP-RIGHT, TO INSPECT</h3>
      <div class="mini-cards">${preview}</div></div>
    </aside>
    <section id="map-board" class="panel" aria-label="Map of rooms">
      <svg class="paths" viewBox="0 0 100 100" preserveAspectRatio="none">${paths}</svg>${nodes}
    </section></div>`;
  stage.querySelectorAll('[data-node]').forEach((el) =>
    el.addEventListener('click', () => { sfx.play(); visitNode(nodeById(el.dataset.node)); }));
  hint('🗺️ Click a <b>glowing room</b> to travel. The run ends at the summit — 🏮 boss, or your last breath. Keys: <b>D</b> deck · <b>H</b> help · <b>N</b> new run');
}

function renderCombat() {
  const c = G.combat;
  const sel = G.selected ? c.hand.find((h) => h.uid === G.selected) : null;
  const targeting = sel && needsTarget(sel);
  const enemies = c.enemies.map((e) => {
    const iv = e.hp > 0 ? intentView(e) : null;
    return `<div class="fighter enemy ${e.hp <= 0 ? 'dead' : ''} ${targeting && e.hp > 0 ? 'targetable' : ''}"
        data-enemy="${e.key}" ${targeting && e.hp > 0 ? 'tabindex="0" role="button"' : ''}>
      ${iv ? `<div class="intent" title="What ${esc(e.def.name)} will do after your turn"><span class="ic">${iv.icon}</span>${iv.label}<small>${iv.sub}</small></div>` : '<div class="intent">💀 slain</div>'}
      <div class="art">${creatureArt(e.def.art, e.def.boss ? 182 : 148)}</div>
      <div class="name">${esc(e.def.name)}</div><div class="role">${esc(e.def.role)}</div>
      <div class="hpbar"><i style="width:${clamp((e.hp / e.maxHp) * 100, 0, 100)}%"></i><span>❤️ ${Math.max(0, e.hp)} / ${e.maxHp}</span></div>
      <div class="status-row">${statusChips(e, false)}</div></div>`;
  }).join('');
  const mid = (c.hand.length - 1) / 2;
  const hand = c.hand.map((card, i) => cardHtml(card, {
    key: i + 1,
    cls: `${playable(card) ? '' : 'unaffordable'} ${G.selected === card.uid ? 'selected' : ''}`,
    attrs: `data-card="${card.uid}" tabindex="0" role="button" style="--rot:${(i - mid) * 3.2}deg;--lift:${Math.abs(i - mid) * 7 + 6}px;z-index:${i + 1}"`,
  })).join('');
  const incoming = c.enemies.filter((e) => e.hp > 0 && e.intent.kind === 'attack')
    .reduce((s, e) => s + Math.max(0, Math.floor((e.intent.n + e.might) * (e.weak > 0 ? 0.75 : 1))) * (e.intent.hits || 1), 0);
  const pips = Array.from({ length: Math.max(c.maxEnergy, c.energy) }, (_, i) =>
    `<i class="${i < c.energy ? 'on' : ''}"></i>`).join('');
  stage.innerHTML = `<div id="combat">
    <div id="arena">
      <div class="fighter panel" id="hero-box">
        <div class="intent" title="Energy refreshes each turn"><span class="ic">⚡</span>${c.energy} energy<small>this turn</small></div>
        <div class="art">${creatureArt('hero', 140)}</div>
        <div class="name">Wren, Ember Cartographer</div><div class="role">that’s you — don’t die</div>
        <div class="hpbar hero"><i style="width:${clamp((G.hp / G.maxHp) * 100, 0, 100)}%"></i><span>❤️ ${G.hp} / ${G.maxHp}</span></div>
        <div class="status-row">${statusChips(c, true)}</div>
        ${tonicsHtml()}
      </div>
      <div id="enemies">${enemies}</div>
      <aside id="log-panel" class="panel"><h3>📜 EXPEDITION LOG · TURN ${c.turn}</h3>
        <div id="log">${G.log.slice(-26).map((l) => `<div class="${l.cls}">${esc(l.msg)}</div>`).join('')}</div></aside>
    </div>
    <div id="hand-zone">
      <div class="side-row">
        <div class="pile" id="draw-pile" title="Draw pile — click to peek"><div class="stack">✦<span class="count">${c.drawPile.length}</span></div><label>DRAW PILE</label></div>
        <div id="energy-wrap"><div id="energy-orb" title="Energy: spend it to play cards; refreshes each turn">
          <b>${c.energy}/${c.maxEnergy}</b><small>ENERGY ⚡</small></div>
          <div id="energy-pips">${pips}</div></div>
      </div>
      <div id="hand" aria-label="Your hand of cards">${hand || '<p class="sub" style="align-self:center">Hand empty — end the turn to draw fresh cards.</p>'}</div>
      <div class="side-col">
        <div id="turn-label">TURN ${c.turn} · FLOOR ${G.floor} · INCOMING ⚔️ ${incoming}</div>
        <button id="end-turn" class="big-btn" ${G.busy ? 'disabled' : ''}>End Turn ⏭</button>
        <div class="pile discard" id="discard-pile" title="Discard pile — click to inspect">
          <div class="stack" style="width:54px;height:64px;font-size:26px">♻<span class="count">${c.discard.length}</span></div><label>DISCARD · EXHAUST ${c.exhaust.length}</label></div>
      </div>
    </div></div>`;
  const logEl = $('#log'); if (logEl) logEl.scrollTop = logEl.scrollHeight;
  stage.querySelectorAll('[data-card]').forEach((el) => {
    const act = () => clickCard(Number(el.dataset.card));
    el.addEventListener('click', act);
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act(); } });
  });
  stage.querySelectorAll('[data-enemy]').forEach((el) => {
    const act = () => {
      if (!targeting) return;
      const e = c.enemies.find((x) => x.key === el.dataset.enemy);
      if (e && e.hp > 0) playCard(sel, e);
    };
    el.addEventListener('click', act);
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') act(); });
  });
  stage.querySelectorAll('[data-tonic]').forEach((el) =>
    el.addEventListener('click', () => useTonic(Number(el.dataset.tonic))));
  $('#end-turn').addEventListener('click', endTurn);
  $('#draw-pile').addEventListener('click', () => showPile('Draw pile', c.drawPile, 'Order hidden — shuffled.'));
  $('#discard-pile').addEventListener('click', () => showPile('Discard pile', c.discard, 'Reshuffled into the deck when the draw pile runs out.'));
  hint(targeting
    ? `🎯 <b>${esc(cardDef(sel).name)}</b> needs a target — click an enemy (or press <b>Esc</b> to cancel).`
    : '🃏 Click a card to play it (keys <b>1–9</b>), spend ⚡ energy, mind the enemy <b>intents</b>, then <b>Space</b> = End Turn.');
}
function clickCard(uid) {
  const c = G.combat;
  const card = c.hand.find((h) => h.uid === uid);
  if (!card || G.busy) return;
  if (!playable(card)) {
    flashHint(cardDef(card).fx.curse ? 'That curse cannot be played.' : `Not enough energy — ${cardDef(card).name} costs ${cardDef(card).cost}⚡, you have ${c.energy}⚡.`);
    beep(180, 0.12, 'square', 0.05);
    return;
  }
  if (needsTarget(card) && c.enemies.filter((e) => e.hp > 0).length > 1) {
    G.selected = G.selected === uid ? null : uid;
    sfx.play(); render();
  } else playCard(card, c.enemies.find((e) => e.hp > 0));
}

function renderReward() {
  const r = G.reward;
  stage.innerHTML = `<div class="center-screen">
    <div style="font-size:54px">🏆</div>
    <h2 class="screen-title">Victory! +${r.gold} cinders 🪙</h2>
    <p class="sub">The path clears. Choose <b>one card</b> to add to your ${G.deck.length}-card deck — this is how the atlas grows teeth.</p>
    <div class="choice-row">${r.cards.map((id, i) =>
      cardHtml(makeCard(id), { key: i + 1, attrs: `data-reward="${id}" tabindex="0" role="button"` })).join('')}</div>
    <button class="ghost-btn" id="skip-reward">Skip — keep the deck lean ⏭</button></div>`;
  stage.querySelectorAll('[data-reward]').forEach((el) => {
    const act = () => {
      G.deck.push(makeCard(el.dataset.reward));
      log(`Added ${CARDS[el.dataset.reward].name} to the deck (${G.deck.length} cards).`, 'sys');
      sfx.coin(); backToMap();
    };
    el.addEventListener('click', act);
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') act(); });
  });
  $('#skip-reward').addEventListener('click', backToMap);
  hint('🏆 Pick <b>1 of 3</b> reward cards (keys <b>1–3</b>) or skip. Elites pay better and offer rarer cards.');
}
function renderRest() {
  const upgradable = G.deck.filter((c) => !c.upgraded);
  stage.innerHTML = `<div class="center-screen">
    <div style="font-size:58px">🔥</div>
    <h2 class="screen-title">A Resting Fire</h2>
    <p class="sub">Cinders settle. Tea happens. Choose one:</p>
    <div class="choice-row">
      <button class="choice-card panel" id="rest-heal"><span class="big-ic">🛌</span><h3>Rest</h3>
        <p>Heal <b>30% of max HP</b> (${Math.round(G.maxHp * 0.3)} HP). Currently ${G.hp}/${G.maxHp}.</p></button>
      <button class="choice-card panel" id="rest-upgrade" ${upgradable.length ? '' : 'disabled'}>
        <span class="big-ic">🔨</span><h3>Sharpen</h3>
        <p>Upgrade a card in your deck — stronger numbers, sometimes cheaper. (${upgradable.length} upgradable)</p></button>
    </div></div>`;
  $('#rest-heal').addEventListener('click', () => { healHero(Math.round(G.maxHp * 0.3)); sfx.win(); backToMap(); });
  const up = $('#rest-upgrade');
  if (up) up.addEventListener('click', () => showDeckPicker('Choose a card to upgrade 🔨', upgradable, (card) => {
    card.upgraded = true; log(`Upgraded ${CARDS[card.id].name} → ${CARDS[card.id].name}+.`, 'sys'); sfx.coin(); closeModal(); backToMap();
  }));
  hint('🔥 Rest to heal, or sharpen a card for the floors above.');
}
function renderShop() {
  const s = G.shop;
  const cardOffers = s.cards.map((o, i) => o.bought
    ? `<div class="choice-card panel disabled"><span class="big-ic">✅</span><h3>Sold</h3><p>${esc(CARDS[o.id].name)} is in your deck.</p></div>`
    : `<div style="display:flex;flex-direction:column;gap:8px;align-items:center">
         ${cardHtml(makeCard(o.id), { attrs: `data-shop="${i}" tabindex="0" role="button"` })}
         <span class="hud-chip">🪙 ${o.price} cinders</span></div>`).join('');
  stage.innerHTML = `<div class="center-screen">
    <h2 class="screen-title">🛒 The Toll-Keeper’s Stall</h2>
    <p class="sub">“Cards, relics, and one careful erasure. You carry 🪙 <b>${G.gold}</b> cinders.”</p>
    <div class="choice-row">${cardOffers}
      ${s.relic ? `<button class="choice-card panel ${G.gold < s.relicPrice ? 'disabled' : ''}" id="shop-relic">
        <span class="big-ic">${RELICS[s.relic].icon}</span><h3>${esc(RELICS[s.relic].name)}</h3>
        <p>${esc(RELICS[s.relic].text)}</p><span class="price">🪙 ${s.relicPrice}</span></button>` : ''}
      <button class="choice-card panel ${s.removed || G.gold < 75 ? 'disabled' : ''}" id="shop-remove">
        <span class="big-ic">✂️</span><h3>Erase a Card</h3>
        <p>${s.removed ? 'Already erased one this visit.' : 'Remove one card from your deck forever. Lean decks win runs.'}</p>
        <span class="price">🪙 75</span></button>
    </div>
    <button class="big-btn" id="shop-leave">Leave the stall →</button></div>`;
  stage.querySelectorAll('[data-shop]').forEach((el) => {
    const act = () => {
      const o = s.cards[Number(el.dataset.shop)];
      if (G.gold < o.price) return flashHint(`Need ${o.price} cinders, you have ${G.gold}.`);
      G.gold -= o.price; o.bought = true; G.deck.push(makeCard(o.id));
      log(`Bought ${CARDS[o.id].name} for ${o.price} cinders.`, 'sys'); sfx.coin(); render();
    };
    el.addEventListener('click', act);
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') act(); });
  });
  const relicBtn = $('#shop-relic');
  if (relicBtn) relicBtn.addEventListener('click', () => {
    if (G.gold < s.relicPrice) return flashHint('Not enough cinders for that relic.');
    G.gold -= s.relicPrice; G.relics.push(s.relic);
    log(`Relic gained: ${RELICS[s.relic].icon} ${RELICS[s.relic].name}.`, 'sys');
    s.relic = null; sfx.win(); render();
  });
  $('#shop-remove').addEventListener('click', () => {
    if (s.removed || G.gold < 75) return flashHint(s.removed ? 'One erasure per visit.' : 'Erasure costs 75 cinders.');
    showDeckPicker('Choose a card to erase ✂️ (75 cinders)', G.deck, (card) => {
      G.gold -= 75; s.removed = true;
      G.deck = G.deck.filter((c) => c.uid !== card.uid);
      log(`Erased ${CARDS[card.id].name} from the deck.`, 'sys'); sfx.coin(); closeModal(); render();
    });
  });
  $('#shop-leave').addEventListener('click', backToMap);
  hint('🛒 Click a card to buy it. Removing weak starter cards is often the strongest purchase.');
}
function renderEvent() {
  const ev = G.event;
  stage.innerHTML = `<div class="center-screen">
    <div style="font-size:62px">${ev.icon}</div>
    <h2 class="screen-title">${esc(ev.title)}</h2>
    <p class="sub" style="max-width:640px;font-size:16.5px;line-height:1.55">${esc(ev.text)}</p>
    ${ev.result ? `<p style="font-size:18px;color:#ffe9bd;max-width:620px">${esc(ev.result)}</p>
      <button class="big-btn" id="event-continue">Continue the chart →</button>`
    : `<div class="choice-row">${ev.choices.map((ch, i) => {
        const ok = !ch.ok || ch.ok();
        return `<button class="choice-card panel ${ok ? '' : 'disabled'}" data-choice="${i}">
          <h3 style="font-size:19px">${esc(ch.label)}</h3><p>${esc(ch.sub)}${ok ? '' : ' — cannot afford'}</p></button>`;
      }).join('')}</div>`}</div>`;
  stage.querySelectorAll('[data-choice]').forEach((el) => el.addEventListener('click', () => {
    const ch = ev.choices[Number(el.dataset.choice)];
    if (ch.ok && !ch.ok()) return flashHint('You cannot afford that choice.');
    ev.result = ch.run(); log(ev.result, 'sys'); sfx.coin(); render();
  }));
  const cont = $('#event-continue');
  if (cont) cont.addEventListener('click', backToMap);
  hint('❓ Events are gambles with readable odds — choose, then live with the ink.');
}
function renderEnd() {
  const won = G.over === 'won';
  stage.innerHTML = `<div class="center-screen">
    <div class="end-art">${won ? '🌅' : '🪦'}</div>
    <h2 class="screen-title" style="font-size:46px">${won ? 'THE ATLAS IS COMPLETE!' : 'THE CHART ENDS HERE'}</h2>
    <p class="sub" style="max-width:660px;font-size:17px;line-height:1.55">${won
      ? 'The Lantern Tyrant gutters, sighs, and becomes just a lamp again. Every road home is yours to draw, Wren.'
      : `Wren’s lantern rolls into the ash on floor ${G.floor}. The Reaches keep the map — this time. Seed “${esc(G.seed)}” will chart the same route if you dare it again.`}</p>
    <div class="stats-grid">
      <div class="stat-box"><b>${G.floor}/${FLOORS - 1}</b><small>floor reached</small></div>
      <div class="stat-box"><b>${G.deck.length}</b><small>cards in deck</small></div>
      <div class="stat-box"><b>${G.stats.fights}</b><small>fights (${G.stats.elites} elite)</small></div>
      <div class="stat-box"><b>${G.stats.cardsPlayed}</b><small>cards played</small></div>
      <div class="stat-box"><b>${G.stats.damageDealt}</b><small>damage dealt</small></div>
      <div class="stat-box"><b>${G.relics.length}</b><small>relics ${G.relics.map((r) => RELICS[r].icon).join(' ')}</small></div>
    </div>
    <div style="display:flex;gap:14px">
      <button class="big-btn" id="again-same">↻ Retry seed “${esc(G.seed)}”</button>
      <button class="ghost-btn" id="again-new" style="font-size:17px">🎲 New random seed</button>
    </div></div>`;
  $('#again-same').addEventListener('click', () => newRun(G.seed));
  $('#again-new').addEventListener('click', () => newRun(randomSeed()));
  hint(won ? '🌅 Run complete — the map ended, and so did the Tyrant. <b>R</b> retries this seed.' : '🪦 Death is permanent; the seed is not. <b>R</b> retries, <b>N</b> re-charts.');
  if (won) sfx.win();
}

// ---------- modal: deck view / picker / help ----------
const modalRoot = $('#modal-root');
function closeModal() { modalRoot.innerHTML = ''; }
function openModal(html) {
  modalRoot.innerHTML = `<div class="modal-back"><div class="modal panel" role="dialog" aria-modal="true">${html}</div></div>`;
  modalRoot.querySelector('.modal-back').addEventListener('click', (ev) => { if (ev.target.classList.contains('modal-back')) closeModal(); });
  const close = modalRoot.querySelector('[data-close]');
  if (close) close.addEventListener('click', closeModal);
}
function sortedDeck(cards) {
  const order = { Attack: 0, Skill: 1, Power: 2, Curse: 3 };
  return cards.slice().sort((a, b) => order[cardDef(a).type] - order[cardDef(b).type] || cardDef(a).name.localeCompare(cardDef(b).name));
}
function showPile(title, cards, note) {
  openModal(`<div class="close-row"><h2>🂠 ${esc(title)} (${cards.length})</h2><button class="ghost-btn" data-close>Close ✕</button></div>
    <p class="sub">${esc(note)}</p>
    <div class="deck-grid">${sortedDeck(cards).map((c) => cardHtml(c)).join('') || '<p class="sub">Empty.</p>'}</div>`);
}
function showDeckPicker(title, cards, onPick) {
  openModal(`<div class="close-row"><h2>${esc(title)}</h2><button class="ghost-btn" data-close>Cancel ✕</button></div>
    <div class="deck-grid">${sortedDeck(cards).map((c) =>
      cardHtml(c, { attrs: `data-pick="${c.uid}" tabindex="0" role="button"` })).join('')}</div>`);
  modalRoot.querySelectorAll('[data-pick]').forEach((el) => {
    const act = () => onPick(G.deck.find((c) => c.uid === Number(el.dataset.pick)));
    el.addEventListener('click', act);
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') act(); });
  });
}
function showHelp() {
  openModal(`<div class="close-row"><h2>🧭 How to play Ember Atlas</h2><button class="ghost-btn" data-close>Close ✕</button></div>
  <div class="help-cols">
    <p><b>Goal.</b> Cross 8 floors of branching rooms and defeat the 🏮 Lantern Tyrant. Death ends the run.</p>
    <p><b>Map.</b> Click a glowing room: ⚔️ fight, 💀 elite (better loot), 🔥 rest, 🛒 shop, ❓ event.</p>
    <p><b>Combat.</b> Each turn: ⚡ 3 energy, draw 5 cards. Click a card (or keys 1–9); targeted cards then ask you to click an enemy.</p>
    <p><b>Intents.</b> The banner over each enemy is exactly what it will do after your turn. Block the big numbers!</p>
    <p><b>Block 🛡️</b> absorbs damage, then expires at your next turn (unless Anchored ⚓).</p>
    <p><b>Statuses.</b> 🔥 Burn ticks each turn · 🖋️ Weak = −25% attack · 🎯 Exposed = +50% damage taken · 💪 Might = +damage.</p>
    <p><b>Deckbuilding.</b> Win fights → add 1 of 3 cards. Shops erase weak cards; rests upgrade them. Lean, focused decks win.</p>
    <p><b>Keys.</b> 1–9 play card · Space/E end turn · D deck · H help · M sound · N new run · R retry seed · Esc cancel/close.</p>
  </div>`);
}

// ---------- floaters & flashes ----------
function floaterAt(selector, text, cls = '') {
  const el = $(selector);
  if (!el) return;
  const r = el.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = `floater ${cls}`; d.textContent = text;
  d.style.left = `${r.left + r.width / 2 + (Math.random() * 44 - 22)}px`;
  d.style.top = `${r.top + r.height * 0.32}px`;
  $('#floaters').appendChild(d);
  setTimeout(() => d.remove(), 1100);
}
function flash(selector, cls) {
  const el = $(selector);
  if (!el) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 480);
}

// ---------- ember particles ----------
(function embers() {
  const cv = $('#embers'), ctx = cv.getContext('2d');
  let W, H, parts = [];
  const resize = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  resize(); addEventListener('resize', resize);
  for (let i = 0; i < 70; i++) parts.push({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.4,
    vy: 0.0004 + Math.random() * 0.0011, vx: (Math.random() - 0.5) * 0.0004,
    hue: 18 + Math.random() * 30, tw: Math.random() * Math.PI * 2,
  });
  (function tick(t) {
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.y -= p.vy; p.x += p.vx + Math.sin(t / 900 + p.tw) * 0.00025;
      if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
      const a = 0.35 + 0.4 * Math.abs(Math.sin(t / 700 + p.tw));
      ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.r, 0, 7);
      ctx.fillStyle = `hsla(${p.hue},95%,62%,${a})`; ctx.fill();
    }
    requestAnimationFrame(tick);
  })(0);
})();

// ---------- input ----------
function randomSeed() {
  const words = ['ember', 'tide', 'atlas', 'cinder', 'lantern', 'margin', 'compass', 'ashen', 'wren', 'kiln'];
  return `${words[Math.floor(Math.random() * words.length)]}-${Math.floor(Math.random() * 900 + 100)}`;
}
$('#btn-deck').addEventListener('click', () => showPile(`Your deck`, G.deck, 'Every card you own. Drawn 5 at a time; discard reshuffles in.'));
$('#btn-help').addEventListener('click', showHelp);
$('#btn-new').addEventListener('click', () => newRun(randomSeed()));
$('#btn-sound').addEventListener('click', (ev) => {
  soundOn = !soundOn;
  ev.currentTarget.textContent = soundOn ? '🔊 Sound' : '🔇 Muted';
  if (soundOn) sfx.coin();
});
addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') { closeModal(); if (G.selected) { G.selected = null; render(); } return; }
  if (modalRoot.innerHTML) return;
  const k = ev.key.toLowerCase();
  if (k === 'd') return showPile('Your deck', G.deck, 'Every card you own.');
  if (k === 'h') return showHelp();
  if (k === 'm') return $('#btn-sound').click();
  if (k === 'n') return newRun(randomSeed());
  if (k === 'r' && G.screen === 'end') return newRun(G.seed);
  if (G.screen === 'combat') {
    if (ev.key === ' ' || k === 'e') { ev.preventDefault(); endTurn(); }
    const n = Number(ev.key);
    if (n >= 1 && n <= 9 && G.combat.hand[n - 1]) clickCard(G.combat.hand[n - 1].uid);
  } else if (G.screen === 'reward') {
    const n = Number(ev.key);
    const el = stage.querySelectorAll('[data-reward]')[n - 1];
    if (el) el.click();
  }
});

// ---------- deterministic demo staging (for screenshots) ----------
function stageDemo(name) {
  newRun('ember-742');
  if (name === 'cover') {
    // Mid-run map: richer deck, relics, some floors charted behind you.
    G.deck.push(...['wildfire', 'bulwark', 'whet', 'nova', 'stride'].map((id) => makeCard(id)));
    G.deck[0].upgraded = true;
    G.relics = ['emberHeart', 'wideMargin', 'thornInk'];
    G.gold = 168; G.hp = 58;
    const mid = G.map[3][0];
    G.nodeId = mid.id; G.floor = 3;
    log('Three floors charted. The Tyrant’s light is visible now.', 'sys');
    render();
  } else if (name === 'combat' || name === 'boss') {
    G.deck.push(...['wildfire', 'bulwark', 'whet', 'nova', 'kindle', 'ink', 'twin', 'anchor'].map((id) => makeCard(id)));
    G.relics = ['brassKey', 'secondLamp'];
    G.gold = 142; G.hp = name === 'boss' ? 64 : 57;
    G.floor = name === 'boss' ? FLOORS - 1 : 4;
    const node = name === 'boss' ? G.map[FLOORS - 1][0] : { id: 'demo', type: 'combat' };
    G.nodeId = node.id;
    startCombat(node);
    const c = G.combat;
    if (name === 'combat') {
      // A lively mid-fight tableau: two foes, statuses ticking, full hand.
      if (c.enemies.length < 2) {
        const def = ENEMIES.kilnHound;
        c.enemies.push({ key: 'kilnHound-demo', id: 'kilnHound', def, hp: 34, maxHp: 44, block: 0, burn: 0, weak: 0, exposed: 0, might: 0, intent: null, moveIdx: 1 });
      }
      c.enemies[0].burn = 3; c.enemies[0].exposed = 2; c.enemies[0].hp = Math.min(c.enemies[0].hp, 29);
      c.enemies[0].intent = { kind: 'attack', n: 11 };
      c.enemies[1].block = 9; c.enemies[1].might = 2;
      c.enemies[1].intent = { kind: 'attack', n: 7, hits: 2 };
      c.block = 11; c.might = 2; c.turn = 3; c.energy = 3;
      c.hand = ['nova', 'kindle', 'bulwark', 'twin', 'survey'].map((id, i) => {
        const card = makeCard(id, i === 2); return card;
      });
      c.discard = ['jab', 'chart', 'ink'].map((id) => makeCard(id));
      log('🔥 Burn ticks on the first foe. Intents are up — block the big one!', 'sys');
    } else {
      c.enemies[0].hp = 88; c.enemies[0].burn = 4; c.enemies[0].might = 3;
      c.enemies[0].intent = { kind: 'attack', n: 19 };
      c.block = 14; c.might = 2; c.turn = 6; c.energy = 4; c.maxEnergy = 3;
      c.hand = ['nova', 'wildfire', 'bulwark', 'kindle', 'phoenix'].map((id, i) => makeCard(id, i === 0));
      c.discard = ['jab', 'chart', 'twin', 'ink'].map((id) => makeCard(id));
      log('🏮 Six turns in. The Tyrant is burning — finish the chart!', 'sys');
    }
    G.tonics = ['heal', 'fire'];
    render();
  } else if (name === 'reward') {
    G.deck.push(...['kindle', 'tidewall', 'whet'].map((id) => makeCard(id)));
    G.relics = ['luckyCoin'];
    G.gold = 214; G.hp = 49; G.floor = 5;
    G.reward = { gold: 58, cards: ['nova', 'anchor', 'barrage'], node: { type: 'elite' } };
    G.screen = 'reward';
    render();
  }
  window.__emberAtlas = { ready: true, game: G };
}

// ---------- boot ----------
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
if (demo) stageDemo(demo);
else {
  newRun(params.get('seed') || 'ember-742');
  window.__emberAtlas = { ready: true, game: G };
}
