// Original score and effects, synthesised at run time. No samples, no licences.
let ctx,master,music,fx,verb,timer,step=0,next=0,noise; export let on=false;
const hz=m=>440*2**((m-69)/12), beat=60/63;
const bass=[38,41,45,48, 43,46,50,46, 45,49,52,49, 38,36,34,33], chords=[[53,57,60,64],[53,58,62,65],[55,58,61,67],[53,57,60,64]];
const lead={2:[69,1.4],5:[72,.5],6:[70,1.2],9:[73,.6],10:[76,.5],11:[74,1.6],18:[69,.6],19:[65,2],25:[67,.5],26:[70,.5],27:[69,1.8]};
function env(g,t,a,peak,d){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);}
function tone(type,f,t,a,p,d,out,lp){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=f;env(g,t,a,p,d);if(lp){const q=ctx.createBiquadFilter();q.type='lowpass';q.frequency.value=lp;o.connect(q).connect(g);}else o.connect(g);g.connect(out);o.start(t);o.stop(t+a+d+.05);return o;}
function hiss(t,d,f,q,p,out,type='bandpass',to){const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;b.type=type;b.frequency.setValueAtTime(f,t);if(to)b.frequency.exponentialRampToValueAtTime(to,t+d);b.Q.value=q;env(g,t,.008,p,d);s.connect(b).connect(g).connect(out);s.start(t,Math.random());s.stop(t+d+.1);}
function bar(i,t){const n=i%32,b=n%16;
  tone('triangle',hz(bass[b]),t,.012,.34,beat*.95,music,420);tone('sine',hz(bass[b]),t,.01,.26,beat*.8,music);
  if(b%4===0)chords[b/4].forEach((m,k)=>{tone('sine',hz(m),t+k*.018,.02,.06,beat*3.3,verb);tone('sine',hz(m)*2,t+k*.018,.01,.013,beat*1.2,verb);});
  hiss(t,.28,5200,.7,.022,music);if(b%2)hiss(t,.07,8800,1,.045,music);hiss(t+beat*.66,.05,7600,1,.02,music);
  if(lead[n]){const[m,l]=lead[n],o=tone('sawtooth',hz(m),t+beat*.02,.07,.05,beat*l,verb,1250),v=ctx.createOscillator(),vg=ctx.createGain();v.frequency.value=5.1;vg.gain.value=4;v.connect(vg).connect(o.frequency);v.start(t);v.stop(t+beat*l+.3);}
}
export function graph(c){ctx=c;master=ctx.createGain();master.gain.value=.85;const comp=ctx.createDynamicsCompressor();master.connect(comp).connect(ctx.destination);
  noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  music=ctx.createGain();music.gain.value=.55;music.connect(master);fx=ctx.createGain();fx.gain.value=.8;fx.connect(master);
  verb=ctx.createGain();const cv=ctx.createConvolver(),ir=ctx.createBuffer(2,ctx.sampleRate*2.4,ctx.sampleRate);for(let ch=0;ch<2;ch++){const x=ir.getChannelData(ch);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*(1-i/x.length)**3;}cv.buffer=ir;const wet=ctx.createGain();wet.gain.value=.35;verb.connect(music);verb.connect(cv).connect(wet).connect(music);
  const rain=ctx.createBufferSource(),hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),rg=ctx.createGain();rain.buffer=noise;rain.loop=true;hp.type='highpass';hp.frequency.value=500;lp.type='lowpass';lp.frequency.value=3400;rg.gain.value=.028;rain.connect(hp).connect(lp).connect(rg).connect(master);rain.start();}
export function schedule(until){while(next<until){bar(step++,next);next+=beat;}}
export async function start(){if(!ctx)graph(new AudioContext());await ctx.resume();on=true;next=ctx.currentTime+.15;clearInterval(timer);timer=setInterval(()=>{if(next<ctx.currentTime)next=ctx.currentTime+.05;schedule(ctx.currentTime+.5);},120);}
export function stop(){on=false;clearInterval(timer);ctx?.suspend();}
export const pause=hidden=>hidden?ctx?.suspend():ctx?.resume();
export const toggle=()=>on?(stop(),false):((on=true,start(),true));
const play=f=>(...a)=>{if(on&&ctx)f(ctx.currentTime,...a);};
export const sfx={
  tick:play(t=>hiss(t,.03,3200,2,.18,fx)),
  paper:play(t=>{hiss(t,.16,1500,.6,.3,fx,'bandpass',4200);hiss(t+.13,.2,3600,.7,.2,fx,'bandpass',1300);}),
  clue:play(t=>{tone('sine',hz(74),t+.1,.01,.12,.9,verb);tone('sine',hz(81),t+.24,.01,.1,1.4,verb);}),
  empty:play(t=>tone('triangle',hz(41),t+.08,.02,.22,.5,fx,500)),
  thud:play(t=>{const o=tone('sine',120,t,.004,.75,.22,fx);o.frequency.exponentialRampToValueAtTime(42,t+.16);hiss(t,.07,900,.8,.4,fx);}),
  pencil:play((t,n=9)=>{for(let i=0;i<n;i++)hiss(t+i*.085+Math.random()*.02,.06,2600+Math.random()*1500,1.6,.075,fx);}),
  match:play(t=>{hiss(t,.09,5200,.7,.3,fx);hiss(t+.09,.7,1700,.5,.17,fx,'bandpass',500);}),
  thunder:play(t=>{hiss(t,2.8,160,.5,.9,fx,'lowpass',45);hiss(t+.35,2.2,90,.5,.7,fx,'lowpass',40);}),
  move:play(t=>hiss(t,.55,260,.6,.24,fx,'bandpass',800))
};
