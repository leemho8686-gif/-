/* 휴대폰 성지 메카폰 — 매장 방문 상담·개통 (app) */
(function(){
'use strict';
var D = window.STORE_DATA, C = window.STORE_CONTENT;
var PLAN = D.plans, DEVS = D.devices;
var ORDER_LABEL = {PORT:'번호이동', UPGRADE:'기기변경', NEW:'신규가입'};
var ORDER_CODE = {'번호이동':'PORT','기기변경':'UPGRADE','신규가입':'NEW'};
var CAR_COLOR = {'SKT':'linear-gradient(135deg,#ff6a13,#ea002c)','KT':'linear-gradient(135deg,#e60012,#8c0010)','LGU+':'linear-gradient(135deg,#f5288e,#8b2bd6)'};
var TEL_LABEL = {'SKT':'SKT','LGU+':'LG U+','KT':'KT'};
var INTEREST = 0.059;
var $ = function(s,r){ return (r||document).querySelector(s); };
var $$ = function(s,r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); };

function num(n){ return (Math.round(n)||0).toLocaleString('ko-KR'); }
function won(n){ return num(n)+'원'; }
function minus(n){ return n>0 ? '-'+num(n) : '0'; }
function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function dev(id){ return DEVS.filter(function(d){ return d.id===id; })[0]; }
function plans(tel){ return PLAN[tel]||[]; }
function planOf(d, idx){ return plans(d.tel)[idx]; }
function isRecPlan(tel, p, d){
  if (!p) return false;
  if (d && d.rec) return p[2]===d.rec;
  if (tel==='SKT') return p[2]===109000;
  if (tel==='KT') return p[2]===110000;
  if (tel==='LGU+') return p[2]===115000;
  return false;
}
function promoIdx(d){
  var list = plans(d.tel);
  for (var j=0;j<d.plans.length;j++){
    var p = list[d.plans[j]];
    if (p && isRecPlan(d.tel, p, d)) return d.plans[j];
  }
  for (var k=0;k<list.length;k++){ if (list[k][0]===d.promo) return k; }
  for (var m=0;m<d.plans.length;m++){ if (list[d.plans[m]]) return d.plans[m]; }
  return d.plans && d.plans[0] || 0;
}
function availIdx(d){ return d.plans; }

/* ---------- 재고 · 용량별 단가 ---------- */
var REC_PRICE = {'SKT':109000,'KT':110000,'LGU+':115000};
function gpo(g, order){ return (g && typeof g==='object') ? (g[order]||0) : (g||0); }
function recTier(d){
  for (var i=0;i<d.tiers.length;i++){ if (d.tiers[i][0]===REC_PRICE[d.tel]) return d.tiers[i]; }
  return null;
}
function capInfo(d, capIdx, tier){
  var t = tier || recTier(d);
  if (!t || !t[4]) return null;
  return t[4][capIdx] || t[4][0] || null;
}
/* 요금제 구분 키 — 요금제 5번째 값이 'YOUTH'면 청소년·키즈 요금제(단가표 '데이터플랜(청소년·키즈)' 열) */
function planGroup(p){ return (p && p[4]) ? String(p[4]) : 'GEN'; }
function isYouthPlan(p){ return planGroup(p)==='YOUTH'; }
function youthTierOf(d){
  for (var i=0;i<d.tiers.length;i++){
    var t = d.tiers[i];
    if (t && typeof t[0]==='string' && t[0]==='YOUTH') return t;
  }
  return null;
}
/* 티어 선택: 청소년 요금제는 청소년 전용 티어, 그 외는 기존 가격대 티어 */
function planTier(d, p){
  if (p && isYouthPlan(p)){ var y = youthTierOf(d); if (y) return y; }
  return tierOf(d, p ? p[2] : REC_PRICE[d.tel]);
}
/* 공통지원금: 청소년 티어는 요금제 코드별 값(제로노트 공시지원금) 우선 */
function tierGp(t, p, order){
  if (!t) return 0;
  if (t[5] && p && t[5][p[0]] != null) return gpo(t[5][p[0]], order);
  return gpo(t[1], order);
}
function curTier(d, o){
  var p = planOf(d, o.planIdx) || plans(d.tel)[0];
  return planTier(d, p);
}
/* 용량별 단가 override — 요금제 구간이 바뀌면 3사 모두 재계산 */
function tierCapInfo(d, capIdx, t){
  return capInfo(d, capIdx, t);
}
function stockMap(d, capIdx){
  if (!d.stock) return null;
  var c = d.caps[capIdx];
  if (!c) return null;
  return d.stock[String(c[0])] || {};
}
function colorQty(d, capIdx, colorName){
  var m = stockMap(d, capIdx);
  if (!m) return null;
  return m[colorName] || 0;
}
function capQty(d, capIdx){
  var m = stockMap(d, capIdx);
  if (!m) return null;
  var s = 0; for (var k in m) s += (m[k]||0);
  return s;
}
function capHasOrder(d, capIdx){
  var ci = capInfo(d, capIdx);
  if (!ci) return true;
  for (var k in ci[1]) { if (typeof ci[1][k]==='number') return true; }
  return false;
}
function capOK(d, capIdx){
  if (capQty(d, capIdx)===0) return false;
  return capHasOrder(d, capIdx);
}
function qtyLabel(n){ return n===null ? '' : (n>0 ? String(n) : '재고없음'); }
function tierOf(d, price){
  var t = d.tiers, best = null, low = null;
  for (var i=0;i<t.length;i++){
    if (typeof t[i][0]!=='number') continue;   /* 'YOUTH' 같은 구분 키 티어는 가격 조회에서 제외 */
    if (t[i][0]===price) return t[i];
    if (t[i][0] < price && (!low || t[i][0] > low[0])) low = t[i];
    if (!best) best = t[i];
  }
  return low || best;
}
function installment(P, n){
  if (!P || P<=0) return 0;
  var r = INTEREST/12;
  return Math.round(P*r/(1-Math.pow(1+r,-n)));
}
function quote(d, o){
  var p = planOf(d, o.planIdx) || plans(d.tel)[0];
  var capPrice = (d.caps[o.capIdx]||d.caps[0])[1];
  var t = planTier(d, p);
  var gp = tierGp(t, p, o.order);
  var pp = (t && t[2]) ? t[2][o.order] : 0;
  var ps = (t && t[3]) ? (t[3][o.order]||0) : 0;
  var ci = tierCapInfo(d, o.capIdx, t);
  if (ci){
    gp = (t[5] && p && t[5][p[0]] != null) ? gpo(t[5][p[0]], o.order) : gpo(ci[0], o.order);
    pp = ci[1] ? ci[1][o.order] : 0;
    ps = ci[2] ? (ci[2][o.order]||0) : 0;
  }
  var colr = d.colors[o.colorIdx] || d.colors[0] || [];
  var qty = colorQty(d, o.capIdx, colr[1]);
  var oos = (typeof pp !== 'number') || qty === 0;
  if (oos){ pp = 0; ps = 0; }
  var devicePay = o.disc==='selective' ? Math.max(0, capPrice - ps) : Math.max(0, capPrice - gp - pp);
  var billCut = o.disc==='selective' ? Math.round(p[2]*0.25) : 0;
  var mInst = o.halbu==='24' ? installment(devicePay, 24) : 0;
  return {
    plan:p, capPrice:capPrice, gp:gp, pp:pp, ps:ps, devicePay:devicePay, oos:oos, qty:qty,
    bill:p[2], billCut:billCut, mInst:mInst, monthly:p[2]-billCut+mInst,
    rate: oos||capPrice<=0 ? 0 : Math.round((1-devicePay/capPrice)*100)
  };
}
function pickColor(d, capIdx, cur){
  var list = d.colors || [];
  if (!list.length) return 0;
  if ((colorQty(d, capIdx, (list[cur]||[])[1])||0) > 0) return cur;
  for (var i=0;i<list.length;i++){ if ((colorQty(d, capIdx, list[i][1])||0) > 0) return i; }
  return Math.min(cur, list.length-1);
}
function defOpt(d){
  var capIdx = 0;
  for (var i=0;i<d.caps.length;i++){ if (capOK(d,i)){ capIdx = i; break; } }
  return { capIdx:capIdx, colorIdx:pickColor(d, capIdx, 0), order:ORDER_CODE[d.order]||'PORT', planIdx:promoIdx(d), disc:'public', halbu:'24' };
}

/* ---------- state ---------- */
var S = { view:'home', tel:'ALL', order:'ALL', q:'', brRegion:'전체', faqCat:'전체', branchName:null,
          devId:null, opt:null, lastOrder:null, dpAck:{} };
var navStack = ['home'];

/* ---------- views ---------- */
function show(){
  $$('.view').forEach(function(v){ v.classList.remove('on'); });
  var v = $('#v-'+S.view);
  if (v) v.classList.add('on');
  syncTabs();
  if (S.view==='branches'){
    setTimeout(function(){
      if (!branchMap){ ensureBranchMap(); }
      if (branchMap){ branchMap.invalidateSize(); fitAllBranches(); }
    }, 60);
  }
}
function syncTabs(){
  var current = (S.view==='detail'||S.view==='checkout'||S.view==='done') ? '' : S.view;
  var activeBtn = null;
  $$('#tabs .tab').forEach(function(b){
    var on = !!current && b.dataset.view===current;
    if (on && b.dataset.tel) on = (b.dataset.tel===S.tel);
    b.classList.toggle('on', on);
    if (on) activeBtn = b;
  });
  if (activeBtn && S.view!=='detail' && S.view!=='checkout' && S.view!=='done'){
    try{ activeBtn.scrollIntoView({block:'nearest', inline:'center'}); }catch(e){}
  }
  document.body.classList.toggle('subpage', S.view==='detail'||S.view==='checkout'||S.view==='done');
}
function go(view, push){
  if (S.view===view && !push) return;
  try{ if ($('#sheet').classList.contains('on')) closePlanSheet(); }catch(e){}
  S.view = view;
  if (push!==false){ navStack.push(view); try{ history.pushState({n:navStack.length}, '', '#'+view); }catch(e){} }
  show();
  if (view==='qna') renderMyQna();
  window.scrollTo(0,0);
}
window.addEventListener('popstate', function(){
  if (navStack.length>1){
    navStack.pop();
    S.view = navStack[navStack.length-1];
    show();
    window.scrollTo(0,0);
  }
});
function back(){
  if (navStack.length>1){ history.back(); }
  else { go('home'); }
}

/* ---------- toast ---------- */
var toastTimer;
function toast(msg){
  var t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.classList.remove('on'); }, 2200);
}

