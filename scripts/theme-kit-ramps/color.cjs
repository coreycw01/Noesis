// sRGB <-> OKLab/OKLCH, CIE Lab, WCAG contrast, CIEDE2000. No deps.
const srgb2lin = c => c <= 0.04045 ? c/12.92 : Math.pow((c+0.055)/1.055, 2.4);
const lin2srgb = c => c <= 0.0031308 ? c*12.92 : 1.055*Math.pow(c, 1/2.4)-0.055;
const hex2rgb = h => { h=h.replace('#',''); if(h.length===3) h=h.split('').map(x=>x+x).join('');
  return [parseInt(h.slice(0,2),16)/255, parseInt(h.slice(2,4),16)/255, parseInt(h.slice(4,6),16)/255]; };
const rgb2hex = r => '#'+r.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');

function rgb2oklab([r,g,b]){ r=srgb2lin(r);g=srgb2lin(g);b=srgb2lin(b);
  const l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b),
        m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b),
        s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b);
  return [0.2104542553*l+0.7936177850*m-0.0040720468*s,
          1.9779984951*l-2.4285922050*m+0.4505937099*s,
          0.0259040371*l+0.7827717662*m-0.8086757660*s]; }
function oklab2rgb([L,a,b]){ const l=(L+0.3963377774*a+0.2158037573*b)**3,
        m=(L-0.1055613458*a-0.0638541728*b)**3, s=(L-0.0894841775*a-1.2914855480*b)**3;
  return [lin2srgb( 4.0767416621*l-3.3077115913*m+0.2309699292*s),
          lin2srgb(-1.2684380046*l+2.6097574011*m-0.3413193965*s),
          lin2srgb(-0.0041960863*l-0.7034186147*m+1.7076147010*s)]; }
const oklab2lch = ([L,a,b]) => [L, Math.hypot(a,b), (Math.atan2(b,a)*180/Math.PI+360)%360];
const lch2oklab = ([L,C,H]) => [L, C*Math.cos(H*Math.PI/180), C*Math.sin(H*Math.PI/180)];
const hex2oklch = h => oklab2lch(rgb2oklab(hex2rgb(h)));
const inGamut = r => r.every(v => v >= -0.0008 && v <= 1.0008);
function oklch2hex([L,C,H]){ // reduce chroma until in gamut
  let c = C; for (let i=0;i<220;i++){ const r = oklab2rgb(lch2oklab([L,c,H])); if (inGamut(r)) return rgb2hex(r); c -= C/220; }
  return rgb2hex(oklab2rgb(lch2oklab([L,0,H]))); }

const relLum = ([r,g,b]) => 0.2126*srgb2lin(r)+0.7152*srgb2lin(g)+0.0722*srgb2lin(b);
function contrast(h1,h2){ const a=relLum(hex2rgb(h1)), b=relLum(hex2rgb(h2));
  return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05); }

// CIE Lab (D65) + CIEDE2000
function rgb2lab([r,g,b]){ r=srgb2lin(r);g=srgb2lin(g);b=srgb2lin(b);
  let X=(0.4124564*r+0.3575761*g+0.1804375*b)/0.95047,
      Y=(0.2126729*r+0.7151522*g+0.0721750*b)/1.00000,
      Z=(0.0193339*r+0.1191920*g+0.9503041*b)/1.08883;
  const f=t=>t>0.008856?Math.cbrt(t):(7.787*t+16/116);
  X=f(X);Y=f(Y);Z=f(Z); return [116*Y-16, 500*(X-Y), 200*(Y-Z)]; }
function deltaE2000(h1,h2){
  const [L1,a1,b1]=rgb2lab(hex2rgb(h1)), [L2,a2,b2]=rgb2lab(hex2rgb(h2));
  const C1=Math.hypot(a1,b1), C2=Math.hypot(a2,b2), Cb=(C1+C2)/2;
  const G=0.5*(1-Math.sqrt(Cb**7/(Cb**7+25**7)));
  const A1=(1+G)*a1, A2=(1+G)*a2;
  const Cp1=Math.hypot(A1,b1), Cp2=Math.hypot(A2,b2);
  const h1p=(Math.atan2(b1,A1)*180/Math.PI+360)%360, h2p=(Math.atan2(b2,A2)*180/Math.PI+360)%360;
  const dL=L2-L1, dC=Cp2-Cp1;
  let dh=0; if(Cp1*Cp2!==0){ dh=h2p-h1p; if(dh>180)dh-=360; else if(dh<-180)dh+=360; }
  const dH=2*Math.sqrt(Cp1*Cp2)*Math.sin(dh*Math.PI/360);
  const Lb=(L1+L2)/2, Cpb=(Cp1+Cp2)/2;
  let hb; if(Cp1*Cp2===0) hb=h1p+h2p; else { hb=(h1p+h2p)/2;
    if(Math.abs(h1p-h2p)>180) hb += (h1p+h2p<360)?180:-180; }
  const T=1-0.17*Math.cos((hb-30)*Math.PI/180)+0.24*Math.cos(2*hb*Math.PI/180)
          +0.32*Math.cos((3*hb+6)*Math.PI/180)-0.20*Math.cos((4*hb-63)*Math.PI/180);
  const Sl=1+(0.015*(Lb-50)**2)/Math.sqrt(20+(Lb-50)**2), Sc=1+0.045*Cpb, Sh=1+0.015*Cpb*T;
  const Rt=-2*Math.sqrt(Cpb**7/(Cpb**7+25**7))*Math.sin(60*Math.exp(-(((hb-275)/25)**2))*Math.PI/180);
  return Math.sqrt((dL/Sl)**2+(dC/Sc)**2+(dH/Sh)**2+Rt*(dC/Sc)*(dH/Sh)); }

const hex2hslStr = h => { const [r,g,b]=hex2rgb(h); const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;
  let s=0,hu=0; if(mx!==mn){ const d=mx-mn; s=l>0.5?d/(2-mx-mn):d/(mx+mn);
    hu = mx===r?((g-b)/d+(g<b?6:0)) : mx===g?((b-r)/d+2) : ((r-g)/d+4); hu*=60; }
  return `${hu.toFixed(0)} ${(s*100).toFixed(0)}% ${(l*100).toFixed(0)}%`; };

module.exports = { hex2oklch, oklch2hex, contrast, deltaE2000, hex2hslStr };
