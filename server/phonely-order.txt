var V='2027-01-01',SN='주문',PS='SHEET_ID',PN='NOTIFY_TO',DN='meccaphone@naver.com';
var HD=['접수시각','주문번호','상태','상태변경',"이름",'연락처','생년월일','통신사','모델','용량','색상','가입유형','요금제','월정액','할인방식','할부','공통지원금','메카폰할인','할부원금','월납부','수령방법','상담지점','인터넷','유입','메모'];
var ST=['접수 완료','상담 중','개통 진행','발송 완료','개통 완료','취소'];
function doGet(e){return out_(e)}
function doPost(e){return out_(e)}
function out_(e){
  var p=(e&&e.parameter)||{},r,a=String(p.action||'ping');
  try{
    if(a=='create')r=crt_(p);
    else if(a=='track')r=trk_(p);
    else if(a=='ping')r={ok:true,v:V,svc:'phonely-order'};
    else r={ok:false,error:'unknown action'};
  }catch(err){r={ok:false,error:String(err&&err.message?err.message:err)}}
  var b=JSON.stringify(r),c=String(p.callback||'');
  if(/^[A-Za-z0-9_$.]+$/.test(c))return ContentService.createTextOutput(c+'('+b+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(b).setMimeType(ContentService.MimeType.JSON);
}
function sh_(){
  var ps=PropertiesService.getScriptProperties(),id=ps.getProperty(PS),ss;
  try{ss=id?SpreadsheetApp.openById(id):null}catch(e){ss=null}
  if(!ss){ss=SpreadsheetApp.create('phonely 주문접수');ps.setProperty(PS,ss.getId())}
  var s=ss.getSheetByName(SN);
  if(!s){
    s=ss.insertSheet(SN);
    s.getRange(1,1,1,HD.length).setValues([HD]).setFontWeight('bold').setBackground('#111').setFontColor('#fff');
    s.setFrozenRows(1);
    s.getRange(2,3,1998,1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(ST,true).build());
    var g=ss.getSheetByName('시트1')||ss.getSheetByName('Sheet1');
    if(g&&ss.getSheets().length>1)ss.deleteSheet(g);
  }
  return s;
}
function to_(){var v=PropertiesService.getScriptProperties().getProperty(PN);return v?v:DN}
function dg_(v){return String(v==null?'':v).replace(/[^0-9]/g,'')}
function cl_(v,m){return String(v==null?'':v).replace(/[<>]/g,' ').trim().slice(0,m||100)}
function nm_(v){var n=Number(String(v==null?'':v).replace(/[^0-9.-]/g,''));return isFinite(n)?Math.round(n):0}
function hs_(s){var h=0;for(var i=0;i<s.length;i++)h=((h<<5)-h+s.charCodeAt(i))|0;return Math.abs(h).toString(36)}
function mn_(v){var s=String(Math.round(Number(v)||0)),o='',i,c;for(i=0;i<s.length;i++){c=s.length-i;o+=s.charAt(i);if(c>1&&c%3==1)o+=','}return o}
function tl_(t){return({SKT:'SKT',KT:'KT',LGU:'LG U+'})[t]||t}
function ol_(o){return({NEW:'신규가입',PORT:'번호이동',UPGRADE:'기기변경'})[o]||o}
function dl_(d){return d=='select'?'선택약정':'공통지원금'}
function hl_(h){return h=='24'?'24개월':'일시불'}
function mk_(s,nw){
  var y=Utilities.formatDate(nw,'Asia/Seoul','yyyyMMdd'),L=s.getLastRow(),x={},i,a;
  if(L>1){a=s.getRange(2,2,L-1,1).getValues();for(i=0;i<a.length;i++)x[String(a[i][0])]=1}
  var al='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',t,n,k;
  for(t=0;t<40;t++){n='';for(k=0;k<4;k++)n+=al.charAt(Math.floor(Math.random()*al.length));
    n='MP'+y+'-'+n;if(!x[n])return n}
  return 'MP'+y+'-'+String(Date.now()).slice(-4);
}
function crt_(p){
  var d=p.data?JSON.parse(p.data):p,nm=cl_(d.name,30),ph=dg_(d.phone),bd=dg_(d.birth),md=cl_(d.model,80),tl=cl_(d.tel,10).toUpperCase(),od=cl_(d.order,10).toUpperCase();
  if(nm.length<2)return{ok:false,error:'이름을 확인해 주세요'};
  if(!/^01[016789][0-9]{7,8}$/.test(ph))return{ok:false,error:'연락처를 확인해 주세요'};
  if(!/^[0-9]{6}$/.test(bd))return{ok:false,error:'생년월일 6자리를 확인해 주세요'};
  if(!md)return{ok:false,error:'상품 정보가 없습니다'};
  if(['SKT','KT','LGU'].indexOf(tl)<0)return{ok:false,error:'통신사를 확인해 주세요'};
  if(['NEW','PORT','UPGRADE'].indexOf(od)<0)return{ok:false,error:'가입유형을 확인해 주세요'};
  var cs=CacheService.getScriptCache(),dk='d:'+ph+':'+hs_(md+od),dup=cs.get(dk);
  if(dup)return{ok:true,no:dup,at:cs.get('a:'+dup)||'',dup:true};
  var rk='r:'+ph;
  if(Number(cs.get(rk)||0)>=6)return{ok:false,error:'잠시 후 다시 시도하시거나 1566-6656으로 연락 주세요'};
  cs.put(rk,String(Number(cs.get(rk)||0)+1),600);
  var s=sh_(),nw=new Date(),ts=Utilities.formatDate(nw,'Asia/Seoul','yyyy-MM-dd HH:mm:ss'),no=mk_(s,nw),rc=cl_(d.receipt,20)||'택배',br=cl_(d.branch,40);
  s.appendRow([ts,no,'접수 완료','',nm,ph,bd,tl,md,cl_(d.cap,12),cl_(d.color,30),ol_(od),cl_(d.plan,60),nm_(d.planPrice),dl_(d.disc),hl_(d.halbu),nm_(d.gp),nm_(d.pp),nm_(d.devicePay),nm_(d.monthly),rc=='지점'?'지점 상담'+(br?' · '+br:''):rc+' 수령',br,d.internet?'신청':'',cl_(d.ref,100),cl_(d.devId,20)+'/'+cl_(d.modelId,40)]);
  var at=Utilities.formatDate(nw,'Asia/Seoul','MM.dd HH:mm');
  cs.put('a:'+no,at,21600);cs.put(dk,no,180);
  try{s.getRange(s.getLastRow(),1,1,HD.length).setBackground('#fff7e6')}catch(e){}
  var mo='skip';
  try{if(ml_(s,no,ts,nm,ph,tl,md,cl_(d.cap,12),cl_(d.color,30),ol_(od),cl_(d.plan,60),nm_(d.planPrice),nm_(d.devicePay),nm_(d.monthly),dl_(d.disc),hl_(d.halbu),rc,br,d.internet))mo='sent'}catch(e){}
  return{ok:true,no:no,at:Utilities.formatDate(nw,'Asia/Seoul','yyyy.MM.dd HH:mm'),mail:mo};
}
function ml_(s,no,ts,nm,ph,tl,md,cp,co,ol,pl,pp,dp,mp,dl,hl,rc,br,net){
  var to=to_();if(!to)return false;
  var b=['주문번호 '+no,'접수 '+ts,'고객 '+nm+' / '+ph,'상품 '+md+' '+cp+' '+co,'가입 '+ol+' · '+tl_(tl)+' · '+dl+' · '+hl,'요금제 '+pl+' '+mn_(pp)+'원','할부원금 '+mn_(dp)+'원 · 월 '+mn_(mp)+'원','수령 '+(rc=='지점'?'지점 상담 · '+br:rc+' 수령')+(net?' · 인터넷+TV 결합 신청':''),'','주문 관리: '+s.getParent().getUrl()].join(String.fromCharCode(10));
  MailApp.sendEmail(to,'[뉴쇼핑몰 주문] '+no+' · '+md+' · '+nm,b);
  return true;
}
function trk_(p){
  var no=String(p.no||'').trim().toUpperCase(),ph=dg_(p.phone||'');
  if(!/^MP[0-9]{8}-[A-Z0-9]{4}$/.test(no))return{ok:false,code:'format',error:'주문번호를 확인해 주세요'};
  if(ph.length<4)return{ok:false,code:'need_phone',error:'연락처 뒤 4자리를 입력해 주세요'};
  var cs=CacheService.getScriptCache(),k='t:'+no;
  if(Number(cs.get(k)||0)>=40)return{ok:false,code:'slow',error:'잠시 후 다시 시도해 주세요'};
  cs.put(k,String(Number(cs.get(k)||0)+1),900);
  var s=sh_(),L=s.getLastRow();
  if(L<2)return{ok:false,code:'none',error:'주문을 찾을 수 없습니다'};
  var rs=s.getRange(2,1,L-1,HD.length).getValues(),f=null,i;
  for(i=rs.length-1;i>=0;i--){if(String(rs[i][1]).toUpperCase()==no){f=rs[i];break}}
  if(!f)return{ok:false,code:'none',error:'주문을 찾을 수 없습니다'};
  if(dg_(f[5]).slice(-4)!=ph.slice(-4))return{ok:false,code:'mismatch',error:'주문번호와 연락처가 맞지 않습니다'};
  var st=String(f[2]||'접수 완료'),ix={'접수 완료':0,'상담 중':1,'개통 진행':2,'발송 완료':3,'개통 완료':3,'취소':-1}[st];
  if(ix==null)ix=0;
  return{ok:true,order:{no:f[1],status:st,statusAt:fd_(f[3]),at:fd_(f[0]),name:ms_(f[4]),tel:f[7],model:f[8],cap:f[9],color:f[10],order:f[11],plan:f[12],planPrice:Number(f[13])||0,devicePay:Number(f[18])||0,monthly:Number(f[19])||0,disc:f[14],halbu:f[15],receipt:f[20],branch:f[21],step:ix,cancel:st=='취소'}};
}
function fd_(v){if(v&&v.getTime)return Utilities.formatDate(v,'Asia/Seoul','yyyy.MM.dd HH:mm');return String(v||'')}
function ms_(v){var s=String(v||'');if(s.length<3)return s;return s.charAt(0)+new Array(s.length-1).join('*')+s.charAt(s.length-1)}
function onEdit(e){
  try{
    var s=e.range.getSheet();if(s.getName()!=SN||e.range.getColumn()!=3||e.range.getRow()<2)return;
    var r=e.range.getRow();
    s.getRange(r,4).setValue(Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd HH:mm'));
    var st=String(s.getRange(r,3).getValue());
    s.getRange(r,1,1,HD.length).setBackground(st=='접수 완료'?'#fff7e6':(st=='취소'?'#f2f2f2':'#fff'));
  }catch(err){}
}