/* ---------- store helpers ---------- */
function lsGet(k, dflt){
  try{ var v = localStorage.getItem(k); return v==null ? dflt : JSON.parse(v); }catch(e){ return dflt; }
}
function lsSet(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
function orderIndex(){ return lsGet('mp.orders', []) || []; }
function pushOrderIndex(no){
  var list = orderIndex().filter(function(x){ return x!==no; });
  list.unshift(no);
  lsSet('mp.orders', list.slice(0,20));
}

/* ---------- 신청 서버 (phonely 주문접수 API) ---------- */
var API_EXEC = 'https://script.google.com/macros/s/AKfycbzp90A5nDCHuDx7e4VIue1sNSBeSS9VgqVlr5UkUxkjpzA-mBoK2WwaWEKAwPospgRU7A/exec';
var IS_APP_VIEW = !(location.protocol==='https:' || location.protocol==='http:');
var apiSeq = 0;
function phoneDigits(s){ return String(s||'').replace(/[^0-9]/g,''); }
function apiCall(action, params, cb){
  var done = false;
  function fin(res){ if (done) return; done = true; cb(res || {ok:false}); }
  if (IS_APP_VIEW){
    fetch('api/'+action, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(params||{})})
      .then(function(r){ return r.json(); }).then(fin)
      .catch(function(){ fin({ok:false, error:'신청 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.'}); });
    return;
  }
  var name = 'mpApi'+(++apiSeq), s = document.createElement('script'), timer;
  function drop(){ clearTimeout(timer); if (s.parentNode) s.parentNode.removeChild(s); try{ delete window[name]; }catch(e){ window[name] = null; } }
  window[name] = function(res){ drop(); fin(res); };
  timer = setTimeout(function(){ drop(); fin({ok:false, error:'신청 서버 응답이 없습니다. 잠시 후 다시 시도해 주세요.'}); }, 15000);
  var p = params||{}, qs = 'action='+encodeURIComponent(action);
  Object.keys(p).forEach(function(k){ qs += '&'+encodeURIComponent(k)+'='+encodeURIComponent(p[k]==null?'':p[k]); });
  s.onerror = function(){ drop(); fin({ok:false, error:'신청 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.'}); };
  s.src = API_EXEC+'?'+qs+'&callback='+name;
  document.head.appendChild(s);
}

/* ---------- device cards ---------- */
function cardHTML(d, idx){
  var o = defOpt(d);
  if (S.order!=='ALL') o.order = S.order;
  var q = quote(d, o);
  var img = './'+(d.img||('assets/card/'+d.id+'.webp'));
  var hot = !q.oos && q.rate>0;
  return '<button class="card'+(q.oos?' is-oos':'')+'" data-act="open-dev" data-id="'+d.id+'">'
    + '<div class="card-media">'
    +   '<img src="'+img+'" alt="'+esc(d.name)+'" loading="lazy" decoding="async">'
    +   '<span class="card-tag car" style="background:'+CAR_COLOR[d.tel]+'">'+TEL_LABEL[d.tel]+'</span>'
    +   (q.oos ? '<span class="card-oos">재고 없음</span>' : '')
    +   (d.dp ? '<span class="card-dp">DP모델</span>' : '')
   +   (d.mnpOnly ? '<span class="card-dp">번호이동 전용</span>' : '')
    +   (hot ? '<span class="card-rate">'+q.rate+'%</span>' : '')
    + '</div>'
    + '<div class="card-name">'+esc(d.name)+'</div>'
    + '<div class="card-dots">'+d.colors.slice(0,5).map(function(c){
          return '<span class="dot" style="background:'+c[0]+'" title="'+esc(c[1])+'"></span>';
        }).join('')+'<span class="card-order">'+ORDER_LABEL[o.order]+'</span></div>'
    + '<div class="card-rows">'
    +   '<div class="crow"><span>출고가</span><b>'+num(q.capPrice)+'</b></div>'
    +   '<div class="crow minus"><span>공통지원금</span><b>'+minus(q.gp)+'</b></div>'
    +   '<div class="crow minus"><span>메카폰직영점할인</span><b>'+minus(q.pp)+'</b></div>'
    +   '<div class="crow total"><span>할부원금</span><b>'+(q.oos ? '<span class="oos-txt">재고 없음</span>' : num(q.devicePay)+'<em>원</em>')+'</b></div>'
    + '</div>'
    + '<div class="card-plan"><span>'+esc(q.plan[1])+'</span><b>'+num(q.plan[2])+'</b></div>'
    + (q.oos ? '<div class="card-month">입고 시 안내</div>' : '<div class="card-month">월 납부 <b>'+num(q.monthly)+'원</b> · 24개월</div>')
    + '</button>';
}
function norm(s){
  return String(s||'').toLowerCase().replace(/\s+/g,'').replace(/아이폰|아이 패드/g,'iphone').replace(/갤럭시/g,'galaxy');
}
function filtered(){
  var t = S.tel, q = norm(S.q);
  return DEVS.filter(function(d){
    if (t!=='ALL' && d.tel!==t) return false;
    if (q && norm(d.name).indexOf(q)<0) return false;
    return true;
  });
}
function renderGrid(){
  var list = filtered();
  var host = $('#grid');
  host.innerHTML = list.map(cardHTML).join('');
  $('#listCount').textContent = list.length;
  var empty = $('#gridEmpty');
  empty.classList.toggle('hide', list.length>0);
  var telTxt = S.tel==='ALL' ? '전체 통신사' : TEL_LABEL[S.tel];
  $('#listEyebrow').textContent = S.tel==='ALL' ? "TODAY'S BEST PRICE" : (S.tel==='LGU+' ? 'LG U+ ONLY' : S.tel+' ONLY');
  $('#listTitle').textContent = S.tel==='ALL' ? '이달의 특가폰' : telTxt+' 특가';
  $('#listSub').textContent = (S.order==='ALL' ? '가입유형별 최저 조건' : ORDER_LABEL[S.order]+' 조건')
    + ' 기준, 할부원금이 낮은 순으로 보여드립니다.';
  $('#listNote').textContent = '표시 금액은 출고가 – 공통지원금 – 메카폰직영점할인 = 할부원금(단말기 실구매가)이며, 24개월 할부 시 연 5.9% 할부수수료가 적용됩니다. 기준 요금제는 개통일 포함 6개월 유지 조건입니다. 가격은 12월 18일 휴대폰성지 메카폰 통합 단가표(SKT SK 지은 · KT KT 반추 · LG U+ LG 드림, 마진 15만 원) 기준이며, LG U+ 청소년·키즈 요금제는 단가표 \'데이터플랜(청소년, 키즈)\' 열 기준으로 별도 계산됩니다. 기본 요금제 외 구간의 공통지원금은 제로노트 조회값, 재고는 12월 18일 통신사 재고표 기준이고, 재고가 있는 용량·모델만 표시하며, 색상 옆 괄호 안 숫자는 해당 색상 재고 수량입니다. 재고가 0인 색상은 "재고 없음 (문의 바람)"으로 표시됩니다.';
}
function renderDeals(){
  var list = DEVS.map(function(d){ var o=defOpt(d); return {d:d, q:quote(d,o)}; })
    .sort(function(a,b){ return b.q.rate - a.q.rate; });
  $('#dealGrid').innerHTML = list.map(function(x){ return cardHTML(x.d,0); }).join('');
  $('#dealCount').textContent = DEVS.length;
}

/* ---------- FAQ ---------- */
function faqHTML(items, openFirst){
  return items.map(function(f,i){
    return '<li class="faq-item'+(openFirst&&i===0?' open':'')+'">'
      + '<button class="faq-q" data-act="faq"><span class="q">Q.</span><span>'+esc(f.q)+'</span>'
      + '<svg class="chev"><use href="#i-chev"/></svg></button>'
      + '<div class="faq-a">'+esc(f.a)+'</div></li>';
  }).join('');
}
function renderFaq(){
  var cats = ['전체','신청/개통','매장 방문','취소/반품','창업 상담'];
  $('#faqChips').innerHTML = cats.map(function(c){
    return '<button class="f-chip'+(S.faqCat===c?' on':'')+'" data-act="faq-cat" data-c="'+c+'">'+c+(c==='전체'?' '+C.faq.length:'')+'</button>';
  }).join('');
  var items = C.faq.filter(function(f){ return S.faqCat==='전체' || f.c===S.faqCat; });
  $('#faqList').innerHTML = faqHTML(items, false);
  $('#faqHome').innerHTML = faqHTML(C.faq.slice(0,4), true);
}

