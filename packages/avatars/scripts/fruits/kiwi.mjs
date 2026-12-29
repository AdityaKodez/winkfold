import { tau, rg, f, wet, edge, ramp, bell, mix, palette, mark, hex, toSvg, over } from './paper.mjs'
const { cos,sin,hypot,atan2,abs,max }=Math

export function kiwi(){
  const seed=77, rand=rg(seed)
  const cx=-.035,cy=.022, scaleY=.977, scaleX=.953
  const fruit={
    slug:'kiwi',name:'Kiwi',seed,rand,marks:[],
    duration:6.2,
    layerNames:['flesh','core','seeds-a','seeds-b'],
    pivot:[toSvg(cx*scaleX),toSvg(cy*scaleY)]
  }
  const pulp=palette('fff797 f4f477 e3ef44 c7df23 a8ce16 81ac06 577a05 344a07')
  const husk=palette('ffec77 e9c035 bf8f14 917018 79441a')
  const vein=palette('cee13a adc80d 7eaa05 588904 3f6706 315309')
  const dark=palette('49472a 202224 091326 060d19 020714')
  const centre=palette('fffbd1 fffa9b f8ef71 d4de50')
  const count=33, step=tau/count
  const rays=Array.from({length:count},(_,i)=>{
    const a=(i+rand(-.17,.17))*step, c=cos(a),s=sin(a)
    const seedR=rand(.414,.593), sz=rand(.034,.059),w=sz*rand(.46,.673)
    const tilt=rand(-.27,.27)
    const pit={a,c,s,r:seedR,sz,w,tilt, index:i, has:i%3!==1||rand()>.68, start:rand(.231,.284),end:rand(.693,.907),
      broad:rand(.028,.048),value:rand(.58,.94),lean:rand(-.038,.036)}
    if(pit.has) {
      const x=(cx+c*seedR)*scaleX, y=(cy+s*seedR)*scaleY
      const seedPart=i%2===0?'seeds-a':'seeds-b'
      mark(fruit,x-.008,y-.012,a+tilt,sz*rand(.28,.79),w*rand(.24,.58),rand(.17,.66),i%4,rand(-.004,.004),'#fffef7',seedPart)
      if(rand()>.66) mark(fruit,x-.008+sz*.38*c,y-.012+sz*.38*s,a+tilt,.008,.006,.78,i%4,0,'#fffef7',seedPart)
    }
    if(rand()>.41) {
      const r=rand(.61,.861),guide=a+rand(.039,.088)
      mark(fruit,(cx+r*cos(guide))*scaleX,(cy+r*sin(guide))*scaleY,guide,rand(.039,.14),rand(.006,.017),rand(.21,.54),i%4,.004,'#fffcc9','rays')
    }
    return pit
  })
  const sampleAt=(X,Y)=>{
    const x=X/scaleX,y=Y/scaleY
    const rim=edge(x,y,1.6)+.008*cos(3*atan2(y,x)+.74)
    if(rim>1.001) return null
    const [u,v]=wet(x,y,1.05),a=atan2(v-cy,u-cx),r=hypot(u-cx,v-cy)
    const wash=f(x*4+8,y*4+1), pool=f(x*14+7,y*14), fleck=f(73*x,73*y+7)
    const radial=f(23*cos(a)+3*r,23*sin(a)+r*2)
    const core=hypot((u-cx)*1.12,(v-cy)*.914)+.012*pool+.009*radial+.006*fleck
    let flesh=pulp(.343+.09*wash+.092*pool+.036*fleck+.101*radial+.045*f(a*57,r*7)+.091*bell((r-.56)/.26)
                    -.149*bell((rim-.86)/.133)+.077*bell((rim-.964)/.03))
    const idx=Math.round(a/step)+count
    let green=0, veinColor=vein(0), seedD=5, seedIdx=0, shiny=0, groove=0
    for(let i=idx-1;i<=idx+1;i++){
      const q=rays[i%count]
      const along=(u-cx)*q.c+(v-cy)*q.s
      const across=-(u-cx)*q.s+(v-cy)*q.c
      const normal=across-(along-.51)*q.lean-.009*pool
      const t=(along-q.start)/(q.end-q.start)
      const d=hypot(normal/q.broad,(t-.5)*2.33)+.08*fleck
      const brush=ramp(1.44,.69,d)*(.57+.55*bell((t-.36)/.47))*.91
      if(brush>green) {
        veinColor=vein(q.value-.33*t+.118*pool+.099*wash+.044*fleck-.047*d)
        green=brush
      }
      groove=max(groove,bell((abs(normal)-q.broad*1.62)/.02)*bell((t-.51)/.54))
      if(q.has && r>.29 && r<.74) {
        const l=(along-q.r)/q.sz, w=(across+l*q.tilt*q.sz)/q.w
        const ds=hypot(l,w*(1-.22*l))+.036*pool+.037*fleck
        if(ds<seedD) {
          seedD=ds
          seedIdx=q.index
          shiny=bell((l+.19)/.5)*bell((w+.28)/.37)
        }
      }
    }
    flesh=mix(flesh,veinColor,green)
    flesh=mix(flesh,hex('ffffac'),.32*groove)
    const coreColor=centre(.39+.08*wash+.09*pool+.05*fleck+.16*bell((core-.215)/.035))
    const coreAlpha=ramp(.268,.209,core)
    const haloAlpha=.36*bell((seedD-.83)/.61)
    const haloColor=vein(.91)
    const dotAlpha=ramp(1.12,.81,seedD)
    const dotColor=dark(.68-.32*shiny-.32*seedD+.12*fleck+.1*pool)
    const border=1-rim+.011*wash+.003*pool
    const huskAlpha=ramp(.042,.005,border)
    const huskColor=husk(.35+.185*pool+.14*wash+.086*fleck+.25*bell((rim-1)/.009))
    flesh=mix(flesh,huskColor,huskAlpha)
    return {flesh,coreColor,coreAlpha,haloColor,haloAlpha,dotColor,dotAlpha,seedIdx,seedD,alpha:ramp(1.001,.995,rim)}
  }
  fruit.paint=(X,Y)=>{
    const s=sampleAt(X,Y)
    if(!s) return
    let color=mix(s.flesh,s.coreColor,s.coreAlpha)
    color=mix(color,s.haloColor,s.haloAlpha)
    color=mix(color,s.dotColor,s.dotAlpha)
    return {color,alpha:s.alpha}
  }
  fruit.paintLayers=(X,Y,emit)=>{
    const s=sampleAt(X,Y)
    if(!s) return
    emit('flesh',s.flesh,s.alpha)
    if(s.coreAlpha>0) emit('core',s.coreColor,s.coreAlpha*s.alpha)
    if(s.seedD<5 && (s.haloAlpha>0.004 || s.dotAlpha>0)){
      const acc={c:[0,0,0],a:0}
      if(s.haloAlpha>0.004) over(acc,s.haloColor,s.haloAlpha)
      if(s.dotAlpha>0) over(acc,s.dotColor,s.dotAlpha)
      emit(s.seedIdx%2===0?'seeds-a':'seeds-b',acc.c,acc.a*s.alpha)
    }
  }
  return fruit
}
