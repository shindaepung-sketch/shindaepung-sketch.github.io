// 바로견적 작업일보 화면. 계산은 전부 일보엔진.js가 한다. 저장은 이 브라우저(localStorage)에만.
(function () {
  'use strict';
  const B = window.일보엔진;
  const $ = id => document.getElementById(id);
  const 열쇠 = { 현장: '바로견적.일보.현장', 일보: '바로견적.일보.기록', 지금: '바로견적.일보.지금', 업체: '한장견적.업체' };
  const 줄칸 = ['이름', '공종', '인원', '일당'];
  const 글칸 = ['날씨', '작업내용', '자재', '특이사항'];

  function 읽기(k, 기본) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? 기본 : v; } catch (e) { return 기본; } }
  function 쓰기(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 공간이 막힌 브라우저 */ } }

  function 오늘() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  function 요일(날짜) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(날짜 || ''); return m ? '일월화수목금토'[new Date(+m[1], +m[2] - 1, +m[3]).getDay()] : ''; }
  function 빈줄() { return { 이름: '', 공종: '', 인원: '', 일당: '' }; }
  function 새id() { return 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function 만들기(태그, 속성, 글) {
    const el = document.createElement(태그);
    Object.entries(속성 || {}).forEach(([k, v]) => { if (k === '클래스') el.className = v; else el.setAttribute(k, v); });
    if (글 !== undefined) el.textContent = 글;
    return el;
  }

  let 현장들 = 읽기(열쇠.현장, []);
  let 일보들 = 읽기(열쇠.일보, {});
  const 지금 = 읽기(열쇠.지금, {});
  let 현장id = 현장들.some(h => h.id === 지금.현장id) ? 지금.현장id : (현장들[0] && 현장들[0].id) || '';
  let 일보 = null;

  function 현장() { return 현장들.find(h => h.id === 현장id) || null; }

  function 일보열기() {
    const 날짜 = $('날짜').value;
    const 있던 = 일보들[B.열쇠(현장id, 날짜)];
    일보 = 있던 ? JSON.parse(JSON.stringify(있던)) : { 현장id, 날짜, 날씨: '', 작업내용: '', 자재: '', 특이사항: '', 출역: [] };
    일보.현장id = 현장id; 일보.날짜 = 날짜;
    if (!Array.isArray(일보.출역)) 일보.출역 = [];
    일보.출역 = 일보.출역.map(z => { const n = { ...빈줄(), ...z }; 줄칸.forEach(k => { n[k] = n[k] === undefined || n[k] === null ? '' : String(n[k]); }); return n; });
    if (!일보.출역.length) 일보.출역.push(빈줄());
    글칸.forEach(k => { $(k).value = 일보[k] || ''; });
    쓰기(열쇠.지금, { 현장id, 날짜 });
    줄그리기(); 갱신(false);
  }

  // 적은 것이 하나라도 있으면 저장한다. 다 빈 날은 기록을 만들지 않는다.
  function 저장() {
    if (!현장id || !일보 || !일보.날짜) return;
    const k = B.열쇠(현장id, 일보.날짜);
    const 쓴것 = 글칸.some(x => String(일보[x] || '').trim() !== '') || B.쓴줄들(일보).length > 0;
    if (쓴것) 일보들[k] = { ...일보, 출역: B.쓴줄들(일보) };
    else delete 일보들[k]; // 손으로 다 비운 날만 해당한다
    쓰기(열쇠.일보, 일보들);
  }

  function 현장목록그리기() {
    const s = $('현장고르기'); s.textContent = '';
    현장들.forEach(h => { const o = 만들기('option', { value: h.id }, h.시작일 ? `${h.현장명} (${h.시작일} 시작)` : h.현장명); if (h.id === 현장id) o.selected = true; s.appendChild(o); });
    const 있음 = 현장들.length > 0;
    $('현장없음').hidden = 있음; $('일보판').hidden = !있음; s.disabled = !있음; $('날짜').disabled = !있음;
  }

  function 줄그리기() {
    const tb = document.querySelector('#출역 tbody'); tb.textContent = '';
    일보.출역.forEach((z, i) => {
      const tr = 만들기('tr');
      줄칸.forEach(k => {
        const td = 만들기('td'); let el;
        if (k === '공종') {
          el = 만들기('select', { 'aria-label': `출역 ${i + 1}번 줄 공종` });
          el.appendChild(만들기('option', { value: '' }, '고르기'));
          B.공종목록.forEach(g => { const o = 만들기('option', { value: g }, g); if (g === z.공종) o.selected = true; el.appendChild(o); });
        } else {
          const 숫자칸 = k !== '이름';
          el = 만들기('input', { 'aria-label': `출역 ${i + 1}번 줄 ${k === '이름' ? '이름 또는 직종' : k}`, inputmode: 숫자칸 ? 'decimal' : 'text' });
          if (숫자칸) el.className = '숫자';
          td.className = k === '이름' ? '이름칸' : k === '일당' ? '일당칸' : '짧은칸';
          el.value = z[k];
        }
        const 받기 = () => { z[k] = el.value; 갱신(); };
        el.addEventListener('input', 받기); el.addEventListener('change', 받기);
        td.appendChild(el); tr.appendChild(td);
      });
      tr.appendChild(만들기('td', { 클래스: '숫자', 'data-금액': i }));
      const 지움 = 만들기('td');
      const b = 만들기('button', { type: 'button', 클래스: '작게', 'aria-label': `출역 ${i + 1}번 줄 지우기` }, '지우기');
      b.addEventListener('click', () => { 일보.출역.splice(i, 1); if (!일보.출역.length) 일보.출역.push(빈줄()); 줄그리기(); 갱신(); });
      지움.appendChild(b); tr.appendChild(지움);
      tb.appendChild(tr);
    });
  }

  function 표줄(tb, 값들, 숫자들, 굵게) {
    const tr = 만들기('tr', 굵게 ? { 클래스: '굵게' } : {});
    값들.forEach((v, j) => tr.appendChild(만들기('td', 숫자들.includes(j) ? { 클래스: '숫자' } : {}, String(v))));
    tb.appendChild(tr);
  }

  function 월그리기() {
    const 월 = $('월').value;
    const a = B.월집계(일보들, 현장id, 월);
    const g = $('공종별'), p = $('사람별'); g.textContent = ''; p.textContent = '';
    if (!a.공종별.length) { 표줄(g, ['이 달 출역 기록이 없습니다.', '', ''], []); return; }
    a.공종별.forEach(x => 표줄(g, [x.공종, B.인원글(x.인원), B.원(x.인건비)], [1, 2]));
    표줄(g, ['합계', B.인원글(a.인원), B.원(a.인건비)], [1, 2], true);
    a.사람별.forEach(x => 표줄(p, [x.이름, `${x.일수}일`, B.인원글(x.인원), B.원(x.인건비)], [1, 2, 3]));
  }

  function 갱신(저장함 = true) {
    if (!일보) return;
    글칸.forEach(k => { 일보[k] = $(k).value; });
    if (저장함) 저장();
    일보.출역.forEach((z, i) => { const 칸 = document.querySelector(`[data-금액="${i}"]`); if (칸) 칸.textContent = B.원(B.줄금액(z)); });
    const 문제 = B.검사(일보);
    const ul = $('문제'); ul.textContent = '';
    if (!문제.length) ul.appendChild(만들기('li', { 클래스: '좋음' }, '문제가 없습니다. 작업일보를 인쇄할 수 있습니다.'));
    문제.forEach(p => ul.appendChild(만들기('li', { 클래스: p.급 }, (p.급 === '막음' ? '고쳐야 인쇄 — ' : '알림 — ') + p.말)));
    const 누 = B.현장누계(일보들, 현장id, 일보.날짜);
    const 표 = $('합계'); 표.textContent = '';
    표줄(표, ['이날 인원', B.인원글(B.하루인원(일보))], [1]);
    표줄(표, ['이날 인건비', B.원(B.하루인건비(일보))], [1], true);
    표줄(표, ['현장 누계 출역일', `${누.출역일수}일`], [1]);
    표줄(표, ['현장 누계 인원', B.인원글(누.인원)], [1]);
    표줄(표, ['현장 누계 인건비(이날까지)', B.원(누.인건비)], [1], true);
    $('인쇄').disabled = 문제.some(p => p.급 === '막음');
    월그리기();
  }

  function 인쇄본만들기() {
    const 판 = $('인쇄본'); 판.textContent = '';
    if (!일보) return;
    const 막음 = B.검사(일보).filter(p => p.급 === '막음');
    if (막음.length) { 판.appendChild(만들기('h1', {}, '인쇄하지 않았습니다')); 막음.forEach(p => 판.appendChild(만들기('p', {}, p.말))); return; }
    const h = 현장() || {}, 업 = 읽기(열쇠.업체, {}), 누 = B.현장누계(일보들, 현장id, 일보.날짜);
    판.appendChild(만들기('h1', {}, '작 업 일 보'));
    const 머리 = 만들기('table');
    [['현장명', h.현장명], ['날짜', 일보.날짜 ? `${일보.날짜} (${요일(일보.날짜)})` : ''], ['날씨', 일보.날씨], ['착공일', h.시작일], ['업체', 업.상호]]
      .forEach(([k, v]) => { const tr = 만들기('tr'); tr.appendChild(만들기('th', {}, k)); tr.appendChild(만들기('td', {}, v || '')); 머리.appendChild(tr); });
    판.appendChild(머리);
    판.appendChild(만들기('h2', {}, '공정과 작업 내용'));
    판.appendChild(만들기('div', { 클래스: '글상자' }, 일보.작업내용 || ''));
    판.appendChild(만들기('h2', {}, '출역 인원'));
    const t = 만들기('table'), hh = 만들기('tr');
    ['이름 또는 직종', '공종', '인원', '일당', '금액'].forEach(x => hh.appendChild(만들기('th', {}, x))); t.appendChild(hh);
    const 줄들 = B.쓴줄들(일보);
    if (!줄들.length) { const tr = 만들기('tr'); tr.appendChild(만들기('td', { colspan: '5' }, '출역 없음')); t.appendChild(tr); }
    줄들.forEach(z => 표줄(t, [z.이름, z.공종, B.인원글(B.숫자(z.인원)), B.원(B.숫자(z.일당)), B.원(B.줄금액(z))], [2, 3, 4]));
    표줄(t, ['이날 합계', '', B.인원글(B.하루인원(일보)), '', B.원(B.하루인건비(일보))], [2, 4]);
    표줄(t, ['현장 누계(이날까지)', `${누.출역일수}일`, B.인원글(누.인원), '', B.원(누.인건비)], [2, 4]);
    판.appendChild(t);
    판.appendChild(만들기('h2', {}, '자재 반입'));
    판.appendChild(만들기('div', { 클래스: '글상자' }, 일보.자재 || ''));
    판.appendChild(만들기('h2', {}, '특이사항'));
    판.appendChild(만들기('div', { 클래스: '글상자' }, 일보.특이사항 || ''));
    const 확인 = 만들기('table', { 클래스: '확인칸' });
    const r1 = 만들기('tr'); ['작성', '확인'].forEach(x => r1.appendChild(만들기('th', {}, x)));
    const r2 = 만들기('tr'); r2.appendChild(만들기('td')); r2.appendChild(만들기('td'));
    확인.appendChild(r1); 확인.appendChild(r2); 판.appendChild(확인);
  }

  function 내려받기(이름, 내용, 형식) {
    const a = 만들기('a', { href: URL.createObjectURL(new Blob([내용], { type: 형식 })), download: 이름 });
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }
  function 안전이름(s) { return String(s || '').replace(/[\\/:*?"<>|]/g, '_'); }

  // 켜짐 스위치: 견적서 화면(화면.js)과 같은 방식. status.json 이 {"on": true} 일 때만 쓴다. 꺼짐·확인 실패면 멈춤 화면.
  // 적어 둔 일보는 지우지 않는다(다시 켜면 그대로 보인다).
  const 로컬 = ['localhost', '127.0.0.1'].includes(location.hostname);
  const 상태주소 = 로컬 ? 'status.json' : 'https://shindaepung-sketch.github.io/baro/status.json';
  async function 켜짐확인() {
    try {
      const 끊기 = new AbortController(); const 시계 = setTimeout(() => 끊기.abort(), 6000);
      const r = await fetch(`${상태주소}?t=${Date.now()}`, { cache: 'no-store', signal: 끊기.signal });
      clearTimeout(시계);
      if (!r.ok) throw new Error(String(r.status));
      const s = await r.json();
      return s && s.on === true ? { 켜짐: true } : { 켜짐: false, 말: (s && s.message) || '지금은 서비스가 멈춰 있습니다.' };
    } catch (e) { return { 켜짐: false, 말: '서비스 상태를 확인하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 열어 주세요.' }; }
  }
  const 틀 = document.querySelector('.틀');
  틀.inert = true;
  켜짐확인().then(s => {
    if (s.켜짐) { $('멈춤').hidden = true; 틀.inert = false; }
    else { $('멈춤말').textContent = s.말; }
  });

  // 시작
  const 날씨칸 = $('날씨');
  날씨칸.appendChild(만들기('option', { value: '' }, '적지 않음'));
  B.날씨목록.forEach(w => 날씨칸.appendChild(만들기('option', { value: w }, w)));
  $('날짜').value = 지금.날짜 || 오늘();
  $('월').value = $('날짜').value.slice(0, 7);
  $('새시작일').value = 오늘();

  ['작업내용', '자재', '특이사항'].forEach(k => $(k).addEventListener('input', () => 갱신()));
  날씨칸.addEventListener('change', () => 갱신());
  $('날짜').addEventListener('change', () => { if (!$('날짜').value) $('날짜').value = 오늘(); $('월').value = $('날짜').value.slice(0, 7); 일보열기(); });
  $('현장고르기').addEventListener('change', e => { 현장id = e.target.value; 일보열기(); });
  $('월').addEventListener('change', 월그리기);
  $('현장추가').addEventListener('click', () => {
    const 이름 = $('새현장명').value.trim();
    if (!이름) { alert('현장명을 적어 주세요.'); $('새현장명').focus(); return; }
    const h = { id: 새id(), 현장명: 이름, 시작일: $('새시작일').value };
    현장들.push(h); 쓰기(열쇠.현장, 현장들);
    현장id = h.id; $('새현장명').value = '';
    현장목록그리기(); 일보열기();
  });
  $('줄추가').addEventListener('click', () => {
    일보.출역.push(빈줄()); 줄그리기(); 갱신();
    const 줄 = document.querySelectorAll('#출역 tbody tr'); 줄[줄.length - 1].querySelector('input').focus();
  });
  $('인쇄').addEventListener('click', () => { 인쇄본만들기(); window.print(); });
  window.addEventListener('beforeprint', 인쇄본만들기);
  $('CSV').addEventListener('click', () => {
    const h = 현장(); if (!h) return;
    내려받기(`${$('월').value.replace('-', '')}_${안전이름(h.현장명)}_출역부.csv`, B.CSV(일보들, h, $('월').value), 'text/csv;charset=utf-8');
  });
  $('백업내보내기').addEventListener('click', () => 내려받기(`${오늘().replace(/-/g, '')}_작업일보_백업.json`, JSON.stringify(B.백업만들기(현장들, 일보들), null, 2), 'application/json'));
  $('백업열기').addEventListener('change', e => {
    const input = e.target, 파일 = input.files[0]; if (!파일) return;
    파일.text().then(t => {
      try {
        const r = B.백업합치기(현장들, 일보들, JSON.parse(t));
        현장들 = r.현장들; 일보들 = r.일보들; 쓰기(열쇠.현장, 현장들); 쓰기(열쇠.일보, 일보들);
        if (!현장()) 현장id = (현장들[0] && 현장들[0].id) || '';
        현장목록그리기(); if (현장id) 일보열기();
        alert(`일보 ${r.바뀐수}건을 합쳤습니다. 현장 ${현장들.length}곳.`);
      } catch (err) { alert('파일을 읽지 못했습니다. 바로견적 작업일보에서 내려받은 백업인지 확인해 주세요.'); }
      input.value = '';
    });
  });

  현장목록그리기();
  if (현장id) 일보열기();
})();