/* ---------- branches ---------- */
var branchMap = null, branchPins = {};
function branchByName(name){ return C.branches.filter(function(b){ return b.name===name; })[0] || null; }
function telDigits(t){ return String(t||'').replace(/[^0-9+]/g,''); }
function branchCertHTML(b){
  if (!b.cert) return '';
  return '<a class="br-cert" href="'+esc(b.cert.url)+'" target="_blank" rel="noopener">'
    + '<img src="./assets/kait-cert.png" alt="사전승낙서 확인 마크" loading="lazy">'
    + '<span><b>ICT마켓 사전승낙서 확인</b><em>승낙번호 '+esc(b.cert.no)+'</em><small>'+esc(b.cert.name)+' · '+esc(b.cert.date)+' 승낙</small></span></a>';
}
function branchPopupHTML(b){
  return '<div class="mpop">'
    + '<b>'+esc(b.name)+'</b>'
    + '<p>'+esc(b.addr)+'</p>'
    + '<p class="h">'+esc(b.hours)+'</p>'
    + '<p class="t"><a href="tel:'+telDigits(b.tel)+'">'+esc(b.tel)+'</a>'+(b.telNote?' ('+esc(b.telNote)+')':'')+'</p>'
    + '<div class="mpop-act">'
    +   '<button type="button" data-act="pick-branch" data-name="'+esc(b.name)+'">이 지점으로 방문 신청</button>'
    +   '<a href="'+esc(b.place)+'" target="_blank" rel="noopener">네이버 지도</a>'
    + '</div></div>';
}
function ensureBranchMap(){
  var el = document.getElementById('storeMap');
  if (!el) return null;
  if (branchMap) return branchMap;
  if (!window.L){
    el.innerHTML = '<div class="map-fallback">지도를 불러오지 못했습니다. 아래 지점 목록에서 지점 정보를 확인해 주세요.</div>';
    return null;
  }
  branchMap = L.map(el, { scrollWheelZoom:false }).setView([36.35, 127.4], 7);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
  }).addTo(branchMap);
  C.branches.forEach(function(b, i){
    var icon = L.divIcon({
      className: 'mpin-wrap',
      html: '<span class="mpin'+(b.cert?' cert':'')+'">'+(i+1)+'</span>',
      iconSize: [30,30], iconAnchor: [15,15], popupAnchor: [0,-16]
    });
    var m = L.marker([b.lat, b.lng], { icon: icon, title: b.name }).addTo(branchMap);
    m.bindPopup(branchPopupHTML(b), { minWidth: 190 });
    m.on('click', function(){
      if (S.branchName !== b.name){ S.branchName = b.name; paintBranchSelection(); }
    });
    branchPins[b.name] = m;
  });
  if (el.clientWidth > 0) fitAllBranches();
  return branchMap;
}
function fitAllBranches(){
  if (!branchMap || !C.branches.length) return;
  var el = document.getElementById('storeMap');
  if (!el || el.clientWidth < 10) return;
  var pts = C.branches.map(function(b){ return [b.lat, b.lng]; });
  var sel = S.branchName ? branchByName(S.branchName) : null;
  if (sel){ branchMap.setView([sel.lat, sel.lng], 15); return; }
  branchMap.fitBounds(L.latLngBounds(pts), { padding: [26,26] });
}
function paintBranchSelection(){
  $$('#brGrid .br').forEach(function(el){ el.classList.toggle('on', el.dataset.name === S.branchName); });
  var hint = $('#mapHint');
  var b = S.branchName ? branchByName(S.branchName) : null;
  if (hint) hint.textContent = b
    ? ('선택한 지점: ' + b.name + ' — 매장 방문 신청 시 이 지점이 선택됩니다. ' + b.addr)
    : '지도 핀 또는 아래 지점 카드를 누르면 해당 지점으로 지도가 이동합니다. 카드를 누르면 그 지점이 방문 지점으로 선택되어 매장 방문 신청에 연결됩니다.';
}
function focusBranch(name, pan){
  var b = branchByName(name);
  if (!b) return;
  S.branchName = b.name;
  paintBranchSelection();
  if (branchMap && branchPins[name]){
    branchMap.invalidateSize();
    if (pan !== false){ branchMap.setView([b.lat, b.lng], 15); }
    branchPins[name].openPopup();
  }
}
function renderBranches(){
  var regions = ['전체'].concat(C.branches.reduce(function(acc,b){
    if (acc.indexOf(b.region)<0) acc.push(b.region); return acc;
  },[]));
  $('#brChips').innerHTML = regions.map(function(r){
    var n = r==='전체' ? C.branches.length : C.branches.filter(function(b){ return b.region===r; }).length;
    return '<button class="f-chip'+(S.brRegion===r?' on':'')+'" data-act="br-region" data-r="'+r+'">'+r+' '+n+'</button>';
  }).join('');
  var list = C.branches.filter(function(b){ return S.brRegion==='전체' || b.region===S.brRegion; });
  $('#brGrid').innerHTML = list.map(function(b){
    return '<article class="br'+(S.branchName===b.name?' on':'')+'" data-act="branch-focus" data-name="'+esc(b.name)+'">'
      + '<span class="rg">'+esc(b.region)+'</span>'
      + '<h4>'+esc(b.name)+'</h4>'
      + '<p class="ad2">'+esc(b.addr)+'</p>'
      + (b.find ? '<p class="find">'+esc(b.find)+'</p>' : '')
      + '<p class="br-meta"><b>영업시간</b> '+esc(b.hours)+'</p>'
      + '<p class="br-meta"><b>전화</b> <a href="tel:'+telDigits(b.tel)+'">'+esc(b.tel)+'</a>'+(b.telNote?' <span class="note">('+esc(b.telNote)+')</span>':'')+'</p>'
      + branchCertHTML(b)
      + '<div class="br-links">'
      +   '<a href="tel:'+telDigits(b.tel)+'"><svg><use href="#i-phone"/></svg> 전화</a>'
      +   '<a class="map" href="'+esc(b.place)+'" target="_blank" rel="noopener"><svg><use href="#i-pin"/></svg> 네이버 지도</a>'
      + '</div>'
      + '<button type="button" class="btn btn-red br-pick" data-act="pick-branch" data-name="'+esc(b.name)+'">이 지점으로 방문 신청</button>'
      + '</article>';
  }).join('');
  ensureBranchMap();
  paintBranchSelection();
}

