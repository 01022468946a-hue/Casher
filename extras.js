name: Build APK
on:
  workflow_dispatch:
  push:
    branches: [main, master]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Arrange files
        run: |
          mkdir -p www android-overrides
          mv index.html www/index.html
          mv MainActivity.java android-overrides/MainActivity.java
          if [ -f extras.js ]; then mv extras.js www/extras.js; else : > www/extras.js; fi
          sed -i 's/com\.salem\.cashier/com.kashir.app/' capacitor.config.json android-overrides/MainActivity.java
          sed -i 's/"appName": ".*"/"appName": "كاشير"/' capacitor.config.json
          cat > android-overrides/MainActivity.java <<'EOF5'
          package com.kashir.app;

          import android.content.Intent;
          import android.os.Bundle;
          import android.print.PrintAttributes;
          import android.print.PrintDocumentAdapter;
          import android.print.PrintManager;
          import android.webkit.JavascriptInterface;
          import android.webkit.WebView;
          import com.getcapacitor.BridgeActivity;
          import com.getcapacitor.Plugin;
          import com.getcapacitor.PluginHandle;
          import ee.forgr.capacitor.social.login.ModifiedMainActivityForSocialLoginPlugin;

          public class MainActivity extends BridgeActivity implements ModifiedMainActivityForSocialLoginPlugin {
              @Override
              public void onCreate(Bundle savedInstanceState) {
                  super.onCreate(savedInstanceState);
                  final WebView wv = getBridge().getWebView();
                  wv.addJavascriptInterface(new Object() {
                      @JavascriptInterface
                      public void print() {
                          runOnUiThread(new Runnable() {
                              @Override
                              public void run() {
                                  PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                                  PrintDocumentAdapter adapter = wv.createPrintDocumentAdapter("invoice");
                                  pm.print("invoice", adapter, new PrintAttributes.Builder().build());
                              }
                          });
                      }
                  }, "AndroidPrint");
              }

              @Override
              public void onActivityResult(int requestCode, int resultCode, Intent data) {
                  super.onActivityResult(requestCode, resultCode, data);
                  try {
                      PluginHandle handle = getBridge().getPlugin("SocialLogin");
                      if (handle == null) return;
                      Plugin plugin = handle.getInstance();
                      boolean inRange = true;
                      try {
                          Class<?> gp = Class.forName("ee.forgr.capacitor.social.login.GoogleProvider");
                          int min = gp.getField("REQUEST_AUTHORIZE_GOOGLE_MIN").getInt(null);
                          int max = gp.getField("REQUEST_AUTHORIZE_GOOGLE_MAX").getInt(null);
                          inRange = requestCode >= min && requestCode < max;
                      } catch (Throwable t) {
                          inRange = true;
                      }
                      if (!inRange) return;
                      plugin.getClass().getMethod("handleGoogleLoginIntent", int.class, Intent.class).invoke(plugin, requestCode, data);
                  } catch (Throwable t) {
                      // ignore
                  }
              }

              @Override
              public void IHaveModifiedTheMainActivityForTheUseWithSocialLoginPlugin() {}
          }
          EOF5
          python3 - <<'EOF6'
          import json
          c=json.load(open('capacitor.config.json',encoding='utf-8'))
          c.setdefault('plugins',{})['SocialLogin']={'providers':{'google':True,'apple':False,'facebook':False,'twitter':False}}
          json.dump(c,open('capacitor.config.json','w',encoding='utf-8'),ensure_ascii=False,indent=2)
          EOF6
      - name: Make app generic
        run: |
          python3 - <<'EOF3'
          import re
          p='www/index.html'
          s=open(p,encoding='utf-8').read()
          s=s.replace('<title>كاشير ماركت أولاد سالم</title>','<title>كاشير</title>')
          s=s.replace('ماركت أولاد سالم','كاشير')
          def rep(a,b):
              global s
              if a not in s:
                  print('WARN not found:',a[:50])
              s=s.replace(a,b,1)
          rep("""<div id="cBox" style="display:none;margin-bottom:7px"><input id="cName" placeholder="👤 اسم العميل (مطلوب للآجل)..." style="padding:7px"></div>""","""<div id="cBox" style="display:flex;flex-direction:column;gap:5px;margin-bottom:7px"><input id="cName" placeholder="👤 اسم العميل (مطلوب للآجل)" style="padding:7px"><input id="cPhone" type="tel" placeholder="📞 رقم الموبايل (اختياري)" style="padding:7px"><input id="cAddr" placeholder="📍 العنوان (اختياري)" style="padding:7px"></div>""")
          rep('''onchange="document.getElementById('cBox').style.display=this.value==='آجل'?'block':'none'" ''','')
          rep("""document.getElementById('cName').value='';""","""document.getElementById('cName').value='';document.getElementById('cPhone').value='';document.getElementById('cAddr').value='';""")
          rep("""var cn=document.getElementById('cName').value.trim();""","""var cn=document.getElementById('cName').value.trim();var cph=document.getElementById('cPhone').value.trim();var cad=document.getElementById('cAddr').value.trim();""")
          rep("""cn:cn,ret:0""","""cn:cn,cph:cph,cad:cad,ret:0""")
          rep("""(i.cn?'<br><small>العميل: '+i.cn+'</small>':'')""","""(i.cn?'<br><small>العميل: '+i.cn+'</small>':'')+(i.cph?'<br><small>ت: '+i.cph+'</small>':'')+(i.cad?'<br><small>العنوان: '+i.cad+'</small>':'')""")
          rep("""(i.cn?'<small>👤 '+i.cn+'</small>':'')""","""(i.cn?'<small>👤 '+i.cn+(i.cph?' • 📞 '+i.cph:'')+'</small>':'')""")
          rep("""'<small>'+i.num+' • '+i.pm+'</small>'+i.items.map""","""'<small>'+i.num+' • '+i.pm+'</small>'+(i.cn?'<br><small>👤 '+i.cn+'</small>':'')+(i.cph?'<br><small>📞 '+i.cph+'</small>':'')+(i.cad?'<br><small>📍 '+i.cad+'</small>':'')+i.items.map""")
          rep("""<button class="ni" onclick="go('invoices')" id="n-invoices"><span>🧾</span>الفواتير</button>""","""<button class="ni" onclick="go('invoices')" id="n-invoices"><span>🧾</span>الفواتير</button><button class="ni" onclick="go('debts')" id="n-debts"><span>💳</span>الآجل</button>""")
          rep("""<div id="t-reports" class="tab">""","""<div id="t-debts" class="tab"><div class="card"><div class="ct"><span>💳 تسديد الآجل</span></div><div id="debtTot" class="g2" style="margin-bottom:8px"></div><input id="debtSrch" placeholder="🔍 ابحث باسم العميل أو رقمه..." oninput="rDebts()" style="margin-bottom:8px"><div id="debtList"></div></div></div><div id="t-reports" class="tab">""")
          rep("""if(isNative()){nativeScan(mode);return;}""","""if(isNative()&&!('BarcodeDetector' in window)&&!window.ZXing){nativeScan(mode);return;}""")
          rep("""<button class="btn bp" onclick="bakJSON()">💾 نسخ البيانات (احتياطي)</button>""","""<div style="padding:8px;border-radius:8px;background:#f1f5f9;font-size:.85rem;margin-bottom:6px">👤 الحساب: <b id="accMail">—</b> <button class="btn sm bo" style="width:auto;margin-right:6px" onclick="gLogout()">خروج</button></div><button class="btn bp" onclick="driveBackup()">☁️ نسخ احتياطي على Google Drive</button><button class="btn bs" onclick="driveRestore()">☁️ استرجاع من Google Drive</button><button class="btn bo" onclick="bakJSON()">💾 نسخ البيانات (ملف)</button>""")
          s=re.sub(r'var memP = \[.*?\];','var memP = [];',s,count=1,flags=re.S)
          open(p,'w',encoding='utf-8').write(s)
          EOF3
      - name: Patch export and backup
        run: |
          cat > www/patch.js <<'EOF2'
          (function(){
          function nat(){return !!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());}
          function saveFile(name,text,mime){
            var CP=window.Capacitor&&Capacitor.Plugins;
            if(nat()&&CP&&CP.Filesystem&&CP.Share){
              CP.Filesystem.writeFile({path:name,data:text,directory:'CACHE',encoding:'utf8'}).then(function(r){
                return CP.Share.share({title:name,dialogTitle:'حفظ / إرسال الملف',url:r.uri});
              }).catch(function(e){
                var m=String((e&&e.message)||e||'');
                if(m.toLowerCase().indexOf('cancel')>-1)return;
                alert('تعذر حفظ الملف: '+m);
              });
              return;
            }
            var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download=name;a.click();
          }
          window.expCSV=function(){
            if(!I.length)return alert('لا توجد بيانات');
            var csv='\uFEFFرقم الفاتورة,التاريخ,الدفع,العميل,الموبايل,العنوان,الإجمالي,الربح,الحالة\n'+I.map(function(i){return i.num+',"'+new Date(i.date).toLocaleString('ar-EG')+'",'+i.pm+',"'+(i.cn||'')+'","'+(i.cph||'')+'","'+(i.cad||'')+'",'+i.tot+','+i.prof+','+(i.ret?'مرتجع':'مكتملة');}).join('\n');
            saveFile('sales_salem.csv',csv,'text/csv;charset=utf-8;');
          };
          window.bakJSON=function(){
            saveFile('backup_salem_v3.json',JSON.stringify({P:P,I:I,S:S}),'application/json');
          };
          function norm(n){return String(n||'').replace(/\s+/g,' ').trim().toLowerCase();}
          function dig(p){var d=String(p||'').replace(/\D/g,'');return d.length>10?d.slice(-10):d;}
          function dirx(){
            var byN={},byP={},all=[];
            for(var k=I.length-1;k>=0;k--){
              var v=I[k],nn=norm(v.cn),dp=dig(v.cph);
              if(!nn&&!dp)continue;
              var c=(nn&&byN[nn])||(dp&&byP[dp]);
              if(!c){c={n:'',p:'',a:''};all.push(c);}
              if(v.cn)c.n=v.cn;if(v.cph)c.p=v.cph;if(v.cad)c.a=v.cad;
              if(nn)byN[nn]=c;if(dp)byP[dp]=c;
            }
            return {byN:byN,byP:byP,all:all};
          }
          function backfill(){
            var d=dirx(),ch=false;
            for(var k=0;k<I.length;k++){
              var v=I[k],nn=norm(v.cn),dp=dig(v.cph);
              var c=(nn&&d.byN[nn])||(dp&&d.byP[dp]);
              if(!c)continue;
              if(!v.cn&&c.n){v.cn=c.n;ch=true;}
              if(!v.cph&&c.p){v.cph=c.p;ch=true;}
              if(!v.cad&&c.a){v.cad=c.a;ch=true;}
            }
            if(ch&&typeof sv==='function')sv();
          }
          function fillLists(){
            var d=dirx(),dn=document.getElementById('custNames'),dp=document.getElementById('custPhones');
            if(!dn||!dp)return;
            dn.innerHTML='';dp.innerHTML='';
            d.all.forEach(function(c){
              if(c.n){var o=document.createElement('option');o.value=c.n;if(c.p)o.label=c.p;dn.appendChild(o);}
              if(c.p){var q=document.createElement('option');q.value=c.p;if(c.n)q.label=c.n;dp.appendChild(q);}
            });
          }
          function auto(from){
            var n=document.getElementById('cName'),p=document.getElementById('cPhone'),a=document.getElementById('cAddr');
            var d=dirx(),c=null;
            if(from==='n'){c=d.byN[norm(n.value)];}else{var k=dig(p.value);if(k.length>=7)c=d.byP[k];}
            if(!c)return;
            if(!n.value.trim()&&c.n)n.value=c.n;
            if(!p.value.trim()&&c.p)p.value=c.p;
            if(!a.value.trim()&&c.a)a.value=c.a;
          }
          function initCust(){
            var n=document.getElementById('cName'),p=document.getElementById('cPhone');
            if(!n||!p)return;
            var dn=document.createElement('datalist');dn.id='custNames';
            var dp=document.createElement('datalist');dp.id='custPhones';
            document.body.appendChild(dn);document.body.appendChild(dp);
            n.setAttribute('list','custNames');p.setAttribute('list','custPhones');p.setAttribute('inputmode','tel');
            n.addEventListener('focus',fillLists);p.addEventListener('focus',fillLists);
            n.addEventListener('change',function(){auto('n');});
            n.addEventListener('blur',function(){auto('n');});
            n.addEventListener('input',function(e){if(!e.inputType||e.inputType==='insertReplacementText')auto('n');});
            p.addEventListener('change',function(){auto('p');});
            p.addEventListener('blur',function(){auto('p');});
            p.addEventListener('input',function(e){if(!e.inputType||e.inputType==='insertReplacementText'||dig(p.value).length>=10)auto('p');});
            ['rInv','vInv','prt'].forEach(function(f){var o=window[f];if(typeof o==='function')window[f]=function(){backfill();return o.apply(this,arguments);};});
            var os=window.sell;if(typeof os==='function')window.sell=function(){var r=os.apply(this,arguments);backfill();fillLists();return r;};
            backfill();fillLists();
          }
          initCust();
          function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
          function r2(n){return Math.round(n*100)/100;}
          function remOf(i){return typeof i.rem==='number'?i.rem:(i.paid?0:i.tot);}
          function debtGroups(){
            var m={},arr=[];
            I.slice().sort(function(a,b){return a.date<b.date?-1:(a.date>b.date?1:0);}).forEach(function(i){
              if(i.pm!=='آجل'||i.ret)return;
              var r=remOf(i);if(r<=0.004)return;
              var k=norm(i.cn)||('#'+(dig(i.cph)||i.num));
              var g=m[k];
              if(!g){g=m[k]={name:i.cn||'بدون اسم',phone:'',addr:'',inv:[],due:0};arr.push(g);}
              if(i.cph)g.phone=i.cph;if(i.cad)g.addr=i.cad;
              g.inv.push(i);g.due=r2(g.due+r);
            });
            return arr;
          }
          function rDebts(){
            var sEl=document.getElementById('debtSrch'),raw=sEl?sEl.value:'',q=norm(raw),qd=String(raw).replace(/\D/g,'');
            var all=debtGroups();window.__dg=all;
            var total=all.reduce(function(s,g){return s+g.due;},0);
            var td=new Date().toISOString().slice(0,10),col=0;
            I.forEach(function(i){(i.pay||[]).forEach(function(p){if(String(p.d).indexOf(td)===0)col+=p.a;});});
            document.getElementById('debtTot').innerHTML='<div class="scard"><small>إجمالي المتبقي</small><div style="font-size:1.15rem;font-weight:800;color:var(--r)">'+r2(total).toFixed(2)+' ج.م</div></div><div class="scard"><small>تم تحصيله اليوم</small><div style="font-size:1.15rem;font-weight:800;color:var(--s)">'+r2(col).toFixed(2)+' ج.م</div></div>';
            var out=all.map(function(g,idx){return {g:g,idx:idx};}).filter(function(o){
              if(!q&&!qd)return true;
              return norm(o.g.name).indexOf(q)>-1||(qd.length>=3&&String(o.g.phone).replace(/\D/g,'').indexOf(qd)>-1);
            });
            document.getElementById('debtList').innerHTML=out.length?out.map(function(o){
              var g=o.g,idx=o.idx;
              return '<div class="card" style="padding:10px;margin-bottom:8px"><div style="display:flex;justify-content:space-between;align-items:center"><b>👤 '+esc(g.name)+'</b><b style="color:var(--r)">'+g.due.toFixed(2)+' ج.م</b></div>'
              +'<small style="color:var(--m)">'+(g.phone?'📞 '+esc(g.phone)+' • ':'')+g.inv.length+' فاتورة'+(g.addr?' • 📍 '+esc(g.addr):'')+'</small>'
              +g.inv.map(function(i){return '<div style="display:flex;justify-content:space-between;font-size:.8rem;margin-top:4px"><span>'+esc(i.num)+' • '+new Date(i.date).toLocaleDateString('ar-EG')+'</span><span>'+remOf(i).toFixed(2)+'</span></div>';}).join('')
              +'<div style="display:flex;gap:6px;margin-top:8px"><input type="number" id="dpay'+idx+'" placeholder="مبلغ التسديد" style="flex:1;padding:7px"><button class="btn sm bs" onclick="payDebt('+idx+',\'part\')">تسديد</button><button class="btn sm bp" onclick="payDebt('+idx+',\'all\')">سداد كامل</button></div></div>';
            }).join(''):'<p style="text-align:center;color:var(--m);padding:10px">لا توجد ديون مستحقة ✅</p>';
          }
          window.rDebts=rDebts;
          window.payDebt=function(idx,mode){
            var g=(window.__dg||[])[idx];if(!g)return;
            var amt;
            if(mode==='all'){
              if(!confirm('تسديد كامل المبلغ '+g.due.toFixed(2)+' ج.م من '+g.name+'؟'))return;
              amt=g.due;
            }else{
              amt=parseFloat(document.getElementById('dpay'+idx).value);
              if(!(amt>0))return alert('اكتب مبلغ التسديد');
              if(amt>g.due+0.004)return alert('المبلغ أكبر من المتبقي ('+g.due.toFixed(2)+')');
            }
            var left=amt,now=new Date().toISOString();
            g.inv.forEach(function(i){
              if(left<=0.004)return;
              var r=remOf(i),t=Math.min(r,left);
              i.rem=r2(r-t);i.pay=(i.pay||[]).concat([{d:now,a:r2(t)}]);
              if(i.rem<=0.004){i.rem=0;i.paid=1;}
              left=r2(left-t);
            });
            sv();rDebts();
          };
          var _go=window.go;
          window.go=function(t,l){var r=_go.apply(this,arguments);if(t==='debts')rDebts();return r;};
          var _vInv=window.vInv;
          window.vInv=function(id){
            var r=_vInv.apply(this,arguments);
            var i=I.find(function(x){return x.id===id;});
            if(i&&i.pm==='آجل'&&!i.ret){
              var rm=remOf(i);
              var h='<div style="margin:6px 0;padding:6px;border-radius:8px;background:'+(rm>0.004?'#fff7ed':'#f0fdf4')+'"><b>'+(rm>0.004?'💳 متبقي: '+rm.toFixed(2)+' ج.م':'✅ مسددة بالكامل')+'</b>'+(i.pay||[]).map(function(p){return '<br><small>'+new Date(p.d).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'})+' — سداد '+p.a.toFixed(2)+'</small>';}).join('')+'</div>';
              document.getElementById('iBody').insertAdjacentHTML('afterbegin',h);
            }
            return r;
          };
          var _rPos=window.rPos;
          window.rPos=function(){
            var q=(document.getElementById('pSrch').value||'').trim(),c=document.getElementById('pCat').value;
            if(!q&&!c){document.getElementById('pGrid').innerHTML='';return;}
            return _rPos.apply(this,arguments);
          };
          window.rPos();
          if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){
            var _gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
            navigator.mediaDevices.getUserMedia=function(c){
              if(c&&c.video&&typeof c.video==='object'){c.video.width={ideal:1280};c.video.height={ideal:720};}
              return _gum(c);
            };
          }
          if(!('BarcodeDetector' in window)&&window.ZXing){
            window.BarcodeDetector=function(){
              var Z=window.ZXing,h=new Map();
              h.set(Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,Z.BarcodeFormat.UPC_A,Z.BarcodeFormat.UPC_E,Z.BarcodeFormat.CODE_128,Z.BarcodeFormat.CODE_39,Z.BarcodeFormat.ITF,Z.BarcodeFormat.QR_CODE]);
              h.set(Z.DecodeHintType.TRY_HARDER,true);
              var reader=new Z.MultiFormatReader();reader.setHints(h);
              var cv=document.createElement('canvas'),cx=cv.getContext('2d');
              this.detect=function(v){
                return new Promise(function(res){
                  try{
                    var w=v.videoWidth,hh=v.videoHeight;
                    if(!w||!hh)return res([]);
                    cv.width=w;cv.height=hh;cx.drawImage(v,0,0,w,hh);
                    var bmp=new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)));
                    res([{rawValue:reader.decode(bmp).getText()}]);
                  }catch(e){res([]);}
                });
              };
            };
          }
          var GCID='661854814770-clfu27f3hs7a991u8r8iqkcci1n0agmn.apps.googleusercontent.com';
          var GSCOPE='https://www.googleapis.com/auth/drive.appdata';
          var gInited=false,gTok=null,gAt=0;
          function SLp(){return window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.SocialLogin;}
          function errText(e){try{var m=(e&&(e.message||e.errorMessage))||'';var c=(e&&(e.code||e.errorCode))||'';return (c?'['+c+'] ':'')+(m||(typeof e==='string'?e:JSON.stringify(e)));}catch(x){return String(e);}}
          function gInit(){
            if(gInited)return Promise.resolve();
            if(!SLp())return Promise.reject(new Error('إضافة تسجيل الدخول غير متاحة'));
            return SLp().initialize({google:{webClientId:GCID,mode:'online'}}).then(function(){gInited=true;});
          }
          function gLogin(){
            return gInit().then(function(){
              return SLp().login({provider:'google',options:{scopes:[GSCOPE]}});
            }).then(function(r){
              var res=(r&&r.result)?r.result:r;
              var t=res&&res.accessToken&&(res.accessToken.token||res.accessToken);
              var em=res&&res.profile&&res.profile.email;
              if(em){try{localStorage.setItem('cashier_user',JSON.stringify({email:em,name:(res.profile.name||'')}));}catch(x){}}
              if(t&&typeof t==='string'){gTok=t;gAt=Date.now();}
              return {token:(typeof t==='string'?t:null),email:em};
            });
          }
          function getToken(){
            if(gTok&&Date.now()-gAt<50*60*1000)return Promise.resolve(gTok);
            return gLogin().then(function(r){
              if(!r.token)throw new Error('لم يتم الحصول على صلاحية Google Drive');
              return r.token;
            });
          }
          function dfetch(url,opt){
            opt=opt||{};
            opt.headers=Object.assign({Authorization:'Bearer '+gTok},opt.headers||{});
            return fetch(url,opt).then(function(r){
              if(r.status===401){gTok=null;throw new Error('انتهت صلاحية الدخول، جرّب مرة تانية');}
              if(!r.ok)return r.text().then(function(t){throw new Error('Drive '+r.status+': '+String(t).slice(0,200));});
              return r;
            });
          }
          function driveFind(){
            var u='https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q='+encodeURIComponent("name='cashier_backup.json'")+'&fields='+encodeURIComponent('files(id,modifiedTime)');
            return dfetch(u).then(function(r){return r.json();}).then(function(j){return (j.files&&j.files[0])||null;});
          }
          function driveSave(text){
            return driveFind().then(function(f){
              if(f){
                return dfetch('https://www.googleapis.com/upload/drive/v3/files/'+f.id+'?uploadType=media',{method:'PATCH',headers:{'Content-Type':'application/json'},body:text});
              }
              var b='cashier_boundary_7x';
              var body='--'+b+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:'cashier_backup.json',parents:['appDataFolder']})+'\r\n--'+b+'\r\nContent-Type: application/json\r\n\r\n'+text+'\r\n--'+b+'--';
              return dfetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body:body});
            });
          }
          function driveLoad(){
            return driveFind().then(function(f){
              if(!f)return null;
              return dfetch('https://www.googleapis.com/drive/v3/files/'+f.id+'?alt=media').then(function(r){return r.text();}).then(function(t){return {text:t,time:f.modifiedTime};});
            });
          }
          window.driveBackup=function(){
            if(!nat())return alert('متاح داخل التطبيق فقط');
            getToken().then(function(){
              return driveSave(JSON.stringify({P:P,I:I,S:S,v:3,t:new Date().toISOString()}));
            }).then(function(){
              alert('✅ تم حفظ النسخة الاحتياطية على Google Drive');
            }).catch(function(e){
              var m=errText(e);if(m.toLowerCase().indexOf('cancel')>-1)return;
              alert('تعذر النسخ الاحتياطي: '+m);
            });
          };
          window.driveRestore=function(){
            if(!nat())return alert('متاح داخل التطبيق فقط');
            getToken().then(function(){return driveLoad();}).then(function(x){
              if(!x){alert('لا توجد نسخة احتياطية على Drive لهذا الحساب');return;}
              var d=JSON.parse(x.text);
              if(!confirm('سيتم استبدال البيانات الحالية بنسخة Drive المحفوظة في '+new Date(x.time).toLocaleString('ar-EG')+'. متابعة؟'))return;
              if(d.P)P=d.P;if(d.I)I=d.I;if(d.S)S=d.S;
              sv();document.getElementById('hName').textContent=S.n;go('pos');
              alert('✅ تم استرجاع البيانات بنجاح!');
            }).catch(function(e){
              var m=errText(e);if(m.toLowerCase().indexOf('cancel')>-1)return;
              alert('تعذر الاسترجاع: '+m);
            });
          };
          function updAcc(){
            var el=document.getElementById('accMail');if(!el)return;
            var u=null;try{u=JSON.parse(localStorage.getItem('cashier_user')||'null');}catch(x){}
            el.textContent=u&&u.email?u.email:'غير مسجل';
          }
          window.gLogout=function(){
            if(!confirm('تسجيل الخروج من الحساب؟ البيانات على الجهاز ما بتتمسحش.'))return;
            var done=function(){try{localStorage.removeItem('cashier_user');}catch(x){}gTok=null;location.reload();};
            var p=SLp();
            if(p&&p.logout){p.logout({provider:'google'}).then(done,done);}else{done();}
          };
          function showGate(){
            updAcc();
            var has=false;try{has=!!localStorage.getItem('cashier_user');}catch(x){}
            if(!nat()||has)return;
            var o=document.createElement('div');o.id='gGate';
            o.style.cssText='position:fixed;top:0;left:0;right:0;bottom:0;z-index:99999;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;direction:rtl';
            o.innerHTML='<div style="font-size:3rem">🛒</div><h2 style="margin:8px 0">كاشير</h2><p style="color:#64748b;margin-bottom:18px">سجّل الدخول بحساب Google للمتابعة</p><button id="gBtn" class="btn bp" style="max-width:320px">🔐 تسجيل الدخول بحساب Google</button><p id="gMsg" style="color:#dc2626;margin-top:14px;font-size:.85rem;word-break:break-word"></p><button id="gSkip" class="btn bo" style="max-width:320px;display:none;margin-top:8px">متابعة بدون تسجيل (هذه المرة فقط)</button>';
            document.body.appendChild(o);
            var msg=document.getElementById('gMsg'),sk=document.getElementById('gSkip'),bt=document.getElementById('gBtn');
            bt.onclick=function(){
              msg.style.color='#64748b';msg.textContent='جاري الاتصال بـ Google...';
              gLogin().then(function(){o.parentNode.removeChild(o);updAcc();}).catch(function(e){
                msg.style.color='#dc2626';msg.textContent='تعذر تسجيل الدخول: '+errText(e);sk.style.display='block';
              });
            };
            sk.onclick=function(){o.parentNode.removeChild(o);};
          }
          showGate();
          try{if(!localStorage.getItem('cashier_setup_done')){localStorage.setItem('cashier_setup_done','1');setTimeout(function(){if(typeof openSet==='function'){openSet();var n=document.getElementById('sN');if(n&&n.value==='كاشير')n.value='';}},500);}}catch(e){}
          })();
          EOF2
          sed -i 's#</body>#<script src="zxing.min.js"></script><script src="patch.js"></script><script src="extras.js"></script></body>#' www/index.html
          sed -i 's#accept=".json"#accept="*/*"#' www/index.html
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17
      - run: npm install
      - run: npm install @capacitor/filesystem@6 @capacitor/share@6 @zxing/library@0.21.3 @capgo/capacitor-social-login@6
      - name: Add barcode library
        run: |
          Z=$(find node_modules/@zxing/library -path '*umd*' -name 'index.min.js' | head -1)
          if [ -n "$Z" ]; then cp "$Z" www/zxing.min.js; else echo "zxing not found"; echo "" > www/zxing.min.js; fi
          ls -la www
      - run: npx cap add android
      - name: Apply overrides
        run: |
          cp android-overrides/MainActivity.java android/app/src/main/java/com/kashir/app/MainActivity.java
          sed -i 's/minSdkVersion = .*/minSdkVersion = 23/' android/variables.gradle
          sed -i 's#</application>#    <meta-data android:name="com.google.mlkit.vision.DEPENDENCIES" android:value="barcode_ui"/>\n    </application>#' android/app/src/main/AndroidManifest.xml
          sed -i 's#</manifest>#    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>#' android/app/src/main/AndroidManifest.xml
          sed -i "s/versionCode [0-9]*/versionCode ${{ github.run_number }}/" android/app/build.gradle
          cat >> android/app/build.gradle <<'EOF4'
          android {
              signingConfigs {
                  debug {
                      storeFile file("../../debug.keystore")
                      storePassword "android"
                      keyAlias "androiddebugkey"
                      keyPassword "android"
                  }
              }
          }
          EOF4
      - run: npx cap sync android
      - name: Use fixed signing key
        run: |
          mkdir -p ~/.android
          cp debug.keystore ~/.android/debug.keystore
          keytool -list -keystore debug.keystore -storepass android | grep -i -E 'fingerprint|Certificate' || true
      - name: Build debug APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleDebug
      - name: Show APK signature
        run: keytool -printcert -jarfile android/app/build/outputs/apk/debug/app-debug.apk | grep -E "Owner|SHA256" || true
      - uses: actions/upload-artifact@v4
        with:
          name: cashier-apk
          path: android/app/build/outputs/apk/debug/app-debug.apk
