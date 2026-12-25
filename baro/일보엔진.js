// 바로견적 작업일보 계산 — 화면(일보.js)과 시험(일보엔진_test.js)이 같이 쓴다. 바깥 연결 없음.
// 금액은 모두 원 단위 정수. 줄 금액(인원×일당)은 원 미만 버림. 공종 목록은 견적 엔진(엔진.js) 것을 그대로 쓴다.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./엔진.js'));
  else root.일보엔진 = factory(root.견적엔진);
})(typeof self !== 'undefined' ? self : this, function (견적엔진) {
  'use strict';

  const 공종목록 = 견적엔진.공종목록;
  const 종류 = '바로견적.일보';
  const 날씨목록 = ['맑음', '구름', '흐림', '비', '눈', '바람'];
  const 줄칸 = ['이름', '공종', '인원', '일당'];

  function 숫자(v) {
    if (v === null || v === undefined || v === '') return 0;
    const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : NaN;
  }
  function 빈값(v) { return v === null || v === undefined || String(v).trim() === ''; }

  // 인원은 반 공수(0.5)도 있으니 소수 셋째 자리까지 받는다. 부동소수 오차 없이 곱한다.
  function 줄금액(줄) {
    const 인원 = 숫자(줄.인원), 일당 = 숫자(줄.일당);
    if (!Number.isFinite(인원) || !Number.isFinite(일당)) return 0;
    return Math.floor((Math.round(인원 * 1000) * 일당) / 1000);
  }

  // 네 칸이 다 빈 줄은 없는 줄로 본다
  function 쓴줄들(일보) { return ((일보 && 일보.출역) || []).filter(z => 줄칸.some(k => !빈값(z[k]))); }

  function 하루인건비(일보) { return 쓴줄들(일보).reduce((s, z) => s + 줄금액(z), 0); }
  function 하루인원(일보) { return 쓴줄들(일보).reduce((s, z) => s + Math.round(숫자(z.인원) * 1000), 0) / 1000; }

  // 인쇄 전 검사. 「막음」은 인쇄하지 않는다, 「알림」은 보여만 준다.
  function 검사(일보) {
    const 문제 = [];
    if (!일보 || !/^\d{4}-\d{2}-\d{2}$/.test(String(일보.날짜 || ''))) 문제.push({ 급: '막음', 말: '날짜가 비었습니다.' });
    const 줄들 = 쓴줄들(일보);
    줄들.forEach((z, i) => {
      const 번 = `출역 ${i + 1}번 줄`;
      const 인원 = 숫자(z.인원), 일당 = 숫자(z.일당);
      if (Number.isNaN(인원)) 문제.push({ 급: '막음', 말: `${번}: 인원이 숫자가 아닙니다.` });
      else if (인원 < 0) 문제.push({ 급: '막음', 말: `${번}: 인원이 0보다 작습니다.` });
      else if (인원 === 0) 문제.push({ 급: '막음', 말: `${번}: 인원이 0입니다.` });
      if (빈값(z.일당)) 문제.push({ 급: '막음', 말: `${번}: 일당이 비었습니다.` });
      else if (Number.isNaN(일당)) 문제.push({ 급: '막음', 말: `${번}: 일당이 숫자가 아닙니다.` });
      else if (일당 < 0) 문제.push({ 급: '막음', 말: `${번}: 일당이 0보다 작습니다.` });
      if (빈값(z.이름)) 문제.push({ 급: '알림', 말: `${번}: 이름이나 직종이 비었습니다. 월 집계에서 「이름 없음」으로 묶입니다.` });
      if (빈값(z.공종)) 문제.push({ 급: '알림', 말: `${번}: 공종이 비었습니다. 월 집계에서 「기타」로 묶입니다.` });
    });
    if (일보 && 빈값(일보.작업내용)) 문제.push({ 급: '알림', 말: '작업 내용이 비었습니다.' });
    if (!줄들.length) 문제.push({ 급: '알림', 말: '출역 인원이 없습니다. 쉬는 날이면 그대로 두셔도 됩니다.' });
    return 문제;
  }

  function 열쇠(현장id, 날짜) { return `${현장id}|${날짜}`; }

  // 일보들: { '현장id|YYYY-MM-DD': 일보 } — 한 현장의 일보를 날짜순으로
  function 현장일보들(일보들, 현장id, 처음, 끝) {
    return Object.values(일보들 || {})
      .filter(b => b && b.현장id === 현장id && (!처음 || b.날짜 >= 처음) && (!끝 || b.날짜 <= 끝))
      .sort((a, b) => (a.날짜 < b.날짜 ? -1 : a.날짜 > b.날짜 ? 1 : 0));
  }

  // 현장 누계: 끝 날짜(포함)까지
  function 현장누계(일보들, 현장id, 끝) {
    const 목록 = 현장일보들(일보들, 현장id, '', 끝);
    let 인건비 = 0, 인원천 = 0, 출역일수 = 0;
    목록.forEach(b => { const n = 쓴줄들(b).length; if (n) 출역일수++; 인건비 += 하루인건비(b); 인원천 += Math.round(하루인원(b) * 1000); });
    return { 일보수: 목록.length, 출역일수, 인원: 인원천 / 1000, 인건비 };
  }

  // 월 집계(월 = 'YYYY-MM'): 공종별·사람별 인원과 인건비
  function 월집계(일보들, 현장id, 월) {
    const 목록 = 현장일보들(일보들, 현장id).filter(b => String(b.날짜).slice(0, 7) === 월);
    const 공종 = {}, 사람 = {};
    let 인건비 = 0, 인원천 = 0;
    목록.forEach(b => {
      쓴줄들(b).forEach(z => {
        const 돈 = 줄금액(z), 사람천 = Math.round(숫자(z.인원) * 1000);
        if (!Number.isFinite(사람천)) return;
        const g = 빈값(z.공종) ? '기타' : String(z.공종).trim();
        const p = 빈값(z.이름) ? '이름 없음' : String(z.이름).trim();
        if (!공종[g]) 공종[g] = { 공종: g, 인원천: 0, 인건비: 0 };
        공종[g].인원천 += 사람천; 공종[g].인건비 += 돈;
        if (!사람[p]) 사람[p] = { 이름: p, 인원천: 0, 인건비: 0, 날들: {} };
        사람[p].인원천 += 사람천; 사람[p].인건비 += 돈; 사람[p].날들[b.날짜] = true;
        인건비 += 돈; 인원천 += 사람천;
      });
    });
    const 순서 = g => { const i = 공종목록.indexOf(g); return i < 0 ? 999 : i; };
    return {
      월, 일보수: 목록.length, 인원: 인원천 / 1000, 인건비,
      공종별: Object.values(공종).sort((a, b) => 순서(a.공종) - 순서(b.공종)).map(g => ({ 공종: g.공종, 인원: g.인원천 / 1000, 인건비: g.인건비 })),
      사람별: Object.values(사람).sort((a, b) => b.인건비 - a.인건비 || (a.이름 < b.이름 ? -1 : 1))
        .map(p => ({ 이름: p.이름, 인원: p.인원천 / 1000, 일수: Object.keys(p.날들).length, 인건비: p.인건비 }))
    };
  }

  function csv칸(v) {
    const s = String(v === undefined || v === null ? '' : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  // 한 현장 한 달 출역부. 엑셀이 한글을 깨지 않게 BOM을 붙인다.
  function CSV(일보들, 현장, 월) {
    const 줄 = [['날짜', '현장', '날씨', '이름·직종', '공종', '인원', '일당', '금액', '작업 내용', '자재 반입', '특이사항']];
    현장일보들(일보들, 현장.id).filter(b => String(b.날짜).slice(0, 7) === 월).forEach(b => {
      const 칸 = [b.작업내용 || '', b.자재 || '', b.특이사항 || ''];
      const zs = 쓴줄들(b);
      if (!zs.length) 줄.push([b.날짜, 현장.현장명, b.날씨 || '', '', '', '', '', 0, ...칸]);
      zs.forEach((z, i) => 줄.push([b.날짜, 현장.현장명, b.날씨 || '', z.이름 || '', z.공종 || '', 숫자(z.인원), 숫자(z.일당), 줄금액(z), ...(i === 0 ? 칸 : ['', '', ''])]));
    });
    const a = 월집계(일보들, 현장.id, 월);
    줄.push(['합계', '', '', '', '', a.인원, '', a.인건비, '', '', '']);
    줄.push([]);
    줄.push(['공종별', '', '', '', '공종', '인원', '', '금액']);
    a.공종별.forEach(g => 줄.push(['', '', '', '', g.공종, g.인원, '', g.인건비]));
    줄.push([]);
    줄.push(['사람별', '', '', '이름·직종', '출역일수', '인원', '', '금액']);
    a.사람별.forEach(p => 줄.push(['', '', '', p.이름, p.일수, p.인원, '', p.인건비]));
    return '\uFEFF' + 줄.map(x => x.map(csv칸).join(',')).join('\r\n');
  }

  function 백업만들기(현장들, 일보들) { return { 종류, 판: 1, 현장들: 현장들 || [], 일보들: 일보들 || {} }; }

  // 불러오기는 합친다. 이 컴퓨터에 있던 것은 지우지 않고, 같은 현장·같은 날은 파일 쪽으로 바꾼다.
  function 백업합치기(현장들, 일보들, d) {
    if (!d || d.종류 !== 종류 || !Array.isArray(d.현장들) || typeof d.일보들 !== 'object' || d.일보들 === null) throw new Error('바로견적 작업일보 백업 파일이 아닙니다.');
    const 새현장 = (현장들 || []).map(h => ({ ...h }));
    d.현장들.forEach(h => {
      if (!h || 빈값(h.id)) return;
      const i = 새현장.findIndex(x => x.id === h.id);
      if (i < 0) 새현장.push({ id: String(h.id), 현장명: String(h.현장명 || ''), 시작일: String(h.시작일 || '') });
      else 새현장[i] = { ...새현장[i], 현장명: String(h.현장명 || 새현장[i].현장명), 시작일: String(h.시작일 || 새현장[i].시작일 || '') };
    });
    const 새일보 = { ...(일보들 || {}) };
    let 바뀐수 = 0;
    Object.values(d.일보들).forEach(b => {
      if (!b || 빈값(b.현장id) || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.날짜 || ''))) return;
      새일보[열쇠(b.현장id, b.날짜)] = { ...b, 출역: Array.isArray(b.출역) ? b.출역 : [] };
      바뀐수++;
    });
    return { 현장들: 새현장, 일보들: 새일보, 바뀐수 };
  }

  function 원(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function 인원글(n) { return (Math.round(n * 1000) / 1000).toLocaleString('ko-KR', { maximumFractionDigits: 3 }); }

  return { 공종목록, 날씨목록, 종류, 숫자, 줄금액, 쓴줄들, 하루인건비, 하루인원, 검사, 열쇠, 현장일보들, 현장누계, 월집계, CSV, 백업만들기, 백업합치기, 원, 인원글 };
});