/* ---------- detail ---------- */
function priceBoxHTML(d, q, o){
  var rows = '';
  rows += '<div class="rc-row"><span>출고가</span><b>'+num(q.capPrice)+'</b></div>';
  if (o.disc==='public'){
    rows += '<div class="rc-row minus"><span>공통지원금</span><b>'+minus(q.gp)+'</b></div>';
    rows += '<div class="rc-row minus"><span>메카폰직영점할인</span><b>'+minus(q.pp)+'</b></div>';
  } else {
    rows += '<div class="rc-row minus"><span>선택약정 25% (요금할인)</span><b>'+minus(q.billCut)+' /월</b></div>';
    if (q.ps) rows += '<div class="rc-row minus"><span>직영점 추가지원</span><b>'+minus(q.ps)+'</b></div>';
  }
  rows += '<div class="rc-row rct"><span>할부원금 <span class="sub">(단말기 실구매가)</span></span><b>'+(q.oos ? '<span class="oos-txt" style="font-size:18px">재고 없음</span>' : num(q.devicePay)+'<small>원</small>')+'</b></div>';

  var month = q.oos ? '' : '<div class="rc-month">'
    + '<div class="rc-row"><span>월 요금제</span><b>'+num(q.bill)+'<small>원</small></b></div>'
    + (q.billCut ? '<div class="rc-row minus"><span>선택약정 25% 할인</span><b>-'+num(q.billCut)+'<small>원</small></b></div>' : '')
    + (q.mInst ? '<div class="rc-row"><span>월 할부금 (24개월)</span><b>'+num(q.mInst)+'<small>원</small></b></div>' : '<div class="rc-row"><span>할부</span><b>일시불</b></div>')
    + '<div class="tot"><span>월 예상 납부액</span><b>'+num(q.monthly)+'원</b></div>'
    + '</div>';

  return '<div class="receipt">'
    + '<div class="rc-head"><b>견적서 · '+esc(d.name)+(o.order==='NEW'?' (신규가입)':'')+'</b><span class="stamp">HONEST</span></div>'
    + '<div class="rc-lines">'+rows+'</div>'
    + month
    + '<div class="cut"></div>'
    + '<p class="rc-note">공통지원금·직영점할인은 개통 시 출고가에서 즉시 차감(선할인)됩니다. 기준 요금제 6개월 유지 조건, 24개월 약정 기준이며 24개월 할부 시 연 5.9% 할부수수료(원리금균등)가 포함된 금액입니다.</p>'
    + '</div>';
}
function renderDetail(){
  var d = dev(S.devId); if (!d) return;
  var o = S.opt;
  $('#dTitle').textContent = d.name;
  $('#dSub').textContent = TEL_LABEL[d.tel]+' · '+(ORDER_LABEL[o.order]);
  var col = d.colors[o.colorIdx] || d.colors[0];
  var body = ''
   + '<div class="d-grid">'
   + '<div class="d-media">'
   + '<div class="gallery">'
   +   '<div class="badge-tl"><span class="pill red">'+TEL_LABEL[d.tel]+'</span>'
   +     (d.dp ? '<span class="pill dpp">DP모델</span>' : '')
   +     (d.mnpOnly ? '<span class="pill red">번호이동 전용</span>' : '')
   +     (o.disc==='public' ? '<span class="pill gold">공통지원금</span>' : '<span class="pill gold">선택약정 25%</span>')+'</div>'
   +   '<div class="gimg" id="dImg" role="img" aria-label="'+esc(d.name)+'"></div>'
   + '</div>'
   + '<h2 class="d-name">'+esc(d.name)+'</h2>'
   + '<div class="d-tel"><span class="t">'+TEL_LABEL[d.tel]+'</span> <span id="dCapLine"></span></div>'
   + '</div>'
   + '<div class="d-opts">'
   + '<div class="opt" id="telOpt"><div class="opt-head"><span class="lb">통신사</span></div>'
   +   '<div class="chips" id="telChips"></div></div>'
   + '<div class="opt"><div class="opt-head"><span class="lb">용량</span><span class="val" id="capVal"></span></div>'
   +   '<div class="chips" id="capChips"></div></div>'
   + '<div class="opt"><div class="opt-head"><span class="lb">색상</span><span class="val" id="colorVal"></span></div>'
   +   '<div class="chips" id="colorChips"></div></div>'
   + '<div class="opt"><div class="opt-head"><span class="lb">가입유형</span></div>'
   +   '<div class="chips" id="orderChips"></div>'
   +   '<div class="open-time" id="openTime"></div></div>'
   + '<div class="opt"><div class="opt-head"><span class="lb">할인 방식</span></div>'
   +   '<div class="chips" id="discChips"></div>'
   +   '<p class="tiny" style="margin:7px 2px 0" id="discNote"></p></div>'
   + '<div class="opt"><div class="opt-head"><span class="lb">요금제</span><span class="val" id="planVal"></span></div>'
   +   '<button class="plan-btn" id="planBtn" data-act="open-plan"><span class="n" id="planName"></span><span class="plan-rec hide" id="planRec">추천</span><span class="p" id="planPrice"></span><svg><use href="#i-chev"/></svg></button>'
   +   '<p class="plan-desc" id="planDesc"></p></div>'
   + '<div class="opt"><div class="opt-head"><span class="lb">할부</span></div>'
   +   '<div class="chips" id="halbuChips"></div></div>'
   + '<div id="rcBox"></div>'
   + '<div class="oos-box hide" id="oosBox"><b>재고 없음 (문의 바람)</b><span>선택하신 용량·색상·가입유형은 현재 재고가 없습니다. 다른 색상·용량·가입유형을 선택하시거나 010-9977-0049로 재고 문의해 주세요.</span></div>'
   + '<div class="plan-guide" aria-label="요금제 유지 및 변경 안내">'
   +   '<div class="pg-head"><b>공통지원금 요금제 유지 · 변경 안내</b><span class="pg-badge">180일(6개월) 유지</span></div>'
   +   '<ul class="pg-list">'
   +     '<li><b>의무 유지기간</b> — 개통일 포함 <b>180일(6개월) 이상</b> 선택한 요금제를 유지해야 공통지원금·직영점할인 혜택이 유지됩니다. (24개월 약정 기준)</li>'
   +     '<li><b>기간 내 변경 시</b> — 180일 이내 하위 요금제로 변경하거나 해지·명의변경 시 지원금에 대한 <b>차액정산금(위약금)</b>이 발생합니다. (동일·상위 요금제 변경은 가능)</li>'
   +     '<li><b>6개월 이후 변경 가능 요금제</b> — 180일 유지 후에는 아래 최소 기준 이상 요금제로 위약금 없이 변경할 수 있습니다.</li>'
   +   '</ul>'
   +   '<div class="pg-tels">'
   +     '<div class="pg-tel'+(d.tel==='SKT'?' on':'')+'"><b>SKT</b>월 45,000원 이상<br>5G·LTE 요금제</div>'
   +     '<div class="pg-tel'+(d.tel==='KT'?' on':'')+'"><b>KT</b>월 47,000원 이상<br>(심플코스 기준)</div>'
   +     '<div class="pg-tel'+(d.tel==='LGU+'?' on':'')+'"><b>LG U+</b>월 47,000원 이상<br>5G·LTE 요금제</div>'
   +   '</div>'
   +   '<p class="pg-foot">※ 선택약정(25% 요금할인) 개통은 보통 M+3개월(93~125일) 이후 변경 가능합니다. 통신사 정책 및 일부 특수 요금제에 따라 달라질 수 있으니 정확한 기준은 010-9977-0049 또는 통신사 고객센터에서 확인해 주세요.</p>'
   + '</div>'
   + (d.dp ? '<div class="dp-note"><b>⚠️ DP(전시)모델 안내</b><p>휴대폰 시연 모델로 사용되었던 단말기이나, 실개통은 안 된 <b>미개통 모델</b>입니다. 방문 신청하시기 전에 꼭 실물 사진을 보시고 신청하셔야 합니다. <b>개통 전 반품은 가능하나, 개통 후 취소는 절대 불가</b>하오니 주의하시기 바랍니다.</p></div>' : '')
   + (d.mnpOnly ? '<div class="dp-note"><b>ℹ️ 번호이동(MNP) 전용 단말 안내</b><p>이 모델은 통신사 재고표에 <b>(MNP전용단말)</b>로 표기된 물량입니다. <b>번호이동</b>으로만 개통할 수 있고 <b>기기변경·신규가입으로는 개통되지 않습니다.</b> 다른 가입유형으로 구매하실 경우 담당 상담사(010-9977-0049)에게 재고를 확인해 주세요.</p></div>' : '')
   + '<div class="notice" style="margin-top:12px"><span><b>매장 방문 개통 안내</b> — 가까운 메카폰 지점을 방문해 상담·개통하세요. <b>기기변경</b>은 평일 방문 시 <b>당일 개통</b>이 진행되며, <b>번호이동</b>은 통신사 전산·물량 상황에 따라 개통이 다소 지연될 수 있고 <b>최대 10일가량</b> 소요될 수 있습니다. 방문 전 010-9977-0049로 재고를 확인하시면 빠릅니다. 방문 시 신분증을 지참해 주세요.</span></div>'
   + (d.kids ? '<div class="kids-box"><div class="kb-head"><b>U+키즈폰 결합 조건부 추가 할인</b><span class="kb-badge">최대 +26만 원</span></div>'
   +   '<p>010 신규가입 + 청소년요금제(28군 주니어) + 공통지원금 개통 + <b>당월 내 결합 완료</b> 조건을 모두 충족하면 <b>청소년결합 +12만 원</b>, <b>키즈폰활성화 +14만 원</b>이 더해져 최대 <b>+26만 원</b> 추가 할인이 적용됩니다.</p>'
   +   '<p class="kb-foot">결합하지 않거나 MNP·기기변경으로 개통하는 경우에는 기본 지원금만 적용됩니다. (지원금 조건 D+180일 유지)</p>'
   +   '<p class="kb-foot" id="kidsRoom"></p></div>' : '')
   + '</div>'
   + '</div>'
   + '<div class="dock"><div class="p"><div class="lb">할부원금 (단말기 실구매가)</div><div class="v" id="dockPrice"></div><div class="m" id="dockMonth"></div></div>'
   +   '<button class="btn btn-red" id="orderBtn" data-act="checkout">매장 방문 신청</button></div>';
  $('#detailBody').innerHTML = body;
  paintDetail();
}
function paintDetail(){
  var d = dev(S.devId), o = S.opt, q = quote(d, o);
  var col = d.colors[o.colorIdx] || d.colors[0];
  var gi = $('#dImg');
  if (gi){
    var n = Math.max(1, d.frames||d.colors.length), ci = Math.min(o.colorIdx, n-1);
    gi.style.backgroundImage = 'url(./'+d.sprite+')';
    gi.style.backgroundSize = (n>1 ? (n*100)+'% 100%' : '100% 100%');
    gi.style.backgroundPosition = (n>1 ? (ci/(n-1)*100) : 50)+'% 50%';
  }
  var tids = d.telIds || {};
  var telKeys = ['SKT','LGU+','KT'].filter(function(k){ return tids[k]; });
  var telOpt = $('#telOpt');
  if (telKeys.length>1){
    telOpt.classList.remove('hide');
    $('#telChips').innerHTML = telKeys.map(function(k){
      return '<button class="chip'+(d.tel===k?' on':'')+'" data-act="set-tel" data-id="'+tids[k]+'">'+TEL_LABEL[k]+'</button>';
    }).join('');
  } else { telOpt.classList.add('hide'); }
  $('#capVal').textContent = (d.caps[o.capIdx][0]>=1000 ? (d.caps[o.capIdx][0]/1000)+'TB' : d.caps[o.capIdx][0]+'GB') + ' · ' + won(d.caps[o.capIdx][1]);
  $('#dCapLine').textContent = '출고가 ' + won(d.caps[o.capIdx][1]) + ' · 휴대폰 성지 메카폰';
  $('#capChips').innerHTML = d.caps.map(function(c,i){
    var lbl = (c[0]>=1000 ? (c[0]/1000)+'TB' : c[0]+'GB');
    var tot = capQty(d, i), ok = capOK(d, i);
    return '<button class="chip'+(i===o.capIdx?' on':'')+(ok?'':' dim')+'" data-act="set-cap" data-i="'+i+'">'
      + lbl
      + (tot===null ? '' : '<span class="chip-qty'+(tot>0?'':' oos')+'">'+qtyLabel(tot)+'</span>')
      + '</button>';
  }).join('');
  $('#colorVal').textContent = col ? col[1] + (function(){ var q=colorQty(d,o.capIdx,col?col[1]:''); return q===null?'':' '+(q>0? '('+q+')' : '· 재고 없음 (문의 바람)'); })() : '';
  $('#colorChips').innerHTML = d.colors.map(function(c,i){
    var q = colorQty(d, o.capIdx, c[1]);
    return '<button class="chip'+(i===o.colorIdx?' on':'')+(q===0?' dim':'')+'" data-act="set-color" data-i="'+i+'" style="padding:0 10px;gap:7px">'
      + '<span class="swatch'+(i===o.colorIdx?' on':'')+'" style="background:'+c[0]+'"></span>'+esc(c[1])
      + (q===null ? '' : (q>0 ? ' <span class="chip-qty">('+q+')</span>' : ' <span class="chip-qty oos">재고 없음 (문의 바람)</span>'))
      + '</button>';
  }).join('');
  $('#orderChips').innerHTML = ['PORT','UPGRADE','NEW'].map(function(k){
    var ci = tierCapInfo(d, o.capIdx, curTier(d, o));
    var pp = ci ? ci[1][k] : 0;
    var bad = (typeof pp !== 'number');
    return '<button class="chip'+(o.order===k?' on':'')+(bad?' dim':'')+'" data-act="set-order" data-o="'+k+'">'+ORDER_LABEL[k]
      + (bad ? '<span class="chip-qty oos">'+(d.mnpOnly?'번호이동 전용':'재고없음')+'</span>' : '') + '</button>';
  }).join('');
  $('#discChips').innerHTML = [['public','공통지원금'],['selective','선택약정 25%']].map(function(x){
    return '<button class="chip'+(o.disc===x[0]?' on':'')+'" data-act="set-disc" data-d="'+x[0]+'">'+x[1]+'</button>';
  }).join('');
  $('#discNote').textContent = o.disc==='public'
    ? '통신사 공통지원금과 메카폰직영점할인을 출고가에서 바로 차감합니다. (중복 불가)'
    : '선택약정은 요금제 25%만 매달 할인되고, 단말기 할인(공통지원금·직영점할인)은 적용되지 않습니다.';
  if (o.order==='NEW' && o.disc==='public'){
    $('#discNote').textContent = '신규가입 조건은 통신사 정책에 따른 공통지원금 기준입니다. 표에 없는 가입유형은 재고 없음으로 표시됩니다.';
  }
  var p = planOf(d, o.planIdx);
  var rec = o.planIdx === promoIdx(d);
  var youth = isYouthPlan(p);
  $('#planVal').textContent = p ? p[1] : '';
  $('#planName').textContent = p ? p[1] : '';
  $('#planPrice').textContent = p ? won(p[2]) : '';
  $('#planBtn').classList.toggle('rec', rec);
  $('#planRec').textContent = youth ? '청소년' : '추천';
  $('#planRec').classList.toggle('youth', youth);
  $('#planRec').classList.toggle('hide', !(rec || youth));
  var kr = $('#kidsRoom');
  if (kr){
    var room = Math.max(0, q.capPrice - q.gp);
    kr.textContent = '이 기종은 출고가 - 공통지원금 한도(' + won(room) + ')까지 적용되어, 현재 조건의 직영점할인은 ' + won(q.pp) + '입니다.';
  }
  var pd = $('#planDesc');
  if (pd) pd.textContent = p && p[3] ? p[3] : '';
  var ot = $('#openTime');
  if (ot){
    ot.innerHTML = o.order==='UPGRADE'
      ? '<span class="ot-i on">기기변경 · 평일 방문 시 <b>당일 개통</b></span><span class="ot-i">번호이동 · 최대 <b>10일</b> 소요</span>'
      : o.order==='PORT'
        ? '<span class="ot-i">기기변경 · 평일 방문 시 <b>당일 개통</b></span><span class="ot-i on">번호이동 · 통신사 사정에 따라 최대 <b>10일</b> 지연</span>'
        : '<span class="ot-i on">신규가입 · 통신사 심사 후 개통</span><span class="ot-i">번호이동 · 최대 <b>10일</b> 소요</span>';
  }
  $('#halbuChips').innerHTML = [['cash','일시불'],['24','24개월']].map(function(x){
    return '<button class="chip'+(o.halbu===x[0]?' on':'')+'" data-act="set-halbu" data-h="'+x[0]+'">'+x[1]+'</button>';
  }).join('');
  $('#rcBox').innerHTML = priceBoxHTML(d, q, o);
  var oosBox = $('#oosBox');
  if (oosBox) oosBox.classList.toggle('hide', !q.oos);
  var ob = $('#orderBtn');
  if (ob){
    ob.disabled = !!q.oos;
    ob.classList.toggle('is-disabled', !!q.oos);
    ob.textContent = q.oos ? '재고 없음 (문의 바람) · 신청 불가' : '매장 방문 신청';
  }
  $('#dockPrice').textContent = q.oos ? '재고 없음 (문의 바람)' : won(q.devicePay);
  $('#dockMonth').textContent = q.oos ? '입고 시 안내' : (o.halbu==='24' ? '월 '+won(q.monthly)+' · 24개월' : '일시불 · 월 '+won(q.monthly));
}
function switchTel(id){
  var cur = dev(S.devId), next = dev(id);
  if (!next) return;
  var o = S.opt;
  var curPlan = planOf(cur, o.planIdx);
  var cap = (cur.caps[o.capIdx]||cur.caps[0])[0];
  var no = defOpt(next);
  no.order = o.order;
  no.disc = o.disc;
  no.halbu = o.halbu;
  if (curPlan){
    var list = plans(next.tel), pick = -1;
    for (var pass=0;pass<2 && pick<0;pass++){
      for (var i=0;i<next.plans.length;i++){
        var pi = next.plans[i];
        if (!list[pi] || list[pi][2]!==curPlan[2]) continue;
        if (pass===0 && isYouthPlan(list[pi])) continue;   /* 같은 가격이면 일반 요금제를 우선 */
        pick = pi; break;
      }
    }
    no.planIdx = pick>=0 ? pick : no.planIdx;
  }
  for (var c=0;c<next.caps.length;c++){ if (next.caps[c][0]===cap){ no.capIdx = c; break; } }
  no.colorIdx = Math.min(o.colorIdx, Math.max(0,next.colors.length-1));
  S.devId = id; S.opt = no;
  renderDetail();
  window.scrollTo(0,0);
}
function dpNotice(d){
  var n = (D.notice && D.notice.dp) || {};
  var m = $('#dpModal');
  if (!m) return;
  $('#dpTitle').textContent = n.title || '⚠️ DP(전시)모델 안내';
  $('#dpBody').textContent = n.body || '';
  $('#dpOk').textContent = n.button || '확인하고 보기';
  m.classList.add('on');
  $('#dpOk').dataset.id = d.id;
}
function openDevice(id){
  var d = dev(id);
  if (!d) return;
  if (d.dp && !S.dpAck[id]){ dpNotice(d); S.dpAck[id] = true; return; }
  S.devId = id;
  S.opt = defOpt(d);
  renderDetail();
  go('detail');
}

