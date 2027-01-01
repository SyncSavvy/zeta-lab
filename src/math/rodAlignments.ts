import { getParesDivisores } from "./divisor";

export type Axis = "horizontal" | "vertical" | "inclined";

export function rodAxis(x:number, a:number): Axis {
  if (!Number.isSafeInteger(x) || x % a !== 0) return "inclined";
  return (x / a) % 2 === 0 ? "horizontal" : "vertical";
}

export function alignments(x:number, count:number) {
  const axes = Array.from({length:count},(_,i)=>rodAxis(x,i+1));
  const horizontal:number[] = [], vertical:number[] = [];
  axes.forEach((axis,i)=>{
    if (axis === "horizontal") horizontal.push(i+1);
    if (axis === "vertical") vertical.push(i+1);
  });
  const inclined = count - horizontal.length - vertical.length;
  if (x === 0 || !Number.isSafeInteger(x)) return {axes,horizontal,vertical,inclined,full:null};
  let h=0,v=0;
  const missing:number[]=[];
  for (const [a,b] of getParesDivisores(Math.abs(x))) {
    for(const d of a===b ? [a] : [a,b]) {
      if (rodAxis(x,d)==="horizontal") h++;
      else v++;
      if (d>count) missing.push(d);
    }
  }
  return {axes,horizontal,vertical,inclined,full:{h,v,missing:missing.sort((a,b)=>a-b)}};
}

// A rendered frame may cross an integer without sampling it. Show that
// integer exactly once instead of treating nearly aligned rods as aligned.
export function integerCrossing(previous:number, next:number, direction:number) {
  const boundary = direction>0 ? Math.floor(previous)+1 : Math.ceil(previous)-1;
  return direction>0 ? (next>=boundary ? boundary : next) : (next<=boundary ? boundary : next);
}
