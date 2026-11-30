(function () {
  'use strict';
  const data = window.FANPAGE_GUIDE;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const el = (tag,className,text) => {const node=document.createElement(tag); if(className) node.className=className; if(text !== undefined) node.textContent=text; return node;};
  const categories={rag:'RAG',llm:'LLM',graph:'LangGraph',fuse:'Langfuse'};
  const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();
  const sourceUrl = path => 'https://github.com/minhnhatdepzai/fanpage-chatbot/blob/'+data.reviewCommit+'/'+path;
  const sourceAnchor = path => {const link=el('a','',path);link.href=sourceUrl(path);link.target='_blank';link.rel='noopener noreferrer';return link;};
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  let lessonIndex=0, stageIndex=0, playing=false, lessonTimeout=null, mapEnabled=!preference.matches, mapVisible=false;

  function syncMap() {
    $('.overview-board').classList.toggle('map-motion-running',mapEnabled && mapVisible && !document.hidden && !preference.matches);
    $('#map-motion').disabled=preference.matches;
    $('#map-motion').setAttribute('aria-pressed',String(mapEnabled && !preference.matches));
    $('#map-motion').textContent=preference.matches?'Đang giảm chuyển động':mapEnabled?'Dừng chuyển động':'Chạy chuyển động';
  }
  function syncLessonControls() {
    const final=stageIndex === data.lessons[lessonIndex].steps.length-1;
    $('#lesson-play').textContent=playing?'Tạm dừng':final?'Chạy lại luồng':'Chạy luồng →';
    $('#lesson-play').setAttribute('aria-pressed',String(playing));
    $('#lesson-play').disabled=preference.matches;
    $('#lesson-prev').disabled=stageIndex === 0;
    $('#lesson-next').disabled=final;
    $('.lesson-player').classList.toggle('lesson-running',playing && !preference.matches);
  }
  function stopLesson() {if(lessonTimeout !== null) clearTimeout(lessonTimeout);lessonTimeout=null;playing=false;syncLessonControls();}
  function alignCurrentStage() {
    const list=$('#lesson-stages'),item=list.children[stageIndex];
    if(item && getComputedStyle(list).display === 'flex') {
      const left=item.offsetLeft-(list.clientWidth-item.offsetWidth)/2;
      list.scrollTo({left:Math.max(0,left),behavior:'auto'});
    }
  }
  function showStage(index) {
    const lesson=data.lessons[lessonIndex];
    stageIndex=Math.max(0,Math.min(lesson.steps.length-1,index));
    const step=lesson.steps[stageIndex];
    $('#stage-title').textContent=step.title;
    $('#stage-story').textContent=step.story;
    $('#stage-input').textContent=step.input;
    $('#stage-output').textContent=step.output;
    $('#stage-technical').textContent=step.technical;
    $('#stage-failure').textContent=step.failure;
    $('#stage-source').replaceChildren(sourceAnchor(step.source));
    $('#lesson-counter').textContent='Bước '+(stageIndex+1)+' / '+lesson.steps.length;
    $$('#lesson-stages li').forEach((item,i)=>{
      item.classList.toggle('current',i === stageIndex); item.classList.toggle('complete',i < stageIndex);
      const button=item.querySelector('button');
      if(i === stageIndex) button.setAttribute('aria-current','step'); else button.removeAttribute('aria-current');
    });
    syncLessonControls();
    alignCurrentStage();
  }
  function scheduleLesson() {
    if(lessonTimeout !== null) clearTimeout(lessonTimeout);
    if(!playing) return;
    lessonTimeout=setTimeout(()=>{
      lessonTimeout=null; showStage(stageIndex+1);
      if(stageIndex === data.lessons[lessonIndex].steps.length-1) {stopLesson();$('#lesson-status').textContent='Đã đi hết luồng. Chọn một bước để đọc kỹ hoặc chạy lại.';}
      else scheduleLesson();
    },Number($('#lesson-speed').value));
  }
  function chooseStage(index) {stopLesson();showStage(index);$('#lesson-status').textContent='Đang xem bước '+(stageIndex+1)+'. Bạn có thể bấm chạy tiếp.';}
  function chooseLesson(index) {
    stopLesson();lessonIndex=index;const lesson=data.lessons[index];
    $('#lesson-title').textContent=lesson.title;$('#lesson-intro').textContent=lesson.intro;$('#lesson-takeaway').textContent=lesson.takeaway;
    $('#lesson-stages').replaceChildren(...lesson.steps.map((step,i)=>{
      const li=el('li');const button=el('button','stage-button');button.type='button';button.setAttribute('aria-label','Bước '+(i+1)+': '+step.label);button.setAttribute('aria-controls','stage-title stage-story');
      button.append(el('span','stage-number',String(i+1).padStart(2,'0')),el('span','',step.label));
      button.addEventListener('click',()=>chooseStage(i));li.append(button);
      if(i < lesson.steps.length-1) {const connector=el('span','flow-connector');connector.setAttribute('aria-hidden','true');li.append(connector);}
      return li;
    }));
    $$('#lesson-picker button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i === index)));
    showStage(0);
    $('#lesson-status').textContent=preference.matches?'Đang giảm chuyển động. Dùng nút bước trước / tiếp hoặc chọn trực tiếp để đọc.':'Sẵn sàng. Tốc độ chậm cho bạn thời gian đọc; có thể dừng bất kỳ lúc nào.';
  }
  $('#lesson-picker').replaceChildren(...data.lessons.map((lesson,i)=>{const b=el('button','',lesson.label);b.type='button';b.dataset.lesson=lesson.id;b.setAttribute('aria-pressed',String(i === 0));b.setAttribute('aria-controls','lesson-stages stage-story');b.addEventListener('click',()=>chooseLesson(i));return b;}));
  $('#lesson-play').addEventListener('click',()=>{
    if(preference.matches) return;
    if(playing) {stopLesson();$('#lesson-status').textContent='Đã tạm dừng.';return;}
    if(stageIndex === data.lessons[lessonIndex].steps.length-1) showStage(0);
    playing=true;syncLessonControls();scheduleLesson();$('#lesson-status').textContent='Đang chạy mô phỏng. Bấm Tạm dừng để đọc kỹ.';
  });
  $('#lesson-prev').addEventListener('click',()=>chooseStage(stageIndex-1));$('#lesson-next').addEventListener('click',()=>chooseStage(stageIndex+1));$('#lesson-reset').addEventListener('click',()=>chooseStage(0));
  $('#lesson-speed').addEventListener('change',()=>{if(playing) scheduleLesson();});
  $('#map-motion').addEventListener('click',()=>{mapEnabled=!mapEnabled;syncMap();});
  preference.addEventListener('change',()=>{if(preference.matches) {stopLesson();$('#lesson-status').textContent='Đã giảm chuyển động theo thiết bị. Đọc từng bước vẫn hoạt động.';}syncMap();syncLessonControls();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden && playing) {stopLesson();$('#lesson-status').textContent='Đã tạm dừng khi bạn chuyển thẻ.';}syncMap();});
  if('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.target.matches('.overview-board')) {mapVisible=entry.isIntersecting;syncMap();}
      if(entry.target.matches('.lesson-player') && !entry.isIntersecting && playing) {stopLesson();$('#lesson-status').textContent='Đã tạm dừng khi mô phỏng ra ngoài màn hình.';}
    }),{threshold:0});observer.observe($('.overview-board'));observer.observe($('.lesson-player'));
  } else {mapVisible=true;syncMap();}
  $('#glossary-list').replaceChildren(...data.glossary.flatMap(([term,description])=>[el('dt','',term),el('dd','',description)]));
  chooseLesson(0);
  if('ResizeObserver' in window) new ResizeObserver(alignCurrentStage).observe($('#lesson-stages'));
  else window.addEventListener('resize',alignCurrentStage);

  // Retrieval workbench: deliberately synthetic; mirrors current candidate-loop semantics.
  const documents=[
    {id:'D1',title:'Hướng dẫn học phí',sim:.91,keyword:null,visibility:'public'},
    {id:'D2',title:'Đổi lịch học / điều kiện liên quan',sim:.72,keyword:1,visibility:'public'},
    {id:'D3',title:'QĐ-HB-2026 · Quy định học bù',sim:null,keyword:0,visibility:'public'},
    {id:'D4',title:'Quy trình hỗ trợ nội bộ (giả)',sim:.98,keyword:2,visibility:'internal'},
    {id:'D5',title:'Thông tin không liên quan',sim:.22,keyword:null,visibility:'public'}
  ];
  function renderFusion() {
    const union=$('#fusion-mode').value === 'union', admin=$('#visibility-mode').value === 'admin';
    const eligible=documents.filter(doc=>admin || doc.visibility === 'public');
    const vectors=eligible.filter(doc=>doc.sim !== null).sort((a,b)=>b.sim-a.sim);
    const lexical=eligible.filter(doc=>doc.keyword !== null).sort((a,b)=>a.keyword-b.keyword);
    const vectorRank=new Map(vectors.map((doc,i)=>[doc.id,i]));
    const keywordRank=new Map(lexical.map((doc,i)=>[doc.id,i]));
    const candidates=union?eligible.filter(doc=>(doc.sim !== null && doc.sim >= .4) || doc.keyword !== null):vectors.filter(doc=>doc.sim >= .4);
    const ranked=candidates.map(doc=>({...doc,score:(vectorRank.has(doc.id) && doc.sim >= .4 ? 1/(60+vectorRank.get(doc.id)):0)+(keywordRank.has(doc.id)?1/(60+keywordRank.get(doc.id)):0)})).sort((a,b)=>b.score-a.score || a.id.localeCompare(b.id));
    const included=new Set(ranked.map(doc=>doc.id));
    $('#rag-candidates').replaceChildren(...documents.map(doc=>{
      const row=el('tr');row.dataset.doc=doc.id;
      let verdict=included.has(doc.id)?'Được xếp hạng':!eligible.includes(doc)?'Bị lọc: không có quyền':doc.id === 'D3'?'Bị bỏ: chỉ có keyword':'Bị lọc: similarity thấp';
      for(const value of [doc.id,doc.title,doc.sim === null?'Không trong tập vector':doc.sim.toFixed(2),doc.keyword === null?'Không khớp':String(doc.keyword+1),doc.visibility,verdict]) row.append(el('td','',value));
      row.classList.toggle('row-missing',doc.id === 'D3' && !included.has(doc.id));row.classList.toggle('row-restored',doc.id === 'D3' && included.has(doc.id));return row;
    }));
    $('#rag-ranking').replaceChildren(...ranked.map(doc=>{const li=el('li','',doc.id+' · '+doc.title);li.dataset.doc=doc.id;li.append(el('span','rank-score','RRF '+doc.score.toFixed(5)));return li;}));
    $('#rag-diagnosis').textContent=union?'D3 đã vào tập được xếp hạng vì có tín hiệu lexical. Đây là thiết kế đề xuất, chưa phải kết quả đã sửa/đo của backend. Nếu top-k quá nhỏ, candidate vẫn có thể không vào context.':'D3 có match keyword nhưng không được duyệt vì vòng lặp hiện tại chỉ chạy trên vec_rows. Cộng keyword mạnh hơn không cứu một ID vắng khỏi candidate pool.';
  }
  $('#fusion-mode').addEventListener('change',renderFusion);$('#visibility-mode').addEventListener('change',renderFusion);renderFusion();

  const graphNodes=['load_state','check_handoff','prepare_history','choose_response','call_model','check_output','prepare_result'];
  const graphScenarios={
    llm:{path:graphNodes,route:'llm',mode:'knowledge_with_sources',action:'reply',note:'Nhánh có nguồn và cần model đi qua đủ bảy node. Retrieval diễn ra trong choose_response, sau đó call_model sinh draft và check_output kiểm bản nháp.'},
    template:{path:['load_state','check_handoff','prepare_history','choose_response','prepare_result'],route:'template',mode:'welcome',action:'reply',note:'Welcome postback có câu mẫu: choose_response → prepare_result. Không chạy call_model hoặc check_output của nhánh model; prepare_result vẫn áp phần disclosure/giao vận phù hợp.'},
    handoff:{path:['load_state','check_handoff','prepare_result'],route:'stop',mode:'handoff_active',action:'none',note:'Tình huống handoff đã bật: bot bỏ qua history/model và kết thúc không gửi câu mới. Đây là handoff flag của ứng dụng, không phải demo interrupt()/Command.'}
  };
  function renderGraph() {
    const scenario=graphScenarios[$('#graph-scenario').value];
    $('#graph-path').replaceChildren(...graphNodes.map((name,i)=>{const active=scenario.path.includes(name);const item=el('li',active?'path-active':'path-skipped');item.append(el('span','graph-number',String(i+1).padStart(2,'0')),el('strong','',name),el('small','',active?'Đi qua':'Bỏ qua'));return item;}));
    $('#graph-diagnosis').textContent=scenario.note;
    $('#graph-state').textContent=JSON.stringify({turn_id:'turn-demo-001',conversation_id:'conversation-demo',route:scenario.route,mode:scenario.mode,action:scenario.action,next:'END',note:'State giả để học, không phải kết quả backend'},null,2);
  }
  $('#graph-scenario').addEventListener('change',renderGraph);renderGraph();
  let checkpoint={saved:false,crashed:false,resumed:false};
  function renderCheckpoint(message) {
    $('#checkpoint-state').textContent=JSON.stringify({thread_id:'turn:turn-demo-001',saved:checkpoint.saved,last_completed:checkpoint.saved?'prepare_history':null,snapshot_next:checkpoint.saved?['choose_response']:[],worker:checkpoint.crashed?'đã dừng':'đang sẵn sàng',resumed:checkpoint.resumed,external_messages_sent:0},null,2);
    $('#checkpoint-resume').disabled=!checkpoint.saved || !checkpoint.crashed;
    $('#checkpoint-note').textContent=message || 'Bấm lưu → giả lập dừng → tiếp tục. Không ghi PostgreSQL hoặc gửi tin thật.';
  }
  $('#checkpoint-save').addEventListener('click',()=>{checkpoint={saved:true,crashed:false,resumed:false};renderCheckpoint('Đã tạo snapshot giả sau prepare_history; node tiếp theo là choose_response.');});
  $('#checkpoint-crash').addEventListener('click',()=>{checkpoint.crashed=true;renderCheckpoint(checkpoint.saved?'Worker giả đã dừng; checkpoint vẫn còn để tiếp tục cùng turn.':'Chưa có snapshot giả: cần bắt đầu/lưu lại trước khi minh họa resume.');});
  $('#checkpoint-resume').addEventListener('click',()=>{if(!checkpoint.saved || !checkpoint.crashed) return;checkpoint.crashed=false;checkpoint.resumed=true;renderCheckpoint('Khôi phục snapshot và tiếp tục từ choose_response bằng cùng thread, tương ứng ainvoke(None). Chưa có side effect gửi tin; outbox là lớp riêng.');});
  $('#checkpoint-reset').addEventListener('click',()=>{checkpoint={saved:false,crashed:false,resumed:false};renderCheckpoint();});renderCheckpoint();

  const traceCases={
    healthy:{hits:3,generation:1350,queue:120,flags:[],outcome:'reply',retrieval:180},
    retrieval:{hits:0,generation:0,queue:120,flags:['no_verified_source'],outcome:'template',retrieval:180},
    slow:{hits:3,generation:6200,queue:120,flags:[],outcome:'reply',retrieval:180},
    guard:{hits:3,generation:1350,queue:120,flags:['invalid_citation_removed'],outcome:'reply_with_flags',retrieval:180}
  };
  let traceIndex=0;
  function observations() {
    const c=traceCases[$('#trace-case').value];
    return [
      {name:'grounding-retrieval',type:'retriever',ms:c.retrieval,meta:{hits:c.hits,web_hits:0,web_allowed:false},diagnosis:c.hits?'Có hit chưa chứng minh đúng nguồn. Cần kiểm relevance/corpus version và những đoạn thật đã được đưa vào prompt.':'Không có nguồn. Xem ingest, query, quyền, candidate/gate trước khi đổi model. Strict có thể trả template mà không chạy generation.'},
      {name:'chat-completion',type:'generation',ms:c.generation,meta:{model:'Qwen3-4B-Instruct-2507 (minh họa)',prompt_version:'demo-v1',input_tokens:c.generation?620:null,output_tokens:c.generation?110:null,called:!!c.generation},diagnosis:!c.generation?'Nhánh này không gọi model. Không có generation không tự là lỗi tracing; xem route/template.':c.generation>5000?'Generation là phần chậm trong ví dụ này. Kiểm context length, output budget, cold load, VRAM/concurrency và provider; không đổ cho SQL khi retrieval ngắn.':'Generation có thời gian/token giả. Token không tự quy thành cost GPU local; source model/prompt/version vẫn phải có bằng chứng.'},
      {name:'output-check',type:'guardrail',ms:c.generation?14:0,meta:{flags:c.flags,scope:'kiểm theo luật; không chứng minh mọi claim'},diagnosis:c.flags.includes('invalid_citation_removed')?'Bản nháp có citation ngoài whitelist. Guard ghi flag/loại phần không hợp lệ; vẫn cần kiểm claim và nguồn còn lại, không gắn nhãn cả đáp án là đã xác minh.':'Gate pass hoặc không chạy cần đọc theo route. Một span guardrail không phải một score accuracy hay một LLM judge đầy đủ.'},
      {name:'deliver-response',type:'tool',ms:90,meta:{parts:1,outcome:'sent (giả)',turn_outcome:c.outcome},diagnosis:'Đây là lớp giao vận. Model sinh xong khác với tin đã gửi và khác với người dùng đã đọc. Outbox/receipt mới xử lý retry; trace ID chỉ hỗ trợ liên kết.'}
    ];
  }
  function showObservation(index) {
    traceIndex=index;const c=traceCases[$('#trace-case').value],o=observations()[index];
    $('#trace-observation-title').textContent=o.name+' / '+o.type;
    $('#trace-diagnosis').textContent=o.diagnosis;
    const payload={example_only:true,trace_id:'synthetic-trace-001',session_id:'conversation-demo',user_id:'hmac-demo',name:o.name,type:o.type,duration_ms:o.ms,queue_wait_ms:c.queue,metadata:o.meta,input:null,output:null};
    if($('#trace-capture').checked) {payload.input='Nội dung giả: người dùng [PHONE] hỏi quy định học bù.';payload.output='Chỉ là nội dung giả đã che dữ liệu; không phải trace được export.';}
    $('#trace-json').textContent=JSON.stringify(payload,null,2);
    $$('#trace-spans button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i === index)));
  }
  function renderTrace() {
    const list=observations();const max=Math.max(...list.map(o=>o.ms),1);
    $('#trace-spans').replaceChildren(...list.map((o,i)=>{
      const b=el('button','trace-span');b.type='button';b.dataset.observation=o.name;b.setAttribute('aria-pressed',String(i === traceIndex));b.setAttribute('aria-controls','trace-json trace-diagnosis');
      const heading=el('span','trace-span-title');heading.append(el('strong','',o.name),el('small','',o.type+' · '+(o.ms?o.ms+' ms':'không chạy')));
      const rail=el('span','trace-rail');rail.setAttribute('aria-hidden','true');const bar=el('span','trace-bar');bar.style.width=Math.max(2,o.ms/max*100)+'%';rail.append(bar);b.append(heading,rail);b.addEventListener('click',()=>showObservation(i));return b;
    }));showObservation(traceIndex);
  }
  $('#trace-case').addEventListener('change',()=>{traceIndex=0;renderTrace();});$('#trace-capture').addEventListener('change',()=>showObservation(traceIndex));renderTrace();

  const storageKey='fanpage-ai-fieldnotes-progress-v1';let learned=new Set(),storageAvailable=true,category='all';
  try {const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');if(Array.isArray(saved)) learned=new Set(saved.filter(id=>data.questions.some(q=>q.id === id)));}catch{storageAvailable=false;}
  function updateProgress() {$('#progress-text').textContent=learned.size+' / '+data.questions.length;$('#progress').value=learned.size;if(!storageAvailable) $('#storage-note').textContent='Trình duyệt chặn lưu tiến độ. Bạn vẫn đánh dấu được trong phiên này.';}
  function saveProgress() {try{localStorage.setItem(storageKey,JSON.stringify([...learned]));storageAvailable=true;}catch{storageAvailable=false;}updateProgress();}
  function updateExpand() {const items=$$('.question:not([hidden])'),open=items.length>0 && items.every(item=>item.open);$('#toggle-answers').textContent=open?'Thu tất cả đáp án':'Mở tất cả đáp án';$('#toggle-answers').setAttribute('aria-expanded',String(open));}
  function applyFilters() {
    const words=normalize($('#search').value.trim()).split(/\s+/).filter(Boolean),review=$('#review-filter').value;let count=0;
    data.questions.forEach(q=>{
      const hay=normalize([q.title,q.answer,q.deep,q.detail,q.pitfall,q.source,categories[q.category]].join(' '));
      const visible=(category === 'all' || category === q.category) && words.every(word=>hay.includes(word)) && (review === 'all' || (review === 'learned'?learned.has(q.id):!learned.has(q.id)));
      const item=$('#question-'+q.id);if(!visible && item.contains(document.activeElement)) $('#review-filter').focus();item.hidden=!visible;if(visible) count++;
    });$('#result-count').textContent=count+' / '+data.questions.length+' câu hỏi';$('#empty-state').hidden=count!==0;$('#toggle-answers').disabled=count===0;updateExpand();
  }
  function resetFilters() {category='all';$('#search').value='';$('#review-filter').value='all';$$('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category === 'all')));applyFilters();}
  $('#question-list').replaceChildren(...data.questions.map(q=>{
    const item=el('details','question');item.id='question-'+q.id;item.classList.toggle('is-learned',learned.has(q.id));
    const summary=el('summary');const heading=el('span','q-heading',q.title);heading.append(el('small','',categories[q.category]+' · Source + phỏng vấn'));
    const toggle=el('span','q-toggle','+');toggle.setAttribute('aria-hidden','true');summary.append(el('span','q-number',String(q.id).padStart(2,'0')),heading,toggle);
    const body=el('div','q-answer');body.append(el('span','answer-label','Gợi ý trả lời · Nói bằng lời của bạn'),el('p','',q.answer));
    const deep=el('div','deep-question');deep.append(el('strong','','Hỏi sâu: '+q.deep),document.createTextNode(q.detail));body.append(deep,el('p','pitfall','Dễ nói sai: '+q.pitfall));
    const footer=el('div','q-footer'),source=el('span','source-links');source.append(sourceAnchor(q.source));
    const label=el('label','learned-control'),input=el('input');input.type='checkbox';input.checked=learned.has(q.id);input.setAttribute('aria-label','Đánh dấu đã ôn câu '+q.id);
    input.addEventListener('change',()=>{if(input.checked) learned.add(q.id);else learned.delete(q.id);item.classList.toggle('is-learned',input.checked);saveProgress();applyFilters();});
    label.append(input,document.createTextNode('Đã ôn'));footer.append(source,label);body.append(footer);item.append(summary,body);item.addEventListener('toggle',updateExpand);return item;
  }));
  $$('[data-category]').forEach(button=>button.addEventListener('click',()=>{category=button.dataset.category;$$('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));applyFilters();}));
  $('#search').addEventListener('input',applyFilters);$('#review-filter').addEventListener('change',applyFilters);$('#clear-filters').addEventListener('click',()=>{resetFilters();$('#search').focus();});
  $('#toggle-answers').addEventListener('click',()=>{const items=$$('.question:not([hidden])'),open=!items.every(item=>item.open);items.forEach(item=>{item.open=open;});updateExpand();});
  $('#reset-progress').addEventListener('click',()=>{if(learned.size && !confirm('Xóa dấu đã ôn trong trình duyệt này?')) return;learned.clear();saveProgress();$$('.learned-control input').forEach(input=>{input.checked=false;});$$('.question').forEach(item=>item.classList.remove('is-learned'));applyFilters();$('#status').textContent='Đã đặt lại tiến độ.';});
  updateProgress();applyFilters();

  let practiceIndex=0,remaining=90,timer=null,deadline=0;
  const drawTimer=()=>{$('#timer').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');};
  const stopTimer=()=>{if(timer!==null) clearInterval(timer);timer=null;};
  function renderPractice() {const q=data.questions[practiceIndex];stopTimer();remaining=90;drawTimer();$('#start-timer').textContent='Bắt đầu 90 giây';$('#timer-status').textContent='';$('#practice-question').textContent=q.title;$('#practice-category').textContent=categories[q.category]+' / Câu '+q.id;$('#practice-answer-text').textContent=q.answer;$('#practice-answer').hidden=true;$('#reveal-answer').textContent='Xem gợi ý';$('#reveal-answer').setAttribute('aria-expanded','false');}
  $('#next-question').addEventListener('click',()=>{const offset=1+Math.floor(Math.random()*(data.questions.length-1));practiceIndex=(practiceIndex+offset)%data.questions.length;renderPractice();});
  $('#reveal-answer').addEventListener('click',()=>{const hidden=!$('#practice-answer').hidden;$('#practice-answer').hidden=hidden;$('#reveal-answer').textContent=hidden?'Xem gợi ý':'Ẩn gợi ý';$('#reveal-answer').setAttribute('aria-expanded',String(!hidden));});
  $('#start-timer').addEventListener('click',()=>{
    if(timer!==null) {remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));stopTimer();drawTimer();$('#start-timer').textContent='Tiếp tục';$('#timer-status').textContent='Đã tạm dừng.';return;}
    if(remaining===0) remaining=90;deadline=Date.now()+remaining*1000;drawTimer();$('#start-timer').textContent='Tạm dừng';$('#timer-status').textContent='Đang tính giờ.';
    timer=setInterval(()=>{remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));drawTimer();if(remaining===0) {stopTimer();$('#start-timer').textContent='Luyện lại 90 giây';$('#timer-status').textContent='Hết 90 giây. Đối chiếu và thử giải thích gọn hơn.';}},250);
  });renderPractice();
  const paths=['app/conversation/graph.py','app/conversation/state.py','app/rag/ingest.py','app/rag/parsing.py','app/rag/store.py','app/rag/retriever.py','app/providers/llm.py','app/observability/tracing.py','app/observability/redaction.py','app/workers/processor.py','evaluation/scripts/compare.py','app/admin/service.py'];
  $('#repo-sources').replaceChildren(...paths.map(sourceAnchor));

  function openQuestionHash() {if(!location.hash.startsWith('#question-')) return;const target=document.getElementById(location.hash.slice(1));if(!target?.classList.contains('question')) return;resetFilters();target.open=true;target.scrollIntoView();}
  window.addEventListener('hashchange',openQuestionHash);openQuestionHash();
  let printing=false,printState=[];
  window.addEventListener('beforeprint',()=>{if(printing) return;printing=true;stopLesson();printState=$$('details').map(item=>({item,open:item.open,hidden:item.hidden}));printState.forEach(({item})=>{item.open=true;item.hidden=false;});});
  window.addEventListener('afterprint',()=>{if(!printing) return;printing=false;printState.forEach(({item,open,hidden})=>{item.open=open;item.hidden=hidden;});updateExpand();});
  $('#print-button').addEventListener('click',()=>window.print());
  if('IntersectionObserver' in window) {const observer=new IntersectionObserver(entries=>{const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);if(!visible.length) return;$$('.sidebar nav a').forEach(link=>{if(link.hash==='#'+visible[0].target.id) link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});},{rootMargin:'-140px 0px -45% 0px',threshold:0});$$('.section').forEach(section=>observer.observe(section));}
}());
