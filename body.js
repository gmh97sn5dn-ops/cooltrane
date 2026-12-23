/* How the body gets from one position to the next. The one shared check for timing, warnings and the console: no other file decides this. */
export const POSTURES={stand:'standing',fold:'folded forward on your feet',lunge:'in a low lunge',hands:'on hands and feet',fours:'on hands and knees',prone:'lying on your front',sit:'sitting',supine:'lying on your back'};
const NEXT={stand:['fold','lunge'],fold:['stand','lunge','hands','sit'],lunge:['stand','fold','hands','fours'],hands:['fold','lunge','fours','prone'],fours:['lunge','hands','prone','sit'],prone:['hands','fours','supine'],sit:['fold','fours','supine'],supine:['sit','prone']};
/* Shortest way between two postures, for example stand > fold > sit. */
export function route(a,b){const seen=new Set([a]),q=[[a]];while(q.length){const r=q.shift();if(r.at(-1)===b)return r;for(const n of NEXT[r.at(-1)]||[])if(!seen.has(n)){seen.add(n);q.push([...r,n])}}return[a,b]}
/* from, to: positions from the catalogue. fromSide, toSide: 'right', 'left' or null.
   steps    0 = same posture, 1 = one move, 2 = a bit of a move, 3 or more = awkward
   seconds  time to get into position: 0 when natural, otherwise 5
   awkward  true when a warning makes sense; via = postures in between */
export const SWITCH=5, AWKWARD=3;
export function transition(from,to,fromSide=null,toSide=null){
  if(!from)return{steps:0,natural:false,awkward:false,seconds:SWITCH,via:[]};
  const a=from.ends||from.posture,b=to.posture,r=route(a,b),steps=r.length-1;
  const turn=fromSide&&toSide&&fromSide!==toSide&&['stand','lunge','hands'].includes(b); // changing legs takes a moment
  const natural=steps===0&&!turn;
  return{steps,natural,awkward:steps>=AWKWARD,seconds:natural?0:SWITCH,via:r.slice(1,-1)}}
