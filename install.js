'use strict';
(() => {
  const status = document.getElementById('offlineStatus');
  const title = document.getElementById('installTitle');
  const button = document.getElementById('installBtn');
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  let isReady = false;
  const setStatus = (state, text) => { status.dataset.state = state; status.textContent = text; };
  if (standalone) {
    title.textContent = '비아블 계보도 앱';
    button.textContent = '사용 안내';
  }
  let pending; window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pending=e;button.textContent='앱 설치'});
  button.addEventListener('click',async()=>{if(!pending)return installGuide();const p=pending;pending=null;try{await p.prompt()}catch{installGuide()}});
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
  const cacheName = 'viable-org-app-v21';
  const files = ['./Viable-Personal.zip','./install-qr.png','./docs/pdf.min.mjs','./docs/pdf.worker.min.mjs','./docs/zip.js','./ocr/worker.min.js','./ocr/tesseract-core-lstm.wasm.js','./ocr/kor.traineddata','./ocr/eng.traineddata','./photo.js?v=21','./ocr/tesseract.min.js','./','./ipad.css?v=21','./install.js?v=21','./downloads.js?v=21','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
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