/* ---------- plan sheet ---------- */
function openPlanSheet(){
  var d = dev(S.devId), o = S.opt;
  renderPlanRows('');
  $('#sheetSub').textContent = TEL_LABEL[d.tel]+' · '+(ORDER_LABEL[o.order])+' 조건';
  $('#planQ').value = '';
  $('#sheetMask').classList.add('on'); $('#sheet').classList.add('on');
}
function closePlanSheet(){
  $('#sheetMask').classList.remove('on'); $('#sheet').classList.remove('on');
}
function planRowHTML(i, p, o, d){
  var rec = i === promoIdx(d), youth = isYouthPlan(p);
  return '<button class="plan-row'+(i===o.planIdx?' on':'')+(rec?' rec':'')+'" data-act="set-plan" data-i="'+i+'">'
    + '<span class="n">'+esc(p[1])+'</span>'
    + (rec ? '<span class="plan-rec">추천</span>' : (youth ? '<span class="plan-tag">청소년</span>' : ''))
    + '<span class="p">'+num(p[2])+'원</span>'
    + '<svg class="tick"><use href="#i-check"/></svg>'
    + (p[3] ? '<span class="pdesc">'+esc(p[3])+'</span>' : '')+'</button>';
}
function renderPlanRows(q){
  var d = dev(S.devId), o = S.opt;
  var list = plans(d.tel);
  var idxs = availIdx(d).slice().sort(function(a,b){ return (list[b]?list[b][2]:0) - (list[a]?list[a][2]:0); });
  q = (q||'').replace(/\s+/g,'').toLowerCase();
  var pick = idxs.filter(function(i){ return list[i] && (!q || list[i][1].replace(/\s+/g,'').toLowerCase().indexOf(q)>=0); });
  var gen = pick.filter(function(i){ return !isYouthPlan(list[i]); });
  var youth = pick.filter(function(i){ return isYouthPlan(list[i]); });
  function block(arr){ return arr.map(function(i){ return planRowHTML(i, list[i], o, d); }).join(''); }
  var html = '';
  if (gen.length) html += '<div class="plan-sec"><i class="bar"></i>일반 요금제</div>' + block(gen);
  if (youth.length) html += '<div class="plan-sec youth"><i class="bar"></i>5G 청소년 · 키즈 (청소년 요율 적용)</div>' + block(youth);
  $('#sheetBody').innerHTML = html || '<p class="tiny" style="padding:16px 8px">검색 결과가 없습니다.</p>';
}

