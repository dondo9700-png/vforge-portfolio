/* ============================================================
   MERCATI — data.js
   종목 · 공시 · 부동산 · 은행 · 기업 · 애널리스트 · 비서 · 랭킹
   ============================================================ */
(function (root) {
  'use strict';

  var SECTORS = [
    { id: 'semi', name: '반도체', color: '#E3C077' },
    { id: 'it', name: 'IT·플랫폼', color: '#8FA6C8' },
    { id: 'ent', name: '엔터·게임', color: '#C98FB0' },
    { id: 'bio', name: '바이오', color: '#7FB99A' },
    { id: 'def', name: '방산', color: '#B99C7A' },
    { id: 'bat', name: '2차전지', color: '#93B4D6' },
    { id: 'con', name: '건설', color: '#A9A28F' },
    { id: 'ret', name: '유통', color: '#D0A96B' },
    { id: 'ene', name: '에너지', color: '#9DB77F' }
  ];

  /* price = 시작가, ipo = 상장가(상장폐지 시 리셋 기준) */
  var STOCKS = [
    { id: 'HBE', ticker: 'HBE', name: '한빛전자', market: 'KOSPI', sector: 'semi', currency: 'KRW',
      price: 62400, ipo: 62400, cap: 9200000000000, vol: 1.15, desc: 'HBM 후공정·패키징 장비', yield: 1.1 },
    { id: 'CLS', ticker: 'CLS', name: '청람반도체', market: 'KOSPI', sector: 'semi', currency: 'KRW',
      price: 18750, ipo: 18750, cap: 1100000000000, vol: 1.7, desc: '8인치 파운드리·전력반도체', yield: 0.8 },
    { id: 'NRN', ticker: 'NRN', name: '누리넷', market: 'KOSPI', sector: 'it', currency: 'KRW',
      price: 34100, ipo: 34100, cap: 4800000000000, vol: 1.3, desc: '검색·커머스 광고 플랫폼', yield: 0.6 },
    { id: 'MNG', ticker: 'MNG', name: '달빛게임즈', market: 'KOSDAQ', sector: 'ent', currency: 'KRW',
      price: 7890, ipo: 7890, cap: 320000000000, vol: 2.1, desc: '모바일 RPG·서브컬처 퍼블리싱', yield: 0.4 },
    { id: 'SRP', ticker: 'SRP', name: '세라팜', market: 'KOSDAQ', sector: 'bio', currency: 'KRW',
      price: 26300, ipo: 26300, cap: 890000000000, vol: 2.4, desc: '항체 신약 임상 3상', yield: 0 },
    { id: 'HGB', ticker: 'HGB', name: '한결바이오', market: 'KOSDAQ', sector: 'bio', currency: 'KRW',
      price: 4120, ipo: 4120, cap: 21000000000, vol: 3.0, desc: '진단 키트·체외진단', yield: 0.5 },
    { id: 'STR', ticker: 'STR', name: '스타라이트', market: 'KOSPI', sector: 'ent', currency: 'KRW',
      price: 41700, ipo: 41700, cap: 1600000000000, vol: 2.0, desc: '아이돌 매니지만트·공연', yield: 0.7 },
    { id: 'IRN', ticker: 'IRN', name: '철옹성', market: 'KOSPI', sector: 'def', currency: 'KRW',
      price: 88900, ipo: 88900, cap: 2700000000000, vol: 1.2, desc: '장갑차·유도무기 체계', yield: 1.4 },
    { id: 'SKD', ticker: 'SKD', name: '하늘방산', market: 'KOSDAQ', sector: 'def', currency: 'KRW',
      price: 21450, ipo: 21450, cap: 610000000000, vol: 1.6, desc: '무인기·항공 전자', yield: 0.9 },
    { id: 'MAC', ticker: 'MAC', name: '모아셀', market: 'KOSPI', sector: 'bat', currency: 'KRW',
      price: 15600, ipo: 15600, cap: 1300000000000, vol: 1.9, desc: '원통형 배터리·ESS', yield: 0.3 },
    { id: 'DDB', ticker: 'DDB', name: '대들보건설', market: 'KOSDAQ', sector: 'con', currency: 'KRW',
      price: 3280, ipo: 3280, cap: 19000000000, vol: 1.8, desc: '지방 SOC·물류센터 시공', yield: 2.1 },
    { id: 'BRS', ticker: 'BRS', name: '바른상회', market: 'KOSDAQ', sector: 'ret', currency: 'KRW',
      price: 1940, ipo: 1940, cap: 34000000000, vol: 1.4, desc: '동네 슈퍼 프랜차이즈', yield: 2.4 },
    { id: 'NVDX', ticker: 'NVDX', name: 'NOVA DYNAMICS', market: 'NASDAQ', sector: 'def', currency: 'USD',
      price: 184.2, ipo: 184.2, cap: 9600000000, vol: 1.8, desc: '위성 발사체·궤도 서비스', yield: 0 },
    { id: 'ORBT', ticker: 'ORBT', name: 'ORBIT LABS', market: 'NASDAQ', sector: 'semi', currency: 'USD',
      price: 92.4, ipo: 92.4, cap: 4100000000, vol: 2.2, desc: '추론 전용 NPU', yield: 0 },
    { id: 'HLEN', ticker: 'HLEN', name: 'HELIOS ENERGY', market: 'NYSE', sector: 'ene', currency: 'USD',
      price: 46.1, ipo: 46.1, cap: 2300000000, vol: 1.5, desc: '차세대 원자로·전력망', yield: 1.9 },
    { id: 'KROS', ticker: 'KROS', name: 'KAIROS AI', market: 'NASDAQ', sector: 'it', currency: 'USD',
      price: 318.5, ipo: 318.5, cap: 12400000000, vol: 2.6, desc: '에이전트형 AI 플랫폼', yield: 0 }
  ];

  /* tone: good | bad — 비서 규칙과 신문 유망주 판단에 사용 */
  var NEWS = [
    { tag: '공시', target: 'stock', mag: 0.055, tone: 'good', title: '{name}, 자사주 3.2% 소각 결정',
      body: '{name}은(는) 주주가치 제고를 위해 보유 자사주 3.2%를 소각한다고 공시했다. 발행주식수 감소로 주당순이익이 개선될 전망이다.' },
    { tag: '실적', target: 'stock', mag: 0.07, tone: 'good', title: '{name} 분기 영업익 42% 증가… 컨센서스 상회',
      body: '{name}의 분기 영업이익이 시장 예상치를 웃돌았다. 주요 고객사향 출하가 늘면서 수익성이 개선됐다는 평가다.' },
    { tag: '수급', target: 'stock', mag: 0.034, tone: 'good', title: '외국인, {name} 8거래일 연속 순매수',
      body: '외국인 투자자가 {name}을(를) 8거래일 연속 순매수했다. 기관도 매수 우위를 보이며 수급이 개선되는 모습이다.' },
    { tag: 'M&A', target: 'stock', mag: 0.13, tone: 'good', title: '{name}, 글로벌 사모펀드 인수 검토설',
      body: '복수의 투자은행에 따르면 글로벌 사모펀드가 {name} 인수를 검토 중이다. 회사 측은 "확정된 바 없다"고 밝혔다.' },
    { tag: '리스크', target: 'stock', mag: -0.075, tone: 'bad', title: '{name}, 주요 고객사 발주 축소 통보',
      body: '{name}의 주요 고객사가 내년 물량을 30% 줄이겠다고 통보한 것으로 알려졌다. 단기 실적 눈높이 하향이 불가피하다는 분석이다.' },
    { tag: '공시', target: 'stock', mag: -0.09, tone: 'bad', title: '{name}, 300억 규모 유상증자 결정',
      body: '{name}이(가) 시설자금 마련을 위해 300억 원 규모의 제3자 배정 유상증자를 결정했다. 기존 주주 지분 희석 우려가 나온다.' },
    { tag: '실적', target: 'stock', mag: -0.064, tone: 'bad', title: '{name} 영업익 31% 감소… 재고 조정 장기화',
      body: '{name}의 분기 영업이익이 전년 대비 31% 줄었다. 재고 조정이 예상보다 길어지고 있다는 설명이다.' },
    { tag: '배당', target: 'stock', mag: 0.018, tone: 'good', dividend: true, title: '{name}, 주당 320원 배당 결정',
      body: '{name}이(가) 보통주 1주당 320원의 현금배당을 결정했다. 배당성향은 28% 수준이다.' },
    { tag: '공시', target: 'stock', mag: 0.06, tone: 'good', title: '{name}, 신공장 착공… 생산능력 2배 확대',
      body: '{name}이(가) 신규 생산기지를 착공했다. 완공 시 생산능력이 두 배로 늘어난다. 준공 목표는 내년 하반기다.' },
    { tag: '리스크', target: 'stock', mag: -0.052, tone: 'bad', title: '{name} 공장 안전점검 명령… 일부 라인 가동 중단',
      body: '노동 당국이 {name} 공장에 안전점검을 명령하면서 일부 라인이 가동을 멈췄다. 복구 시점은 아직 정해지지 않았다.' },
    { tag: '수급', target: 'stock', mag: 0.026, tone: 'good', title: '{name}, 공매도 잔고 3개월 최저',
      body: '{name}의 공매도 잔고가 3개월 만에 가장 낮은 수준으로 떨어졌다. 숏커버링이 이어지며 주가 하방이 단단해졌다는 분석이다.' },
    { tag: '공시', target: 'stock', mag: -0.044, tone: 'bad', title: '{name} 대표이사 사임… 경영 공백 우려',
      body: '{name} 대표이사가 개인 사유로 사임했다. 후임 인선 전까지 경영 공백이 불가피해 보인다.' },
    { tag: '실적', target: 'stock', mag: 0.058, tone: 'good', title: '{name}, 수주잔고 1.2조 돌파',
      body: '{name}의 수주잔고가 1조 2천억 원을 넘어섰다. 향후 3년치 일감을 확보했다는 평가다.' },
    { tag: '배당', target: 'stock', mag: 0.012, tone: 'good', dividend: true, title: '{name}, 중간배당 주당 150원',
      body: '{name}이(가) 중간배당으로 보통주 1주당 150원을 지급한다. 배당락일은 공시를 참고하라.' },
    { tag: 'M&A', target: 'stock', mag: 0.066, tone: 'good', title: '{name}, 경쟁사 지분 8% 인수',
      body: '{name}이(가) 경쟁사 지분 8%를 인수하며 사업 확장에 나섰다. 업계 재편 신호로 해석된다.' },
    { tag: '공시', target: 'stock', mag: 0.04, tone: 'good', title: '{name}, 500억 규모 자사주 매입 신탁',
      body: '{name}이(가) 500억 원 규모의 자사주 매입 신탁 계약을 체결했다. 주가 하방 지지 기대가 나온다.' },
    { tag: '속보', target: 'stock', mag: 0.095, tone: 'good', rare: true, title: '{name}, 상한가 직행… 거래량 폭발',
      body: '{name}이(가) 개장 후 상한가로 직행했다. 풍문성 매수세가 몰리며 거래량이 평소의 12배로 늘었다.' },
    { tag: '속보', target: 'stock', mag: -0.095, tone: 'bad', rare: true, title: '{name}, 악재성 공시에 급락',
      body: '{name}이(가) 장중 하한가까지 밀렸다. 회계 처리 관련 의혹이 커지며 매도 물량이 쏟아졌다.' },

    { tag: '업황', target: 'sector', mag: 0.03, tone: 'good', title: '{sector} 수출 6개월 연속 증가… 업황 회복 신호',
      body: '{sector} 업종 수출이 6개월 연속 늘었다. 주요국 재고가 정상화되며 업황이 회복 국면에 들어섰다는 분석이다.' },
    { tag: '정책', target: 'sector', mag: 0.026, tone: 'good', title: '{sector} 업종, 정부 지원책 기대에 동반 강세',
      body: '정부가 {sector} 산업 육성 대책을 예고하면서 관련 종목이 동반 강세를 보였다. 세제 지원과 연구개발 보조금이 거론된다.' },
    { tag: '업황', target: 'sector', mag: -0.028, tone: 'bad', title: '{sector} 원자재 가격 급등… 마진 압박',
      body: '{sector} 업종 원자재 가격이 급등하며 원가 부담이 커졌다. 4분기 마진이 눌릴 수 있다는 전망이 나온다.' },
    { tag: '수급', target: 'sector', mag: 0.022, tone: 'good', title: '외국인, {sector} 업종 집중 매수',
      body: '외국인 자금이 {sector} 업종으로 몰리고 있다. 최근 5거래일 순매수 상위 업종에 이름을 올렸다.' },
    { tag: '리스크', target: 'sector', mag: -0.032, tone: 'bad', title: '{sector} 규제 강화 법안 발의… 업계 술렁',
      body: '{sector} 업종을 겨냥한 규제 강화 법안이 발의됐다. 업계는 과도한 규제라며 반발하고 있다.' },
    { tag: '공시', target: 'sector', mag: 0.034, tone: 'good', title: '{sector} 신기술 국제 인증 획득',
      body: '국내 {sector} 기업이 개발한 신기술이 국제 인증을 받았다. 해외 수주 확대의 발판이 될 전망이다.' },
    { tag: '실적', target: 'sector', mag: -0.024, tone: 'bad', title: '{sector} 업종, 4분기 실적 눈높이 하향',
      body: '증권가가 {sector} 업종의 4분기 실적 전망치를 일제히 낮췄다. 수요 회복 지연이 원인으로 꼽힌다.' },
    { tag: '업황', target: 'sector', mag: -0.02, tone: 'bad', title: '{sector} 인력난 심화… 인건비 부담 확대',
      body: '{sector} 업종의 인력난이 심해지며 인건비 부담이 커지고 있다. 신규 채용 경쟁률이 역대 최고치다.' },

    { tag: '정책', target: 'market', mag: 0.011, tone: 'good', title: '한국은행, 기준금리 동결… "물가 둔화 흐름"',
      body: '한국은행 금융통화위원회가 기준금리를 동결했다. 물가 둔화 흐름을 확인하되 부동산 가계부채를 지켜보겠다는 입장이다.' },
    { tag: '속보', target: 'market', mag: -0.018, tone: 'bad', title: '환율 1,380원 돌파… 외국인 자금 이탈 우려',
      body: '원·달러 환율이 1,380원을 넘어섰다. 외국인 자금 이탈과 수입 물가 상승 우려가 겹쳤다.' },
    { tag: '정책', target: 'market', mag: 0.02, tone: 'good', title: '미 연준, 연내 금리 인하 시사',
      body: '미 연방준비제도가 연내 금리 인하 가능성을 시사했다. 위험자산 선호 심리가 살아나는 분위기다.' },
    { tag: '속보', target: 'market', mag: -0.022, tone: 'bad', title: '글로벌 증시 동반 조정… 위험자산 회피',
      body: '미국과 유럽 증시가 동반 하락하며 위험자산 회피 심리가 확산됐다. 국내 증시도 장 초반 약세다.' },
    { tag: '수급', target: 'market', mag: 0.016, tone: 'good', title: '외국인 순매수 8거래일… 코스피 3,000선 탈환',
      body: '외국인 순매수가 8거래일째 이어지며 코스피가 3,000선을 회복했다. 반도체와 자동차가 지수 상승을 이끌었다.' },
    { tag: '리스크', target: 'market', mag: -0.014, tone: 'bad', title: '중동 정세 긴장 고조… 유가 급등',
      body: '중동 정세가 다시 긴장되며 국제 유가가 급등했다. 운송·화학 업종의 원가 부담이 커질 전망이다.' },
    { tag: '속보', target: 'market', mag: -0.05, tone: 'bad', rare: true, title: '서킷브레이커 발동… 매도 사이드카까지',
      body: '코스피가 장중 8% 넘게 급락하며 서킷브레이커가 발동됐다. 프로그램 매도가 쏟아지며 투자 심리가 얼어붙었다.' }
  ];

  /* studyNeed = 매입 전에 필요한 학습 횟수 (1회 = AP 1 + 게임 2시간) */
  var PROPERTIES = [
    { id: 'p1', name: '죽도시장 상가', region: '포항', type: '상가', price: 8400000, dailyRent: 92000,
      studyNeed: 1, desc: '유동인구 많은 전통시장 1층. 공실 없이 돌아가는 소형 상가.' },
    { id: 'p2', name: '인동 오피스텔', region: '구미', type: '주거', price: 23000000, dailyRent: 240000,
      studyNeed: 2, desc: '산단 배후 원룸형 오피스텔. 월세 회전이 빠르다.' },
    { id: 'p3', name: '동구 물류창고', region: '대구', type: '물류', price: 58000000, dailyRent: 640000,
      studyNeed: 3, desc: '고속도로 IC 5분 거리. 계약 단위가 크고 임대 수익이 안정적.' },
    { id: 'p4', name: '구룡포 논 1,200평', region: '포항', type: '토지', price: 96000000, dailyRent: 480000,
      studyNeed: 2, desc: '농지 임대. 수익률은 낮지만 시세 상승 기대가 있다.' },
    { id: 'p5', name: '해운대 근생건물', region: '부산', type: '상가', price: 210000000, dailyRent: 2150000,
      studyNeed: 3, desc: '관광지 상권 3층 건물. 카페와 식당이 들어와 있다.' },
    { id: 'p6', name: '애월 리조트 지분', region: '제주', type: '리조트', price: 640000000, dailyRent: 6900000,
      studyNeed: 4, desc: '바다 전망 객실 28개. 성수기 수익이 집중되는 구조.' },
    { id: 'p7', name: '성수동 빌딩', region: '서울', type: '빌딩', price: 1850000000, dailyRent: 18400000,
      studyNeed: 5, desc: '성수동 중심 6층 빌딩. 임대료가 매년 갱신된다.' }
  ];

  var DEPOSITS = [
    { id: 'parking', name: '파킹통장', rate: 0.014, days: 0, min: 100000,
      desc: '언제든 자유롭게 입출금. 하루 1.4% 이율.' },
    { id: 'fixed3', name: '정기예금 3일', rate: 0.029, days: 3, min: 1000000,
      desc: '3게임일 묶어두면 하루 2.9%. 중도해지 시 이자의 30%만 지급.' },
    { id: 'fixed7', name: '정기예금 7일', rate: 0.036, days: 7, min: 3000000,
      desc: '7게임일 장기 상품. 하루 3.6%로 가장 높은 이율.' },
    { id: 'save5', name: '정기적금 5일', rate: 0.033, days: 5, min: 300000, daily: true,
      desc: '가입할 때 정한 금액을 매 게임일 자동 납입합니다. 5일 뒤 원리금을 찾으세요.' }
  ];

  var COMPANIES = [
    { stage: 0, name: '무소속', cost: 0, daily: 0, credit: 0, level: 0,
      desc: '아직 사업자가 아닙니다. 개인사업을 열면 매일 순이익이 들어옵니다.' },
    { stage: 1, name: '개인사업', cost: 800000, daily: 95000, credit: 0, level: 5,
      desc: '1인 외주 스튜디오. 문서·자동화 외주로 매일 매출이 발생합니다.' },
    { stage: 2, name: '법인', cost: 12000000, daily: 780000, credit: 55, level: 6,
      desc: '직원을 둔 법인 전환. 세금과 인건비를 제하고도 남는 구조입니다.' },
    { stage: 3, name: '상장사', cost: 80000000, daily: 5600000, credit: 70, level: 8,
      desc: '증시에 이름을 올린 상장사. 시가총액과 배당이 자산으로 잡힙니다.' }
  ];

  /* 애널리스트 4티어: AP로 위험을 산다 */
  var ANALYSTS = [
    { id: 'research', name: '리서치 봇', role: '안전', ap: 0, fee: 0.01, minLv: 1,
      range: [-0.06, 0.10], mean: 0.024, crit: 0, critMult: 1.5, minStake: 100000,
      desc: '공시와 재무제표만 읽습니다. 수익은 작지만 손실도 작습니다.',
      quote: '데이터가 말하는 것만 말합니다.' },
    { id: 'quant', name: '퀀트 김대리', role: '균형', ap: 1, fee: 0.02, minLv: 5,
      range: [-0.18, 0.26], mean: 0.055, crit: 0.05, critMult: 1.6, minStake: 200000,
      desc: '모델 12개를 돌려 상승 확률이 높은 종목만 남깁니다.',
      quote: '확률이 55%면 충분합니다.' },
    { id: 'syndicate', name: '작전세력', role: '공격', ap: 5, fee: 0.06, minLv: 9,
      range: [-0.40, 0.90], mean: 0.12, crit: 0.07, critMult: 1.8, minStake: 300000,
      desc: '세력의 물량을 따라갑니다. 크게 벌거나 크게 잃습니다.',
      quote: '오늘은 이 종목, 내일은 저 종목.' },
    { id: 'midas', name: '마이다스', role: '도박', ap: 20, fee: 0.10, minLv: 14,
      range: [-0.05, 2.00], mean: 0.30, crit: 0.04, critMult: 2.0, minStake: 1000000,
      desc: '하루 AP를 전부 겁니다. 맞으면 세 배, 틀리면 거의 전액 손실.',
      quote: '손절은 짧게, 욕심은 길게.' }
  ];

  /* AI 비서(PB) — 자동매매 규칙 */
  var PB_TRIGGERS = [
    { id: 'good', label: '호재 공시가 뜨면', side: 'buy', desc: '공시 성격이 호재인 종목을 다음 틱에 삽니다.' },
    { id: 'bad', label: '악재 공시가 뜨면', side: 'sell', desc: '악재가 난 종목의 보유분을 정리합니다.' },
    { id: 'dip', label: '보유 종목이 -8% 빠지면', side: 'buy', desc: '평단 대비 크게 빠진 종목을 추가 매수합니다.' },
    { id: 'daily', label: '매 게임일 아침에', side: 'buy', desc: '정해진 비중만큼 매일 분할 매수합니다.' }
  ];

  var PB_STATS = [
    { id: 'grit', name: '모험심' },
    { id: 'resilience', name: '회복력' },
    { id: 'decision', name: '결단력' },
    { id: 'agility', name: '순발력' },
    { id: 'luck', name: '운' }
  ];

  var PB_NAMES = ['세라', '도윤', '하람', '이든', '노아', '시온', '유진', '가온'];

  var ACCOUNTS = [
    { name: '차트의신', assets: 1840000000 },
    { name: '월급루팡', assets: 962000000 },
    { name: '포항큰손', assets: 711000000 },
    { name: '배당충', assets: 524000000 },
    { name: '눈물의손절', assets: 318000000 },
    { name: '한강뷰', assets: 264000000 },
    { name: '무한매수', assets: 197000000 },
    { name: 'ETF만함', assets: 154000000 },
    { name: '장기투자자', assets: 121000000 },
    { name: '새벽반', assets: 88400000 },
    { name: '분할매수', assets: 61200000 },
    { name: '현금부자', assets: 43900000 },
    { name: '조용한부자', assets: 32700000 },
    { name: '월배당', assets: 24600000 },
    { name: '손절은없다', assets: 18900000 },
    { name: '포지션제로', assets: 14200000 },
    { name: '개미탈출', assets: 9800000 },
    { name: '빚투왕', assets: 7400000 },
    { name: '퇴사준비생', assets: 5200000 },
    { name: '전업투자자', assets: 3100000 }
  ];

  var ACHIEVEMENTS = [
    { id: 'first_trade', name: '첫 체결', desc: '주식을 처음으로 매수했습니다.' },
    { id: 'first_profit', name: '첫 실현 수익', desc: '매도로 수익을 확정했습니다.' },
    { id: 'double', name: '자산 2배', desc: '순자산이 2,000만 원을 넘었습니다.' },
    { id: 'first_dividend', name: '첫 배당', desc: '배당금을 수령했습니다.' },
    { id: 'first_deposit', name: '첫 예금', desc: '은행에 돈을 맡겼습니다.' },
    { id: 'first_property', name: '첫 부동산', desc: '부동산을 매입했습니다.' },
    { id: 'study_master', name: '공부하는 건물주', desc: '부동산 학습을 5회 마쳤습니다.' },
    { id: 'first_company', name: '사업자 등록', desc: '개인사업을 시작했습니다.' },
    { id: 'listed', name: '상장', desc: '내 회사를 상장사로 키웠습니다.' },
    { id: 'analyst3', name: '삼연승', desc: '애널리스트 예측을 3회 적중했습니다.' },
    { id: 'midas_win', name: '마이다스의 손', desc: '마이다스에게 맡겨 2배 이상 벌었습니다.' },
    { id: 'pb_hire', name: '자동화의 시작', desc: 'AI 비서를 고용했습니다.' },
    { id: 'pb_profit', name: '일하는 비서', desc: '비서가 하루에 100만 원을 벌었습니다.' },
    { id: 'delist_witness', name: '상장폐지 목격', desc: '종목이 상장폐지되는 것을 지켜봤습니다.' },
    { id: 'officer', name: '임원 등재', desc: '한 종목의 임원 명단에 올랐습니다.' },
    { id: 'majority', name: '대주주', desc: '한 종목의 지분 1%를 넘겼습니다.' },
    { id: 'board_post', name: '광장 데뷔', desc: '커뮤니티에 첫 글을 남겼습니다.' }
  ];

  var TIPS = [
    '공시가 뜬 뒤 3게임시간이 승부처입니다. 신문 지면의 유망주를 먼저 보세요.',
    '상한가·하한가 제한은 ±30%. 뉴스 하나에 하루 등락이 갈립니다.',
    'Lv.5까지는 매매에 AP가 들지 않습니다. 지금 많이 사고팔아 두세요.',
    '비서에게 규칙 하나만 맡겨도 하루가 달라집니다. 비서는 슬롯 1칸을 씁니다.',
    '부동산은 공부해야 살 수 있습니다. 학습은 AP 1, 게임 2시간.',
    '급락이 30번 쌓이면 상장폐지됩니다. 보유 주식은 그대로 사라집니다.',
    '대출은 4게임일 뒤 만기, 하루 늦으면 예고가 먼저 옵니다.',
    '지분 0.2%를 넘기면 임원 명단에 오르고 배당이 두 배가 됩니다.',
    '데일리 지면은 이미지로 저장해 SNS에 올릴 수 있습니다.'
  ];

  root.DATA = {
    SECTORS: SECTORS, STOCKS: STOCKS, NEWS: NEWS, PROPERTIES: PROPERTIES,
    DEPOSITS: DEPOSITS, COMPANIES: COMPANIES, ACCOUNTS: ACCOUNTS,
    ACHIEVEMENTS: ACHIEVEMENTS, TIPS: TIPS,
    ANALYSTS: ANALYSTS, PB_TRIGGERS: PB_TRIGGERS, PB_STATS: PB_STATS, PB_NAMES: PB_NAMES,
    sectorName: function (id) {
      for (var i = 0; i < SECTORS.length; i++) if (SECTORS[i].id === id) return SECTORS[i].name;
      return id;
    },
    sectorColor: function (id) {
      for (var i = 0; i < SECTORS.length; i++) if (SECTORS[i].id === id) return SECTORS[i].color;
      return '#8C939F';
    },
    stock: function (id) {
      for (var i = 0; i < STOCKS.length; i++) if (STOCKS[i].id === id) return STOCKS[i];
      return null;
    },
    property: function (id) {
      for (var i = 0; i < PROPERTIES.length; i++) if (PROPERTIES[i].id === id) return PROPERTIES[i];
      return null;
    },
    deposit: function (id) {
      for (var i = 0; i < DEPOSITS.length; i++) if (DEPOSITS[i].id === id) return DEPOSITS[i];
      return null;
    },
    analyst: function (id) {
      for (var i = 0; i < ANALYSTS.length; i++) if (ANALYSTS[i].id === id) return ANALYSTS[i];
      return null;
    },
    pbTrigger: function (id) {
      for (var i = 0; i < PB_TRIGGERS.length; i++) if (PB_TRIGGERS[i].id === id) return PB_TRIGGERS[i];
      return null;
    }
  };
})(window);
