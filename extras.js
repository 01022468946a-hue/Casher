(function(){
try{
var Lc=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
var Gc=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
var Rc=['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
var PAR=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function chk(d12){var s=0;for(var i=0;i<12;i++)s+=(+d12.charAt(i))*(i%2?3:1);return String((10-s%10)%10);}
function isEAN(c){c=String(c||'');return /^\d{13}$/.test(c)&&chk(c.slice(0,12))===c.charAt(12);}
function bitsOf(code){
  var par=PAR[+code.charAt(0)],b='101',i;
  for(i=1;i<=6;i++){var d=+code.charAt(i);b+=(par.charAt(i-1)==='L'?Lc[d]:Gc[d]);}
  b+='01010';
  for(i=7;i<=12;i++)b+=Rc[+code.charAt(i)];
  return b+'101';
}
window.__ean13bits=bitsOf;
function svgOf(code){
  var b=bitsOf(code),q=9,h=50,rects='',i=0;
  while(i<b.length){
    if(b.charAt(i)==='1'){
      var j=i;while(j<b.length&&b.charAt(j)==='1')j++;
      var guard=(i<3||(i>=45&&i<50)||i>=92);
      rects+='<rect x="'+(q+i)+'" y="2" width="'+(j-i)+'" height="'+(guard?h+5:h)+'" fill="#000"/>';
      i=j;
    }else i++;
  }
  var t='font-family="monospace" font-size="9" font-weight="700" lengthAdjust="spacing"';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 113 66" style="width:100%;max-width:210px;background:#fff">'
    +rects
    +'<text x="2" y="63" '+t+'>'+code.charAt(0)+'</text>'
    +'<text x="'+(q+3)+'" y="63" textLength="42" '+t+'>'+code.slice(1,7)+'</text>'
    +'<text x="'+(q+50)+'" y="63" textLength="42" '+t+'>'+code.slice(7)+'</text></svg>';
}
function nextCode(){
  var used={};
  (window.P||[]).forEach(function(p){if(p.barcode)used[String(p.barcode)]=1;});
  var seq=0;try{seq=parseInt(localStorage.getItem('cashier_bc_seq')||'0',10)||0;}catch(e){}
  var c;
  do{seq++;var d='200'+('000000000'+seq).slice(-9);c=d+chk(d);}while(used[c]);
  try{localStorage.setItem('cashier_bc_seq',String(seq));}catch(e){}
  return c;
}
window.__nextCode=nextCode;
function gid(x){return document.getElementById(x);}
function showPrev(){
  var box=gid('bcPrev'),b=gid('fB');if(!box||!b)return;
  var c=b.value.trim();
  if(isEAN(c)){gid('bcSvg').innerHTML=svgOf(c);box.style.display='block';}
  else{box.style.display='none';gid('bcSvg').innerHTML='';}
}
window.genBarcode=function(){
  var b=gid('fB');if(!b)return;
  if(b.value.trim()&&!confirm('استبدال الكود الحالي بكود جديد؟'))return;
  b.value=nextCode();showPrev();
};
window.printSticker=function(){
  var code=gid('fB').value.trim();
  if(!isEAN(code))return alert('الكود لازم يكون EAN-13 صحيح. اضغط توليد.');
  var nm=gid('fN').value.trim()||'منتج',pr=gid('fP').value;
  var cp=Math.max(1,Math.min(100,parseInt(gid('bcCopies').value)||1));
  var one='<div style="text-align:center;padding:4px 2px;page-break-after:always;font-family:sans-serif;color:#000"><div style="font-size:11px;font-weight:700;line-height:1.2">'+esc(nm)+'</div>'+svgOf(code)+(pr?'<div style="font-size:12px;font-weight:800">'+esc(pr)+' ج.م</div>':'')+'</div>';
  var pa=gid('pa');pa.style.maxWidth='50mm';pa.innerHTML=new Array(cp+1).join(one);
  setTimeout(function(){window.print();},150);
};
var scan=document.querySelector('button[onclick*="toggleCam(\'prod\')"]');
if(scan&&!gid('genBtn')){
  var g=document.createElement('button');g.id='genBtn';g.className='btn bw';
  g.style.cssText='width:auto;white-space:nowrap';g.textContent='✨ توليد';g.onclick=window.genBarcode;
  scan.parentNode.insertBefore(g,scan);
}
var fN=gid('fN');
if(fN&&!gid('bcPrev')){
  var d=document.createElement('div');d.id='bcPrev';
  d.style.cssText='display:none;text-align:center;border:1px dashed #e2e8f0;border-radius:9px;padding:8px;margin-bottom:7px';
  d.innerHTML='<div id="bcSvg"></div><div style="display:flex;gap:6px;justify-content:center;align-items:center;margin-top:6px"><input type="number" id="bcCopies" value="1" min="1" max="100" style="width:70px;padding:6px"><button class="btn sm bp" id="bcPrint">🏷️ طباعة استيكر</button></div>';
  fN.parentNode.insertBefore(d,fN);
  gid('bcPrint').onclick=window.printSticker;
}
var fB=gid('fB');if(fB){['input','change','blur'].forEach(function(t){fB.addEventListener(t,showPrev);});}
var _sav=window.savP;
if(typeof _sav==='function')window.savP=function(){
  var b=gid('fB'),n=gid('fN');
  if(b&&n&&!b.value.trim()&&n.value.trim()){b.value=nextCode();showPrev();}
  return _sav.apply(this,arguments);
};
var _ed=window.edP;
if(typeof _ed==='function')window.edP=function(){var r=_ed.apply(this,arguments);showPrev();return r;};
var _rst=window.rstF;
if(typeof _rst==='function')window.rstF=function(){var r=_rst.apply(this,arguments);showPrev();return r;};
}catch(e){try{console.log('extras error',e);}catch(x){}}
})();
