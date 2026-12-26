// Who you are: each fighter comes as a man and a woman, with hair and outfit colours. All of it fits in the one number that was always sent as your look.
import { loadModel, model } from './model.js';
export const LOOKS = [
  { name: 'Reed', tunic: '#5f8a5a', trim: '#e2c88f', cape: '#a8452f', hair: '#5a3622', skin: '#e2ab84', style: 0 },
  { name: 'Ember', tunic: '#a5482f', trim: '#f0cf94', cape: '#3d4a5e', hair: '#1f1a1c', skin: '#8f5a3c', style: 1 },
  { name: 'Frost', tunic: '#5d83a8', trim: '#eef0ea', cape: '#e6e2d4', hair: '#d9c79a', skin: '#f0c5a6', style: 2 },
  { name: 'Dusk', tunic: '#6a5580', trim: '#d8b7d2', cape: '#2f2a45', hair: '#8c3f35', skin: '#c98d68', style: 0 },
  { name: 'Dune', tunic: '#c79a56', trim: '#5c3b2b', cape: '#4f7f83', hair: '#2f221c', skin: '#6d4430', style: 1 },
  { name: 'Moss', tunic: '#7d8a4a', trim: '#f0e3bd', cape: '#5b4030', hair: '#c26a35', skin: '#eebc98', style: 2 },
];
export const CAST = ['sword', 'axe', 'chain', 'magic', 'fangs', 'fist', 'spear', 'bow'];
export const HAIR = [['As painted', null], ['Black', '#26201f'], ['Blonde', '#e2bd55'], ['Copper', '#b04a25'], ['Silver', '#cfd5e2'], ['Sky', '#5f8fd8']];
export const OUTFIT = [['As painted', null], ...LOOKS.slice(1).map(l => [l.name, l.tunic])];
export const unpack = n => { n = Math.abs(n | 0) % 72; return { outfit: n % 6, girl: (n / 6 | 0) % 2, hair: n / 12 | 0 }; }, pack = l => l.outfit + 6 * l.girl + 12 * l.hair;
export const body = (n, style) => { const l = unpack(n); return !style && !l.girl ? 'hero' : `${CAST[style | 0]}-${l.girl ? 'f' : 'm'}`; };
const asked = new Map();
/** The painted model if it is here; otherwise it is sent for, and the caller tries again later. */
export function cast(name) { const m = model(name); if (m || asked.has(name)) return m; asked.set(name, loadModel(name).catch(e => console.warn(`No painted ${name}:`, e.message))); return null; }
export const settled = name => asked.get(name) || (cast(name), asked.get(name)) || Promise.resolve();
