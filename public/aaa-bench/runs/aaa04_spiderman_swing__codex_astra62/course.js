export const start = { x: 0, y: 143, z: 165 };
export const gates = [
  {x: 4, y: 133, z: -60, name: 'Park Avenue'},
  {x: -18, y: 113, z: -307, name: 'Lexington Cut'},
  {x: -48, y: 106, z: -570, name: 'Bryant Park'},
  {x: 4, y: 136, z: -824, name: 'Crown Heights'},
  {x: 48, y: 117, z: -1100, name: 'East Passage'},
  {x: 12, y: 100, z: -1380, name: 'Midtown Exchange'}
];
export const gateRadius = 24;
export const clamp = (a,l,h) => Math.max(l,Math.min(h,a));
export const mix = (a,b,t) => a+(b-a)*t;
export function corridorX(z) {
  let from = start;
  for (const to of gates) {
    if (z >= to.z) return mix(from.x,to.x,clamp((from.z-z)/(from.z-to.z),0,1));
    from = to;
  }
  return from.x;
}
export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  };
}
