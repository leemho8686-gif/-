# 쇼핑몰 CRM — Apps Script 백엔드

메카폰 온라인직영점(`https://phonely.co.kr`)과 메카폰 본사직영점(`https://meccaphone.shop`)의 주문 서버입니다.
**2026-12-25 A안** — 같은 Apps Script·같은 시트에 `site` 구분(`PHONELY` 기본 / `HQ` 본사몰)을 더해 두 몰을 함께 받습니다. 뉴쇼핑몰(포넬리) 쪽 동작·시트 1~30열은 그대로입니다. 기존 「phonely 주문접수」 웹앱을 **그대로 대체**하면서, 관리자 화면(`admin.html` = **쇼핑몰 CRM**)이 쓰는 `list` / `update` 기능을 추가한 전체 코드입니다.

## 0. 현재 운영 정보 (2026-12-16 배포)

| 항목 | 값 |
|---|---|
| 구글 시트 | https://docs.google.com/spreadsheets/d/1veoRv-dyNxBousSY1V66DdOBs1ZHw-ifrqfluxM6UmI/edit (`메카폰 쇼핑몰 CRM (phonely.co.kr)`, 탭: `주문` · `1:1문의`) |
| Apps Script | 프로젝트 `쇼핑몰 CRM (phonely.co.kr)` — https://script.google.com/home/projects/1Yv21MuQT2ue0MXCiUpWcYqxiFXhzfCyzI3x3dtCpzpcLpruWdhFsPYO9/edit |
| 웹 앱 `/exec` | `https://script.google.com/macros/s/AKfycbzp90A5nDCHuDx7e4VIue1sNSBeSS9VgqVlr5UkUxkjpzA-mBoK2WwaWEKAwPospgRU7A/exec` |
| 관리자 화면 | https://phonely.co.kr/admin.html |
| 소유 계정 | `leemho8686@gmail.com` (Leemho 님) |
| 관리자 키 | 금고의 `CRM_ADMIN_KEY` (스크립트 속성 `ADMIN_KEY` 와 동일 값 — 여기에는 적지 않음) |

> 코드를 고친 뒤에는 **저장 → 배포 관리 → 편집 → 새 버전 → 배포**를 해야 `/exec` 에 반영됩니다.

```
apps-script/Code.gs     ← 웹앱에 붙여넣는 본 코드 (기존 접수·조회 100% 호환 + CRM + 1:1문의)
apps-script/Tests.gs    ← 배포 후 편집기에서 실행해 보는 자체 점검 (읽기 전용 위주)
apps-script/README.md   ← 이 문서
admin.html              ← 쇼핑몰 CRM 관리자 화면 (저장소 루트, /admin.html)
```

---

## 1. 배포 순서

1. (처음 만드는 경우) 새 스프레드시트를 만들고 **확장 프로그램 → Apps Script** 로 프로젝트를 연다.
   이미 배포된 프로젝트를 갱신하는 경우에는 그 프로젝트를 연다.
2. **편집기 내용을 모두 지우고 `Code.gs` 전체를 붙여넣는다.** → 저장(Ctrl+S)
   - 기존 `Code.gs`가 남아 있으면 함수 이름이 겹칩니다. 반드시 전체 교체하세요.
   - `Tests.gs` 는 **파일 추가 → 스크립트** 로 `Tests` 라는 이름의 파일을 만들어 붙여넣습니다. (배포에는 영향 없음)
3. **프로젝트 설정 → 스크립트 속성**에 아래 값을 넣는다.

   | 속성 | 값 | 필수 |
   |---|---|---|
   | `SHEET_ID` | 주문·문의가 쌓이는 구글 시트 ID (비우면 첫 주문 때 새로 만듦) | 권장 |
   | `NOTIFY_TO` | 새 주문 알림 메일 주소 (기본 `meccaphone@naver.com`) | 선택 |
   | `ADMIN_KEY` | **쇼핑몰 CRM 관리자 키** — 16자 이상 임의 문자열 (예: `mcph-crm-2026-9f3k2...`) | **필수** |

4. **최초 1회 `crmInit` 실행** — 편집기에서 함수를 `crmInit` 으로 고르고 실행하면
   권한 승인 후 `주문`·`1:1문의` 탭을 만들고 `SHEET_ID` 를 저장하며, **시트 시간대를 Asia/Seoul 로 고정**합니다.
   (시간대가 UTC 면 접수시각이 +9시간 어긋나 보입니다.)
