const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const src=fs.readFileSync(path.resolve('src/pvp-sync.ts'),'utf8');
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,strict:true}}).outputText;
const mod={exports:{}};new Function('module','exports',js)(mod,mod.exports);
const {estimateServerClockOffsetMs,getPvpServerNowMs,getPvpFrameReleaseTime,shouldReleasePvpFrame,getDeterministicCameraShake,clampPvpPlayoutDelayMs}=mod.exports;
assert.equal(clampPvpPlayoutDelayMs(75),75);
assert.equal(clampPvpPlayoutDelayMs(10),45);
assert.equal(clampPvpPlayoutDelayMs(400),220);
assert.equal(clampPvpPlayoutDelayMs(Number.NaN),90);
const ho=8200,go=-14300,st=500000;
assert.equal(getPvpServerNowMs(st-ho,ho),st);assert.equal(getPvpServerNowMs(st-go,go),st);
assert.equal(estimateServerClockOffsetMs(1000,1040,5060),4040);assert.equal(estimateServerClockOffsetMs(1040,1000,5060),0);
const start=600000,step=1000/60,delay=30;
for(const frame of [0,1,2,59,600,12000]){
 const deadline=getPvpFrameReleaseTime(start,frame,step,delay);
 assert.equal(deadline,start+frame*step+delay);
 assert.equal(shouldReleasePvpFrame(deadline-ho-.01,ho,start,frame,step,delay),false);
 assert.equal(shouldReleasePvpFrame(deadline-go+.01,go,start,frame,step,delay),true);
}
assert.equal(getPvpFrameReleaseTime(start,-1,step,delay),start+delay);
for(const sec of [0,.0166666667,1.25,34.5,899.983333]){
 const a=getDeterministicCameraShake(sec,4.5);assert.deepEqual(a,getDeterministicCameraShake(sec,4.5));
 assert.ok(a.every(v=>Number.isInteger(v)&&Math.abs(v)<=3));
}
assert.deepEqual(getDeterministicCameraShake(5,0),[0,0]);
assert.deepEqual(getDeterministicCameraShake(Number.NaN,5),[0,0]);
console.log('PVP sync tests passed: shared clock, frame deadlines and deterministic camera shake.');
