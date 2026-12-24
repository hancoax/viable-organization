'use strict';
(() => {
  const status = document.getElementById('offlineStatus');
  const title = document.getElementById('installTitle');
  const button = document.getElementById('installBtn');
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  let isReady = false;
  const setStatus = (state, text) => { status.dataset.state = state; status.textContent = text; syncInstall(); };
  if (standalone) {
    title.textContent = '비아블 계보도 앱';
    button.textContent = '사용 안내';
  }
  const apple=/iPhone|iPod|iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const platform=apple?'ios':/Android/.test(navigator.userAgent)?'android':/Windows/.test(navigator.userAgent)?'windows':'other';
  const guides={
    ios:['아이폰 · 아이패드','Safari에서 이 주소를 여세요.','공유 버튼을 누르고 홈 화면에 추가를 선택하세요. 메뉴가 없으면 동작 편집에서 추가하세요.','웹 앱으로 열기가 보이면 켜고 추가를 누르세요.'],
    android:['안드로이드 · 태블릿','Chrome에서 이 주소를 여세요.','오른쪽 위 ⋮ 메뉴에서 홈 화면에 추가 또는 앱 설치를 선택하세요.','설치를 누르고 홈 화면이나 앱 목록에서 비아블 계보도를 여세요.'],
    windows:['윈도우','Edge 또는 Chrome에서 이 주소를 여세요.','주소창 오른쪽의 설치 아이콘을 누르세요. Edge에서는 … → 앱 → 이 사이트를 앱으로 설치도 가능합니다.','설치 후 시작 메뉴에서 비아블 계보도를 찾아 작업 표시줄에 고정하세요.'],
    other:['Mac · 기타','Chrome 또는 Edge에서 주소창의 설치 아이콘을 선택하세요.','Mac의 최신 Safari에서는 파일 → Dock에 추가를 선택하세요.']
  };
  let pending,installed=standalone;
  function syncInstall(){
    if(installed){title.textContent='비아블 계보도 앱';button.textContent='설치 안내'}
    const launch=document.getElementById('startInstall');
    if(launch){
      launch.hidden=installed||!pending||document.getElementById('installOS').value!==platform;
      launch.style.display=launch.hidden?'none':'block';
      document.getElementById('installState').textContent=installed?'설치된 앱 · 아이콘으로 열어 사용하세요.':status.textContent;
    }
  }
  async function promptInstall(){
    if(!pending||installed)return installGuide();
    const request=pending;pending=null;syncInstall();
    try{
      await request.prompt();
      const choice=await request.userChoice;
      if(choice.outcome==='accepted'){notify('설치 요청을 승인했습니다. 기기의 앱 목록을 확인하세요.');return}
    }catch{}
    installGuide();
  }
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pending=event;syncInstall()});
  window.addEventListener('appinstalled',()=>{installed=true;pending=null;syncInstall()});
  button.addEventListener('click',()=>pending&&!installed?promptInstall():installGuide());
  window.deviceSetup=()=>{
    showModal(head('비아블 계보도 설치','설치할 기기를 선택하세요.')+
      '<select class="btn" style="width:100%" id="installOS" aria-label="설치할 기기">'+Object.entries(guides).map(([key,g])=>'<option value="'+key+'">'+g[0]+'</option>').join('')+'</select>'+
      '<section style="margin:12px 0;padding:16px;border-radius:16px;background:#edf5ff;line-height:1.65;word-break:keep-all"><button id="startInstall" class="btn dark" style="width:100%">이 기기에 앱 설치</button><ol id="setupSteps" style="padding-left:22px;margin:8px 0"></ol><div id="zipLink"></div><strong id="installState" role="status" style="font-size:14px;color:#174887"></strong></section>'+
      '<p>처음에는 인터넷에 연결한 채 설치한 아이콘을 열고 <b>오프라인 준비 완료</b>를 확인하세요.</p>'+
      '<button class="btn" id="copySetup">설치 주소 복사</button><div id="setupAddress" style="overflow-wrap:anywhere;font-size:13px;margin-top:6px"></div>'+
      '<div class="notice">회원 정보는 기기별로 저장됩니다. 설치 전 기존 자료를 JSON으로 백업하세요.</div>'+
      '<div class="modal-footer"><button class="btn" data-action="close">닫기</button><button class="btn dark" data-action="backup">보관·복원</button></div>');
    const select=document.getElementById('installOS');
    select.value=platform;
    select.onchange=()=>{
      document.getElementById('setupSteps').innerHTML=guides[select.value].slice(1).map(step=>'<li style="margin-bottom:7px">'+step+'</li>').join('');
      document.getElementById('zipLink').innerHTML=select.value==='windows'?'<a href="./Viable-Personal.zip" download>윈도우 간편판 ZIP 다운로드</a><p>압축 해제 후 Install.cmd 실행 · 사진 및 문서 인식은 웹앱에서 지원합니다.</p>':'';
      syncInstall();
    };
    select.onchange();
    document.getElementById('startInstall').onclick=promptInstall;
    const link=new URL('./#install',location.href).href;
    document.getElementById('setupAddress').textContent=link;
    document.getElementById('copySetup').onclick=async()=>{
      try{await navigator.clipboard.writeText(link);notify('설치 주소를 복사했습니다.')}
      catch{notify('아래 주소를 길게 눌러 복사하세요.')}
    };
  };
  function openSetup(){
    if(location.hash==='#install'){
      window.history.replaceState(null,'',location.pathname+location.search);
      installGuide();
    }
  }
  window.addEventListener('hashchange',openSetup);
  openSetup();
  const display = () => {
    if (isReady) setStatus('ready', navigator.onLine ? '오프라인 준비 완료 · 기기에서 독립 실행 가능' : '오프라인 실행 중 · 기기 내 저장');
  };
  window.addEventListener('online', display);
  window.addEventListener('offline', display);
  if (!('serviceWorker' in navigator) || !('caches' in window)) {
    setStatus('error', '오프라인 저장 미지원 · 온라인으로 사용하세요.');
    return;
  }
  // The page has the authenticated session. Preload locally before registering,
  // so the worker does not have to repeat all requests during installation.
  const cacheName = 'viable-org-app-v23';
  const files = ['./Viable-Personal.zip','./install-qr.png','./docs/pdf.min.mjs','./docs/pdf.worker.min.mjs','./docs/zip.js','./ocr/worker.min.js','./ocr/tesseract-core-lstm.wasm.js','./ocr/kor.traineddata','./ocr/eng.traineddata','./photo.js?v=23','./ocr/tesseract.min.js','./','./ipad.css?v=23','./install.js?v=23','./downloads.js?v=23','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
  const base = new URL('./',location.href);
  async function preload() {
    const cache = await caches.open(cacheName);
    const entries = await Promise.all(files.map(async file => {
      const target = new URL(file,base).href;
      const already = await cache.match(target);
      if (already) return null;
      const res = await fetch(target,{credentials:'same-origin',cache:'reload',redirect:'error'});
      if (!res.ok || res.type === 'opaque') throw new Error('Asset unavailable: '+file);
      const type = res.headers.get('content-type') || '';
      if (file === './' && !(await res.clone().text()).includes('id="initial-data"')) throw new Error('App shell denied');
      if (file.split('?')[0].endsWith('.png') && !type.includes('image/')) throw new Error('Icon denied');
      if (file.split('?')[0].endsWith('.css') && !type.includes('text/css')) throw new Error('CSS denied');
      if (file.split('?')[0].endsWith('.js') && !/(javascript|ecmascript)/i.test(type)) throw new Error('JS denied');
      return [target,res];
    }));
    await Promise.all(entries.filter(Boolean).map(([target,res])=>cache.put(target,res)));
  }
  async function check() {
    const worker = navigator.serviceWorker.controller;
    if (!worker) return false;
    const channel = new MessageChannel();
    const ready = await new Promise(resolve => {
      const timer = setTimeout(() => resolve(false), 3500);
      channel.port1.onmessage = e => {clearTimeout(timer); resolve(e.data?.ready === true && e.data?.cache === cacheName);};
      worker.postMessage('CHECK_OFFLINE_READY', [channel.port2]);
    });
    if (ready) {isReady = true; display();}
    return ready;
  }
  navigator.serviceWorker.addEventListener('controllerchange', check);
  (async () => {
    try {
      if (await check()) return;
      try { await preload(); } catch (e) { console.warn('Page cache preloading deferred',e); }
      const reg = await navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'});
      await Promise.race([navigator.serviceWorker.ready, new Promise((_,reject) => setTimeout(() => reject(new Error('timeout')), 25000))]);
      if (!(await check())) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (!(await check())) throw new Error('Not yet controlled');
      }
    } catch (err) {
      if (isReady) return;
      setStatus('error', '오프라인 준비 미완료 · 인터넷 상태에서 다시 열어 주세요.');
      console.warn('Offline preparation incomplete', err);
    }
  })();
})();