5. **배포 → 배포 관리 → 편집(연필) → 버전: 새 버전 → 배포.**
   - 실행: **나**
   - 액세스: **모든 사용자(익명 포함)** — 고객 주문서가 로그인 없이 접수되어야 하므로 그대로 유지합니다.
   - 기존 `/exec` 주소는 배포를 갱신하면 **그대로 유지**됩니다. (새 배포를 만들면 주소가 바뀝니다.)
6. 편집기에서 `crmSelfCheck` 를 실행해 설정·시트 상태를 확인한다. (아래 6번)
7. `admin.html` 상단의 `CRM_API_URL` 에 `/exec` 주소를 넣거나, 화면의 **[설정]** 에서 주소와 관리자 키를 입력한다.

> ⚠️ `Code.gs`만 배포하면 고객용 주문 접수·조회는 지금과 똑같이 동작합니다. `index.html`의 URL을 바꿀 필요가 없습니다(같은 주소를 계속 사용).

---

## 2. 관리자 키(ADMIN_KEY) 보안

- 키는 **`ScriptProperties.ADMIN_KEY`** 또는 코드 상단 `var ADMIN_KEY = ''` 중 하나로 설정합니다. 속성 값이 우선입니다.
- 둘 다 비어 있으면 `list`/`update`는 `code: "no_key"` 로 거절합니다. (기본 비밀번호를 두지 않기 위한 의도된 동작)
- 비교는 길이 + 문자별 XOR(상수 시간)로 하고, **틀린 키는 1시간에 40회까지만 응답**한 뒤 `code: "locked"` 를 돌려줍니다.
  - 올바른 키는 잠금 상태에서도 통과합니다. (오타·외부 요청 때문에 운영자가 잠기는 일을 막기 위함)
  - 따라서 실질적인 방어선은 **키의 길이와 무작위성**입니다. 16자 이상 임의 문자열을 쓰고, 메신저·문서에 그대로 남기지 마세요.
- 관리자 화면은 키를 **`sessionStorage`** 에만 보관합니다(창을 닫으면 사라짐). 서버·시트에는 저장하지 않습니다.
- `list` 응답에는 고객 이름·연락처·생년월일이 들어 있습니다. 관리자 화면 URL(`/admin.html`)은 검색엔진에 노출되지 않도록 `noindex` 로 두었지만, **주소를 아는 사람이 키를 모르면 아무것도 볼 수 없다**는 전제로 운영하세요.
- 웹앱은 익명 공개이므로, 요청 로그·브라우저 기록에는 `key=...` 가 남을 수 있습니다. 키가 새어 나간 것 같으면 스크립트 속성 값만 바꾸면 즉시 무효화됩니다(화면에서 다시 입력).

---

## 3. API

모든 요청은 `GET /exec?action=…` (또는 POST form) 으로 받고, `callback` 파라미터가 있으면 JSONP로 감싸 돌려줍니다. `phonely.co.kr`(https)에서 `script.google.com` 을 부를 때 CORS 없이 쓰기 위한 방식입니다.

| action | 대상 | 주요 파라미터 | 응답 |
|---|---|---|---|
| `create` (`submit` 동일) | 고객 주문 접수 | `data` = 주문 JSON 문자열 | `{ok, no, at, mail}` / 중복 시 `{ok, no, at, dup:true}` |
| `track` | 고객 주문 조회 | `no`, `phone`(뒤 4자리) | `{ok, order:{no,status,statusAt,at,name(마스킹),tel,model,cap,color,order,plan,planPrice,devicePay,monthly,disc,halbu,receipt,branch,step,cancel}}` |
| `list` | 쇼핑몰 CRM 목록 | `key`, (선택) `from`,`to`,`tel`,`order`,`status`,`branch`,**`site`**(`HQ`/`PHONELY`, 생략 시 전체),`q`,`limit`,`offset` | `{ok, v, today, month, total, matched, count, hasMore, summary, orders:[…]}` |
| `update` | 쇼핑몰 CRM 수정 | `key`, `no`, `status`, `cancelReason`, `openMemo`, `log`, `contactLog`, `by` | `{ok, changed:[…], message, at, order:{…}}` |
| `qna` | 고객 1:1 문의 접수 | `data` = `{name, phone, text, secret, site}` JSON 문자열 (또는 낱개 파라미터) | `{ok, id, at, site}` |
| `qnaTrack` | 고객 문의 조회 | `id`, `phone`(뒤 4자리) | `{ok, inq:{id, at, status, name(마스킹), text, secret, answer, answerAt}}` |
| `qnaList` | 쇼핑몰 CRM 문의 목록 | `key`, (선택) `from`,`to`,`status`,`site`,`q`,`limit`,`offset` | `{ok, total, matched, count, hasMore, summary, inquiries:[…]}` |
| `qnaUpdate` | 쇼핑몰 CRM 답변·상태 | `key`, `id`, `status`, `answer`, `memo`, `by` | `{ok, changed:[…], message, at, inq:{…}}` |
| `storeRegister` (`store` 동일) | 「매장에 등록하기」·「개통 신청하기」 접수 — 개인정보 없음 | `data` = `{model, devId, tel, order, cap, color, plan, planPrice, disc, halbu, gp, pp, devicePay, monthly, branch, ref, **site**, **delivery_method**}` JSON 문자열 | `{ok, no, at, site, delivery_method}` / 같은 조건 60초 내 재요청 시 `{ok, no, at, dup:true}` |
| `track` | 고객 주문 조회 | `no`, `phone`(뒤 4자리 — `MP…`만 필요, `HQ-…`는 생략) | `{ok, order:{…, site, delivery_method}}` |
| `ping` | 연결 확인 | – | `{ok, v, svc:"phonely-order", crm:1, qna:1, store:1, hq:1}` |

