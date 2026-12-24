// 한장견적 화면. 계산은 전부 엔진.js가 한다. 저장은 이 브라우저(localStorage)에만.
(function () {
  'use strict';
  const E = window.견적엔진;
  const $ = id => document.getElementById(id);
  const 열쇠 = { 업체: '한장견적.업체', 견적: '한장견적.견적', 단가장: '한장견적.단가장' };
  const 업체칸 = ['상호', '대표자', '사업자번호', '연락처', '주소'];
  const 견적칸 = ['공사명', '받는분', '견적일', '유효기간'];
  const 요율칸 = ['산재', '고용', '일반관리비', '이윤'];
  const 줄칸 = ['공종', '품명', '규격', '단위', '수량', '재료단가', '노무단가', '경비단가'];

  function 읽기(k, 기본) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? 기본 : v; } catch (e) { return 기본; } }
  function 쓰기(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 공간이 막힌 브라우저 */ } }

  let 단가장 = 읽기(열쇠.단가장, {});
  let 줄들 = [];

  function 오늘() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  function 빈줄() { return { 공종: '', 품명: '', 규격: '', 단위: '', 수량: '', 재료단가: '', 노무단가: '', 경비단가: '' }; }

  function 만들기(태그, 속성, 글) {
    const el = document.createElement(태그);
    Object.entries(속성 || {}).forEach(([k, v]) => { if (k === '클래스') el.className = v; else el.setAttribute(k, v); });
    if (글 !== undefined) el.textContent = 글;
    return el;
  }

  function 지금견적() {
    const 요율 = {};
    요율칸.forEach(k => { const v = $('요율_' + k).value.trim(); if (v !== '') 요율[k] = v; });
    const 정보 = {};
    견적칸.forEach(k => { 정보[k] = $(k).value; });
    return { 정보, 요율, 천원미만버림: $('천원미만버림').checked, 줄들: 줄들.filter(z => 줄칸.some(k => String(z[k]).trim() !== '')) };
  }
  function 업체정보() { const o = {}; 업체칸.forEach(k => { o[k] = $(k).value; }); return o; }

  function 단가장목록그리기() {
    const dl = $('단가장목록');
    dl.textContent = '';
    Object.values(단가장).forEach(d => dl.appendChild(만들기('option', { value: d.품명 }, d.규격 ? `${d.규격} · ${d.단위}` : d.단위)));
  }

  function 줄그리기() {
    const tb = document.querySelector('#내역 tbody');
    tb.textContent = '';
    줄들.forEach((z, i) => {
      const tr = 만들기('tr');
      줄칸.forEach(k => {
        const td = 만들기('td');
        let el;
        if (k === '공종') {
          el = 만들기('select', { 'aria-label': `${i + 1}번 줄 공종` });
          el.appendChild(만들기('option', { value: '' }, '고르기'));
          E.공종목록.forEach(g => { const o = 만들기('option', { value: g }, g); if (g === z.공종) o.selected = true; el.appendChild(o); });
        } else {
          const 숫자칸 = ['수량', '재료단가', '노무단가', '경비단가'].includes(k);
          el = 만들기('input', { 'aria-label': `${i + 1}번 줄 ${k}`, inputmode: 숫자칸 ? 'decimal' : 'text' });
          if (숫자칸) el.className = '숫자';
          if (k === '품명') { el.setAttribute('list', '단가장목록'); td.className = '품명칸'; }
          else td.className = 숫자칸 && k !== '수량' ? '단가칸' : '짧은칸';
          el.value = z[k];
        }
        el.addEventListener('input', () => { z[k] = el.value; if (k === '품명') 단가채우기(i, el.value); 갱신(false); });
        el.addEventListener('change', () => { z[k] = el.value; 갱신(false); });
        td.appendChild(el);
        tr.appendChild(td);
      });
      const 합 = 만들기('td', { 클래스: '숫자', 'data-합계': i });
      tr.appendChild(합);
      const 지움 = 만들기('td');
      const b = 만들기('button', { type: 'button', 클래스: '작게', 'aria-label': `${i + 1}번 줄 지우기` }, '지우기');
      b.addEventListener('click', () => { 줄들.splice(i, 1); if (!줄들.length) 줄들.push(빈줄()); 줄그리기(); 갱신(); });
      지움.appendChild(b);
      tr.appendChild(지움);
      tb.appendChild(tr);
    });
  }

  // 품명이 단가장과 맞으면 빈 칸만 채운다 (이미 적은 값은 덮지 않는다)
  function 단가채우기(i, 품명) {
    const 후보 = Object.values(단가장).filter(d => d.품명 === 품명.trim());
    if (후보.length !== 1) return;
    const d = 후보[0], z = 줄들[i];
    let 바뀜 = false;
    ['공종', '규격', '단위', '재료단가', '노무단가', '경비단가'].forEach(k => { if (String(z[k]).trim() === '' && d[k] !== '' && d[k] !== undefined) { z[k] = String(d[k]); 바뀜 = true; } });
    if (바뀜) { 줄그리기(); const 칸 = document.querySelectorAll('#내역 tbody tr')[i].querySelectorAll('input')[0]; 칸.focus(); 칸.setSelectionRange(칸.value.length, 칸.value.length); }
  }

  function 갱신(저장 = true) {
    const 견적 = 지금견적();
    const r = E.계산(견적);
    줄들.forEach((z, i) => { const 칸 = document.querySelector(`[data-합계="${i}"]`); if (칸) 칸.textContent = E.원(E.줄계산(z).합계 || 0); });
    const 문제 = E.검사(견적);
    const ul = $('문제'); ul.textContent = '';
    if (!문제.length) ul.appendChild(만들기('li', { 클래스: '좋음' }, '문제가 없습니다. 견적서를 낼 수 있습니다.'));
    문제.forEach(p => ul.appendChild(만들기('li', { 클래스: p.급 }, (p.급 === '막음' ? '고쳐야 냄 — ' : '알림 — ') + p.말)));
    const a = r.집계, 표 = $('집계'); 표.textContent = '';
    [['재료비', a.재료비], ['노무비', a.노무비], ['경비(보험료 포함)', a.경비], ['일반관리비', a.일반관리비], ['이윤', a.이윤],
     ...(a.단수정리 ? [['단수정리', -a.단수정리]] : []), ['공급가액', a.공급가액], ['부가세', a.부가세], ['합계', a.합계]]
      .forEach(([k, v]) => { const tr = 만들기('tr', k === '합계' ? { 클래스: '굵게' } : {}); tr.appendChild(만들기('td', {}, k)); tr.appendChild(만들기('td', { 클래스: '숫자' }, E.원(v))); 표.appendChild(tr); });
    $('인쇄').disabled = 문제.some(p => p.급 === '막음');
    if (저장 !== false) { 쓰기(열쇠.견적, { ...견적, 줄들 }); 쓰기(열쇠.업체, 업체정보()); }
    else { 쓰기(열쇠.견적, { ...견적, 줄들 }); }
  }

  function 채우기(견적) {
    견적칸.forEach(k => { $(k).value = (견적.정보 && 견적.정보[k]) || ''; });
    요율칸.forEach(k => { $('요율_' + k).value = (견적.요율 && 견적.요율[k] !== undefined) ? 견적.요율[k] : ''; });
    $('천원미만버림').checked = !!견적.천원미만버림;
    줄들 = (견적.줄들 && 견적.줄들.length ? 견적.줄들 : [빈줄()]).map(z => ({ ...빈줄(), ...z }));
    줄들.forEach(z => 줄칸.forEach(k => { z[k] = z[k] === undefined || z[k] === null ? '' : String(z[k]); }));
    줄그리기(); 갱신();
  }

  function 내려받기(이름, 내용, 형식) {
    const a = 만들기('a', { href: URL.createObjectURL(new Blob([내용], { type: 형식 })), download: 이름 });
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }
  function 파일이름(끝) { const n = ($('공사명').value || '견적').replace(/[\\/:*?"<>|]/g, '_'); return `${($('견적일').value || '').replace(/-/g, '')}_${n}${끝}`; }

  function 파일읽기(input, f) {
    const 파일 = input.files[0]; if (!파일) return;
    파일.text().then(t => { try { f(JSON.parse(t)); } catch (e) { alert('파일을 읽지 못했습니다. 한장견적에서 저장한 파일인지 확인해 주세요.'); } input.value = ''; });
  }

  function 인쇄본만들기() {
    const 견적 = 지금견적(), r = E.계산(견적), a = r.집계, 업 = 업체정보(), 판 = $('인쇄본');
    판.textContent = '';
    판.appendChild(만들기('h1', {}, '견 적 서'));
    const 머리 = 만들기('table');
    [['공사명', 견적.정보.공사명], ['받는 분', 견적.정보.받는분 ? 견적.정보.받는분 + ' 귀하' : ''], ['견적일', 견적.정보.견적일],
     ['유효기간', 견적.정보.유효기간 ? `견적일로부터 ${견적.정보.유효기간}일` : ''], ['상호', 업.상호], ['대표자', 업.대표자],
     ['사업자등록번호', 업.사업자번호], ['연락처', 업.연락처], ['주소', 업.주소]]
      .forEach(([k, v]) => { const tr = 만들기('tr'); tr.appendChild(만들기('th', {}, k)); tr.appendChild(만들기('td', {}, v || '')); 머리.appendChild(tr); });
    판.appendChild(머리);
    판.appendChild(만들기('div', { 클래스: '금액상자' }, `합계 금 ${E.한글금액(a.합계)}원정 (₩${E.원(a.합계)}, 부가세 포함)`));
    const 집 = 만들기('table'); const h = 만들기('tr'); ['구분', '금액'].forEach(x => h.appendChild(만들기('th', {}, x))); 집.appendChild(h);
    [['재료비', a.재료비], ['노무비', a.노무비], ['직접경비', a.직접경비], ['산재보험료', a.산재보험료], ['고용보험료', a.고용보험료],
     ['일반관리비', a.일반관리비], ['이윤', a.이윤], ...(a.단수정리 ? [['단수정리', -a.단수정리]] : []), ['공급가액', a.공급가액], ['부가세', a.부가세], ['합계', a.합계]]
      .forEach(([k, v]) => { const tr = 만들기('tr'); tr.appendChild(만들기('td', {}, k)); tr.appendChild(만들기('td', { 클래스: '숫자' }, E.원(v))); 집.appendChild(tr); });
    판.appendChild(집);
    const 을 = 만들기('div', { 클래스: '새장' }); 을.appendChild(만들기('h1', {}, '내 역 서'));
    const t = 만들기('table'); const hh = 만들기('tr');
    ['품명', '규격', '단위', '수량', '재료단가', '재료비', '노무단가', '노무비', '경비단가', '경비', '합계'].forEach(x => hh.appendChild(만들기('th', {}, x))); t.appendChild(hh);
    r.공종별.forEach(g => {
      const gt = 만들기('tr'); gt.appendChild(만들기('th', { colspan: '11' }, g.공종)); t.appendChild(gt);
      g.줄들.forEach(z => { const tr = 만들기('tr'); [[z.품명], [z.규격], [z.단위], [z.수량, 1], [E.원(z.재료단가), 1], [E.원(z.재료비), 1], [E.원(z.노무단가), 1], [E.원(z.노무비), 1], [E.원(z.경비단가), 1], [E.원(z.경비), 1], [E.원(z.합계), 1]].forEach(([v, n]) => tr.appendChild(만들기('td', n ? { 클래스: '숫자' } : {}, v === undefined ? '' : String(v)))); t.appendChild(tr); });
      const s = 만들기('tr'); s.appendChild(만들기('td', { colspan: '5' }, `${g.공종} 소계`)); [g.재료비, '', g.노무비, '', g.경비, g.합계].forEach(v => s.appendChild(만들기('td', { 클래스: '숫자' }, v === '' ? '' : E.원(v)))); t.appendChild(s);
    });
    을.appendChild(t); 판.appendChild(을);
  }

  const 견본 = {
    정보: { 공사명: '견본 — 사무실 부분 공사', 받는분: '견본 고객', 견적일: 오늘(), 유효기간: '30' },
    요율: {}, 천원미만버림: true,
    줄들: [
      { 공종: '경량', 품명: '견본 칸막이 벽체', 규격: '견본 규격', 단위: 'm2', 수량: '35', 재료단가: '10000', 노무단가: '10000', 경비단가: '0' },
      { 공종: '도배', 품명: '견본 벽지', 규격: '견본 규격', 단위: 'm2', 수량: '70', 재료단가: '1000', 노무단가: '1000', 경비단가: '0' }
    ]
  };

  // 켜짐 스위치: 공개 주소의 status.json 이 {"on": true} 일 때만 쓴다. 꺼짐·확인 실패면 멈춤 화면.
  // 적어 둔 내역·단가장은 지우지 않는다(다시 켜면 그대로 보인다).
  const 로컬 = ['localhost', '127.0.0.1'].includes(location.hostname);
  const 상태주소 = 로컬 ? 'status.json' : 'https://shindaepung-sketch.github.io/hanjang/status.json';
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
  const 업 = 읽기(열쇠.업체, {});
  업체칸.forEach(k => { $(k).value = 업[k] || ''; $(k).addEventListener('input', () => 쓰기(열쇠.업체, 업체정보())); });
  [...견적칸.map(k => $(k)), ...요율칸.map(k => $('요율_' + k)), $('천원미만버림')].forEach(el => el.addEventListener('input', () => 갱신()));
  $('천원미만버림').addEventListener('change', () => 갱신());
  $('줄추가').addEventListener('click', () => { 줄들.push(빈줄()); 줄그리기(); 갱신(); const 칸들 = document.querySelectorAll('#내역 tbody tr'); 칸들[칸들.length - 1].querySelector('select').focus(); });
  $('단가장저장').addEventListener('click', () => {
    let n = 0; 지금견적().줄들.forEach(z => { if (String(z.품명).trim()) { 단가장 = E.단가장에넣기(단가장, z); n++; } });
    쓰기(열쇠.단가장, 단가장); 단가장목록그리기(); alert(`${n}줄을 단가장에 저장했습니다. 단가장 품목 ${Object.keys(단가장).length}개.`);
  });
  $('견본').addEventListener('click', () => { if (지금견적().줄들.length && !confirm('지금 적은 내역을 견본으로 바꿀까요?')) return; 채우기(견본); });
  $('인쇄').addEventListener('click', () => { 인쇄본만들기(); window.print(); });
  window.addEventListener('beforeprint', 인쇄본만들기);
  $('CSV').addEventListener('click', () => 내려받기(파일이름('.csv'), E.CSV(지금견적()), 'text/csv;charset=utf-8'));
  $('파일저장').addEventListener('click', () => 내려받기(파일이름('.json'), JSON.stringify({ 종류: '한장견적.견적', 판: 1, 업체: 업체정보(), 견적: { ...지금견적(), 줄들 } }, null, 2), 'application/json'));
  $('파일열기').addEventListener('change', e => 파일읽기(e.target, d => { if (d.종류 !== '한장견적.견적') throw new Error(); 채우기(d.견적); }));
  $('단가장내보내기').addEventListener('click', () => 내려받기('단가장.json', JSON.stringify({ 종류: '한장견적.단가장', 판: 1, 단가장 }, null, 2), 'application/json'));
  $('단가장열기').addEventListener('change', e => 파일읽기(e.target, d => {
    if (d.종류 !== '한장견적.단가장') throw new Error();
    Object.values(d.단가장 || {}).forEach(z => { 단가장 = E.단가장에넣기(단가장, z); });
    쓰기(열쇠.단가장, 단가장); 단가장목록그리기(); alert(`단가장 품목 ${Object.keys(단가장).length}개.`);
  }));
  단가장목록그리기();
  const 저장된 = 읽기(열쇠.견적, null);
  채우기(저장된 || { 정보: { 견적일: 오늘() }, 요율: {}, 줄들: [] });
})();