/* ---------- checkout ---------- */
function todayStr(){
  var n = new Date(), p = function(v){ return (v<10?'0':'')+v; };
  return n.getFullYear()+'-'+p(n.getMonth()+1)+'-'+p(n.getDate());
}
function visitWhenText(dateStr, timeStr){
  if (!dateStr) return '';
  var parts = String(dateStr).split('-');
  if (parts.length!==3) return dateStr + (timeStr ? ' ' + timeStr : '');
  var dt = new Date(+parts[0], +parts[1]-1, +parts[2]);
  var w = ['일','월','화','수','목','금','토'][dt.getDay()];
  return parts[0]+'.'+parts[1]+'.'+parts[2]+'('+w+')' + (timeStr ? ' ' + timeStr : '');
}
function visitSlots(){
  var out = [];
  for (var m=10*60; m<=18*60+30; m+=30){
    var h = Math.floor(m/60), mm = m%60;
    out.push((h<10?'0':'')+h+':'+(mm<10?'0':'')+mm);
  }
  return out;
}
function renderCheckout(){
  var d = dev(S.devId), o = S.opt, q = quote(d, o);
  var col = d.colors[o.colorIdx] || d.colors[0];
  var capLbl = d.caps[o.capIdx][0]>=1000 ? (d.caps[o.capIdx][0]/1000)+'TB' : d.caps[o.capIdx][0]+'GB';
  var p = q.plan;
  var minDate = todayStr();
  var slots = visitSlots();
  var body = ''
  + '<div class="sum">'
  +   '<img src="./'+(d.img||('assets/card/'+d.id+'.webp'))+'" alt="">'
  +   '<div style="min-width:0"><div class="n">'+esc(d.name)+'</div>'
  +     '<div class="o">'+TEL_LABEL[d.tel]+' · '+ORDER_LABEL[o.order]+' · '+capLbl+' · '+esc(col?col[1]:'')+'<br> '
  +       esc(p[1])+' '+num(p[2])+'원 · '+(o.disc==='public'?'공통지원금':'선택약정 25%')+' · '+(o.halbu==='24'?'24개월':'일시불')+'</div></div>'
  +   '<div class="pr"><b>'+num(q.devicePay)+'원</b><span>월 '+num(q.monthly)+'원</span></div>'
  + '</div>'
  + '<form id="coForm" novalidate style="margin-top:16px">'
  + '<div class="panel">'
  +   '<div class="sec-head" style="margin-bottom:10px"><div><h2 style="font-size:15px">방문 지점 · 희망 일시</h2>'
  +     '<p>매장 방문 상담·개통을 위해 방문하실 지점과 희망 일시를 선택해 주세요.</p></div></div>'
  +   '<div class="field"><label for="coBranch">방문 지점</label>'
  +     '<select class="select" id="coBranch"><option value="">방문하실 지점을 선택해 주세요</option>'
  +     C.branches.map(function(b){ return '<option value="'+esc(b.name)+'"'+(S.branchName===b.name?' selected':'')+'>'+esc(b.name)+' ('+esc(b.region)+')</option>'; }).join('')
  +     '</select>'
  +     '<span class="hint" id="coBranchHint">지점을 선택하시면 주소가 여기에 표시됩니다.</span>'
  +     '<span class="err" id="coBranchErr">방문하실 지점을 선택해 주세요.</span></div>'
  +   '<div class="visit-grid">'
  +     '<div class="field"><label for="coVisitDate">방문 희망 날짜</label>'
  +       '<input class="input" id="coVisitDate" type="date" min="'+minDate+'" autocomplete="off">'
  +       '<span class="err" id="coVisitDateErr">방문 희망 날짜를 선택해 주세요.</span></div>'
  +     '<div class="field"><label for="coVisitTime">방문 희망 시간</label>'
  +       '<select class="select" id="coVisitTime"><option value="">시간 선택</option>'
  +       slots.map(function(t){ return '<option value="'+t+'">'+t+'</option>'; }).join('')
  +       '</select>'
  +       '<span class="err" id="coVisitTimeErr">방문 희망 시간을 선택해 주세요.</span></div>'
  +   '</div>'
  +   '<div class="field" style="margin-bottom:2px"><label for="coMemo">상담 요청 내용 <em style="font-style:normal;color:var(--muted);font-weight:600">(선택)</em></label>'
  +     '<textarea class="input" id="coMemo" maxlength="200" placeholder="예: 기기변경 조건, 원하는 색상·용량, 인터넷+TV 결합 상담"></textarea></div>'
  +   '<p class="tiny" style="margin:0 2px">운영 시간은 평일·토요일 10:00~19:00입니다. (일·공휴일 휴무 · 지점별 운영 시간은 다를 수 있습니다)</p>'
  + '</div>'
  + '<div class="panel" style="margin-top:12px">'
  +   '<div class="sec-head" style="margin-bottom:10px"><div><h2 style="font-size:15px">휴대폰 명의자 정보</h2>'
  +     '<p>개통을 진행할 명의자의 정보를 입력해 주세요.</p></div></div>'
  +   '<div class="field"><label for="coName">이름</label>'
  +     '<input class="input" id="coName" autocomplete="name" placeholder="홍길동"><span class="err" id="coNameErr">이름을 입력해 주세요.</span></div>'
  +   '<div class="field"><label for="coPhone">연락처</label>'
  +     '<input class="input" id="coPhone" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000"><span class="err" id="coPhoneErr">연락처를 정확히 입력해 주세요. (숫자 10~11자리)</span></div>'
  +   '<div class="field" style="margin-bottom:2px"><label for="coBirth">생년월일 (6자리)</label>'
  +     '<input class="input" id="coBirth" inputmode="numeric" maxlength="6" placeholder="900101" autocomplete="off">'
  +     '<span class="hint">주민등록번호 전체는 수집하지 않습니다.</span>'
  +     '<span class="err" id="coBirthErr">생년월일 6자리(숫자)를 입력해 주세요.</span></div>'
  + '</div>'
  + '<div class="panel" style="margin-top:12px">'
  +   '<div class="sec-head" style="margin-bottom:8px"><div><h2 style="font-size:15px">매장 방문 개통 안내</h2>'
  +     '<p>'+(ORDER_LABEL[o.order])+' 조건으로 신청됩니다.</p></div></div>'
  +   '<ul class="ot-list">'
  +     '<li><b>기기변경</b> — 평일 매장 방문 시 <b>당일 개통</b>이 진행됩니다.</li>'
  +     '<li><b>번호이동</b> — 통신사 전산·물량 상황에 따라 개통이 다소 지연될 수 있으며 <b>최대 10일가량</b> 소요될 수 있습니다.</li>'
  +     '<li>방문 시 <b>신분증</b>을 지참해 주세요. 본인인증(PASS 또는 휴대폰 문자 인증)과 안면 인증이 진행됩니다.</li>'
  +   '</ul>'
  +   (d.kids ? '<p class="ot-kids">010 신규가입 + 청소년요금제 + 공통지원금 개통 + 당월 내 결합 완료 시 최대 +26만 원 추가 할인(청소년결합 +12만·키즈폰활성화 +14만)이 적용됩니다.</p>' : '')
  + '</div>'
  + '<div class="panel" style="margin-top:12px">'
  +   '<label class="check" id="internetWrap" style="padding:2px 0"><input type="checkbox" id="coInternet"><span class="mk"><svg><use href="#i-check"/></svg></span>'
  +     '<span>인터넷+TV 결합 상담을 함께 신청합니다 <em>(선택)</em><span class="hint" style="display:block;font-size:11px;color:var(--muted);font-weight:500">사은품·조건은 상담 시 개별 고지됩니다.</span></span></label>'
  + '</div>'
  + '<div class="panel" style="margin-top:12px" id="agreePanel">'
  +   '<label class="check all" id="allWrap"><input type="checkbox" id="coAll"><span class="mk"><svg><use href="#i-check"/></svg></span>'
  +     '<span>필수 약관에 모두 동의합니다</span></label>'
  +   '<div class="divider"></div>'
  +   '<label class="check" data-ck="1"><input type="checkbox" id="coAgree1"><span class="mk"><svg><use href="#i-check"/></svg></span>'
  +     '<span>[필수] 개인정보 수집·이용 동의 (성명, 생년월일, 연락처, 방문 희망 지점·일시 / 통신서비스 가입 및 개통 목적)</span></label>'
  +   '<label class="check" data-ck="2"><input type="checkbox" id="coAgree2"><span class="mk"><svg><use href="#i-check"/></svg></span>'
  +     '<span>[필수] 단말기 할인·할부 조건 및 청약철회 안내 확인 (공통지원금·직영점할인 6개월 유지, 24개월 약정)</span></label>'
  +   '<label class="check" data-ck="3"><input type="checkbox" id="coAgree3"><span class="mk"><svg><use href="#i-check"/></svg></span>'
  +     '<span>[필수] 개인정보 제3자 제공 동의 (이동통신사 / 통신서비스 가입·번호이동·기기변경 개통 접수 및 심사)</span></label>'
  +   '<span class="err" id="coAgreeErr">필수 동의 3항목에 동의해 주세요.</span>'
  +   '<div class="consent-links"><button type="button" data-modal="terms">이용약관</button><button type="button" data-modal="privacy">개인정보처리방침</button></div>'
  + '</div>'
  + '<div class="dock" style="margin:16px -16px 0">'
  +   '<div class="p"><div class="lb">할부원금</div><div class="v">'+num(q.devicePay)+'원</div><div class="m">월 '+num(q.monthly)+'원</div></div>'
  +   '<button class="btn btn-red" type="submit">매장 방문 신청</button>'
  + '</div>'
  + '</form>';
  $('#checkoutBody').innerHTML = body;
  bindCheckout();
}
function bindCheckout(){
  var sel = $('#coBranch');
  function branchHint(){
    var b = sel ? branchByName(sel.value) : null;
    var hint = $('#coBranchHint');
    if (!hint) return;
    if (b){
      hint.textContent = b.addr + (b.find ? ' · ' + b.find : '') + ' · ' + b.hours + ' · ' + b.tel + (b.telNote ? ' (' + b.telNote + ')' : '');
    } else hint.textContent = '지점을 선택하시면 주소가 여기에 표시됩니다.';
  }
  if (sel){
    branchHint();
    sel.addEventListener('change', function(){
      S.branchName = sel.value || null;
      branchHint();
    });
  }
  var iw = $('#internetWrap'), ic = $('#coInternet');
  iw.addEventListener('click', function(e){
    e.preventDefault();
    ic.checked = !ic.checked;
    iw.classList.toggle('on', ic.checked);
  });
  var a1 = $('#coAgree1'), a2 = $('#coAgree2'), a3 = $('#coAgree3'), all = $('#coAll');
  function refresh(){
    var okAll = a1.checked && a2.checked && a3.checked;
    $('#allWrap').classList.toggle('on', okAll);
    all.checked = okAll;
    if (a1.checked && a2.checked && a3.checked) $('#coAgreeErr').classList.remove('show');
    $$('#agreePanel .check[data-ck]').forEach(function(l){
      var inp = l.querySelector('input'); l.classList.toggle('on', inp.checked);
    });
  }
  [a1,a2,a3].forEach(function(i){ i.addEventListener('change', refresh); });
  $('#allWrap').addEventListener('click', function(e){
    e.preventDefault();
    var next = !(a1.checked && a2.checked && a3.checked);
    a1.checked = next; a2.checked = next; a3.checked = next; refresh();
  });
  $('#coForm').addEventListener('submit', submitOrder);
}