### `list` 주문 객체 필드
`no, at, atRaw, atMs, date, status, statusGroup, statusAt, name, phone, birth, tel, telCode, model, cap, color, order, plan, planPrice, disc, halbu, gp, pp, devicePay, monthly, receipt, branch, internet, ref, memo, cancelReason, openMemo, contactLog, updatedAt, kind, isStore, site, isHQ, delivery_method, row`

- `storeRegister` 로 들어온 건은 이름·연락처·생년월일이 빈 값입니다. 상태 변경(`update`)·목록·집계는 일반 주문과 동일하게 동작합니다.
- **site 구분**
  - `PHONELY`(기본, 뉴쇼핑몰) — `kind:"매장 등록"`, `isStore:true`, 접수번호 `MP…`, `branch`(상담지점) 필수, `receipt`(수령방법 21번)=`매장 등록`.
  - `HQ`(본사몰) — `kind:"온라인 신청"`, `isHQ:true`, 접수번호 **`HQ-…`**, `branch` 없이 `delivery_method`(`택배 수령` / `서울 지역 퀵 수령`) 필수, 21번 `수령방법`=배송 방법, 31번 `사이트`=`HQ`, 32번 `수령방법`=같은 배송 방법.
  - 기존 행처럼 31번이 비어 있으면 `PHONELY` 로 봅니다.

`summary` = `{total, today, month, amount, monthAmount, todayAmount, monthly, byStatus:{접수,개통중,개통완료,취소}, open, done, canceled}` — `amount`는 **취소 제외 할부원금 합계**입니다.

### `update` 파라미터
- `status` — `접수` / `개통중` / `개통완료` / `취소` (시트 값도 그대로 받습니다: `접수 완료` 등)
- `cancelReason` — 취소 사유. 상태가 취소가 아니면 자동으로 비웁니다. 취소인데 비어 있으면 `사유 미기재`.
- `openMemo` — 개통·배송 메모(서버 1000자)
- `log` — 연락 이력 **1건 추가**(서버 500자). `[12.16 10:24] 관리자: 내용` 형태로 시각이 붙습니다.
- `contactLog` — 연락 이력 **전체 교체**(8000자)
- `by` — 이력에 남길 작성자 이름(20자, 선택)

> 관리자 화면은 JSONP(GET)로 보내므로 주소 길이를 위해 **취소사유 100자 · 메모 240자 · 연락이력 1건 150자**로 제한해 전송합니다. 더 긴 내용은 POST로 직접 호출하거나 연락 이력에 나눠 남기세요.
- 상태가 바뀌면 연락 이력에 `상태: 접수 완료 → 개통 진행` 이 자동으로 남고, `상태변경`(4번 컬럼)·`최종수정`(29번) 시각이 갱신됩니다.

---

## 4. 상태값 매핑 (중요)

기존 고객 화면(`index.html`)은 시트의 6단계 상태를 그대로 읽습니다. 그래서 시트 값은 **기존 6단계를 유지**하고, 쇼핑몰 CRM은 4단계로 보여 주고 저장합니다.

| 쇼핑몰 CRM (4단계) | 시트에 저장되는 값 | 고객 조회 단계(`step`) |
|---|---|---|
| 접수 | `접수 완료` | 0 |
| 개통중 | `개통 진행` | 2 |
| 개통완료 | `개통 완료` | 3 |
| 취소 | `취소` | -1 (`cancel:true`) |

