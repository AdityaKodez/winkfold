// Shared paint and paper. All lengths in the illustrations are fractions of the radius.
const { cos, sin, PI, floor, exp, hypot, abs, min, max } = Math
export const tau = 2 * PI
export const lerp = (a,b,t) => a + (b-a)*t
export const sat = a => a > 1 ? 1 : a < 0 ? 0 : a
export const bell = a => exp(-a*a)
export const smooth = a => a*a*(3-2*a)
export const ramp = (a,b,x) => smooth(sat((x-a)/(b-a)))
export const smin = (a,b,k) => min(a,b) - max(k-abs(a-b),0)**2/(4*k)
export const rg = (seed) => (lo=0,hi=1) => {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
  return lo + (seed / 4294967296) * (hi-lo)
}
const r = rg(59235)
const table = Float32Array.from({length:256*256},()=>r(-1,1))
export function n(x,y) {
  const u=floor(x), v=floor(y), a=smooth(x-u), b=smooth(y-v)
  const i=u&255, j=(u+1)&255, k=(v&255)<<8, l=((v+1)&255)<<8
  return lerp(lerp(table[k+i],table[k+j],a),lerp(table[l+i],table[l+j],a),b)
}
// A continuous field of water blooms. Rotating each successive octave avoids a grid.
const span = 1024, mask = span-1
const water = new Float32Array(span*span)
for(let j=0;j<span;j++) for(let i=0;i<span;i++){
  let x=i/64,y=j/64,sum=0,amp=.73
  for(let k=0;k<7;k++){
    sum+=amp*n(x,y)
    const next=x*1.71-y*1.24+16.38
    y=x*1.24+y*1.71+25.28
    x=next
    amp*=.59
  }
  water[j*span+i]=sum
}
export function f(x,y) {
  x=64*x; y=64*y
  const a=floor(x), b=floor(y), i=a&mask, j=(a+1)&mask, p=(b&mask)*span, q=((b+1)&mask)*span
  return lerp(lerp(water[p+i],water[p+j],x-a),lerp(water[q+i],water[q+j],x-a),y-b)
}

export const hex = code => [0,2,4].map(i=>parseInt(code.slice(i,i+2),16))
export function palette(str) {
  const colors=str.split(' ').map(hex), steps=colors.length-1
  const swatches=Array.from({length:1025},(_,i)=>{
    const x=i*steps/1024, a=min(steps-1,floor(x))
    return colors[a].map((c,j)=>lerp(c,colors[a+1][j],x-a))
  })
  return x=>swatches[floor(sat(x)*1024)]
}
export const mix = (a,b,t) => {
  if(t<=0) return a
  if(t>=1) return b
  return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
}
export const shade = (rgb,k) => [rgb[0]+k,rgb[1]+k,rgb[2]+k]

// Two displacement scales: a wet brush turning, then its hairline bleed into the paper.
export function wet(x,y,amount=1) {
  return [
    x + amount*(.011*f(4*x+7,4*y)+.0038*f(23*x,23*y+6)+.0022*n(180*x,180*y)),
    y + amount*(.011*f(4*y-1,4*x)+.0038*f(23*y+9,23*x)+.0022*n(180*y-6,180*x))
  ]
}
export function edge(x,y,seed) {
  return hypot(x,y)+.009*f(3*x+seed,3*y-4)+.003*f(12*x,12*y+seed)+.0019*f(62*x+seed,62*y)
}
export const white = hex("fffef6")
export const cream = hex("fff4d6")

// A tooth cast by the upper-left light and pigment settled in the low points.
export function sheet(x,y,random) {
  const u=x*151+y*61,v=y*143-x*73
  const grain=f(u,v), ridge=n(.6*u,.7*v), fibre=n(u*2.2+v*.51,v*.54)
  return 8.2*grain+5*ridge+6*fibre+4*(n(u+.52,v-.53)-n(u-.22,v+.17))+random(-5,5)
}

export function render(fruit,size) {
  const data=Buffer.alloc(size*size*4), random=rg(fruit.seed+7)
  for(let j=0, k=0;j<size;j++) for(let i=0;i<size;i++,k+=4){
    const x=((i+.5)/size-.5)*2.08, y=((j+.5)/size-.5)*2.08
    const sample=fruit.paint(x,y)
    if(!sample) continue
    const {color,alpha}=sample
    const value=.77*sheet(x+fruit.seed*.37,y,random)
    for(let ch=0;ch<3;ch++){
      const c=color[ch]
      const tint=value*(.64+.46*bell((c-160)/100)) + min(0,value+2.5)*.38
      data[k+ch]=max(0,min(255,Math.round(c+tint)))
    }
    data[k+3]=Math.round(sat(alpha)*255)
  }
  return data
}

// A brush lifted at speed leaves a fine point, a ragged flank and an occasional skip.
export const toSvg = v => +(50 + v * 50 / 1.04).toFixed(3)
const point=(x,y)=> [x,y].map(toSvg).join(" ")
export function mark(fruit,x,y,angle,len,width,opacity,group,curve=0,ink='#fffef7',part='glints',extra={}){
  const rand=fruit.rand, c=cos(angle),s=sin(angle), sideA=[],sideB=[]
  const count=max(6,Math.ceil(len*100)), end=rand(.36,.88), start=rand(.14,.7)
  for(let i=0;i<=count;i++){
    const t=i/count, u=(t-.5)*len, spine=curve*(4*t*(1-t)) + width*rand(-.13,.13)
    const w=.5*width*(sin(PI*t)**(start+(end-start)*t))*(1.3-.6*t)
    const p=d=>point(x+c*u-s*d, y+s*u+c*d)
    sideA.push(p(spine+w*rand(.76,1.25)))
    sideB.push(p(spine-w*rand(.61,1.28)))
  }
  fruit.marks.push({group, part, ink, opacity:+opacity.toFixed(2), d:'M'+sideA.concat(sideB.reverse()).join('L')+'Z', ...extra})
}

export function renderLayers(fruit,size) {
  const buffers=Object.fromEntries(fruit.layerNames.map(name=>[name,Buffer.alloc(size*size*4)]))
  const random=rg(fruit.seed+7)
  let k=0, x=0, y=0, value=0, hasValue=false
  const emit=(name,color,alpha)=>{
    const a=sat(alpha)
    if(a<=0) return
    if(!hasValue){
      value=.77*sheet(x+fruit.seed*.37,y,random)
      hasValue=true
    }
    const data=buffers[name]
    for(let ch=0;ch<3;ch++){
      const c=color[ch]
      const tint=value*(.64+.46*bell((c-160)/100)) + min(0,value+2.5)*.38
      data[k+ch]=max(0,min(255,Math.round(c+tint)))
    }
    data[k+3]=Math.round(a*255)
  }
  for(let j=0;j<size;j++) for(let i=0;i<size;i++,k+=4){
    x=((i+.5)/size-.5)*2.08
    y=((j+.5)/size-.5)*2.08
    hasValue=false
    fruit.paintLayers(x,y,emit)
  }
  return buffers
}

export const over=(dst,src,srcA)=>{
  const outA=srcA+dst.a*(1-srcA)
  if(outA<=0) return dst
  const inv=1-srcA
  dst.c[0]=(src[0]*srcA+dst.c[0]*dst.a*inv)/outA
  dst.c[1]=(src[1]*srcA+dst.c[1]*dst.a*inv)/outA
  dst.c[2]=(src[2]*srcA+dst.c[2]*dst.a*inv)/outA
  dst.a=outA
  return dst
}
