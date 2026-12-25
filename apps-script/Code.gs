/**
 * 쇼핑몰 CRM — 메카폰 온라인직영점(https://phonely.co.kr) 주문 서버
 * Google Apps Script(V8) + Google Sheets
 *
 * ─────────────────────────────────────────────────────────────
 * 1. 이 파일은 기존 「phonely 주문접수」 웹앱을 그대로 대체할 수 있는 전체 코드입니다.
 *    기존 고객용 기능(주문 접수 create / 주문 조회 track)은 시트 컬럼·응답 구조를
 *    바꾸지 않았으므로, 이 파일로 교체 배포해도 phonely.co.kr 주문서는 그대로 동작합니다.
 *
 * 2. 새로 추가된 「쇼핑몰 CRM」 관리자 기능
 *    - action=list   : 관리자 키 검증 후 주문 목록(최신순) + 요약(오늘/이번 달/상태별/매출)
 *    - action=update : 관리자 키 검증 후 상태·취소사유·개통/배송메모·연락이력 저장
 *    - action=qna        : 고객 1:1 문의 접수 (키 불필요)
 *    - action=qnaTrack   : 고객 1:1 문의 조회 (문의번호 + 연락처 뒤 4자리)
 *    - action=qnaList    : 관리자 키 검증 후 1:1 문의 목록 + 요약
 *    - action=qnaUpdate  : 관리자 키 검증 후 문의 상태·답변·내부메모 저장
 *    - action=storeRegister : 「개통 신청하기」 접수 (개인정보 없이 매장·단말기·조건만 접수, 키 불필요)
 *        · site 생략/'PHONELY' → 뉴쇼핑몰(phonely.co.kr): branch(매장) 필수, 접수번호 MP…, 구분 '매장 등록' (기존과 동일)
 *        · site='HQ'          → 본사몰(meccaphone.shop): delivery_method('택배 수령'/'서울 지역 퀵 수령') 필수, branch 불필요,
 *                               접수번호 HQ-…, 구분 '온라인 신청', 시트 31번 사이트='HQ' · 32번 수령방법 기록
 *
 * 3. 스크립트 속성(프로젝트 설정 → 스크립트 속성) — 최초 1회
 *    - SHEET_ID    : 주문 시트 ID (없으면 첫 주문 접수 때 자동 생성)
 *    - NOTIFY_TO   : 새 주문 알림 메일 주소 (비우면 meccaphone@naver.com)
 *    - ADMIN_KEY   : 쇼핑몰 CRM 관리자 키 (필수, 아무도 모르는 긴 문자열 권장)
 *
 * 4. 배포: 배포 → 새 배포 → 웹 앱 / 실행: 나 / 액세스: 모든 사용자(익명 포함)
 *    배포 후 나오는 /exec 주소를 admin.html 의 CRM_API_URL 에 넣으면 연결됩니다.
 * ─────────────────────────────────────────────────────────────
 */

var V = '2026-12-25-hq1';

/* ---------- 설정 ---------- */
var SN = '주문';                 // 주문 시트 이름
var PS = 'SHEET_ID';             // 시트 ID 속성명
var PN = 'NOTIFY_TO';            // 알림 메일 속성명
var DN = 'meccaphone@naver.com'; // 알림 메일 기본값
var AK = 'ADMIN_KEY';            // 관리자 키 속성명

/**
 * 코드에 직접 관리자 키를 넣고 싶을 때만 아래 문자열을 채우세요.
 * 비워두면 스크립트 속성 ADMIN_KEY 값을 사용합니다(권장).
 */
var ADMIN_KEY = '';

/* ---------- 시트 구조 (기존 25개 컬럼 — 절대 순서 변경 금지) ---------- */
var HD = ['접수시각', '주문번호', '상태', '상태변경', '이름', '연락처', '생년월일', '통신사', '모델', '용량',
          '색상', '가입유형', '요금제', '월정액', '할인방식', '할부', '공통지원금', '메카폰할인', '할부원금',
          '월납부', '수령방법', '상담지점', '인터넷', '유입', '메모'];

/* ---------- 쇼핑몰 CRM 확장 컬럼 (26~32번, 기존 기능에 영향 없음) ---------- */
var XH = ['취소사유', '개통·배송메모', '연락이력', '최종수정', '구분', '사이트', '수령방법'];
var XC_CANCEL = 26, XC_MEMO = 27, XC_LOG = 28, XC_UPD = 29, XC_KIND = 30, XC_SITE = 31, XC_DELIV = 32;
/* 구분 값 — 매장에 등록하기(개인정보 없음)로 접수된 건 / 본사몰 온라인 신청 */
var KIND_STORE = '매장 등록';
var KIND_HQ = '온라인 신청';
/* 사이트 구분 — 뉴쇼핑몰(phonely.co.kr)=PHONELY(기본값), 본사몰(meccaphone.shop)=HQ */
var SITE_PHONELY = 'PHONELY', SITE_HQ = 'HQ';
var DELIV_PARCEL = '택배 수령', DELIV_QUICK = '서울 지역 퀵 수령';

/* 기존 고객 화면 기준 상태값 */
var ST = ['접수 완료', '상담 중', '개통 진행', '발송 완료', '개통 완료', '취소'];

/* ---------- 1:1 문의 시트 (별도 탭) ---------- */
var QN = '1:1문의';                 // 문의 시트 이름
var QH = ['접수시각', '문의번호', '상태', '상태변경', '이름', '연락처', '문의내용', '비밀',
          '답변', '답변시각', '답변자', '내부메모', '최종수정', '사이트'];
var QC_NO = 2, QC_ST = 3, QC_STAT = 4, QC_NAME = 5, QC_TEL = 6, QC_TEXT = 7, QC_SECRET = 8,
    QC_ANS = 9, QC_ANSAT = 10, QC_BY = 11, QC_MEMO = 12, QC_UPD = 13, QC_SITE = 14;
/* 문의 상태값 */
var QST = ['답변대기', '답변중', '답변완료'];

/* 쇼핑몰 CRM 상태값(4단계) → 시트 상태값 */
var CRM2SHEET = {'접수': '접수 완료', '개통중': '개통 진행', '개통완료': '개통 완료', '취소': '취소'};
/* 시트 상태값 → 쇼핑몰 CRM 단계(필터·요약용) */
var SHEET2CRM = {'접수 완료': '접수', '상담 중': '접수', '개통 진행': '개통중',
                 '발송 완료': '개통완료', '개통 완료': '개통완료', '취소': '취소'};

var MAX_FAIL = 40;   // 1시간 내 관리자 키 오류 허용 횟수
var MAX_ROWS = 2000; // list 1회 최대 반환 건수

/* ============================================================
 * 라우터
 * ============================================================ */
function doGet(e) { return out_(e); }
function doPost(e) { return out_(e); }