기존에 쌓인 `상담 중` → CRM에서는 **접수**, `발송 완료` → **개통완료** 로 묶여 보입니다. 해당 주문은 상태를 바꾸지 않고 저장하면 시트 값이 그대로 유지됩니다.

---

## 5. 시트 구조

**1~25번 컬럼은 기존과 완전히 동일**합니다(순서·형식·의미 변경 없음). 쇼핑몰 CRM용 5개 컬럼이 뒤에 추가됩니다.

| # | 컬럼 | # | 컬럼 | # | 컬럼 |
|---|---|---|---|---|---|
| 1 | 접수시각 | 10 | 용량 | 19 | 할부원금 |
| 2 | 주문번호 | 11 | 색상 | 20 | 월납부 |
| 3 | 상태 | 12 | 가입유형 | 21 | 수령방법 |
| 4 | 상태변경 | 13 | 요금제 | 22 | 상담지점 |
| 5 | 이름 | 14 | 월정액 | 23 | 인터넷 |
| 6 | 연락처 | 15 | 할인방식 | 24 | 유입 |
| 7 | 생년월일 | 16 | 공통지원금 | 25 | 메모 |
| 8 | 통신사 | 17 | 메카폰할인 | **26** | **취소사유** |
| 9 | 모델 | 18 | — | **27** | **개통·배송메모** |
|  |  |  |  | **28** | **연락이력** |
|  |  |  |  | **29** | **최종수정** |
|  |  |  |  | **30** | **구분** (`매장 등록` / `온라인 신청` / 빈칸=일반 주문) |
|  |  |  |  | **31** | **사이트** (`HQ` / `PHONELY`, 빈칸=PHONELY) |
|  |  |  |  | **32** | **수령방법** (본사몰 배송 방법 `택배 수령`/`서울 지역 퀵 수령`) |

- 26~32번은 `list`/`update`/`storeRegister` 가 처음 호출될 때 자동으로 만들고 헤더를 넣습니다. (기존 25컬럼·데이터는 건드리지 않음)
- 시트에서 **상태(3번)를 직접 바꿔도** 기존과 같이 4번(상태변경) 시각과 행 색이 자동 갱신됩니다(`onEdit`).

### 1:1문의 시트 (`1:1문의`)

주문과 **별도 탭**입니다. 첫 문의가 접수되거나 `crmInit` 을 실행할 때 만들어집니다.

| # | 컬럼 | # | 컬럼 |
|---|---|---|---|
| 1 | 접수시각 | 8 | 비밀(비밀/공개) |
| 2 | 문의번호(`Q`+날짜+”-“+4자리) | 9 | 답변 |
| 3 | 상태(`답변대기`/`답변중`/`답변완료`) | 10 | 답변시각 |
| 4 | 상태변경 | 11 | 답변자 |
| 5 | 이름 | 12 | 내부메모(고객에게 안 보임) |
| 6 | 연락처 | 13 | 최종수정 |
| 7 | 문의내용 | 14 | **사이트** (`HQ`/`PHONELY`) |

- 상태를 **답변완료**로 바꾸면 답변시각·답변자가 기록되고, 답변만 저장해도 자동으로 답변완료가 됩니다.
- 고객은 사이트 「내 문의」에서 **문의번호 + 연락처 뒤 4자리**로 답변을 확인합니다(`qnaTrack`). 내부메모는 내려주지 않습니다.
- 사이트의 문의 접수는 `localStorage` 가 아니라 이 시트로 들어갑니다.

---

## 6. 자체 점검 (`Tests.gs`)

편집기에서 아래 함수를 실행하고 **실행 로그**를 보세요.

- `crmSelfCheck()` — 속성 설정 여부, 시트 존재, 1~29번 헤더, 주문 건수, 상태 분포를 출력(읽기 전용)
- `crmListCheck()` — `list` 를 실제로 호출해 건수·요약을 출력(읽기 전용)
- `crmUpdateCheck('MP20261216-XXXX', '개통중')` — **인자로 준 주문만** 실제로 수정(쓰기). 테스트 주문으로만 실행하세요.
- `hqSelfCheck()` — 31~32번(사이트·수령방법) 헤더, 사이트별·수령방법별 건수 (읽기 전용)
- `hqListCheck()` — `list` 전체 = HQ + PHONELY 합계인지, 각 행의 `site`·`delivery_method` 확인 (읽기 전용)

---

## 7. 문제 해결

