(()=>{
const btn=document.createElement('button');
btn.className='btn dark';btn.textContent='사진·PDF·굿노트';btn.id='photoBtn';
document.querySelector('.install-actions').prepend(btn);
const norm=s=>s.toUpperCase().replace(/[^A-Z0-9가-힣]/g,'');
function parse(blocks){
 const names=[],codes=[];
 for(const b of blocks||[])for(const p of b.paragraphs)for(const line of p.lines){
  const words=line.words||[];
  let group=[];
  function flush(){
   if(!group.length)return;
   const box=group[0].bbox,last=group.at(-1).bbox;
   const point={x:(box.x0+last.x1)/2,y:(box.y0+box.y1)/2,h:box.y1-box.y0};
   const s=group.map(w=>w.text).join('').toUpperCase().replace(/성명|이름|회원번호|사업자|소비자|회원명/g,'');
   const code=s.match(/(?:VK[-–]?|^)([0-9]{7})(?![0-9])/);
   const name=s.match(/[가-힣]{2,5}/)?.[0];
   if(code)codes.push({...point,code:'VK-'+code[1]});
   if(name&&!/계보도|조직도|비아블|직급|탈퇴|등록일|가입일|매니아|디렉터|회원번호/.test(name))names.push({...point,name});
   group=[];
  }
  for(const w of words){if(group.length&&w.bbox.x0-group.at(-1).bbox.x1>1.6*(w.bbox.y1-w.bbox.y0))flush();group.push(w)}
  flush();
 }
 for(const c of codes){
  const cost=n=>Math.abs(n.x-c.x)+Math.abs(n.y-c.y);
  const match=names.filter(n=>!n.code&&cost(n)<Math.max(n.h,c.h)*6).sort((a,b)=>cost(a)-cost(b))[0];
  if(match)match.code=c.code;else names.push(c);
 }
 names.sort((a,b)=>a.y-b.y);
 const rows=[];
 for(const n of names){
  if(!rows.length||n.y-rows.at(-1)[0].y>1.7*n.h)rows.push([]);
  rows.at(-1).push(n);
 }
 for(let i=1;i<rows.length;i++)for(const n of rows[i]){
  n.up=rows[i-1].slice().sort((a,b)=>Math.abs(a.x-n.x)-Math.abs(b.x-n.x))[0];
 }
 return names;
}
btn.onclick=()=>{
 showModal(head('사진·문서로 계보 등록','위에서 아래로 연결된 계보도를 정면에서 촬영해 주세요.')+
 '<div class="notice">파일은 기기에서만 분석합니다. 한 쪽씩 확인 후 등록하세요. 굿노트는 내장 PDF·사진만 읽으므로 필기나 순서가 누락될 수 있습니다. 전체 필기는 주석을 포함한 평면화 PDF로 내보내세요. 한글 이름과 VK 번호가 또렷하게 보이도록 촬영하세요.</div>'+
 '<div class="download-actions"><label class="btn dark">카메라 촬영<input type="file" hidden capture="environment" accept="image/*"></label><label class="btn">PDF<input type="file" id="pdfFile" accept=".pdf,application/pdf" hidden></label><label class="btn">굿노트<input type="file" id="goodFile" accept=".goodnotes,.pdf,application/pdf,application/zip" hidden></label><label class="btn">사진 선택<input type="file" hidden accept="image/*"></label></div>'+
 '<div id="docNav" class="download-actions"></div><p id="ocrMsg" role="status"></p><div id="ocrView" style="max-height:32vh;overflow:auto"></div><div id="ocrRows"></div>');
 const msg=$('ocrMsg'),view=$('ocrView'),list=$('ocrRows'),inputs=$('modal').querySelectorAll('input[type=file]');
 let worker;
 const observer=new MutationObserver(()=>{if(!msg.isConnected||$('modalBack').hidden){worker?.terminate();book?.destroy();observer.disconnect()}});
 observer.observe($('modalBack'),{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
 const nav=$('docNav');
 const advice='굿노트에서 공유 → 내보내기 → PDF를 선택하고 주석을 포함해 평면화한 다음 PDF 버튼으로 열어 주세요.';
 let book,parts=[],current=-1,page=1;
 async function loadFile(file,good){
  if(file.size>80*1024*1024)throw Error('80 MB 이하로 나눠 주세요.');
  if(!good)return [{file,label:file.name}];
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes[0]===37)return [{file:new Blob([bytes],{type:'application/pdf'}),label:'PDF'}];
  let sum=0,num=0;
  const items=[];
  try{
   const files=fflate.unzipSync(bytes,{filter:f=>{
    if(/__MACOSX|\.DS_Store|\/$/.test(f.name))return false;
    if(!/\.(pdf|png|jpe?g|webp)$/i.test(f.name)&&!/attachments?\//i.test(f.name))return false;
    if(++num>500||(sum+=f.originalSize)>96*1024*1024)throw Error('size');
    return true;
   }});
   for(const [label,v] of Object.entries(files)){
    const type=v[0]===37&&v[1]===80?'application/pdf':v[0]===137&&v[1]===80?'image/png':v[0]===255&&v[1]===216?'image/jpeg':v[0]===82&&v[8]===87?'image/webp':'';
    if(type)items.push({label:label.split('/').pop(),file:new Blob([v],{type})});
   }
  }catch{throw Error(advice)}
  if(!items.length)throw Error(advice);
  return items.sort((a,b)=>Number(b.file.type==='application/pdf')-Number(a.file.type==='application/pdf')||a.label.localeCompare(b.label,undefined,{numeric:true}));
 }
 function busy(flag){for(const el of [...inputs,...nav.querySelectorAll('button,select,input')])el.disabled=flag}
 function reset(){list.replaceChildren();view.replaceChildren();msg.textContent='문서 준비 중…'}
 function ok(){return !list.children.length||confirm('검토 중인 내용을 바꿀까요? 등록하지 않은 내용은 사라집니다.')}
 for(const input of inputs)input.onchange=async()=>{
  const file=input.files[0];input.value='';if(!file||!ok())return;
  reset();busy(true);nav.replaceChildren();
  try{
   book?.destroy();book=null;current=-1;
   parts=await loadFile(file,input.id==='goodFile'||/\.goodnotes$/i.test(file.name));
   await scan(0,1);
  }catch(e){msg.textContent=e.message||advice}
  finally{busy(false)}
 };
 async function scan(index,num){
  busy(true);reset();
  const file=parts[index].file,url=URL.createObjectURL(file);
  const pdf=file.type==='application/pdf'||/\.pdf$/i.test(parts[index].label);
  try{
   if(index!==current){
    book?.destroy();book=null;
    if(pdf){
     const lib=await import('./docs/pdf.min.mjs');
     lib.GlobalWorkerOptions.workerSrc=new URL('./docs/pdf.worker.min.mjs',location.href).href;
     const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:true});
     book=await Promise.race([task.promise,new Promise((_,reject)=>{task.onPassword=()=>{reject(Error('password'));task.destroy()}})]);
    }
    current=index;
   }
   page=num;
   nav.replaceChildren();
   if(parts.length>1){
    const select=document.createElement('select');select.style='width:100%;font-size:16px;padding:10px';
    parts.forEach((item,i)=>select.add(new Option((i+1)+' · '+item.label,i)));
    select.value=index;nav.append(select);
    select.onchange=()=>{if(ok())scan(Number(select.value),1);else select.value=index};
   }
   if(book&&book.numPages>1){
    const pick=document.createElement('select');pick.className='btn';pick.id='pdfPage';
    for(let i=1;i<=book.numPages;i++)pick.add(new Option(i+' / '+book.numPages+'쪽',i));
    pick.value=num;nav.append(pick);
    pick.onchange=()=>{if(ok())scan(index,Number(pick.value));else pick.value=page};
   }
   busy(true);
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   canvas.style.width='100%';canvas.onclick=()=>canvas.style.width=canvas.style.width==='100%'?'240%':'100%';
   if(pdf){
    const sheet=await book.getPage(num),size=sheet.getViewport({scale:1});
    const viewport=sheet.getViewport({scale:Math.min(4,2900/Math.max(size.width,size.height))});
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    await sheet.render({canvasContext:ctx,viewport}).promise;sheet.cleanup();
   }else{
    const img=new Image();img.src=url;await img.decode();
    const scale=Math.min(2,3000/Math.max(img.width,img.height));
    canvas.width=img.width*scale;canvas.height=img.height*scale;
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   }
   view.append(canvas);
   msg.textContent='한글 인식 준비 중…';
   const base=new URL('./ocr/',location.href).href;
   worker=await Tesseract.createWorker('kor+eng',1,{workerBlobURL:false,workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base.slice(0,-1),gzip:false,logger:e=>{if(e.status==='recognizing text')msg.textContent='글자 인식 중 '+Math.round(e.progress*100)+'%'}});
   if(!msg.isConnected||$('modalBack').hidden)return;
   await worker.setParameters({tessedit_pageseg_mode:'11'});
   const result=await worker.recognize(canvas,{}, {blocks:true,text:true});
   const people=parse(result.data.blocks);
   if(people.length>150){msg.textContent='인식 항목이 많습니다. 150명 이하로 나눠 촬영해 주세요.';return}
   review(people);
  }catch(e){msg.textContent=pdf?'PDF를 읽을 수 없습니다. 암호가 없는 PDF를 사용하세요. '+advice:'인식 실패 · JPG 또는 PNG로 다시 시도하세요.';console.warn(e)}
  finally{URL.revokeObjectURL(url);worker?.terminate();worker=null;busy(false)}
 };
 function review(people){
  msg.textContent=people.length?people.length+'개 후보 · 미리보기를 누르면 확대됩니다. 위치로 추정한 상위 인원과 이름, 번호를 확인하세요.':'인식된 이름이 없습니다. 더 가까이 촬영하거나 직접 입력하세요.';
  list.innerHTML='<div class="branch-export-field"><label>최상위 인원을 연결할 위치</label><select id="ocrRoot"><option value="">독립 계보로 추가</option>'+data.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.name+' '+n.code)+'</option>').join('')+'</select></div><p>기존 번호는 등록에서 제외합니다. 같은 이름은 별도로 확인하세요.</p><div id="ocrCards"></div><button class="btn" id="ocrAdd">＋ 누락 인원</button><div class="modal-footer"><button class="btn" data-action="close">취소</button><button class="btn dark" id="ocrSave">확인 후 일괄 등록</button></div>';
  const cards=$('ocrCards'),batch='photo-'+Date.now()+'-';
  function refresh(){
   const rows=[...cards.children];
   rows.forEach((r,i)=>{
    const sel=r.querySelector('select'),value=sel.value;
    sel.innerHTML='<option value="">위에서 지정한 위치</option>'+rows.map((a,j)=>j===i?'':'<option value="'+j+'">'+(j+1)+'. '+esc(a.querySelector('.nm').value)+'</option>').join('');
    sel.value=value;
   });
  }
  function add(n){
   const r=document.createElement('div'),dup=n.code&&data.some(a=>norm(a.code)===norm(n.code));
   r.style='padding:12px 0;border-bottom:1px solid #dce4dc';
   r.innerHTML='<label><input type="checkbox" '+(dup?'':'checked')+'> '+(cards.children.length+1)+'번 등록 '+(dup?' · 기존 번호':data.some(a=>a.name===n.name)?' · 같은 이름 있음':'')+'</label><div class="fieldgrid"><label>이름<input class="nm" maxlength="150" value="'+esc(n.name||'')+'"></label><label>회원번호<input class="cd" maxlength="40" value="'+esc(n.code||'')+'"></label><label>상위 인원<select></select></label></div>';
   cards.append(r);r.querySelector('.nm').onchange=refresh;
  }
  people.forEach(add);refresh();
  people.forEach((n,i)=>{if(n.up)cards.children[i].querySelector('select').value=String(people.indexOf(n.up))});
  $('ocrAdd').onclick=()=>{add({});refresh()};
  $('ocrSave').onclick=()=>{
   const rows=[...cards.children],fresh=[],seen=new Set(data.map(n=>norm(n.code)).filter(Boolean));
   const ids=rows.map((r,i)=>r.querySelector('input').checked?batch+i:data.find(n=>n.code&&norm(n.code)===norm(r.querySelector('.cd').value))?.id);
   for(const [i,r] of rows.entries()){
    if(!r.querySelector('input').checked)continue;
    const name=r.querySelector('.nm').value.trim(),code=r.querySelector('.cd').value.trim(),v=r.querySelector('select').value;
    if(!name||code&&seen.has(norm(code))||v!==''&&!ids[v]){alert((i+1)+'번의 이름, 중복 회원번호 또는 제외된 상위 인원을 확인하세요.');return}
    if(code)seen.add(norm(code));
    fresh.push({id:ids[i],name,code,parent:v===''?$('ocrRoot').value||null:ids[v],rank:'MANIA',category:'사업자',date:'',color:'normal',note:'파일 등록 · 직급 및 구분 확인 필요',review:true});
   }
   if(!fresh.length)return alert('등록할 인원을 선택하세요.');
   const next=data.concat(fresh);
   if(!validate(next))return alert('상위 연결이 순환하거나 전체 3,000명을 초과합니다.');
   if(!confirm(fresh.length+'명을 추가할까요? 직급과 구분은 MANIA / 사업자로 임시 지정됩니다.'))return;
   const prev=data;push();data=next;
   if(!save()){data=prev;history.pop();return}
   closeModal();focus=fresh[0].id;scopeAll=false;tab='tree';depth=5;zoom=1;render();notify(fresh.length+'명 등록 완료 · 직급과 구분을 확인하세요.');
  };
 }
};
})();
