export function estimateServerClockOffsetMs(clientSentAt:number,clientReceivedAt:number,serverTime:number):number {
  if (![clientSentAt,clientReceivedAt,serverTime].every(Number.isFinite) || clientReceivedAt < clientSentAt) return 0;
  return serverTime - (clientSentAt + clientReceivedAt) / 2;
}
export function getPvpServerNowMs(clientPerformanceNow:number,serverClockOffsetMs:number):number { return clientPerformanceNow + serverClockOffsetMs; }
export function clampPvpPlayoutDelayMs(value:number,fallback=90):number {
  const safeFallback=Number.isFinite(fallback)?fallback:90;
  const candidate=Number.isFinite(value)?value:safeFallback;
  return Math.round(Math.min(220,Math.max(45,candidate)));
}
export function getPvpFrameReleaseTime(startAtServerMs:number,frame:number,fixedStepMs:number,playoutDelayMs:number):number {
  const safeFrame = Number.isSafeInteger(frame) && frame >= 0 ? frame : 0;
  return startAtServerMs + safeFrame * fixedStepMs + playoutDelayMs;
}
export function shouldReleasePvpFrame(clientPerformanceNow:number,serverClockOffsetMs:number,startAtServerMs:number,frame:number,fixedStepMs:number,playoutDelayMs:number):boolean {
  return getPvpServerNowMs(clientPerformanceNow,serverClockOffsetMs) >= getPvpFrameReleaseTime(startAtServerMs,frame,fixedStepMs,playoutDelayMs);
}
function unit(frame:number,axis:number):number {
  let x=(Math.trunc(frame)+1+Math.imul(axis+1,0x9e3779b9))>>>0;
  x^=x>>>16;x=Math.imul(x,0x7feb352d)>>>0;x^=x>>>15;x=Math.imul(x,0x846ca68b)>>>0;x^=x>>>16;
  return (x>>>0)/0x1_0000_0000;
}
export function getDeterministicCameraShake(gameTimeSeconds:number,magnitude:number):[number,number] {
  if(!Number.isFinite(gameTimeSeconds)||!Number.isFinite(magnitude)||magnitude<=0)return [0,0];
  const frame=Math.max(0,Math.round(gameTimeSeconds*60));
  return [Math.round((unit(frame,0)-.5)*magnitude),Math.round((unit(frame,1)-.5)*magnitude)];
}
