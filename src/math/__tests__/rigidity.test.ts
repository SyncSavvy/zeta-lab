import { expect, it } from "vitest";
import { compareLayerChains } from "../layerRotation";

it("separates local turns, transported arrows and births", () => {
  expect(compareLayerChains(1)).toBeNull();
  expect(compareLayerChains(4)).toMatchObject({D:1,birth:true,joints:[]});
  expect(compareLayerChains(713)).toMatchObject({D:8,joints:[23],sameTip:true});
  expect(compareLayerChains(5301)).toMatchObject({D:108,joints:[3,9,19,31,57]});
  expect(compareLayerChains(51664)).toMatchObject({D:36,sameTip:true});
});
it("matches the divisor prefix formula including square boundaries", () => {
  for(let n=2;n<=10000;n++) {
    let count=0, D=Number(Number.isInteger(Math.sqrt(n)));
    for(let a=2;a*a<n;a++) {
      if(n%a===0) count++;
      D+=[0,2,4,2][count%4];
    }
    expect(compareLayerChains(n)?.D).toBe(D);
  }
});