function out_(e) {
  var p = (e && e.parameter) || {}, r, a = String(p.action || 'ping');
  try {
    if (a == 'create' || a == 'submit') r = crt_(p);
    else if (a == 'track') r = trk_(p);
    else if (a == 'list') r = lst_(p);
    else if (a == 'update') r = upd_(p);
    else if (a == 'qna' || a == 'qnaCreate' || a == 'qnaSubmit') r = qnaCrt_(p);
    else if (a == 'qnaTrack') r = qnaTrk_(p);
    else if (a == 'qnaList') r = qnaLst_(p);
    else if (a == 'qnaUpdate') r = qnaUpd_(p);
    else if (a == 'storeRegister' || a == 'store' || a == 'storeCreate') r = srCrt_(p);
    else if (a == 'ping') r = {ok: true, v: V, svc: 'phonely-order', crm: 1, qna: 1, store: 1, hq: 1};
    else r = {ok: false, error: 'unknown action'};
  } catch (err) {
    r = {ok: false, error: String(err && err.message ? err.message : err)};
  }
  var b = JSON.stringify(r), c = String(p.callback || '');
  if (/^[A-Za-z0-9_$.]+$/.test(c)) {
    return ContentService.createTextOutput(c + '(' + b + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(b).setMimeType(ContentService.MimeType.JSON);
}

/* ============================================================
 * 시트
 * ============================================================ */
function sh_() {
  var ps = PropertiesService.getScriptProperties(), id = ps.getProperty(PS), ss;
  try { ss = id ? SpreadsheetApp.openById(id) : null; } catch (e) { ss = null; }
  if (!ss) {
    ss = SpreadsheetApp.create('phonely 주문접수');
    ps.setProperty(PS, ss.getId());
  }
  var s = ss.getSheetByName(SN);
  if (!s) {
    s = ss.insertSheet(SN);
    s.getRange(1, 1, 1, HD.length).setValues([HD]).setFontWeight('bold').setBackground('#111').setFontColor('#fff');
    s.setFrozenRows(1);
    s.getRange(2, 3, 1998, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(ST, true).build());
    var g = ss.getSheetByName('시트1') || ss.getSheetByName('Sheet1');
    if (g && ss.getSheets().length > 1) ss.deleteSheet(g);
  }
  return s;
}

/** 관리자 기능용 — 기존 시트만 열고, 없으면 새로 만들지 않는다. */
function shOpen_() {
  var id = PropertiesService.getScriptProperties().getProperty(PS), ss = null, s = null;
  try { ss = id ? SpreadsheetApp.openById(id) : null; } catch (e) { ss = null; }
  if (ss) s = ss.getSheetByName(SN);
  if (!s) {
    try {
      var act = SpreadsheetApp.getActiveSpreadsheet();
      if (act) s = act.getSheetByName(SN);
    } catch (e) {}
  }
  return s || null;
}

/** 26~30번 확장 컬럼을 준비하고, 실제로 읽어야 할 컬럼 수를 돌려준다. */
function ensureCols_(s) {
  var need = HD.length + XH.length;
  try {
    if (s.getMaxColumns() < need) s.insertColumnsAfter(s.getMaxColumns(), need - s.getMaxColumns());
  } catch (e) {}
  var nc = Math.min(s.getMaxColumns(), need);
  if (nc > HD.length) {
    try {
      var n = Math.min(XH.length, nc - HD.length);
      var hx = s.getRange(1, HD.length + 1, 1, n).getValues()[0];
      var bad = false, i;
      for (i = 0; i < n; i++) { if (String(hx[i] || '') !== XH[i]) { bad = true; break; } }
      if (bad) {
        s.getRange(1, HD.length + 1, 1, n).setValues([XH.slice(0, n)])
          .setFontWeight('bold').setBackground('#111').setFontColor('#fff');
      }
    } catch (e) {}
  }
  return nc;
}

function to_() {
  var v = PropertiesService.getScriptProperties().getProperty(PN);
  return v ? v : DN;
}

/* ============================================================
 * 공용 유틸
 * ============================================================ */
function dg_(v) { return String(v == null ? '' : v).replace(/[^0-9]/g, ''); }
function cl_(v, m) {
  var s = String(v == null ? '' : v).replace(/[<>]/g, ' ').trim().slice(0, m || 100);
  if (/^[=+\-@\t]/.test(s)) s = "'" + s;   /* 시트 수식 삽입 방지 */
  return s;
}
function nm_(v) {
  var n = Number(String(v == null ? '' : v).replace(/[^0-9.-]/g, ''));
  return isFinite(n) ? Math.round(n) : 0;
}
function hs_(s) { var h = 0; for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h).toString(36); }
function mn_(v) {
  var s = String(Math.round(Number(v) || 0)), o = '', i, c;
  for (i = 0; i < s.length; i++) { c = s.length - i; o += s.charAt(i); if (c > 1 && c % 3 == 1) o += ','; }
  return o;
}
function tl_(t) { return ({SKT: 'SKT', KT: 'KT', LGU: 'LG U+'})[t] || t; }
function ol_(o) { return ({NEW: '신규가입', PORT: '번호이동', UPGRADE: '기기변경'})[o] || o; }
function dl_(d) { return (d == 'select' || d == 'selective') ? '선택약정' : '공통지원금'; }
function hl_(h) { return h == '24' ? '24개월' : '일시불'; }
/** 사이트 구분 정규화 — 'HQ'만 본사몰, 빈값·기타는 뉴쇼핑몰(PHONELY) */
function site_(v) {
  return String(v == null ? '' : v).trim().toUpperCase() === 'HQ' ? SITE_HQ : SITE_PHONELY;
}
/** 본사몰 수령 방법 정규화 — 퀵/택배 두 값만 인정, 그 밖은 '' (검증 실패) */
function deliv_(v) {
  var s = String(v == null ? '' : v).trim();
  if (/퀵|quick/i.test(s)) return DELIV_QUICK;
  if (/택배|parcel/i.test(s)) return DELIV_PARCEL;
  return '';
}

/** 관리자 입력용 텍스트: 제어문자 제거, 수식 삽입(= + - @) 방지, 길이 제한 */
function tx_(v, m) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  if (/^[=+\-@\t]/.test(s)) s = "'" + s;
  return s.slice(0, m || 300);
}
function fd_(v) {
  if (v && v.getTime) return Utilities.formatDate(v, 'Asia/Seoul', 'yyyy.MM.dd HH:mm');
  return String(v || '');
}
/** 날짜/문자열 → epoch ms (정렬·기간 필터용). 시트 시각은 항상 한국 시간 기준 */
function pms_(v) {
  if (v == null || v === '') return 0;
  if (v && v.getTime) return v.getTime();
  var s = String(v).trim();
  var m = s.match(/^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (m) {
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]),
      Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0)) - 9 * 3600 * 1000;
  }
  var t = Date.parse(s);
  return isNaN(t) ? 0 : t;
}
function dstr_(v) {
  var ms = pms_(v);
  if (!ms) return '';
  return Utilities.formatDate(new Date(ms), 'Asia/Seoul', 'yyyy-MM-dd');
}
function ms_(v) { var s = String(v || ''); if (s.length < 3) return s; return s.charAt(0) + new Array(s.length - 1).join('*') + s.charAt(s.length - 1); }

