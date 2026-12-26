// Pixel coordinates are mapped to a hemisphere. All texture fields are deterministic.
const {cos,sin,sqrt,exp,abs,floor,PI} = Math
const mix = (a,b,t) => a + (b-a)*t
const sat = a => a < 0 ? 0 : a > 1 ? 1 : a
const bell = a => exp(-a*a)
const smooth = a => a*a*(3-2*a)
const color = hex => [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16))
let seed = 328725
function rand() {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const samples = Float32Array.from({length:256*256},()=>rand()*2-1)
function noise(x,y) {
  const u=floor(x), v=floor(y), a=smooth(x-u), b=smooth(y-v)
  const i=u&255, j=(u+1)&255, k=(v&255)<<8, l=((v+1)&255)<<8
  return mix(mix(samples[k+i],samples[k+j],a),mix(samples[l+i],samples[l+j],a),b)
}
// Cache a six octave field, including very fine whorls at the cloud boundaries.
const field = new Float32Array(1024*1024)
for(let j=0;j<1024;j++) for(let i=0;i<1024;i++){
  let x=i/64, y=j/64, value=0, amp=.61
  for(let k=0;k<6;k++){
    value+=amp*noise(x,y)
    const nx=x*1.67-y*1.23+49
    y=x*1.23+y*1.67+19
    x=nx
    amp*=.54
  }
  field[j*1024+i]=value
}
function f(x,y) {
  x=1022-abs(510-x*64); y=1022-abs(510-y*64)
  const i=floor(x), j=floor(y), a=x-i, b=y-j, k=i+j*1024
  return mix(mix(field[k],field[k+1],a),mix(field[k+1024],field[k+1025],a),b)
}
export const worlds = [
  ['opal', '090824 170b34 311353 663594 9b60b1 e787aa ffb49d ffd2bb f7e9da fffeed fffff5', '42dfff', 'c1ffff', -.012, -.2, -.98],
  ['vesper','0b0320 1d0944 34116c 551ab0 742bfd 9341ff bd6aff f5a6ff ffe5ff', 'ab5dff','ffceff',.32, -.65,-.76],
  ['sol','420a27 72112b b82b1c e7440a ff7210 ff9817 ffb831 ffda6d fff5bb fffff2', 'ff5815','fff3a6',-.52,-.91,-.42],
  ['viridian','011722 033032 034335 066747 03965a 0cc77f 59efa4 c6ffcd f4fff2', '27e5c9','dbfffa',-.48,.66,.75],
  ['sirocco','040922 0d1850 182b8a 234cd9 4975ff 87b2ff c4dbff f5faff', '337bff','b3e8ff',.52,-.2,-.98],
  ['lagoon','031132 052756 054c91 0088b2 0fbacf 5ce7db aefae5 eafffb','2fcaff','c4fffa',-.84,-.7,-.7],
  ['cerise','180821 420d39 750f49 bc1154 ed2556 ff5774 ff9b9f ffd3b4 fff3cb','ff3c6d','ffdbbb',.83,.32,-.95],
  ['mistral','0c1025 252045 454375 737bab a0bada c0e5fa d8f8fa fff4ee','8cd4ff','e7ffff',.25,-.62,-.78],
  ['citrine','28101a 542012 9b4910 e68d06 ffc10c ffdf32 fff375 fffdc2 fffff4','ffa518','ffffaf',-.31,.82,-.57],
  ['iris','210d53 401789 8034c1 be51d8 ef77c9 ffa3c1 ffc6ab fff0bc','bb7bff','ffdef6',-.05,-.97,-.22],
  ['glacier','021731 092756 143994 2856e3 4c9eff 6fe7ff a8fffe f9ffff','31bfff','a9eaff',.24,-.7,.71],
  ['dune','2a1128 58203b 914248 ca6753 eb9569 ffc595 fce6c3 fff2dc','ffab74','ffefe0',-.16,.52,-.85],
  ['pollen','082c2f 0e4944 177554 62ab47 a0d238 dbef49 f6ff90 f6ffe7','7ce47a','eaffc0',.56,-.9,-.44],
  ['umbra','09071e 17123c 292372 443cca 775dec c986f5 ffadbe fff5d6','6041ff','ffbfea',-.65,.3,.95],
  ['nectar','460d32 9e1f53 e23868 ff656b ff9064 ffc178 ffea9b fffacb','ff556d','fff1bc',.14,-.77,-.64],
  ['silva','030f29 062c48 14525b 267375 49ab9b 95d3a4 dce99e fff3ba','42dabd','c7fff3',1.15,.92,-.39],
  ['frost','081734 1f3656 4a6383 849ab5 b0c7d3 dbe6ed f0f1ea fffffc','84b6ef','f7feff',-.32,-.96,.28],
  ['mulberry','180d3a 371854 6a2972 a82c85 ec4090 ff7daf ffc7d8 fff5ef','fb6bd5','ffdfff',-.25,.87,-.49],
  ['brine','0d1035 151f58 274886 3273b6 6bb2ca 95dfd6 d9ebc0 ffd693 f48a54','648fff','fff4de',.83,-.57,-.82],
  ['ember','180e2b 340d36 66133e 991431 d72a25 fa561f ff933b ffc97a fff3bf','ff5c44','ffdfae',-.66,.7,.71]
].map(([name,palette,air,light,tilt,lx,ly])=>({name,palette:palette.split(' ').map(color),air:color(air),light:color(light),tilt,lx,ly}))
export const names=worlds.map(w=>w.name)
const rose='2c125c 702378 c8408c ff719a ffa59a fff4d5'.split(' ').map(color)
function ramp(p,t,c) {
  const v=sat(t)*(p.length-1), i=floor(v)
  return i===p.length-1 ? p[i][c] : mix(p[i][c],p[i+1][c],v-i)
}
export function render(id,size,phase=0, texture=false) {
  const {palette,air,light,tilt,lx,ly}=worlds[id]
  const bytes = Buffer.alloc(size*size*4)
  const a=cos(tilt), b=sin(tilt), radius=size*.5
  const clock=phase*2*PI, s=sin(clock), c=cos(clock)
  let grainSeed=32973
  for(let j=0;j<size;j++) for(let i=0;i<size;i++){
    const k=(j*size+i)*4
    const x=(i+.5-size/2)/radius, y=(j+.5-size/2)/radius
    const r=sqrt(x*x+y*y), edge=Math.max(0,1-r), side=lx*x+ly*y, lit=sat((side+.96)*.52)
    const cover=texture ? 1 : sat((1-r)*radius+.5)
    bytes[k+3]=Math.round(255*cover)
    if (!cover) continue
    const z=texture ? sqrt(Math.max(0,1-.7*x*x)) * sqrt(Math.max(0,1-.7*y*y)) : sqrt(Math.max(0,1-r*r)), u=a*x+b*y, v=a*y-b*x
    // Wind shears at different latitudes. Every displacement closes after one revolution.
    const p=u*(1.22-.22*z), q=v*(1.22-.22*z)
    const drift=.145*sin(clock+q*3)+.055*cos(2*clock+p*2)
    let tone, hot=0, rimLight=1
    if(id===0) {
      const h=v+.36*z+.021*sin(3*p+clock)+.042*c
      const w=p+drift
      const t=h+.006*f(w*1.4,h*5+1.5)+.003*f(w*3,h*5)
      const dust=noise(w*6,t*86)+.48*noise(7*w,t*225)
      const bands=.036*bell((t-.12)*4)*sin(t*64+.9*f(w,t*5))+.02*dust*bell((t-.16)*3.5)
      tone=.5-.445*Math.tanh((t-.14)*2.78)+bands+.025*f(w,h*4)+.05*bell((t-.06)*75)
        -.047*bell((t-.24)*15)+.009*noise(4*w,440*t)
      tone-=.065*(1-z)
      rimLight=.79+.36*y
    } else if(id===1) {
      const X=p+.19-.13*c, Y=q+.16-.105*s
      const angle=2.38*exp(-(X*X+Y*Y)*2.87)+.24*s
      const U=X*cos(angle)-Y*sin(angle), V=X*sin(angle)+Y*cos(angle)
      const A=f(1.6*U+1.4+.15*c,1.6*V-.17*s)
      const B=f(U*1.65+.53*A,V*1.9+.7*A+1.24+.25*c)
      const cloud=f(1.6*U+.46*B+.17*s,2.2*V+.66*A+.16*c)
      const stream=V-.06+.29*B+.11*cloud
      tone=.167+.105*side+.14*cloud+.1*B+.175*bell(stream*4.4)+.085*bell((stream-.13)*7)
        +.128*bell((stream+.02)*10)*bell(.95*U)+.036*bell((stream-.25)*18)+.016*f(3*U+.34*cloud,3*V+B)+.12*bell((p+.65)*2.5)*bell((q+.18)*2.1)
      rimLight=1.34
    } else if(id===2) {
      const X=p-.33+.1*s, Y=q-.03+.085*c
      const angle=-.85*exp(-(X*X+Y*Y)*3.4)+.12*s
      const U=X*cos(angle)-Y*sin(angle), V=X*sin(angle)+Y*cos(angle)
      const A=f(1.55*U+.16*c-1.3,1.6*V+.15*s)
      const B=f(2*U+.62*A+.25*s,2*V-.59*A+.2*c)
      const C=f(3*U+.84*B+.4*A,3*V+.73*A+.1*s)
      const flame=.5*A+.28*B+.14*C
      tone=.315+.3*side+.24*flame+.245*bell((V+.15*A+.08*B+.04)*4)
        +.135*bell((V+.16*A+.08*B-.105)*12)+.08*bell((V+.1*B+.34)*9)
        +.032*bell((flame+.1)*9)+.006*noise(U*8,V*17+C)
      rimLight=1.12
    } else if(id===3) {
      const X=p+.35+.16*c, Y=q-.12-.09*s
      const angle=2.2*exp(-(X*X+Y*Y)*4.5)
      const U=X*cos(angle)-Y*sin(angle), V=X*sin(angle)+Y*cos(angle)
      const A=f(U*1.2+.24*s+2,V*2+.22*c)
      const B=f(U*1.6+.3*A+.27*c,V*3+.86*A-.15*s)
      const cloud=f(U*2+.37*B+.35*s,V*3.25+.48*A+.32*B)
      const layer=V+.065+.27*A+.105*B+.037*cloud
      tone=.23+.33*side+.12*A+.115*B+.055*cloud+.36*bell(layer*3.8)
        +.057*bell((layer-.105)*16)+.063*bell((layer+.19)*14)+.125*bell((V-.39+.15*cloud)*5)
      rimLight=1.1
    } else if(id===4) {
      const X=p-.33+.16*s, Y=q+.08+.06*c
      const angle=0.62*exp(-2.6*(X*X+Y*Y))
      const U=X*cos(angle)-Y*sin(angle), V=X*sin(angle)+Y*cos(angle)
      const A=f(U+drift-1.65,2.25*V+.11*s)
      const B=f(U*2+.28*A+.2*c,4.6*V+.95*A+.12*s)
      const h=V+.3*z+.11*A+.051*B
      const stripe=noise(4*U+drift,44*h)*.05+.033*noise(6*U,90*h)
      tone=.29+.23*side+.073*A+.095*B+.038*sin(19*h)+stripe*.3+.09*bell((h+.37)*7)
      hot=(.71+.31*A+.18*B-.32*U)*bell((h-.08)*3.4)+.21*bell((h-.01)*13)
        +.32*bell((h-.21-.11*B-.065*sin(5*U+clock))*15)*bell((U+.12)*1.6)
      rimLight=.9
    } else {
      // Each atmosphere has its own jet structure and light direction.
      const w=p+drift, lat=q+.23*z
      const A=f(1.25*w+.15*s+id%4,1.62*q+.2*c)
      const B=f(2*p+.52*A+.19*c,2.74*q-.54*A+.21*s)
      const C=f(3*w+.43*B,3.7*q+.44*A-.28*B)
      const fog=.19*A+.115*B+.064*C
      const jet=lat+.36*fog+.032*sin(clock+4*p)
      const x0=p-.1*c, y0=q-.08*s
      const dist=sqrt(x0*x0+y0*y0)
      switch(id){
        case 5: { // breaking tide
          const k=jet+.28*sin(3*w+.6*A)-.18
          tone=.27+.28*side+fog+.38*bell(4*k)+.16*bell(11*(k+.16+B*.08))
          break
        }
        case 6: { // crescent of rose clouds
          const k=sqrt((x0+.58)**2+(y0-.38)**2)+fog*.57
          tone=.18+.18*side+.31*bell((k-.96)*2)+.44*bell((k-.96)*12)+.78*fog+.11*bell((k-1.13)*14)
          break
        }
        case 7: { // polar ice cap
          const k=q-.44*z+.08*sin(4*w)+.6*fog
          tone=.445-.31*Math.tanh(k*8)+.18*side+.1*sin(25*k)*bell(3*k)+fog*.64
          break
        }
        case 8: { // golden convection cell
          const k=sqrt((x0+.41)**2+(y0-.22)**2)+.94*fog-.47-.12*w
          tone=.49+.32*side+.212*bell(4*k)-.102*bell((k+.38)*4)+.55*fog+.035*sin(14*k)
            +.14*bell((q+.33*sin(3*w)+.15*A)*5)
          break
        }
        case 9: { // twin, diverging plumes
          const k=q+.32*sin(2.5*w)+.56*fog
          tone=.246+.19*side+fog*.59+.47*bell(5*(k-.44*w))+.43*bell(6*(k+.53*w+.19))
          break
        }
        case 10: { // ice jets under a dark pole
          const k=jet+.43*z
          tone=.29+.26*side+.1*A+.36*bell((k-.65)*6)+.22*bell((k-.38)*12)+.12*bell((k-.12)*21)+.1*B
          break
        }
        case 11: { // compressed equatorial dunes
          const k=jet-.29+.05*B
          tone=.45+.34*side+.167*sin(7*k+.51*A)+.047*sin(24*k)+.021*sin(64*k)+.45*fog
          break
        }
        case 12: { // chartreuse fountain
          const k=p+.25*B+.35*sin(q*3+.45*c)
          tone=.235+.321*side+.47*bell(k*3.51)+.23*bell((k-.4)*8)+.77*fog
          break
        }
        case 13: { // dusk at the lower limb
          const k=dist-.34*x0+.28*y0+.36*fog
          tone=.117+.095*side+.48*bell((k-1.04)*5)+.21*bell((k-1.01)*15)+fog*.66
          break
        }
        case 14: { // apricot cloud bank
          const k=q+.52*sin(w*2.36+.55*A)+.25*B
          tone=.296+.355*side+.45*bell(3.45*k)+.79*fog+.16*bell((k+.35)*8)
          break
        }
        case 15: { // curling kelp
          const turn=3.4*bell(dist*1.73)+.18*s
          const k=x0*cos(turn)+y0*sin(turn)+.66*fog
          tone=.19+.26*side+.55*bell((k-.24)*5)+.277*bell((k+.19)*6)+.55*fog
          break
        }
        case 16: { // silver storm
          const k=q+.55*z+.9*fog
          tone=.397+.36*side+.31*bell((k-.05)*4)-.28*bell((k-.41)*8)+.79*fog
          break
        }
        case 17: { // raspberry whirlpool
          const d=sqrt((x0-.29)**2+(y0+.29)**2)
          const turn=3.9*bell(d*1.58)
          const k=(x0-.29)*sin(turn)+(y0+.29)*cos(turn)+.5*fog
          tone=.187+.21*side+.46*bell(k*3.75)+.15*bell((k-.39)*8)+fog
          break
        }
        case 18: { // warm shoals on blue
          const k=jet-.45*z
          tone=.34+.475*bell((k+.05)*3.8)+.21*side+.66*fog+.075*sin(26*k)*bell(k*3)
          break
        }
        case 19: { // forked red current
          const k=q+.16+.6*fog-.21*cos(3*w)
          tone=.18+.21*side+.42*bell(5*(k-.35*w))+.29*bell(8*(k+.35*w))+.92*fog
          break
        }
        default: throw new RangeError('Unknown planet')
      }
    }
    const rim=sat(.09+.91*lit*lit)
    const tint=(id===0 ? .62+.25*y : .32+.67*rim)*exp(-edge*(id===0?9:6.6))*rimLight
    const limb=(id===0 ? .88 : .5+.59*lit)*exp(-edge*(id===0?44:18))
    const line=.72*exp(-edge*120)
    grainSeed=(Math.imul(1664525,grainSeed)+1013904223)>>>0
    const grain=(grainSeed/4294967296-.5)*10
    for(let m=0;m<3;m++){
      let base=ramp(palette,tone,m)
      if(id===4) base=mix(base,ramp(rose,tone+.245,m),sat(hot))
      if(texture) { bytes[k+m]=Math.round(base); continue }
      let col=base*(1-.24*(1-z)*(1-rim))
      col+= (255-col)*air[m]/255*tint
      col=mix(col,light[m],sat(limb))
      col+=(255-col)*line
      bytes[k+m]=Math.round(sat((col+grain)/255)*255)
    }
  }
  return bytes
}