| 증상 | 원인 / 조치 |
|---|---|
| 화면에 `unknown action` | 이전 버전 코드가 배포되어 있음 → `Code.gs` 교체 후 **새 버전으로 재배포** |
| `no_key` | 스크립트 속성 `ADMIN_KEY` 미설정 |
| `auth` | 입력한 키가 속성 값과 다름 |
| `locked` | 1시간 내 틀린 키 40회. 최대 1시간 뒤 자동 해제. 올바른 키는 지금도 통과 |
| 연결 테스트는 되는데 목록이 안 나옴 | `SHEET_ID` 가 다른 시트를 가리키거나 시트 이름이 `주문` 이 아님 |
| 주문 접수는 되는데 CRM에 안 보임 | 다른 스크립트/다른 시트에 접수 중. `ping` 의 `v` 값이 `2026-12-16-crm1` 인지 확인 |
| 예상 매출이 0원 | `할부원금`(19번) 값이 비어 있는 주문. `index.html` 이 보내는 `devicePay` 기준 |
| 관리자 화면이 계속 목업 | `CRM_API_URL` 이 비었거나 [설정]에서 저장되지 않음(브라우저 localStorage) |

---

## 8. 참고

- **공개 위치 주의**: 이 저장소는 GitHub Pages 로 `phonely.co.kr` 에 게시되므로 `apps-script/Code.gs` 도 `https://phonely.co.kr/apps-script/Code.gs` 로 누구나 읽을 수 있습니다. 비밀값(관리자 키)은 코드가 아니라 **스크립트 속성**에만 있으니 코드가 보여도 키는 새지 않습니다. 관리자 키를 코드에 직접 넣는 방식(`var ADMIN_KEY = ''`)은 쓰지 마세요.
- **시트 시간대**: 시트 시간대가 UTC 면 `접수시각` 이 9시간 어긋나 보입니다. `crmInit` 이 `Asia/Seoul` 로 맞춰 주고, 시트에서 직접 바꾸려면 파일 → 설정 → 시간대에서 `(GMT+09:00) 서울` 을 고르세요.
- `admin.html` 은 서버 URL이 비어 있으면 **목업(예시) 데이터**로 동작합니다. 배포 전 화면 확인·시연용입니다.
- CSV 내려받기는 현재 화면에 걸러진 목록을 그대로 저장합니다(엑셀 호환 BOM 포함).
- 주문 접수 시 `CacheService` 로 같은 연락처·같은 모델의 중복 접수(3분)와 10분 내 6회 초과를 막는 기존 로직을 그대로 유지했습니다.
- 이름·모델 등 텍스트가 `=`, `+`, `-`, `@` 로 시작하면 시트 수식으로 해석되지 않도록 앞에 `'` 를 붙입니다(수식 삽입 방지).


---

## 9. 본사몰(`https://meccaphone.shop`) A안 연결 (2026-12-25, v `2026-12-25-hq1`)

- **접수**: 본사몰 `개통 신청하기` → `storeRegister` + `site:'HQ'` + `delivery_method`(`택배 수령`/`서울 지역 퀵 수령`) → 접수번호 `HQ-YYYYMMDD-XXXX`, 시트 30번 `구분`=`온라인 신청`, 31번 `사이트`=`HQ`, 32번 `수령방법`, 21번 `수령방법`=배송 방법. 개인정보 없음(이름·연락처·생년월일 빈 값).
- **조회**: 본사몰 「주문/개통 조회」는 `track` + `no`만으로 조회(연락처 불필요, 저장된 개인정보 없음). 응답에 `site`, `delivery_method`가 함께 옵니다.
- **1:1 문의**: 본사몰 Q&A → `qna` + `site:'HQ'` → `1:1문의` 시트 14번 `사이트`=`HQ`. `qnaList`에 `site` 필터, 응답 행에 `site`.
- **관리자 화면(`admin.html`)**: 상단 사이트 필터 `전체 / 본사몰(HQ) / 포넬리`, 주문·문의 행에 `HQ` 배지, 상세에 `사이트`·`배송방법` 표시. `list`/`qnaList`를 사이트 필터 없이 부르면 HQ 포함 전체가 내려오므로 기존 30분 감시도 그대로 HQ 접수를 잡습니다.
- **하위호환**: `site`를 보내지 않는 기존 `phonely.co.kr` 주문·매장 등록·문의는 100% 이전과 동일(응답에 `site:'PHONELY'` 등 필드만 추가).
- 배포 후 편집기에서 `hqSelfCheck()` → `crmSelfCheck()` → `hqListCheck()` 순으로 확인하세요. 공개 확인은 `/exec?action=ping` 의 `v`가 `2026-12-25-hq1`, `hq:1` 인지로 판단합니다.
