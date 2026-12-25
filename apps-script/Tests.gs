/**
 * 쇼핑몰 CRM — 배포 후 자체 점검 (읽기 전용 위주)
 *
 * Apps Script 편집기에서 함수를 선택해 [실행]하고, 아래 [실행 로그]를 확인하세요.
 *   crmSelfCheck()                          설정·시트·헤더·건수 점검 (주문 + 1:1문의)
 *   crmListCheck()                          list 응답 점검 (읽기)
 *   crmUpdateCheck('MP20261216-XXXX','개통중') 특정 주문 1건 수정 점검 (쓰기)
 *   qnaListCheck()                          1:1 문의 목록 점검 (읽기)
 *   qnaUpdateCheck('Q20261216-XXXX','답변완료','답변 내용') 문의 1건 답변 점검 (쓰기)
 */

function crmSelfCheck() {
  var out = [], ps = PropertiesService.getScriptProperties();
  out.push('=== 쇼핑몰 CRM 자체 점검 ===');
  out.push('서버 버전: ' + V);

  var sid = ps.getProperty('SHEET_ID');
  out.push('SHEET_ID: ' + (sid ? sid : '(없음 — 첫 주문 때 자동 생성)'));
  out.push('NOTIFY_TO: ' + to_());

  var k = ak_();
  if (!k) {
    out.push('ADMIN_KEY: ❌ 없음 → 프로젝트 설정 → 스크립트 속성에 ADMIN_KEY를 추가하세요.');
  } else {
    out.push('ADMIN_KEY: ✅ ' + k.length + '자 (값은 로그에 남기지 않습니다)' +
      (k.length < 16 ? ' ⚠️ 16자 이상을 권장합니다' : ''));
  }

  var s = shOpen_();
  if (!s) {
    out.push('시트: ❌ 없음 (이름 "' + SN + '") — 주문이 한 건도 없거나 SHEET_ID가 다릅니다.');
    out.push(out.join('\n'));
    Logger.log(out.join('\n'));
    return out.join('\n');
  }
  out.push('시트: ✅ ' + s.getParent().getName() + ' / ' + s.getName());
  out.push('주문 행 수: ' + Math.max(0, s.getLastRow() - 1) + '건');

  var need = HD.length + XH.length;
  var hd = s.getRange(1, 1, 1, Math.min(s.getMaxColumns(), need)).getValues()[0];
  var baseOk = true, i;
  for (i = 0; i < HD.length; i++) if (String(hd[i] || '') !== HD[i]) { baseOk = false; break; }
  out.push('기본 헤더(1~25): ' + (baseOk ? '✅ 기존 구조 유지' : '❌ 다름 → 1번 컬럼부터 확인 필요'));
  if (!baseOk) out.push('  실제: ' + hd.slice(0, HD.length).join(' | '));

  var extOk = s.getMaxColumns() >= need && String(hd[HD.length] || '') === XH[0];
  for (i = 1; extOk && i < XH.length; i++) if (String(hd[HD.length + i] || '') !== XH[i]) extOk = false;
  out.push('CRM 헤더(26~' + (HD.length + XH.length) + '): ' + (extOk ? '✅' : '⬜ 아직 없음 — list/update 첫 호출 때 자동 생성'));

  try {
    var list = all_(s), z = sum_(list, dstr_(new Date()), Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM'));
    out.push('집계: 전체 ' + z.total + ' / 오늘 ' + z.today + ' / 이번 달 ' + z.month +
      ' / 접수 ' + z.byStatus['접수'] + ' · 개통중 ' + z.byStatus['개통중'] +
      ' · 개통완료 ' + z.byStatus['개통완료'] + ' · 취소 ' + z.byStatus['취소']);
    out.push('할부원금 합계(취소 제외): ' + mn_(z.amount) + '원');
  } catch (e) {
    out.push('집계 실패: ' + e);
  }

  /* 1:1 문의 시트 */
  var q = qsh_(false);
  if (!q) {
    out.push('1:1문의 시트: ⬜ 아직 없음 — 첫 문의가 접수되면 자동으로 만들어집니다.');
  } else {
    out.push('1:1문의 시트: ✅ ' + q.getParent().getName() + ' / ' + q.getName());
    out.push('문의 건수: ' + Math.max(0, q.getLastRow() - 1) + '건');
    try {
      var ql = qall_(q), qz = qsum_(ql, dstr_(new Date()));
      out.push('문의 집계: 전체 ' + qz.total + ' / 오늘 ' + qz.today +
        ' / 답변대기 ' + qz.wait + ' · 답변중 ' + qz.doing + ' · 답변완료 ' + qz.done);
    } catch (e2) {
      out.push('문의 집계 실패: ' + e2);
    }
  }

  out.push('');
  out.push('다음 단계: crmListCheck() · qnaListCheck() 로 응답을 확인하세요.');
  Logger.log(out.join('\n'));
  return out.join('\n');
}

function qnaListCheck() {
  var r = qnaLst_({key: ak_(), limit: 5});
  var out = [];
  if (!r.ok) {
    out.push('❌ qnaList 실패: ' + (r.code || '') + ' ' + (r.error || ''));
  } else {
    out.push('✅ qnaList 정상 · 전체 ' + r.total + '건 / 조건 일치 ' + r.matched + '건');
    out.push('요약: ' + JSON.stringify(r.summary));
    (r.inquiries || []).slice(0, 5).forEach(function (o) {
      out.push(' - ' + o.no + ' | ' + o.at + ' | ' + o.status + ' | ' + o.name + ' | ' + o.text.slice(0, 30));
    });
  }
  Logger.log(out.join('\n'));
  return out.join('\n');
}

/**
 * 특정 문의 1건만 답변·상태 변경해 보는 점검. 테스트 문의로만 실행하세요.
 * @param {string} id ex) 'Q20261216-ABCD'
 * @param {string} status '답변대기' | '답변중' | '답변완료'
 * @param {string} answer 답변 내용(선택)
 */
function qnaUpdateCheck(id, status, answer) {
  if (!id) {
    var m = '사용법: qnaUpdateCheck(\'Q20261216-ABCD\', \'답변완료\', \'답변 내용\')';
    Logger.log(m);
    return m;
  }
  var p = {key: ak_(), id: id, status: status || '', by: '시스템'};
  if (answer !== undefined) p.answer = answer;
  var r = qnaUpd_(p);
  var out = [];
  if (!r.ok) {
    out.push('❌ qnaUpdate 실패: ' + (r.code || '') + ' ' + (r.error || ''));
  } else {
    out.push('✅ qnaUpdate 정상 · 변경: ' + (r.changed.join(', ') || '없음'));
    out.push('문의 ' + r.inq.no + ' | 상태 ' + r.inq.status + ' | 답변 ' + (r.inq.answer || '-'));
  }
  Logger.log(out.join('\n'));
  return out.join('\n');
}

function crmListCheck() {
  var r = lst_({key: ak_(), limit: 5});
  var out = [];
  if (!r.ok) {
    out.push('❌ list 실패: ' + (r.code || '') + ' ' + (r.error || ''));
  } else {
    out.push('✅ list 정상 · 전체 ' + r.total + '건 / 조건 일치 ' + r.matched + '건');
    out.push('오늘 ' + r.today + ' · 이번 달 ' + r.month);
    out.push('요약: ' + JSON.stringify(r.summary));
    (r.orders || []).slice(0, 5).forEach(function (o) {
      out.push(' - ' + o.no + ' | ' + o.at + ' | ' + o.status + ' | ' + o.site + ' | ' + o.name + ' | ' + o.model + ' | ' + mn_(o.devicePay) + '원');
    });
  }
  Logger.log(out.join('\n'));
  return out.join('\n');
}

/**
 * 특정 주문 1건만 수정해 보는 점검. 테스트 주문으로만 실행하세요.
 * @param {string} orderNo 예: 'MP20261216-WPL3'
 * @param {string} status  '접수' | '개통중' | '개통완료' | '취소'
 */
function crmUpdateCheck(orderNo, status) {
  if (!orderNo) {
    var m = '사용법: crmUpdateCheck(\'MP20261216-XXXX\', \'개통중\')';
    Logger.log(m);
    return m;
  }
  var r = upd_( {key: ak_(), no: orderNo, status: status || '', log: '자체 점검', by: '시스템'});
  var out = [];
  if (!r.ok) {
    out.push('❌ update 실패: ' + (r.code || '') + ' ' + (r.error || ''));
  } else {
    out.push('✅ update 정상 · 변경: ' + (r.changed.join(', ') || '없음'));
    out.push('주문 ' + r.order.no + ' | 상태 ' + r.order.status + ' | 사유 ' + (r.order.cancelReason || '-') +
      ' | 메모 ' + (r.order.openMemo || '-'));
    out.push('연락이력: ' + (r.order.contactLog || '-'));
  }
  Logger.log(out.join('\n'));
  return out.join('\n');
}


/* ============================================================
 * A안(site:'HQ') 배포 후 점검 — 읽기 전용
 *   hqSelfCheck()         31~32번 헤더·사이트별 건수·HQ 수령방법 분포 확인
 *   hqListCheck()         list 의 site/delivery_method 응답 확인 (site 미지정 = 전체)
 * ============================================================ */
function hqSelfCheck() {
  var out = ['=== 본사몰(HQ) 연결 자체 점검 ===', '서버 버전: ' + V];
  var s = shOpen_();
  if (!s) {
    out.push('시트: ❌ 없음 (이름 "' + SN + '")');
    Logger.log(out.join('\n'));
    return out.join('\n');
  }
  var need = HD.length + XH.length;
  var nc = s.getMaxColumns(), hd = s.getRange(1, 1, 1, Math.min(nc, need)).getValues()[0];
  var ok = nc >= need && String(hd[XC_SITE - 1] || '') === XH[XC_SITE - HD.length - 1] &&
           String(hd[XC_DELIV - 1] || '') === XH[XC_DELIV - HD.length - 1];
  out.push('확장 헤더 31~32(사이트·수령방법): ' + (ok ? '✅ ' + hd[XC_SITE - 1] + ' / ' + hd[XC_DELIV - 1]
    : '⬜ 아직 없음 — list/update/storeRegister 첫 호출 때 자동 생성'));
  var list = all_(s), hq = 0, ph = 0, parcel = 0, quick = 0, i;
  for (i = 0; i < list.length; i++) {
    if (list[i].site === SITE_HQ) { hq++; if (list[i].delivery_method === DELIV_QUICK) quick++; else parcel++; }
    else ph++;
  }
  out.push('사이트별: 본사몰(HQ) ' + hq + '건 / 뉴쇼핑몰(PHONELY) ' + ph + '건');
  out.push('본사몰 수령방법: 택배 ' + parcel + '건 · 서울권 퀵 ' + quick + '건');
  var q = qsh_(false);
  if (q) {
    var ql = qall_(q), qh = 0, qp = 0;
    for (i = 0; i < ql.length; i++) { if (ql[i].site === SITE_HQ) qh++; else qp++; }
    out.push('1:1문의 사이트별: 본사몰(HQ) ' + qh + '건 / 뉴쇼핑몰(PHONELY) ' + qp + '건');
  } else out.push('1:1문의 시트: ⬜ 아직 없음');
  Logger.log(out.join('\n'));
  return out.join('\n');
}

function hqListCheck() {
  var k = ak_(), out = [];
  var all = lst_({key: k, limit: 5});
  var hq = lst_({key: k, limit: 5, site: 'HQ'});
  var ph = lst_({key: k, limit: 5, site: 'PHONELY'});
  if (!all.ok || !hq.ok || !ph.ok) { out.push('❌ list 실패: ' + ((all.error || hq.error || ph.error) || '')); Logger.log(out.join('\n')); return out.join('\n'); }
  out.push('✅ list 전체 ' + all.matched + '건 = HQ ' + hq.matched + '건 + PHONELY ' + ph.matched + '건 (합 ' + (hq.matched + ph.matched) + '건)');
  (all.orders || []).slice(0, 5).forEach(function (o) {
    out.push(' - ' + o.no + ' | site=' + o.site + ' | 수령=' + (o.delivery_method || '-') + ' | ' + o.kind + ' | ' + o.status);
  });
  Logger.log(out.join('\n'));
  return out.join('\n');
}
