import { tau, rg, n, f, palette, mix, ramp, smin, edge, wet, bell, sat, mark, shade, hex, toSvg } from './paper.mjs'
const {PI,cos,sin,hypot,atan2,abs,floor}=Math

export function citrus(ruby) {
  const seed=ruby?264:728,rand=rg(seed)
  const sx=ruby?1.008:1.002, sy=ruby?1.002:1.014
  const cx=ruby?.036:-.042, cy=ruby?-.018:.027
  const fruit={
    slug:ruby?'grapefruit':'orange',
    name:ruby?'Ruby grapefruit':'Orange',
    seed,rand,marks:[],
    duration:ruby?5.6:4.8,
    layerNames:['rind','pulp-a','pulp-b'],
    pivot:[toSvg(cx/sx),toSvg(cy/sy)]
  }
  const peel=palette(ruby?'fff1c4 ffc49e f98471 eb5046 bd2e37':'fff3bf ffd665 ffa506 f57900 c54605')
  const pith=palette(ruby?'fffef3 fff6e3 fcdcca f3b69c':'ffffec fff6d5 ffe4a3 ffb649')
  const flesh=palette(ruby?'fff2c1 ffa88f ff7069 ff464f f72840 d91833 ae1430 7c1035':'fff3a8 ffd674 ffae2d ff9003 fa6700 df4902 b13909')
  const light=hex(ruby?'ffe4cd':'fffadc')
  const widths=ruby?[29,25,32,35,26,29,21,30,33,25,24,30,21]:[39,29,44,34,37,26,41,40,28,42]
  const offset=ruby?.175:-.21
  const wedges=[]
  let total=0
  for(const w of widths){
    const start=offset+total*PI/180
    total+=w
    const mid=start+w*PI/360
    const outer=(ruby?.832:.858)+rand(-.027,.025)
    wedges.push({start,mid,half:w*PI/360,outer,
      inner:rand(.092,.157),bias:rand(-.073,.081),sid:rand(0,80),
      curve:rand(-.021,.021),membrane:rand(.006,.016),cap:rand(.059,.122)})
  }
  // Reserve the paper along little radial arcs. Keep an unequal number of flecks in each section.
  wedges.forEach(({mid,half,outer},i)=>{
    const g=floor(4*i/widths.length)
    const part=i%2===0?'pulp-a':'pulp-b'
    const glare=(a,r,l,w,o,tilt,arc)=>{
      const d=r-cx*cos(a)-cy*sin(a)
      mark(fruit,cx+d*cos(a),cy+d*sin(a),a+tilt,l,w,o,g,arc,'#fffef7',part)
    }
    const burst=rand(-.24,.29), large=rand()>.24
    if(large){
      const a=mid+burst*half,r=rand(.44,.654)
      const tilt=rand(-.31,.285),l=rand(.068,.193)
      glare(a,r,l,rand(.014,.027),rand(.8,.99),tilt,rand(-.021,.016))
      if(rand()>.42) glare(a+.012,r+l*.4,l*.46,.011,.9,tilt+rand(-.88,.79),-.004)
      glare(a+rand(-.052,.043),r-l*.67,.024,.016,rand(.65,.94),.1,.002)
    }
    for(let j=0,k=rand(6,14);j<k;j++){
      const a=mid+half*rand(-.75,.78),r=rand(.266,outer-.084)
      glare(a,r,rand(.015,.101),rand(.004,.014),rand(.42,.96),rand(-.22,.26),rand(-.006,.006))
    }
  })
  const sampleAt=(X,Y)=>{
    const x=X*sx, y=Y*sy
    const rim=edge(x,y,ruby?7:13)
    if(rim>1.001) return null
    const [u,v]=wet(x,y,.93)
    const radius=hypot(u,v), a=atan2(v-cy,u-cx), b=hypot(u-cx,v-cy)
    const wash=f(4*x,4*y),pool=f(18*x+5,18*y),fleck=f(68*x,68*y)
    const depth=1-rim, dye=.031+.009*wash+.005*pool+.006*sin(a*3+.7)
    const pulpDist=depth-dye
    let rind=pith(.196+.086*wash+.037*fleck+.06*pool+.49*bell(pulpDist/.04)+.23*bell(b/.102))
    const skin=peel(.54+.156*wash+.104*pool+.085*fleck+.21*bell(depth/.009)-.13*ramp(.009,.023,depth))
    rind=mix(rind,skin,ramp(-.021,.008,-pulpDist))
    // Thin water stains that run along the peel.
    rind=mix(rind,skin,(.15+.13*pool)*bell((depth-.048-.008*wash)/.004))
    let pulp=null, pulpAlpha=0, pulpPart=null
    if(radius<.946){
      let theta=a+.011*n(b*3.2,9.3+cos(a)*2)+.005*pool
      if(theta<offset) theta+=tau
      let idx=0
      while(idx+1<wedges.length && theta>=wedges[idx+1].start) idx++
      const w=wedges[idx],t=theta-w.mid
      const left=b*sin(t+w.half)-w.membrane*(ruby?.59:1.66)
      const right=b*sin(w.half-t)-wedges[(idx+1)%wedges.length].membrane*(ruby?.59:1.66)
      const across=smin(left,right,.022)
      const crown=w.outer-radius-.019*f(u*5+3,v*6)-.009*pool-.003*fleck
      const tip=b-w.inner-w.curve*(t/w.half)
      const d=smin(smin(across,crown,w.cap*1.72),tip,.032)+.0032*f(u*14+1,v*15-3)
      const leak=bell(d/.019)*(.14+.06*pool)
      const streak=f((t+w.mid*.33)*24*w.outer+3.17*w.sid,b*4.2)+.37*f(t*66+w.sid,b*7.1)
      // Capsule-like juice sacs, some translucent, others bleeding into one another.
      const k=theta*(ruby?43:53)+w.sid+.42*streak
      const cell=floor(k)
      const lane=abs(k-cell-.5)*2
      const end=b*(5.9+n(cell,w.sid)*1.7)+n(cell,w.sid+7)*3
      const capsule=hypot(lane,2*abs(end-floor(end)-.5))+.16*pool
      const caught=bell((capsule-.93)/.17)
      const brush=f((theta+w.sid)*9.5,2.95*b+4.9*w.sid)
      const strokes=.066*streak+.087*brush+.022*fleck+.078*pool+.061*wash+.084*f(8*u+1.3,8*v+4)
      const intensity=(ruby?.52:.469)+w.bias+strokes+.032*n(cell,floor(end))-.026*caught
        +.101*bell(d/.012)+.038*bell((d-.011)/.024)+.063*bell(crown/.049)+.06*bell(tip/.098)-.027*radius
      let rich=flesh(intensity)
      pulpAlpha=leak+(1-leak)*ramp(-.006,.005,d)
      if(d>0) {
        // Diffused secondary edges and dry, dragged marks inside the wash.
        const lip=bell((d-.018-.008*pool)/.004)
        const flare=ramp(.41,.86,f((theta+w.sid)*84,b*8)+.3*streak+.17*fleck)
        const long=ramp(.15,.75,-streak+.46*wash)
        rich=mix(rich,light,(.11*lip+.23*flare+.112*long+.12*caught*sat(-brush))*ramp(.002,.025,d))
        rich=shade(rich,2.1*fleck)
      }
      pulp=rich
      pulpPart=idx%2===0?'pulp-a':'pulp-b'
    }
    return {rind,pulp,pulpAlpha,pulpPart,alpha:ramp(1.001,.996,rim)}
  }
  fruit.paint=(X,Y)=>{
    const s=sampleAt(X,Y)
    if(!s) return
    const color=s.pulp?mix(s.rind,s.pulp,s.pulpAlpha):s.rind
    return {color,alpha:s.alpha}
  }
  fruit.paintLayers=(X,Y,emit)=>{
    const s=sampleAt(X,Y)
    if(!s) return
    emit('rind',s.rind,s.alpha)
    if(s.pulp && s.pulpAlpha>0) emit(s.pulpPart,s.pulp,s.pulpAlpha*s.alpha)
  }
  return fruit
}
