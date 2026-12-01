// Sixteenth-note positions measured against the receptor line in the reference.
export const BPM=182, BEAT=60/BPM, FIRST=.242, DURATION=24;
const lanes=[
  [0,40,46,52,56,78,88,92,96,112,132,140,156,164,174,184,190,204,208,216,220,228,244,260,272,280,288],
  [8,12,18,24,28,32,64,70,82,96,100,104,116,120,124,128,136,146,154,162,164,168,176,180,192,198,206,212,220,228,236,248,252,264,268,276,284],
  [10,20,24,56,60,64,74,80,84,88,128,134,144,152,160,172,180,188,216,224,240,252,260,268,276,284],
  [6,15,32,36,40,44,48,68,104,108,112,120,138,142,150,158,168,184,196,200,212,224,232,236,244,256,280,288]
];
const holds=[[228,244],[268],[252,260],[236]];
export const chart=lanes.flatMap((ticks,lane)=>ticks.map(tick=>({
  lane,tick,time:FIRST+tick*BEAT/4,duration:holds[lane].includes(tick)?BEAT:0,
  kind:tick%4===0?0:tick%2===0?1:2,
}))).sort((a,b)=>a.time-b.time||a.lane-b.lane);