/* ============================================================
 * 관리자 인증
 * ============================================================ */
function ak_() {
  var v = PropertiesService.getScriptProperties().getProperty(AK);
  return String((v || ADMIN_KEY || '')).trim();
}
function eq_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
/** 통과하면 null, 아니면 오류 응답 객체
 *  - 올바른 키는 항상 통과한다(오타·공격으로 관리자가 잠기는 일을 막기 위해).
 *  - 틀린 키는 1시간에 MAX_FAIL번까지만 응답하고 이후에는 잠금 안내를 돌려준다. */
function guard_(p) {
  var k = ak_();
  if (!k) {
    return {ok: false, code: 'no_key',
      error: '서버에 관리자 키가 없습니다. Apps Script → 프로젝트 설정 → 스크립트 속성에 ADMIN_KEY를 추가해 주세요.'};
  }
  var cs = CacheService.getScriptCache();
  var given = String(p.key || p.adminKey || p.pw || '');
  if (eq_(given, k)) {
    if (cs.get('ak:fail')) cs.remove('ak:fail');
    return null;
  }
  var fail = Number(cs.get('ak:fail') || 0);
  if (fail >= MAX_FAIL) {
    return {ok: false, code: 'locked', error: '접근 시도가 너무 많습니다. 최대 1시간 뒤에 다시 시도해 주세요.'};
  }
  cs.put('ak:fail', String(fail + 1), 3600);
  return {ok: false, code: 'auth', error: '관리자 키가 올바르지 않습니다.'};
}

/* ============================================================
 * 주문 접수 (기존 고객용 — 응답 구조 유지)
 * ============================================================ */
function mk_(s, nw, pf) {
  var y = Utilities.formatDate(nw, 'Asia/Seoul', 'yyyyMMdd'), L = s.getLastRow(), x = {}, i, a;
  if (L > 1) {
    a = s.getRange(2, 2, L - 1, 1).getValues();
    for (i = 0; i < a.length; i++) x[String(a[i][0])] = 1;
  }
  var pre = pf || 'MP';
  var al = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', t, n, k;
  for (t = 0; t < 40; t++) {
    n = '';
    for (k = 0; k < 4; k++) n += al.charAt(Math.floor(Math.random() * al.length));
    n = pre + y + '-' + n;
    if (!x[n]) return n;
  }
  return pre + y + '-' + String(Date.now()).slice(-4);
}