function digits(s){ return String(s||'').replace(/\D/g,''); }
function submitOrder(e){
  e.preventDefault();
  var d = dev(S.devId), o = S.opt, q = quote(d, o);
  if (q.oos){ toast('재고가 없는 조합입니다. 용량·색상·가입유형을 확인해 주세요'); return; }
  var name = $('#coName').value.trim();
  var phone = digits($('#coPhone').value);
  var birth = $('#coBirth').value.trim();
  var branchName = $('#coBranch').value;
  var visitDate = $('#coVisitDate').value;
  var visitTime = $('#coVisitTime').value;
  var memo = $('#coMemo').value.trim();
  var a1 = $('#coAgree1').checked, a2 = $('#coAgree2').checked, a3 = $('#coAgree3').checked;
  var bad = false;
  function mark(id, errId, cond){
    var inp = $(id), err = $(errId);
    if (!cond){ bad = true; inp.classList.add('bad'); err.classList.add('show'); } else { inp.classList.remove('bad'); err.classList.remove('show'); }
  }
  mark('#coName','#coNameErr', name.length>=2);
  mark('#coPhone','#coPhoneErr', /^01[016789]\d{7,8}$/.test(phone));
  mark('#coBirth','#coBirthErr', /^[0-9]{6}$/.test(birth));
  mark('#coBranch','#coBranchErr', !!branchName);
  mark('#coVisitDate','#coVisitDateErr', /^\d{4}-\d{2}-\d{2}$/.test(visitDate));
  mark('#coVisitTime','#coVisitTimeErr', !!visitTime);
  if (!(a1&&a2&&a3)){ bad = true; $('#coAgreeErr').classList.add('show'); } else { $('#coAgreeErr').classList.remove('show'); }
  if (bad){
    var firstBad = $('.input.bad') || $('.select.bad') || $('#agreePanel');
    if (firstBad) firstBad.scrollIntoView({behavior:'smooth', block:'center'});
    toast('입력하지 않았거나 형식이 맞지 않는 항목이 있어요');
    return;
  }
  var pad = function(n){ return (n<10?'0':'')+n; };
  var capLbl = d.caps[o.capIdx][0]>=1000 ? (d.caps[o.capIdx][0]/1000)+'TB' : d.caps[o.capIdx][0]+'GB';
  var col = d.colors[o.colorIdx]||d.colors[0];
  var visitWhen = visitWhenText(visitDate, visitTime);
  var visitShort = visitDate.slice(5,7).replace(/^0/,'') + '.' + visitDate.slice(8,10) + ' ' + visitTime;
  /* 쇼핑몰 CRM(apps-script)은 receipt='지점' + branch(상담지점) 조합을 지점 상담으로 저장합니다.
     방문 희망 일시는 상담지점 문자열 뒤에 붙여 담당자가 CRM에서 바로 확인할 수 있게 합니다. (branch 40자 제한) */
  var branchFull = branchName + ' / 방문 ' + visitShort;
  if (branchFull.length > 40) branchFull = branchFull.slice(0, 40);
  var payload = {
    name:name, phone:phone, birth:birth,
    receipt:'지점', branch:branchFull, branchName:branchName,
    visitDate:visitDate, visitTime:visitTime, visitWhen:visitWhen, memo:memo,
    internet: $('#coInternet').checked,
    model:d.name, devId:d.id, tel:(d.tel==='LGU+'?'LGU':d.tel), order:o.order, cap:capLbl, color:col?col[1]:'',
    plan:q.plan[1], planPrice:q.bill, disc:o.disc, halbu:o.halbu,
    gp:q.gp, pp:q.pp, devicePay:q.devicePay, monthly:q.monthly,
    ref:(document.referrer||'').slice(0,100)
  };
  var btn = $('#coForm button[type=submit]');
  if (btn){ btn.disabled = true; btn.textContent = '접수 중…'; }
  apiCall('create', { data: JSON.stringify(payload) }, function(res){
    if (btn){ btn.disabled = false; btn.textContent = '매장 방문 신청'; }
    if (!res || !res.ok){
      toast((res && res.error) || '방문 신청 접수에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      if (btn) btn.classList.add('bad');
      return;
    }
    var rec = {
      no:res.no, atText:res.at || '',
      name:name, phone:phone, birth:birth,
      receipt:'지점', branch:branchFull, branchName:branchName,
      visitDate:visitDate, visitTime:visitTime, visitWhen:visitWhen, memo:memo,
      internet: payload.internet,
      model:d.name, tel:d.tel, order:o.order, cap:capLbl, color:col?col[1]:'',
      plan:q.plan[1], planPrice:q.bill, disc:o.disc, halbu:o.halbu,
      devicePay:q.devicePay, monthly:q.monthly, status:'접수 완료'
    };
    lsSet('mp.order.'+res.no, rec);
    pushOrderIndex(res.no);
    S.lastOrder = rec;
    renderDone(rec);
    go('done');
    toast('방문 신청 접수 완료 · '+res.no);
  });
}
function renderDone(r){
  var body = ''
  + '<div class="panel done-card">'
  +   '<div class="done-mark"><svg><use href="#i-check"/></svg></div>'
  +   '<h2>방문 신청이 접수되었습니다</h2>'
  +   '<p>휴대폰 성지 메카폰 담당자가 확인 후 <b>010-9977-0049</b>로 연락드립니다.<br>상담 시간 평일·토요일 10:00~19:00 (일·공휴일 휴무)</p>'
  +   '<div class="order-no"><span>신청번호</span><b>'+esc(r.no)+'</b></div>'
  +   '<div class="ok-rows">'
  +     '<div><span>신청 상품</span><b>'+esc(r.model)+' · '+esc(r.cap)+'</b></div>'
  +     '<div><span>가입 조건</span><b>'+TEL_LABEL[r.tel]+' · '+ORDER_LABEL[r.order]+' · '+(r.disc==='public'?'공통지원금':'선택약정 25%')+'</b></div>'
  +     '<div><span>요금제</span><b>'+esc(r.plan)+' '+num(r.planPrice)+'원</b></div>'
  +     '<div><span>할부원금</span><b>'+num(r.devicePay)+'원</b></div>'
  +     '<div><span>방문 지점</span><b>'+esc(r.branchName||r.branch||'')+'</b></div>'
  +     '<div><span>방문 희망 일시</span><b>'+esc(r.visitWhen||'')+'</b></div>'
  +     (r.memo ? '<div><span>상담 요청</span><b>'+esc(r.memo)+'</b></div>' : '')
  +     '<div><span>개통 방법</span><b>매장 방문 개통</b></div>'
  +   '</div>'
  + '</div>'
  + '<div style="display:grid;gap:8px;margin-top:14px">'
  +   '<button class="btn btn-red btn-block" data-act="track-now">신청/개통 조회에서 확인</button>'
  +   '<a class="btn btn-line btn-block" href="tel:01099770049"><svg style="width:16px;height:16px"><use href="#i-phone"/></svg> 010-9977-0049 전화 상담</a>'
  +   '<button class="btn btn-line btn-block" data-go="home">홈으로</button>'
  + '</div>'
  + '<div class="notice" style="margin-top:16px"><span><b>안내</b> — 접수된 방문 신청은 담당자 확인 후 순차적으로 연락드립니다. 방문 희망 일시는 지점 사정에 따라 조정될 수 있습니다. 신청번호와 연락처 뒤 4자리로 <b>신청/개통 조회</b>에서 어느 기기에서나 진행 상황을 확인하실 수 있습니다.</span></div>';
  $('#doneBody').innerHTML = body;
}

/* ---------- orders ---------- */
function renderOrders(){
  var list = orderIndex().map(function(no){ return lsGet('mp.order.'+no, null); }).filter(Boolean);
  var wrap = $('#recentWrap');
  if (list.length){
    wrap.classList.remove('hide');
    $('#recentList').innerHTML = list.map(function(r){
      return '<li><button data-act="track-order" data-no="'+esc(r.no)+'">'
        + '<span><span class="no">'+esc(r.no)+'</span><span class="nm">'+esc(r.model)+' · '+esc(r.atText)+'</span></span>'
        + '<span class="st">'+esc(r.status||'접수 완료')+'</span></button></li>';
    }).join('');
  } else {
    wrap.classList.add('hide');
  }
  $('#trackResult').classList.add('hide');
  $('#trackErr').classList.remove('show');
}
function trackErrShow(msg){
  var e = $('#trackErr');
  if (msg){ e.textContent = msg; }
  e.classList.add('show');
  $('#trackResult').classList.add('hide');
}
function trackOrder(no){
  no = String(no||'').trim().toUpperCase();
  var phEl = $('#trackPhone');
  var ph = phoneDigits(phEl ? phEl.value : '').slice(-4);
  if (!no){ trackErrShow('신청번호를 입력해 주세요.'); return; }
  if (ph.length < 4){ trackErrShow('연락처 뒤 4자리를 입력해 주세요.'); return; }
  $('#trackErr').classList.remove('show');
  $('#trackResult').classList.add('hide');
  var btn = $('#trackBtn');
  if (btn){ btn.disabled = true; btn.textContent = '조회 중'; }
  apiCall('track', {no:no, phone:ph}, function(res){
    if (btn){ btn.disabled = false; btn.textContent = '조회'; }
    if (!res || !res.ok){ trackErrShow((res && res.error) || '신청 내역을 찾을 수 없습니다.'); return; }
    renderTrack(res.order);
  });
}
function renderTrack(r){
  var host = $('#trackResult');
  host.classList.remove('hide');
  var st = r.status || '접수 완료';
  var step = (r.step==null ? 0 : r.step);
  var isBranch = String(r.receipt||'').indexOf('지점')===0;
  var rcDesc = isBranch ? esc(r.branch||'') : '신청하신 조건은 담당자 상담 후 안내드립니다.';
  var telName = TEL_LABEL[r.tel] || (r.tel==='LGU' ? 'LG U+' : r.tel) || '';
  function cls(i){ if (r.cancel) return ''; return i < step ? 'done' : (i === step ? 'now' : ''); }
  var openText = '명의자 본인인증 후 개통 · ' + (r.order==='기기변경' ? '기기변경은 평일 매장 방문 시 당일' : '번호이동은 통신사 사정에 따라 최대 10일');
  host.innerHTML = '<div class="panel">'
    + '<div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap">'
    +   '<b class="mono" style="font-size:16px">'+esc(r.no)+'</b>'
    +   '<span class="st" style="font-size:11px;font-weight:800;color:var(--brand-deep);background:var(--brand-soft);border-radius:999px;padding:3px 8px">'+esc(st)+'</span>'
    +   '<span class="tiny" style="margin-left:auto">'+esc(r.at)+'</span>'
    + '</div>'
    + (r.cancel ? '<div class="notice" style="margin-top:12px"><span><b>취소된 신청</b> — 진행에 대해 궁금하시면 010-9977-0049로 연락 주세요.</span></div>' : '')
    + '<div class="track">'
    +   '<div class="tk '+cls(0)+'"><div class="l"></div><div><div class="t">방문 신청 접수</div><div class="d">'+esc(r.at)+' · '+esc(r.model)+' '+esc(r.cap)+'</div></div></div>'
    +   '<div class="tk '+cls(1)+'"><div class="l"></div><div><div class="t">상담'+((step>=1||r.cancel)?' 완료':' 대기')+'</div><div class="d">'+(step>=1 ? '담당자가 신청을 확인했습니다.' : '담당자 확인 후 010-9977-0049로 연락드립니다.')+'</div></div></div>'
    +   '<div class="tk '+cls(2)+'"><div class="l"></div><div><div class="t">개통 진행</div><div class="d">'+openText+'</div></div></div>'
    +   '<div class="tk '+cls(3)+'"><div class="l"></div><div><div class="t">매장 방문 개통</div><div class="d">'+rcDesc+'</div></div></div>'
    + '</div>'
    + '<div class="ok-rows" style="margin-top:14px">'
    +   '<div><span>신청 상품</span><b>'+esc(r.model)+' '+esc(r.cap)+(r.color?' · '+esc(r.color):'')+'</b></div>'
    +   '<div><span>가입 조건</span><b>'+esc(telName)+' · '+esc(r.order)+'</b></div>'
    +   '<div><span>요금제</span><b>'+esc(r.plan)+' '+num(r.planPrice)+'원</b></div>'
    +   '<div><span>할부원금</span><b>'+num(r.devicePay)+'원</b></div>'
    +   '<div><span>방문 지점</span><b>'+esc(r.branch||'-')+'</b></div>'
    + '</div>'
    + '<p class="tiny" style="margin:12px 0 0">진행 상황은 실시간으로 갱신됩니다. 자세한 상담은 010-9977-0049로 연락 주세요.</p>'
    + '</div>';
}

/* ---------- qna ---------- */
function qnaIndex(){ return lsGet('mp.qnas', []) || []; }
var qnaSyncing = false;
function renderMyQna(){
  var list = qnaIndex().map(function(id){ return lsGet('mp.qna.'+id, null); }).filter(Boolean);
  var wrap = $('#myQnaWrap');
  if (!list.length){ wrap.classList.add('hide'); return; }
  wrap.classList.remove('hide');
  $('#myQnaList').innerHTML = list.map(function(q){
    var done = q.status === '답변완료';
    return '<li><div style="width:100%">'
      + '<div style="display:flex;gap:8px;align-items:baseline"><b class="mono" style="font-size:12px">'+esc(q.id)+'</b>'
      + '<span class="tiny" style="margin-left:auto">'+esc(q.atText)+'</span></div>'
      + '<div style="font-size:13px;font-weight:700;margin-top:4px">'+esc(q.text.slice(0,60))+(q.text.length>60?'…':'')+'</div>'
      + '<div class="tiny" style="margin-top:3px">'+esc(q.name)+' · '+(q.secret?'비밀 문의':'공개 문의')+' · <b style="color:'+(done?'var(--ok)':'var(--muted)')+'">'+(done?'답변 완료':'답변 대기')+'</b></div>'
      + (q.answer ? '<div class="tiny" style="margin-top:6px;padding:8px 10px;background:var(--surface2);border:1px solid var(--line);border-radius:8px;white-space:pre-wrap">↳ '+esc(q.answer)+'</div>' : '')
      + '</div></li>';
  }).join('');
  if (!qnaSyncing){
    qnaSyncing = true;
    var pending = list.length;
    var fin = function(){ if (--pending <= 0){ pending = 0; qnaSyncing = false; } };
    list.forEach(function(q){
      apiCall('qnaTrack', {id:q.id, phone:digits(q.phone).slice(-4)}, function(res){
        try{
          if (res && res.ok && res.inq){
            var st = res.inq.status || '답변대기', an = res.inq.answer || '';
            if (st !== (q.status||'답변대기') || an !== (q.answer||'')){
              var rec = lsGet('mp.qna.'+q.id, null) || q;
              rec.status = st; rec.answer = an; rec.answerAt = res.inq.answerAt || '';
              lsSet('mp.qna.'+q.id, rec);
              qnaSyncing = false;
              renderMyQna();
              return;
            }
          }
        }catch(e){}
        fin();
      });
    });
  }
}
function submitQna(e){
  e.preventDefault();
  var name = $('#qnName').value.trim();
  var phone = digits($('#qnPhone').value);
  var text = $('#qnTitle').value.trim();
  var bad = false;
  function mark(sel, err, cond){ var i=$(sel), er=$(err); if(!cond){bad=true;i.classList.add('bad');er.classList.add('show');} else {i.classList.remove('bad');er.classList.remove('show');} }
  mark('#qnName','#qnNameErr', name.length>=2);
  mark('#qnPhone','#qnPhoneErr', /^01[016789]\d{7,8}$/.test(phone));
  mark('#qnTitle','#qnTitleErr', text.length>=5);
  if (bad){ return; }
  var secret = $('#qnSecret').checked;
  var btn = document.querySelector('#qnaForm button[type="submit"]');
  var label = btn ? btn.textContent : '';
  if (btn){ btn.disabled = true; btn.textContent = '접수 중…'; }
  apiCall('qna', {data: JSON.stringify({name:name, phone:phone, text:text, secret:secret})}, function(res){
    if (btn){ btn.disabled = false; btn.textContent = label || '문의 접수'; }
    if (!res || !res.ok){
      toast((res && res.error) || '문의를 접수하지 못했습니다. 잠시 후 다시 시도하거나 010-9977-0049으로 연락 주세요.');
      return;
    }
    var now = new Date();
    var pad = function(n){ return (n<10?'0':'')+n; };
    var rec = {id:res.id, name:name, phone:phone, text:text, secret:secret, status:'답변대기', answer:'',
      atText: res.at || (now.getFullYear()+'.'+pad(now.getMonth()+1)+'.'+pad(now.getDate())+' '+pad(now.getHours())+':'+pad(now.getMinutes()))};
    lsSet('mp.qna.'+res.id, rec);
    var idx = qnaIndex().filter(function(x){ return x!==res.id; }); idx.unshift(res.id); lsSet('mp.qnas', idx.slice(0,20));
    $('#qnaForm').reset();
    $$('#qnaForm .input').forEach(function(i){ i.classList.remove('bad'); });
    $$('#qnaForm .err').forEach(function(i){ i.classList.remove('show'); });
    renderMyQna();
    toast('문의가 접수되었습니다. ('+res.id+')');
  });
}

/* ---------- modals ---------- */
function openModal(kind){
  $('#modalTitle').textContent = kind==='terms' ? '이용약관' : '개인정보처리방침';
  $('#modalBody').innerHTML = kind==='terms' ? C.terms : C.privacy;
  $('#modal').classList.add('on');
  $('#modalBody').scrollTop = 0;
}
function closeModal(){ $('#modal').classList.remove('on'); }

/* ---------- events ---------- */
document.addEventListener('click', function(e){
  var t = e.target.closest('[data-act],[data-go],[data-modal],[data-scroll],[data-reset],[data-tel],[data-view],[data-order],[data-back]');
  if (!t) return;
  var act = t.dataset.act;
  if (t.hasAttribute('data-back')){ back(); return; }
  if (act==='open-dev'){ openDevice(t.dataset.id); return; }
  if (act==='set-tel'){ switchTel(t.dataset.id); return; }
  if (act==='set-color'){ S.opt.colorIdx = +t.dataset.i; var _c = (dev(S.devId).colors[S.opt.colorIdx]||[])[1]; if (colorQty(dev(S.devId), S.opt.capIdx, _c) === 0) toast('재고 없음 (문의 바람) — 다른 색상을 선택하시거나 010-9977-0049로 문의해 주세요'); paintDetail(); return; }
  if (act==='set-cap'){ S.opt.capIdx = +t.dataset.i; S.opt.colorIdx = pickColor(dev(S.devId), S.opt.capIdx, S.opt.colorIdx); paintDetail(); return; }
  if (act==='set-order'){ S.opt.order = t.dataset.o; $('#dSub').textContent = TEL_LABEL[dev(S.devId).tel]+' · '+ORDER_LABEL[S.opt.order]; paintDetail(); return; }
  if (act==='set-disc'){ S.opt.disc = t.dataset.d; renderDetail(); window.scrollTo(0, window.scrollY); return; }
  if (act==='set-halbu'){ S.opt.halbu = t.dataset.h; paintDetail(); return; }
  if (act==='open-plan'){ openPlanSheet(); return; }
  if (act==='set-plan'){ S.opt.planIdx = +t.dataset.i; closePlanSheet(); paintDetail(); return; }
  if (act==='checkout'){
    if (quote(dev(S.devId), S.opt).oos){ toast('재고 없음 (문의 바람) — 선택하신 용량·색상·가입유형의 재고가 없습니다'); return; }
    renderCheckout(); go('checkout'); return;
  }
  if (act==='back'){ back(); return; }
  if (act==='faq'){ t.parentNode.classList.toggle('open'); return; }
  if (act==='faq-cat'){ S.faqCat = t.dataset.c; renderFaq(); return; }
  if (act==='br-region'){ S.brRegion = t.dataset.r; renderBranches(); return; }
  if (act==='branch-focus'){ focusBranch(t.dataset.name, true); return; }
  if (act==='pick-branch'){
    var _br = branchByName(t.dataset.name);
    if (!_br) return;
    S.branchName = _br.name;
    paintBranchSelection();
    toast(_br.name + '을(를) 방문 지점으로 선택했습니다. 모델에서 「매장 방문 신청」을 눌러 주세요.');
    if (S.view !== 'home') go('home');
    var _sec = document.getElementById('sec-list');
    if (_sec) _sec.scrollIntoView({behavior:'smooth', block:'start'});
    return;
  }
  if (act==='track-now'){ go('orders'); trackOrder(S.lastOrder?S.lastOrder.no:''); return; }
  if (act==='track-order'){ var _no = t.dataset.no; $('#trackNo').value = _no; var _rec = lsGet('mp.order.'+_no, null); if (_rec && $('#trackPhone') && !$('#trackPhone').value) $('#trackPhone').value = phoneDigits(_rec.phone).slice(-4); trackOrder(_no); return; }
  if (t.dataset.go){ go(t.dataset.go); return; }
  if (t.dataset.modal){ openModal(t.dataset.modal); return; }
  if (t.dataset.scroll){ var el = document.getElementById(t.dataset.scroll); if (el) el.scrollIntoView({behavior:'smooth', block:'start'}); return; }
  if (t.dataset.reset){ S.tel='ALL'; S.order='ALL'; S.q=''; $('#q').value=''; syncSeg(); renderGrid(); return; }
  if (t.dataset.tel){
    S.tel = t.dataset.tel;
    if (S.view!=='home') go('home'); else { syncSeg(); renderGrid(); syncTabs(); }
    return;
  }
  if (t.dataset.order){
    S.order = t.dataset.order; syncSeg(); renderGrid(); return;
  }
  if (t.dataset.view){
    if (t.dataset.view==='home'){ S.tel = t.dataset.tel || 'ALL'; syncSeg(); renderGrid(); }
    go(t.dataset.view);
    return;
  }
});
function syncSeg(){
  $$('#segTel button').forEach(function(b){ b.classList.toggle('on', b.dataset.tel===S.tel); });
  $$('#segOrder button').forEach(function(b){ b.classList.toggle('on', b.dataset.order===S.order); });
}
$('#q').addEventListener('input', function(e){ S.q = e.target.value; renderGrid(); });
$('#qnaForm').addEventListener('submit', submitQna);
$('#planQ').addEventListener('input', function(e){ renderPlanRows(e.target.value); });
$('#sheetMask').addEventListener('click', closePlanSheet);
if ($('#sheetClose')) $('#sheetClose').addEventListener('click', closePlanSheet);
document.addEventListener('keydown', function(e){ if (e.key==='Escape' && $('#sheet').classList.contains('on')) closePlanSheet(); });
$('#modalClose').addEventListener('click', closeModal);
function closeDp(){ $('#dpModal').classList.remove('on'); }
$('#dpClose').addEventListener('click', closeDp);
$('#dpCancel').addEventListener('click', closeDp);
$('#dpModal').addEventListener('click', function(e){ if (e.target.id==='dpModal') closeDp(); });
$('#dpOk').addEventListener('click', function(e){
  var id = e.currentTarget.dataset.id; closeDp();
  var d = dev(id); if (!d) return;
  S.devId = id; S.opt = defOpt(d); renderDetail(); go('detail');
});
$('#modal').addEventListener('click', function(e){ if (e.target.id==='modal') closeModal(); });
$('#trackBtn').addEventListener('click', function(){ trackOrder($('#trackNo').value); });
$('#trackNo').addEventListener('keydown', function(e){ if (e.key==='Enter'){ e.preventDefault(); trackOrder($('#trackNo').value); } });
if ($('#trackPhone')) $('#trackPhone').addEventListener('keydown', function(e){ if (e.key==='Enter'){ e.preventDefault(); trackOrder($('#trackNo').value); } });
['#qnSecret'].forEach(function(s){});
$('#qnSecretWrap').addEventListener('click', function(e){
  var i = $('#qnSecret');
  if (e.target!==i) i.checked = !i.checked;
  $('#qnSecretWrap').classList.toggle('on', i.checked);
});

/* ---------- init ---------- */
function heroArt(){
  var pairs = [['.ph-main','228'], ['.ph-back','229']];
  pairs.forEach(function(pr){
    var el = document.querySelector(pr[0]), d = dev(pr[1]);
    if (!el || !d) return;
    var n = Math.max(1, d.frames||d.colors.length);
    el.style.backgroundImage = 'url(./'+d.sprite+')';
    el.style.backgroundSize = (n>1 ? (n*100)+'% 100%' : '100% 100%');
    el.style.backgroundPosition = '0% 50%';
  });
}
function init(){
  heroArt();
  syncSeg();
  renderGrid();
  renderDeals();
  renderFaq();
  renderBranches();
  renderOrders();
  renderMyQna();
  show();
  if (navStack.length===1){ try{ history.replaceState({n:1}, '', '#'+S.view); }catch(e){} }
}
init();
})();