function crt_(p) {
  var d = p.data ? JSON.parse(p.data) : p,
      nm = cl_(d.name, 30), ph = dg_(d.phone), bd = dg_(d.birth), md = cl_(d.model, 80),
      tl = cl_(d.tel, 10).toUpperCase(), od = cl_(d.order, 10).toUpperCase();
  if (nm.length < 2) return {ok: false, error: '이름을 확인해 주세요'};
  if (!/^01[016789][0-9]{7,8}$/.test(ph)) return {ok: false, error: '연락처를 확인해 주세요'};
  if (!/^[0-9]{6}$/.test(bd)) return {ok: false, error: '생년월일 6자리를 확인해 주세요'};
  if (!md) return {ok: false, error: '상품 정보가 없습니다'};
  if (['SKT', 'KT', 'LGU'].indexOf(tl) < 0) return {ok: false, error: '통신사를 확인해 주세요'};
  if (['NEW', 'PORT', 'UPGRADE'].indexOf(od) < 0) return {ok: false, error: '가입유형을 확인해 주세요'};

  var cs = CacheService.getScriptCache(), dk = 'd:' + ph + ':' + hs_(md + od), dup = cs.get(dk);
  if (dup) return {ok: true, no: dup, at: cs.get('a:' + dup) || '', dup: true};

  var rk = 'r:' + ph;
  if (Number(cs.get(rk) || 0) >= 6) return {ok: false, error: '잠시 후 다시 시도하시거나 010-9977-0049으로 연락 주세요'};
  cs.put(rk, String(Number(cs.get(rk) || 0) + 1), 600);

  var s = sh_(), nw = new Date(), ts = Utilities.formatDate(nw, 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
      no = mk_(s, nw), rc = cl_(d.receipt, 20) || '택배', br = cl_(d.branch, 40);

  s.appendRow([ts, no, '접수 완료', '', nm, ph, bd, tl, md, cl_(d.cap, 12), cl_(d.color, 30), ol_(od),
    cl_(d.plan, 60), nm_(d.planPrice), dl_(d.disc), hl_(d.halbu), nm_(d.gp), nm_(d.pp), nm_(d.devicePay),
    nm_(d.monthly), rc == '지점' ? '지점 상담' + (br ? ' · ' + br : '') : rc + ' 수령', br,
    d.internet ? '신청' : '', cl_(d.ref, 100), cl_(d.devId, 20) + '/' + cl_(d.modelId, 40)]);

  var at = Utilities.formatDate(nw, 'Asia/Seoul', 'MM.dd HH:mm');
  cs.put('a:' + no, at, 21600); cs.put(dk, no, 180);
  try { s.getRange(s.getLastRow(), 1, 1, HD.length).setBackground('#fff7e6'); } catch (e) {}

  var mo = 'skip';
  try {
    if (ml_(s, no, ts, nm, ph, tl, md, cl_(d.cap, 12), cl_(d.color, 30), ol_(od), cl_(d.plan, 60),
      nm_(d.planPrice), nm_(d.devicePay), nm_(d.monthly), dl_(d.disc), hl_(d.halbu), rc, br, d.internet)) mo = 'sent';
  } catch (e) {}
  return {ok: true, no: no, at: Utilities.formatDate(nw, 'Asia/Seoul', 'yyyy.MM.dd HH:mm'), mail: mo};
}

function ml_(s, no, ts, nm, ph, tl, md, cp, co, ol, pl, pp, dp, mp, dl, hl, rc, br, net) {
  var to = to_();
  if (!to) return false;
  var b = ['주문번호 ' + no, '접수 ' + ts, '고객 ' + nm + ' / ' + ph, '상품 ' + md + ' ' + cp + ' ' + co,
    '가입 ' + ol + ' · ' + tl_(tl) + ' · ' + dl + ' · ' + hl, '요금제 ' + pl + ' ' + mn_(pp) + '원',
    '할부원금 ' + mn_(dp) + '원 · 월 ' + mn_(mp) + '원',
    '수령 ' + (rc == '지점' ? '지점 상담 · ' + br : rc + ' 수령') + (net ? ' · 인터넷+TV 결합 신청' : ''),
    '', '주문 관리: ' + s.getParent().getUrl()].join(String.fromCharCode(10));
  MailApp.sendEmail(to, '[뉴쇼핑몰 주문] ' + no + ' · ' + md + ' · ' + nm, b);
  return true;
}

/* ============================================================
 * 매장에 등록하기 — 개인정보 없이 매장·조건만 접수 (storeRegister)
 *   받는 값: 모델·통신사·가입유형·용량·색상·요금제·할인방식·할부·할부원금·월 예상 납부액·매장명
 *   이름·연락처·생년월일은 받지도 저장하지도 않는다.
 * ============================================================ */
function srCrt_(p) {
  var d;
  try { d = p.data ? JSON.parse(p.data) : p; } catch (e) { return {ok: false, error: '요청 형식이 올바르지 않습니다'}; }
  d = d || {};
  var site = site_(d.site || d.siteCode), isHQ = site === SITE_HQ,
      md = cl_(d.model, 80), tl = cl_(d.tel, 10).toUpperCase(), od = cl_(d.order, 10).toUpperCase(),
      br = cl_(d.branch || d.branchName, 40);
  if (!md) return {ok: false, error: '상품 정보가 없습니다'};
  if (['SKT', 'KT', 'LGU'].indexOf(tl) < 0) return {ok: false, error: '통신사를 확인해 주세요'};
  if (['NEW', 'PORT', 'UPGRADE'].indexOf(od) < 0) return {ok: false, error: '가입유형을 확인해 주세요'};

  /* 본사몰(HQ)은 매장(branch) 대신 수령 방법(delivery_method)만 필수 — 기존 포넬리(PHONELY)는 branch 필수 그대로 */
  var deliv = '';
  if (isHQ) {
    deliv = deliv_(d.delivery_method || d.deliveryMethod || d.delivery || d.deliveryCode || d.delivery_code);
    if (!deliv) return {ok: false, error: '수령 방법을 확인해 주세요'};
  } else if (!br) {
    return {ok: false, error: '방문할 매장을 확인해 주세요'};
  }

  var cap = cl_(d.cap, 12), color = cl_(d.color, 30), plan = cl_(d.plan, 60),
      disc = dl_(d.disc), halbu = hl_(d.halbu),
      gp = nm_(d.gp), pp = nm_(d.pp), devicePay = nm_(d.devicePay), planPrice = nm_(d.planPrice), monthly = nm_(d.monthly);

  var cs = CacheService.getScriptCache();
  /* 같은 조건을 짧은 시간에 두 번 누르면 같은 접수번호를 돌려준다
     (포넬리는 기존과 똑같이 [매장, 모델…] 서명, 본사몰은 [사이트, 수령방법, 모델…] 서명) */
  var sigBase = (isHQ ? [site, deliv] : [br]).concat([md, tl, od, cap, color, plan, disc, halbu, devicePay, monthly]).join('|');
  var sig = hs_(sigBase), dk = 's:' + sig;
  var dup = cs.get(dk);
  if (dup) return {ok: true, no: dup, at: cs.get('sa:' + dup) || '', dup: true};

  var rk = 'sr';
  if (Number(cs.get(rk) || 0) >= 120) return {ok: false, error: '접수가 잠시 몰렸습니다. 잠시 후 다시 시도하시거나 010-9977-0049으로 연락 주세요'};
  cs.put(rk, String(Number(cs.get(rk) || 0) + 1), 600);

  var s = sh_();
  ensureCols_(s);  /* 26~32번 확장 헤더(사이트·수령방법 포함) 확보 */
  var nw = new Date(), ts = Utilities.formatDate(nw, 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
      no = mk_(s, nw, isHQ ? 'HQ-' : 'MP');

  s.appendRow([ts, no, '접수 완료', '', '', '', '', tl, md, cap, color, ol_(od),
    plan, planPrice, disc, halbu, gp, pp, devicePay, monthly,
    isHQ ? deliv : '매장 등록',
    isHQ ? '' : br,
    '',
    cl_(d.ref, 100), cl_(d.devId, 20) + '/' + cl_(d.modelId, 40),
    '', '', '', '',
    isHQ ? KIND_HQ : KIND_STORE,
    site,
    isHQ ? deliv : '']);

  var at = Utilities.formatDate(nw, 'Asia/Seoul', 'MM.dd HH:mm');
  cs.put(dk, no, 60); cs.put('sa:' + no, at, 21600);
  try { s.getRange(s.getLastRow(), 1, 1, HD.length).setBackground('#fff7e6'); } catch (e) {}
  return {ok: true, no: no, at: Utilities.formatDate(nw, 'Asia/Seoul', 'yyyy.MM.dd HH:mm'),
          site: site, delivery_method: isHQ ? deliv : ''};
}

/* ============================================================
 * 주문 조회 (기존 고객용 — 응답 구조 유지)
 * ============================================================ */
function trk_(p) {
  var no = String(p.no || '').trim().toUpperCase(), ph = dg_(p.phone || '');
  var isHQNo = /^HQ-[0-9]{8}-[A-Z0-9]{4}$/.test(no);
  if (!isHQNo && !/^MP[0-9]{8}-[A-Z0-9]{4}$/.test(no)) return {ok: false, code: 'format', error: '주문번호를 확인해 주세요'};
  /* 본사몰(HQ-) 신청은 개인정보를 받지 않으므로 신청번호만으로 조회한다 (저장된 개인정보 자체가 없음) */
  if (!isHQNo && ph.length < 4) return {ok: false, code: 'need_phone', error: '연락처 뒤 4자리를 입력해 주세요'};

  var cs = CacheService.getScriptCache(), k = 't:' + no;
  if (Number(cs.get(k) || 0) >= 40) return {ok: false, code: 'slow', error: '잠시 후 다시 시도해 주세요'};
  cs.put(k, String(Number(cs.get(k) || 0) + 1), 900);

  var s = sh_(), L = s.getLastRow();
  if (L < 2) return {ok: false, code: 'none', error: '주문을 찾을 수 없습니다'};
  var nc = Math.min(s.getMaxColumns(), HD.length + XH.length);
  var rs = s.getRange(2, 1, L - 1, nc).getValues(), f = null, i;
  for (i = rs.length - 1; i >= 0; i--) { if (String(rs[i][1]).toUpperCase() == no) { f = rs[i]; break; } }
  if (!f) return {ok: false, code: 'none', error: '주문을 찾을 수 없습니다'};
  if (!isHQNo && dg_(f[5]).slice(-4) != ph.slice(-4)) return {ok: false, code: 'mismatch', error: '주문번호와 연락처가 맞지 않습니다'};

  var st = String(f[2] || '접수 완료'),
      ix = {'접수 완료': 0, '상담 중': 1, '개통 진행': 2, '발송 완료': 3, '개통 완료': 3, '취소': -1}[st];
  if (ix == null) ix = 0;
  return {ok: true, order: {
    no: f[1], status: st, statusAt: fd_(f[3]), at: fd_(f[0]), name: ms_(f[4]), tel: f[7], model: f[8],
    cap: f[9], color: f[10], order: f[11], plan: f[12], planPrice: Number(f[13]) || 0,
    devicePay: Number(f[18]) || 0, monthly: Number(f[19]) || 0, disc: f[14], halbu: f[15],
    receipt: f[20], branch: f[21], step: ix, cancel: st == '취소',
    site: site_(f[XC_SITE - 1]), delivery_method: String(f[XC_DELIV - 1] == null ? '' : f[XC_DELIV - 1])}};
}

/* ============================================================
 * 쇼핑몰 CRM — 주문 목록
 * ============================================================ */
function row_(r, idx) {
  var code = String(r[7] == null ? '' : r[7]), st = String(r[2] == null ? '' : r[2]);
  var site = site_(r[XC_SITE - 1]);
  return {
    row: idx,
    no: String(r[1] == null ? '' : r[1]),
    status: st,
    statusGroup: SHEET2CRM[st] || '접수',
    statusAt: fd_(r[3]),
    at: fd_(r[0]),
    atRaw: String(r[0] == null ? '' : r[0]),
    atMs: pms_(r[0]),
    date: dstr_(r[0]),
    name: String(r[4] == null ? '' : r[4]),
    phone: String(r[5] == null ? '' : r[5]),
    birth: String(r[6] == null ? '' : r[6]),
    telCode: code,
    tel: tl_(code),
    model: String(r[8] == null ? '' : r[8]),
    cap: String(r[9] == null ? '' : r[9]),
    color: String(r[10] == null ? '' : r[10]),
    order: String(r[11] == null ? '' : r[11]),
    plan: String(r[12] == null ? '' : r[12]),
    planPrice: Number(r[13]) || 0,
    disc: String(r[14] == null ? '' : r[14]),
    halbu: String(r[15] == null ? '' : r[15]),
    gp: Number(r[16]) || 0,
    pp: Number(r[17]) || 0,
    devicePay: Number(r[18]) || 0,
    monthly: Number(r[19]) || 0,
    receipt: String(r[20] == null ? '' : r[20]),
    branch: String(r[21] == null ? '' : r[21]),
    internet: String(r[22] == null ? '' : r[22]),
    ref: String(r[23] == null ? '' : r[23]),
    memo: String(r[24] == null ? '' : r[24]),
    cancelReason: String(r[25] == null ? '' : r[25]),
    openMemo: String(r[26] == null ? '' : r[26]),
    contactLog: String(r[27] == null ? '' : r[27]),
    updatedAt: fd_(r[28]),
    kind: String(r[29] == null ? '' : r[29]),
    isStore: String(r[29] == null ? '' : r[29]) === KIND_STORE,
    site: site,
    isHQ: site === SITE_HQ,
    delivery_method: String(r[XC_DELIV - 1] == null ? '' : r[XC_DELIV - 1])
  };
}

function all_(s) {
  var L = s.getLastRow(), list = [], i, rs, nc;
  if (L < 2) return list;
  nc = Math.min(s.getMaxColumns(), HD.length + XH.length);
  rs = s.getRange(2, 1, L - 1, nc).getValues();
  for (i = 0; i < rs.length; i++) {
    if (String(rs[i][1] || '') === '' && String(rs[i][0] || '') === '') continue;
    list.push(row_(rs[i], i + 2));
  }
  return list;
}

function sum_(list, today, month) {
  var z = {total: 0, today: 0, month: 0, amount: 0, monthAmount: 0, todayAmount: 0,
           monthly: 0, byStatus: {'접수': 0, '개통중': 0, '개통완료': 0, '취소': 0},
           open: 0, done: 0, canceled: 0};
  for (var i = 0; i < list.length; i++) {
    var o = list[i], g = o.statusGroup, amt = o.devicePay;
    z.total++;
    if (o.date === today) { z.today++; z.todayAmount += amt; }
    if (o.date.slice(0, 7) === month) { z.month++; z.monthAmount += amt; }
    z.byStatus[g] = (z.byStatus[g] || 0) + 1;
    if (g === '취소') { z.canceled++; continue; }
    z.amount += amt;
    z.monthly += o.monthly;
    if (g === '개통완료') z.done++; else z.open++;
  }
  return z;
}

function lst_(p) {
  var g = guard_(p);
  if (g) return g;
  var s = shOpen_(), now = new Date(), today, month;
  today = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd');
  month = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM');
  if (!s) {
    return {ok: true, v: V, count: 0, total: 0, matched: 0, hasMore: false,
            orders: [], summary: sum_([], today, month), today: today, month: month,
            note: '주문 시트가 아직 없습니다. 첫 주문이 접수되면 자동으로 만들어집니다.'};
  }
  ensureCols_(s);
  var list = all_(s);

  /* 최신 접수순 */
  list.sort(function (a, b) {
    if (b.atMs !== a.atMs) return b.atMs - a.atMs;
    return b.row - a.row;
  });

  /* 필터(선택) */
  var from = dstr_(p.from || ''), to = dstr_(p.to || '');
  var tel = String(p.tel || '').toUpperCase().replace('+', '');
  var onm = String(p.order || '');
  var stf = String(p.status || '');
  var brf = String(p.branch || '');
  var sitef = String(p.site || '').trim().toUpperCase();
  if (sitef === 'ALL') sitef = '';
  var q = String(p.q || '').trim().toLowerCase(), qd = dg_(p.q || '');
  var f = list.filter(function (o) {
    if (from && o.date < from) return false;
    if (to && o.date > to) return false;
    if (tel && tel !== 'ALL' && o.telCode.toUpperCase() !== tel && o.tel.toUpperCase() !== tel) return false;
    if (onm && onm !== 'ALL' && o.order !== onm) return false;
    if (brf && brf !== 'ALL' && o.branch !== brf) return false;
    if (sitef && o.site !== sitef) return false;
    if (stf && stf !== 'ALL') { if (o.statusGroup !== stf && o.status !== stf) return false; }
    if (q) {
      var hit = o.no.toLowerCase().indexOf(q) >= 0 || o.name.toLowerCase().indexOf(q) >= 0 ||
                (qd && o.phone.indexOf(qd) >= 0) || o.model.toLowerCase().indexOf(q) >= 0;
      if (!hit) return false;
    }
    return true;
  });

  var limit = Math.max(1, Math.min(Number(p.limit || MAX_ROWS) || MAX_ROWS, MAX_ROWS));
  var offset = Math.max(0, Number(p.offset || 0) || 0);
  var page = f.slice(offset, offset + limit);

  return {ok: true, v: V, today: today, month: month,
          count: page.length, matched: f.length, total: list.length,
          hasMore: offset + page.length < f.length,
          summary: sum_(list, today, month), orders: page};
}

/* ============================================================
 * 쇼핑몰 CRM — 주문 수정
 * ============================================================ */
function upd_(p) {
  var g = guard_(p);
  if (g) return g;

  var no = String(p.no || p.orderNo || '').trim().toUpperCase();
  if (!no) return {ok: false, code: 'no_number', error: '주문번호가 없습니다.'};

  var s = shOpen_();
  if (!s) return {ok: false, code: 'nosheet', error: '주문 시트를 찾을 수 없습니다.'};
  ensureCols_(s);

  var L = s.getLastRow();
  if (L < 2) return {ok: false, code: 'none', error: '주문을 찾을 수 없습니다.'};

  var ich = s.getRange(2, 2, L - 1, 1).getValues(), hit = 0, i;
  for (i = ich.length - 1; i >= 0; i--) {
    if (String(ich[i][0]).trim().toUpperCase() === no) { hit = i + 2; break; }
  }
  if (!hit) return {ok: false, code: 'none', error: '주문을 찾을 수 없습니다.'};

  var nc = Math.min(s.getMaxColumns(), HD.length + XH.length);
  var cur = s.getRange(hit, 1, 1, nc).getValues()[0];
  var now = new Date(), stamp = Utilities.formatDate(now, 'Asia/Seoul', 'MM.dd HH:mm');
  var changed = [], msg = '';

  var prevSt = String(cur[2] || '');
  var want = String(p.status || '').trim();

  /* 1) 상태 */
  var sheetStatus = '';
  if (want) {
    sheetStatus = CRM2SHEET[want] || (ST.indexOf(want) >= 0 ? want : '');
    if (!sheetStatus) return {ok: false, code: 'status', error: '상태 값이 올바르지 않습니다. (접수/개통중/개통완료/취소)'};
    if (prevSt !== sheetStatus) {
      s.getRange(hit, 3).setValue(sheetStatus);
      s.getRange(hit, 4).setValue(Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm'));
      changed.push('status');
    }
  }
  var newSt = sheetStatus || prevSt;

  /* 2) 취소 사유 — 취소 상태에서만 유지 */
  var curCr = String(cur[XC_CANCEL - 1] == null ? '' : cur[XC_CANCEL - 1]);
  var cr = p.cancelReason !== undefined ? tx_(p.cancelReason, 300) : curCr;
  if (newSt !== '취소') cr = '';
  else if (!cr) cr = '사유 미기재';
  if (nc >= XC_CANCEL && cr !== curCr) {
    s.getRange(hit, XC_CANCEL).setValue(cr);
    changed.push('cancelReason');
  }

  /* 3) 개통·배송 메모 */
  if ((p.openMemo !== undefined || p.memo !== undefined) && nc >= XC_MEMO) {
    var om = tx_(p.openMemo !== undefined ? p.openMemo : p.memo, 1000);
    var curOm = String(cur[XC_MEMO - 1] == null ? '' : cur[XC_MEMO - 1]);
    if (curOm !== om) {
      s.getRange(hit, XC_MEMO).setValue(om);
      changed.push('openMemo');
    }
  }

  /* 4) 연락 이력 — 상태 변경도 자동 기록 */
  if (nc >= XC_LOG) {
    var curLog = String(cur[XC_LOG - 1] == null ? '' : cur[XC_LOG - 1]);
    var log = p.contactLog !== undefined ? tx_(p.contactLog, 8000) : curLog;
    var lines = [];
    if (changed.indexOf('status') >= 0) {
      lines.push('[' + stamp + '] 상태: ' + prevSt + ' → ' + newSt + (newSt === '취소' && cr ? ' · 사유: ' + cr : ''));
    }
    var entry = tx_(p.log !== undefined ? p.log : p.logEntry, 500);
    if (entry) {
      var who = tx_(p.by, 20);
      lines.push('[' + stamp + ']' + (who ? ' ' + who + ':' : '') + ' ' + entry);
    }
    if (lines.length) log = ((log ? log + '\n' : '') + lines.join('\n')).slice(-8000);
    if (log !== curLog) {
      s.getRange(hit, XC_LOG).setValue(log);
      changed.push('contactLog');
    }
  }

  /* 5) 최종 수정 시각 */
  if (changed.length && nc >= XC_UPD) s.getRange(hit, XC_UPD).setValue(Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'));

  /* 6) 실제로 저장된 값 재확인 */
  var after = s.getRange(hit, 1, 1, Math.min(s.getMaxColumns(), HD.length + XH.length)).getValues()[0];
  var order = row_(after, hit);
  if (!changed.length) msg = '변경된 내용이 없습니다.';
  return {ok: true, changed: changed, message: msg, at: fd_(now), order: order};
}

/* ============================================================
 * 1:1 문의 — 시트
 * ============================================================ */
function qss_() {
  var id = PropertiesService.getScriptProperties().getProperty(PS), ss = null;
  try { ss = id ? SpreadsheetApp.openById(id) : null; } catch (e) { ss = null; }
  if (!ss) {
    try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
  }
  return ss || null;
}

/** 문의 시트를 연다. mk=true 이면 없을 때 만든다. */
function qsh_(mk) {
  var ss = qss_();
  if (!ss) {
    if (!mk) return null;
    ss = sh_().getParent();
  }
  var s = ss.getSheetByName(QN);
  if (!s && mk) {
    s = ss.insertSheet(QN);
    s.getRange(1, 1, 1, QH.length).setValues([QH]).setFontWeight('bold').setBackground('#111').setFontColor('#fff');
    s.setFrozenRows(1);
    try {
      s.getRange(2, QC_ST, 1998, 1).setDataValidation(
        SpreadsheetApp.newDataValidation().requireValueInList(QST, true).build());
    } catch (e) {}
  }
  return s || null;
}

/** 14번 '사이트' 컬럼 확보 (기존 13컬럼 시트는 뒤에 1열만 추가) */
function qEnsureCols_(s) {
  var need = QH.length;
  try {
    if (s.getMaxColumns() < need) s.insertColumnsAfter(s.getMaxColumns(), need - s.getMaxColumns());
  } catch (e) {}
  try {
    if (String(s.getRange(1, QC_SITE).getValue() || '') !== QH[QC_SITE - 1]) {
      s.getRange(1, QC_SITE).setValue(QH[QC_SITE - 1]).setFontWeight('bold').setBackground('#111').setFontColor('#fff');
    }
  } catch (e) {}
}

/** 문의번호 만들기 — Q + 접수일(8) + '-' + 4자리 */
function qid_(s, now) {
  var y = Utilities.formatDate(now, 'Asia/Seoul', 'yyyyMMdd'), L = s.getLastRow(), x = {}, i, a;
  if (L > 1) {
    a = s.getRange(2, QC_NO, L - 1, 1).getValues();
    for (i = 0; i < a.length; i++) x[String(a[i][0])] = 1;
  }
  var al = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', n, k, t;
  for (t = 0; t < 40; t++) {
    n = '';
    for (k = 0; k < 4; k++) n += al.charAt(Math.floor(Math.random() * al.length));
    n = 'Q' + y + '-' + n;
    if (!x[n]) return n;
  }
  return 'Q' + y + '-' + String(Date.now()).slice(-4);
}

/* ============================================================
 * 최초 1회 실행 — 시트 준비
 * 주문· 1:1문의 탭을 만들고 SHEET_ID를 스크립트 속성에 저장한다.
 * ============================================================ */
function crmInit() {
  var ps = PropertiesService.getScriptProperties(), out = [], ss = null;
  var id = ps.getProperty(PS);
  try { ss = id ? SpreadsheetApp.openById(id) : null; } catch (e) { ss = null; }
  if (!ss) {
    try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
  }
  if (!ss) ss = SpreadsheetApp.create('메카폰 쇼핑몰 CRM (phonely.co.kr)');
  ps.setProperty(PS, ss.getId());
  /* 시트 시간대를 한국 시간으로 고정 — 접수시각 문자열이 날짜로 해석될 때 +9시간 어긋나는 것을 막는다 */
  try { ss.setSpreadsheetTimeZone('Asia/Seoul'); } catch (e) {}

  /* 주문 시트 */
  var s = ss.getSheetByName(SN);
  if (!s) {
    s = ss.insertSheet(SN);
    s.getRange(1, 1, 1, HD.length).setValues([HD]).setFontWeight('bold').setBackground('#111').setFontColor('#fff');
    s.setFrozenRows(1);
    try {
      s.getRange(2, 3, 1998, 1).setDataValidation(
        SpreadsheetApp.newDataValidation().requireValueInList(ST, true).build());
    } catch (e) {}
  }
  ensureCols_(s);

  /* 1:1 문의 시트 */
  var q = qsh_(true);
  if (q) qEnsureCols_(q);

  /* 비어 있는 기본 시트 정리 */
  var sheets = ss.getSheets();
  for (var i = sheets.length - 1; i >= 0; i--) {
    var nm = sheets[i].getName();
    if ((nm === '시트1' || nm === 'Sheet1') && sheets[i].getLastRow() === 0 && sheets.length > 2) ss.deleteSheet(sheets[i]);
  }

  out.push('✅ 시트 준비 완료: ' + ss.getName());
  out.push('시트 ID: ' + ss.getId());
  out.push('탭: ' + s.getName() + ' / ' + (q ? q.getName() : '없음'));
  out.push('시트 주소: ' + ss.getUrl());
  if (!ak_()) out.push('⚠️ ADMIN_KEY가 없습니다. 프로젝트 설정 → 스크립트 속성에 추가해 주세요.');
  Logger.log(out.join('\n'));
  return out.join('\n');
}

/* ============================================================
 * 1:1 문의 — 고객 접수 (기존 localStorage 저장을 대체)
 * ============================================================ */function qnaCrt_(p) {
  var d = p.data ? JSON.parse(p.data) : p,
      nm = cl_(d.name, 30), ph = dg_(d.phone), tx = tx_(d.text || d.content || d.q, 2000),
      sc = d.secret === true || d.secret === 'true' || d.secret === '1' || d.secret === 'Y',
      site = site_(d.site || d.siteCode);
  if (nm.length < 2) return {ok: false, error: '이름을 확인해 주세요'};
  if (!/^01[016789][0-9]{7,8}$/.test(ph)) return {ok: false, error: '연락처를 확인해 주세요'};
  if (tx.length < 5) return {ok: false, error: '문의 내용을 5자 이상 적어 주세요'};

  var cs = CacheService.getScriptCache(), rk = 'q:' + ph;
  if (Number(cs.get(rk) || 0) >= 5) return {ok: false, error: '잠시 후 다시 시도하시거나 010-9977-0049으로 연락 주세요'};
  cs.put(rk, String(Number(cs.get(rk) || 0) + 1), 600);

  var s = qsh_(true);
  if (!s) return {ok: false, error: '문의 시트를 열 수 없습니다. 잠시 후 다시 시도해 주세요'};
  qEnsureCols_(s);

  var now = new Date(), ts = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), id = qid_(s, now);
  s.appendRow([ts, id, '답변대기', '', nm, ph, tx, sc ? '비밀' : '공개', '', '', '', '', '', site]);
  try { s.getRange(s.getLastRow(), 1, 1, QH.length).setBackground('#fff7e6'); } catch (e) {}
  return {ok: true, id: id, at: Utilities.formatDate(now, 'Asia/Seoul', 'yyyy.MM.dd HH:mm'), site: site};
}

/* ============================================================
 * 1:1 문의 — 고객 조회 (문의번호 + 연락처 뒤 4자리)
 * ============================================================ */
function qnaTrk_(p) {
  var id = String(p.id || p.no || '').trim().toUpperCase(), ph = dg_(p.phone || '');
  if (!/^Q[0-9]{8}-[A-Z0-9]{3,4}$/.test(id)) return {ok: false, code: 'format', error: '문의번호를 확인해 주세요'};
  if (ph.length < 4) return {ok: false, code: 'need_phone', error: '연락처 뒤 4자리를 입력해 주세요'};

  var s = qsh_(false);
  if (!s) return {ok: false, code: 'none', error: '문의를 찾을 수 없습니다'};
  var L = s.getLastRow();
  if (L < 2) return {ok: false, code: 'none', error: '문의를 찾을 수 없습니다'};
  var qnc = Math.min(s.getMaxColumns(), QH.length);
  var rs = s.getRange(2, 1, L - 1, qnc).getValues(), f = null, i;
  for (i = rs.length - 1; i >= 0; i--) { if (String(rs[i][QC_NO - 1]).toUpperCase() === id) { f = rs[i]; break; } }
  if (!f) return {ok: false, code: 'none', error: '문의를 찾을 수 없습니다'};
  if (dg_(f[QC_TEL - 1]).slice(-4) !== ph.slice(-4)) return {ok: false, code: 'mismatch', error: '문의번호와 연락처가 맞지 않습니다'};
  return {ok: true, inq: {
    id: f[QC_NO - 1], at: fd_(f[0]), status: String(f[QC_ST - 1] || '답변대기'),
    name: ms_(f[QC_NAME - 1]), text: String(f[QC_TEXT - 1] || ''), secret: String(f[QC_SECRET - 1] || '') === '비밀',
    answer: String(f[QC_ANS - 1] || ''), answerAt: fd_(f[QC_ANSAT - 1]),
    site: site_(f[QC_SITE - 1])}};
}

/* ============================================================
 * 1:1 문의 — 관리자 목록
 * ============================================================ */
function qrow_(r, idx) {
  return {
    row: idx,
    no: String(r[QC_NO - 1] == null ? '' : r[QC_NO - 1]),
    at: fd_(r[0]),
    atRaw: String(r[0] == null ? '' : r[0]),
    atMs: pms_(r[0]),
    date: dstr_(r[0]),
    status: String(r[QC_ST - 1] == null ? '답변대기' : r[QC_ST - 1]),
    statusAt: fd_(r[QC_STAT - 1]),
    name: String(r[QC_NAME - 1] == null ? '' : r[QC_NAME - 1]),
    phone: String(r[QC_TEL - 1] == null ? '' : r[QC_TEL - 1]),
    text: String(r[QC_TEXT - 1] == null ? '' : r[QC_TEXT - 1]),
    secret: String(r[QC_SECRET - 1] == null ? '' : r[QC_SECRET - 1]) === '비밀',
    answer: String(r[QC_ANS - 1] == null ? '' : r[QC_ANS - 1]),
    answerAt: fd_(r[QC_ANSAT - 1]),
    answerBy: String(r[QC_BY - 1] == null ? '' : r[QC_BY - 1]),
    memo: String(r[QC_MEMO - 1] == null ? '' : r[QC_MEMO - 1]),
    updatedAt: fd_(r[QC_UPD - 1]),
    site: site_(r[QC_SITE - 1])
  };
}

function qall_(s) {
  var L = s.getLastRow(), list = [], rs, i;
  if (L < 2) return list;
  rs = s.getRange(2, 1, L - 1, Math.min(s.getMaxColumns(), QH.length)).getValues();
  for (i = 0; i < rs.length; i++) {
    if (String(rs[i][QC_NO - 1] || '') === '') continue;
    list.push(qrow_(rs[i], i + 2));
  }
  return list;
}

function qsum_(list, today) {
  var z = {total: 0, today: 0, wait: 0, doing: 0, done: 0, byStatus: {'답변대기': 0, '답변중': 0, '답변완료': 0}};
  for (var i = 0; i < list.length; i++) {
    var o = list[i], st = QST.indexOf(o.status) >= 0 ? o.status : '답변대기';
    z.total++;
    z.byStatus[st]++;
    if (o.date === today) z.today++;
    if (st === '답변완료') z.done++; else if (st === '답변중') z.doing++; else z.wait++;
  }
  return z;
}

function qnaLst_(p) {
  var g = guard_(p);
  if (g) return g;
  var s = qsh_(false), today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  if (!s) {
    return {ok: true, v: V, total: 0, matched: 0, count: 0, hasMore: false, today: today,
            inquiries: [], summary: qsum_([], today),
            note: '1:1문의 시트가 아직 없습니다. 첫 문의가 접수되면 자동으로 만들어집니다.'};
  }
  var list = qall_(s);
  list.sort(function (a, b) {
    if (b.atMs !== a.atMs) return b.atMs - a.atMs;
    return b.row - a.row;
  });

  var from = dstr_(p.from || ''), to = dstr_(p.to || ''), stf = String(p.status || '');
  var sitef = String(p.site || '').trim().toUpperCase();
  if (sitef === 'ALL') sitef = '';
  var q = String(p.q || '').trim().toLowerCase(), qd = dg_(p.q || '');
  var f = list.filter(function (o) {
    if (from && o.date < from) return false;
    if (to && o.date > to) return false;
    if (stf && stf !== 'ALL' && o.status !== stf) return false;
    if (sitef && o.site !== sitef) return false;
    if (q) {
      var hit = o.no.toLowerCase().indexOf(q) >= 0 || o.name.toLowerCase().indexOf(q) >= 0 ||
                o.text.toLowerCase().indexOf(q) >= 0 || (qd && o.phone.indexOf(qd) >= 0);
      if (!hit) return false;
    }
    return true;
  });

  var limit = Math.max(1, Math.min(Number(p.limit || MAX_ROWS) || MAX_ROWS, MAX_ROWS));
  var offset = Math.max(0, Number(p.offset || 0) || 0);
  var page = f.slice(offset, offset + limit);
  return {ok: true, v: V, today: today, total: list.length, matched: f.length, count: page.length,
          hasMore: offset + page.length < f.length, summary: qsum_(list, today), inquiries: page};
}

/* ============================================================
 * 1:1 문의 — 관리자 답변·상태 변경
 * ============================================================ */
function qnaUpd_(p) {
  var g = guard_(p);
  if (g) return g;
  var id = String(p.id || p.no || '').trim().toUpperCase();
  if (!id) return {ok: false, code: 'no_id', error: '문의번호가 없습니다.'};

  var s = qsh_(false);
  if (!s) return {ok: false, code: 'nosheet', error: '1:1문의 시트를 찾을 수 없습니다.'};
  var L = s.getLastRow();
  if (L < 2) return {ok: false, code: 'none', error: '문의를 찾을 수 없습니다.'};

  var ids = s.getRange(2, QC_NO, L - 1, 1).getValues(), hit = 0, i;
  for (i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]).trim().toUpperCase() === id) { hit = i + 2; break; }
  }
  if (!hit) return {ok: false, code: 'none', error: '문의를 찾을 수 없습니다.'};

  var cur = s.getRange(hit, 1, 1, QH.length).getValues()[0];
  var now = new Date(), changed = [], msg = '';
  var curSt = String(cur[QC_ST - 1] || '답변대기');
  var curAns = String(cur[QC_ANS - 1] || '');
  var curMemo = String(cur[QC_MEMO - 1] || '');

  /* 1) 답변 */
  var ans = p.answer !== undefined ? tx_(p.answer, 2000) : curAns;
  if (ans !== curAns) {
    s.getRange(hit, QC_ANS).setValue(ans);
    changed.push('answer');
  }

  /* 2) 상태 — 답변을 넣고 상태를 비우면 자동으로 답변완료 */
  var want = String(p.status || '').trim();
  if (!want && p.answer !== undefined && ans && curSt !== '답변완료') want = '답변완료';
  if (!want && p.answer !== undefined && !ans && curSt === '답변완료') want = '답변대기';
  var newSt = curSt;
  if (want) {
    if (QST.indexOf(want) < 0) return {ok: false, code: 'status', error: '상태 값이 올바르지 않습니다. (답변대기/답변중/답변완료)'};
    if (want !== curSt) {
      s.getRange(hit, QC_ST).setValue(want);
      s.getRange(hit, QC_STAT).setValue(Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm'));
      if (want === '답변완료') {
        s.getRange(hit, QC_ANSAT).setValue(Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'));
        s.getRange(hit, QC_BY).setValue(tx_(p.by, 20));
      }
      if (want !== '답변완료') {
        s.getRange(hit, QC_ANSAT).setValue('');
        s.getRange(hit, QC_BY).setValue('');
      }
      newSt = want;
      changed.push('status');
    }
  }

  /* 3) 내부 메모 */
  if (p.memo !== undefined) {
    var memo = tx_(p.memo, 1000);
    if (memo !== curMemo) {
      s.getRange(hit, QC_MEMO).setValue(memo);
      changed.push('memo');
    }
  }

  if (changed.length) s.getRange(hit, QC_UPD).setValue(Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'));
  var after = s.getRange(hit, 1, 1, QH.length).getValues()[0];
  if (!changed.length) msg = '변경된 내용이 없습니다.';
  return {ok: true, changed: changed, message: msg, at: fd_(now), inq: qrow_(after, hit)};
}

/* ============================================================
 * 시트 수동 편집 시 색/시각 처리 (기존 동작 유지)
 * ============================================================ */
function onEdit(e) {
  try {
    var s = e.range.getSheet();
    if (s.getName() != SN || e.range.getColumn() != 3 || e.range.getRow() < 2) return;
    var r = e.range.getRow();
    s.getRange(r, 4).setValue(Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'));
    var st = String(s.getRange(r, 3).getValue());
    s.getRange(r, 1, 1, HD.length).setBackground(
      st == '접수 완료' ? '#fff7e6' : (st == '취소' ? '#f2f2f2' : '#fff'));
  } catch (err) {}
}
