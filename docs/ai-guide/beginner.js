(function () {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const create = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  // These are teaching stages, not additional LangGraph nodes or live requests.
  const stages = {
    message: {
      label:'Khách gửi tin', owner:'Frontend · phần người dùng nhìn thấy', title:'1. Bắt đầu từ một câu hỏi của khách.',
      story:'Học viên gõ câu hỏi rồi bấm Gửi. Giao diện chỉ thu nhận nội dung và hiển thị trạng thái; đến đây chưa có AI tạo câu trả lời.',
      input:'Một câu hỏi do người dùng gõ.', process:'Messenger chuyển sự kiện tới webhook, hoặc widget gửi yêu cầu theo API của ứng dụng.', output:'Backend nhận một sự kiện/yêu cầu cần được xác minh.',
      why:'Tách thao tác của người dùng với việc xử lý phía server. Giao diện không giữ khóa model hoặc tự cấp quyền xem tài liệu.',
      term:'Frontend = phần giao diện tương tác với người dùng.', read:1,
      observation:'Ở phần tiếp nhận, cần liên kết được yêu cầu với hội thoại và turn; root trace của repo được tạo quanh xử lý turn phía worker.'
    },
    receive: {
      label:'Server ghi nhận', owner:'Backend · API và database', title:'2. Nhận đúng yêu cầu, ghi lại công việc.',
      story:'Backend kiểm sự kiện hoặc phiên truy cập theo cửa vào, lưu tin và công việc bền vững. Báo nhận xong không có nghĩa là model đã trả lời xong.',
      input:'Sự kiện hoặc yêu cầu gửi tin từ cửa vào của ứng dụng.', process:'Xác minh, kiểm quyền và ID liên quan; ghi inbound cùng công việc cần xử lý vào PostgreSQL.', output:'Có thông tin hội thoại/turn và công việc đang chờ worker.',
      why:'Nếu xử lý AI lâu hoặc tiến trình dừng, công việc không chỉ nằm trong RAM và biến mất. Đây cũng là nơi chặn yêu cầu không hợp lệ.',
      term:'API = giao diện trao đổi giữa các chương trình; database = nơi lưu thông tin.', read:1,
      observation:'Dùng ID liên kết để phân biệt thời điểm nhận tin, thời gian chờ việc và thời gian thực thi. Không coi tất cả là latency của LLM.'
    },
    worker: {
      label:'Worker nhận việc', owner:'Backend · xử lý nền', title:'3. Worker lấy công việc ra khỏi hàng đợi.',
      story:'Hãy nghĩ tới nhân viên lấy một phiếu chờ để giải quyết. Worker giữ lease và chạy turn; đây vẫn là chương trình thông thường, chưa phải model đang suy nghĩ.',
      input:'Một công việc đang chờ trong queue.', process:'Nhận lease, lấy dữ liệu cần thiết và bắt đầu quy trình của turn; xử lý thứ tự/retry theo code.', output:'Turn đang được worker xử lý.',
      why:'Tránh buộc request nhận tin phải chờ toàn bộ bước AI. Có thể theo dõi việc đang chờ, bị lỗi hoặc cần thử lại.',
      term:'Queue = hàng đợi công việc; worker = tiến trình thực hiện công việc.', read:8,
      observation:'Khi bật tracing, root process-chat-turn liên kết các observation của turn. Thời gian queue wait là thông tin riêng, không phải generation time.'
    },
    route: {
      label:'Chọn nhánh', owner:'LangGraph · điều phối', title:'4. Trước khi trả lời, xét xem bot có nên nói không.',
      story:'Graph nạp trạng thái, kiểm handoff và chuẩn bị lịch sử cần thiết. Nếu không có nhân viên tiếp quản, nó đi tiếp tới choose_response để tìm cách đáp phù hợp.',
      input:'Turn, trạng thái hội thoại và cờ handoff.', process:'Đi qua load_state → check_handoff → prepare_history; choose_response chọn nhánh theo nghiệp vụ.', output:'Được phép tiếp tục xử lý câu hỏi, chưa có đáp án cuối.',
      why:'Không phải mọi tin đều nên gọi model. Một quy trình rõ giúp áp luật nghiệp vụ và kiểm được đường đi.',
      term:'State = dữ liệu hiện tại; node = bước xử lý; edge = đường nối bước.', read:7,
      observation:'Route giúp giải thích vì sao có hoặc không có generation. Checkpoint thuộc tiến trình graph, khác với trace quan sát.'
    },
    retrieve: {
      label:'Tìm nguồn RAG', owner:'RAG · trong choose_response', title:'5. Lấy quy định phù hợp từ kho được phép.',
      story:'Hệ thống tìm những đoạn có thể trả lời câu hỏi, thay vì gửi toàn bộ tài liệu cho model. Ở ví dụ này, đoạn public S1 nói học viên đăng ký với hỗ trợ và lịch tùy lớp còn chỗ.',
      input:'Câu hỏi và kho tài liệu đã chuẩn bị từ đường A.', process:'Tìm theo các nguồn được cấu hình, áp quyền và gate, xếp hạng rồi chọn đoạn phù hợp. Retrieval nằm bên trong choose_response.', output:'Nguồn giả S1: “Đăng ký học bù với hỗ trợ; lịch tùy lớp còn chỗ.”',
      why:'Model cần dữ kiện cụ thể của trung tâm. Quyền và phiên bản nguồn phải được kiểm, không dựa vào việc model biết giữ bí mật.',
      term:'Retrieval = truy hồi/tìm nguồn; embedding = vector biểu diễn nội dung để so độ gần.', read:5,
      observation:'Retriever observation có thể ghi số hit và metadata. Có hit chưa chứng minh nguồn thật sự trả lời đúng câu hỏi hoặc đã được đưa vào prompt.'
    },
    prompt: {
      label:'Ghép đầu vào', owner:'Backend · chuẩn bị cho LLM', title:'6. Đặt câu hỏi và nguồn vào gói đầu vào của model.',
      story:'Backend ghép chỉ dẫn, phần lịch sử cần dùng, nguồn S1 và câu hỏi. Những tài liệu còn nằm trong database mà chưa được đưa vào đây thì model không nhìn thấy ở lần gọi này.',
      input:'Chỉ dẫn hệ thống + lịch sử cần dùng + nguồn S1 + câu hỏi.', process:'Giữ điều kiện quan trọng, đánh dấu nguồn và kiểm budget đầu vào/đầu ra theo model/provider.', output:'Prompt/message chứa đủ ngữ cảnh được phép để model viết bản nháp.',
      why:'Chọn nguồn đúng nhưng bỏ mất điều kiện khi xây context vẫn có thể tạo đáp án sai. Cần xem chính đầu vào model, không chỉ danh sách tìm kiếm.',
      term:'Prompt = đầu vào chỉ dẫn; context = thông tin model có trong lần gọi.', read:3,
      observation:'Phiên bản prompt/model hữu ích để so lần chạy. Với metadata-only mặc định, không có toàn bộ prompt trong trace để đọc.'
    },
    generate: {
      label:'LLM viết nháp', owner:'LLM · call_model', title:'7. Model diễn đạt câu trả lời từ đầu vào.',
      story:'Đến đây mới gọi model. Nó sinh câu trả lời theo các token tiếp theo; nguồn giúp bám dữ kiện nhưng không biến bản nháp thành sự thật đã xác minh.',
      input:'Prompt có câu hỏi, chỉ dẫn và nguồn S1.', process:'Provider gọi model được cấu hình; model sinh văn bản. Trang học chỉ hiển thị nội dung đã viết sẵn.', output:'Nháp giả: “Bạn có thể liên hệ hỗ trợ để đăng ký học bù; lịch được xác nhận theo lớp còn chỗ [S1].”',
      why:'LLM giúp chuyển đoạn quy định thành lời giải thích dễ hiểu. Nó không được tự quyết chính sách hay bảo đảm lịch còn chỗ.',
      term:'Generation = sinh nội dung; token = đơn vị văn bản model xử lý.', read:3,
      observation:'Generation observation có thể ghi model, token usage và thời gian. Token không tự quy ra hóa đơn GPU local; văn bản trôi chảy không phải điểm accuracy.'
    },
    guard: {
      label:'Kiểm bản nháp', owner:'Backend · check_output / prepare_result', title:'8. Kiểm kết quả rồi chuẩn bị phản hồi.',
      story:'Ứng dụng kiểm các luật đầu ra, citation/URL và chuẩn bị kết quả cho lớp giao vận. Kiểm được mã nguồn không có nghĩa là đã chứng minh mọi câu đều đúng.',
      input:'Bản nháp từ model và danh sách nguồn cho phép.', process:'check_output áp kiểm tra theo luật; prepare_result chuẩn bị action, các phần phản hồi và outcome.', output:'Một quyết định reply cùng nội dung đã qua các kiểm tra của ứng dụng.',
      why:'Không giao toàn quyền cho model gửi thẳng. Vẫn cần đánh giá từng claim có được nguồn hỗ trợ và có bỏ sót điều kiện không.',
      term:'Guardrail = kiểm soát theo luật; citation = tham chiếu tới nguồn.', read:6,
      observation:'Observation output-check có thể ghi flag như citation không hợp lệ. Guard pass không phải bằng chứng mọi claim đều đúng.'
    },
    deliver: {
      label:'Giao phản hồi', owner:'Worker · outbox / kênh giao tin', title:'9. Gửi câu trả lời là một công việc riêng.',
      story:'Graph kết thúc mới có kết quả cần giao. Worker lưu quyết định và dùng cơ chế giao tin của ứng dụng để phản hồi qua Meta hoặc widget.',
      input:'Action reply và các phần nội dung đã chuẩn bị.', process:'Lưu quyết định/outbox, kiểm điều kiện gửi và theo dõi kết quả/retry theo kênh.', output:'Một kết quả giao phản hồi; trang này chỉ mô phỏng, không gửi tin thật.',
      why:'Model xong không có nghĩa khách đã nhận. Retry và tác dụng bên ngoài cần theo dõi riêng; checkpoint không bảo đảm gửi đúng một lần.',
      term:'Outbox = nơi theo dõi phản hồi cần giao; idempotency = cách tránh lặp tác dụng khi thử lại phù hợp.', read:8,
      observation:'Tool observation deliver-response giúp phân biệt generation với giao vận. Trạng thái đã gửi, đã giao và đã đọc không đồng nhất.'
    },
    display: {
      label:'Khách đọc đáp án', owner:'Frontend · kết quả hiển thị', title:'10. Người dùng nhìn thấy câu trả lời có điều kiện.',
      story:'Trong kịch bản thành công giả định, giao diện hiển thị phản hồi. Học viên hiểu cần liên hệ hỗ trợ và lịch còn tùy chỗ trống, thay vì nhận một lời bảo đảm không có căn cứ.',
      input:'Phản hồi đã được giao thành công trong kịch bản minh họa.', process:'Kênh chat/widget hiển thị nội dung để khách đọc và hỏi tiếp.', output:'Khách biết bước tiếp theo: liên hệ hỗ trợ để xác nhận lịch học bù.',
      why:'Đích đến là hành động rõ ràng và đúng nghiệp vụ. Phải kiểm giao diện thực tế, không chỉ kiểm backend trả HTTP 200.',
      term:'End-to-end = kiểm hành trình từ thao tác đầu đến kết quả người dùng thấy.', read:10,
      observation:'Feedback của quản trị/người dùng là một tín hiệu đánh giá khi được thu thập. Trace thành công chưa đủ để kết luận người dùng đã hiểu hoặc đáp án đúng.'
    },
    noSource: {
      label:'Không đủ nguồn', owner:'RAG · nhánh thiếu bằng chứng', title:'5. Kho nguồn không có quy định trả lời điều này.',
      story:'Khách hỏi mức phí học bù, nhưng nguồn chỉ nói cách đăng ký và điều kiện còn chỗ. Một đoạn liên quan đến học bù chưa phải bằng chứng cho số tiền.',
      input:'Câu hỏi về mức phí; kho nguồn giả không chứa mức phí.', process:'Tìm, lọc và kiểm xem nguồn có hỗ trợ câu hỏi không. Kịch bản strict coi bằng chứng hiện có là không đủ.', output:'Không có nguồn xác minh mức phí; chưa có cơ sở để đưa ra con số.',
      why:'Đừng biến similarity cao thành quyền đoán. Có chữ “học bù” trong tài liệu không có nghĩa mọi câu hỏi về học bù đều trả lời được.',
      term:'Abstention = không khẳng định khi thiếu bằng chứng.', read:6,
      observation:'Retriever có thể có hit liên quan nhưng thiếu dữ kiện cần thiết. Cần phân biệt tìm thấy đoạn với tìm được bằng chứng trả lời.'
    },
    fallback: {
      label:'Dùng câu mẫu', owner:'LangGraph · nhánh strict / template', title:'6. Không gọi model để bịa một mức phí.',
      story:'Trong tình huống strict minh họa, ứng dụng chọn câu mẫu báo chưa có thông tin và hướng khách liên hệ hỗ trợ. Nhánh này bỏ qua call_model và check_output của nhánh model; prepare_result vẫn chuẩn bị kết quả phù hợp.',
      input:'Thiếu nguồn xác minh phí.', process:'choose_response chọn template; đi tới prepare_result để tạo action và nội dung phản hồi.', output:'Câu mẫu giả: “Mình chưa có thông tin xác minh mức phí học bù. Bạn vui lòng liên hệ bộ phận hỗ trợ để được xác nhận.”',
      why:'Một câu trả lời thừa nhận giới hạn hữu ích hơn một con số trôi chảy nhưng sai. Đây là nhánh cố định để học, không phải kết quả chạy backend.',
      term:'Template / fallback = nội dung hoặc cách xử lý dự phòng do ứng dụng quy định.', read:7,
      observation:'Không có generation trong nhánh này là hợp lý. Đừng mặc định cho rằng thiếu observation LLM nghĩa là hệ thống tracing bị lỗi.'
    },
    displayMissing: {
      label:'Khách biết giới hạn', owner:'Frontend · kết quả hiển thị', title:'8. Khách nhận hướng dẫn xác nhận, không nhận con số bịa.',
      story:'Giả định giao tin thành công, khách thấy câu mẫu báo thiếu thông tin và biết cần hỏi hỗ trợ. Dừng ở đây là một kết quả được thiết kế, không phải bắt model trả lời bằng mọi giá.',
      input:'Câu mẫu đã giao thành công trong kịch bản giả.', process:'Hiển thị hướng dẫn hỏi bộ phận hỗ trợ.', output:'Không khẳng định mức phí chưa có nguồn.',
      why:'Đánh giá chatbot cần tính cả khả năng không trả lời khi thiếu bằng chứng, không chỉ tỷ lệ nó luôn sinh được văn bản.',
      term:'No-answer case = tình huống đúng ra không nên khẳng định đáp án.', read:10,
      observation:'Outcome template cần được đọc cùng câu hỏi và độ đầy đủ của nguồn. Không dùng một chỉ số “có trả lời” thay cho correctness.'
    },
    human: {
      label:'Handoff đã bật', owner:'LangGraph · check_handoff', title:'4. Nhân viên đang xử lý cuộc hội thoại.',
      story:'Graph thấy cờ handoff đang bật. Nó không cần tìm nguồn, ghép prompt hay gọi model; nhánh đi tới prepare_result với action none.',
      input:'Trạng thái hội thoại đã được nhân viên tiếp quản.', process:'load_state → check_handoff → prepare_result; bỏ qua history/retrieval/model của nhánh thường.', output:'action: none — không tạo tin trả lời mới từ bot.',
      why:'Ngăn bot chen lời nhân viên. Đây là handoff flag trong ứng dụng, không phải demo LangGraph interrupt()/Command hay tự động chuyển một người thật.',
      term:'Handoff = nhường/tiếp quản xử lý; ở đây trạng thái tiếp quản đã có sẵn.', read:7,
      observation:'Trace có thể cho biết route handoff/stop và không có generation. Điều đó giải thích bot im lặng đúng nghiệp vụ.'
    },
    quiet: {
      label:'Bot không gửi', owner:'Worker · kết quả không cần reply', title:'5. Kết thúc turn mà không chen thêm câu từ bot.',
      story:'Worker nhận quyết định không gửi. Cuộc chat để nhân viên tiếp tục; trang học không tự tạo thêm tin của nhân viên hay hứa họ đã phản hồi.',
      input:'Kết quả graph với action none.', process:'Ghi nhận turn theo luồng ứng dụng; không giao một phản hồi bot mới ra ngoài.', output:'Không có tin bot mới. Không có lần gọi model trong kịch bản này.',
      why:'Thành công nghiệp vụ đôi khi là không phát sinh hành động. Kiểm được điều không xảy ra cũng quan trọng như kiểm câu trả lời.',
      term:'Side effect = tác dụng ra bên ngoài, ví dụ gửi tin; nhánh này không gửi tin bot.', read:8,
      observation:'Đọc outcome cùng route để phân biệt bot chủ động nhường nhân viên với lỗi gửi tin. Không bịa một delivery thành công cho action none.'
    }
  };
  const cases = {
    known:{question:'Câu hỏi giả: “Em nghỉ buổi học thì có được học bù không?”', steps:['message','receive','worker','route','retrieve','prompt','generate','guard','deliver','display']},
    missing:{question:'Câu hỏi giả: “Mỗi buổi học bù phải đóng chính xác bao nhiêu tiền?” Kho giả chưa có mức phí.',steps:['message','receive','worker','route','noSource','fallback','deliver','displayMissing']},
    handoff:{question:'Trạng thái giả: nhân viên đã tiếp quản hội thoại. Bot cần nhường phần xử lý tiếp theo.',steps:['message','receive','worker','human','quiet']}
  };
  const player=$('#beginner-player'), preference=matchMedia('(prefers-reduced-motion: reduce)');
  let scenario='known', index=0, playing=false, timer=null;
  function controls() {
    $('#beginner-prev').disabled=index===0;
    $('#beginner-next').disabled=index===cases[scenario].steps.length-1;
    $('#beginner-bottom-prev').disabled=index===0;
    $('#beginner-bottom-next').disabled=index===cases[scenario].steps.length-1;
    $('#beginner-play').disabled=preference.matches;
    $('#beginner-play').setAttribute('aria-pressed',String(playing));
    $('#beginner-play').textContent=preference.matches?'Dùng nút để đọc từng bước':playing?'Tạm dừng để đọc':index===cases[scenario].steps.length-1?'Chạy lại từ đầu':'Chạy chậm từng bước';
    player.classList.toggle('beginner-playing',playing);
  }
  function stop() {if(timer!==null) clearTimeout(timer);timer=null;playing=false;controls();}
  function align() {
    const list=$('#beginner-stages'),item=list.children[index];
    if(item && getComputedStyle(list).display==='flex') list.scrollTo({left:Math.max(0,item.offsetLeft-(list.clientWidth-item.offsetWidth)/2),behavior:'auto'});
  }
  function show(next) {
    index=Math.max(0,Math.min(cases[scenario].steps.length-1,next));
    const step=stages[cases[scenario].steps[index]];
    $('#beginner-count').textContent='Bước '+(index+1)+' / '+cases[scenario].steps.length;
    for(const key of ['owner','story','input','process','output','why','term']) $('#beginner-'+key).textContent=step[key];
    // Stage numbering follows this scenario, whose length can differ from the normal route.
    $('#beginner-stage-title').textContent=(index+1)+'. '+step.title.replace(/^\d+\.\s*/, '');
    $('#beginner-observation').textContent=step.observation;
    $('#beginner-read').href='#nen-tang-'+step.read;
    $('#beginner-read').textContent='Đọc kỹ trong bài '+step.read+' ↗';
    $$('#beginner-stages button').forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===index));
      button.parentElement.classList.toggle('beginner-current',i===index);
      if(i===index) button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
    });
    controls();align();
  }
  function schedule() {
    if(timer!==null) clearTimeout(timer);
    timer=setTimeout(()=>{
      timer=null;show(index+1);
      if(index===cases[scenario].steps.length-1) {stop();$('#beginner-status').textContent='Đã hết tình huống. Thử tình huống khác để thấy những bước được bỏ qua.';}
      else if(playing) schedule();
    },10000);
  }
  function selectStage(next) {stop();show(next);$('#beginner-status').textContent='Đang đọc bước '+(index+1)+'. Bạn có thể đọc chậm theo nhịp của mình.';}
  function selectCase() {
    stop();scenario=$('#beginner-scenario').value;
    $('#beginner-question').textContent=cases[scenario].question;
    $('#beginner-stages').replaceChildren(...cases[scenario].steps.map((key,i)=>{
      const li=create('li'),button=create('button');button.type='button';
      button.setAttribute('aria-controls','beginner-stage-title beginner-story');
      button.append(create('span',String(i+1).padStart(2,'0'),'beginner-step-number'),create('span',stages[key].label));
      button.addEventListener('click',()=>selectStage(i));li.append(button);return li;
    }));
    show(0);$('#beginner-status').textContent='Bắt đầu bằng nút → hoặc chọn một bước. Mọi nội dung và kết quả đều là mô phỏng.';
  }
  $('#beginner-scenario').addEventListener('change',selectCase);
  $('#beginner-prev').addEventListener('click',()=>selectStage(index-1));
  $('#beginner-next').addEventListener('click',()=>selectStage(index+1));
  $('#beginner-reset').addEventListener('click',()=>selectStage(0));
  $('#beginner-bottom-prev').addEventListener('click',()=>{selectStage(index-1);$('#beginner-stage-title').scrollIntoView({block:'start'});});
  $('#beginner-bottom-next').addEventListener('click',()=>{selectStage(index+1);$('#beginner-stage-title').scrollIntoView({block:'start'});});
  $('#beginner-play').addEventListener('click',()=>{
    if(preference.matches) return;
    if(playing) {stop();$('#beginner-status').textContent='Đã tạm dừng để đọc.';return;}
    if(index===cases[scenario].steps.length-1) show(0);
    playing=true;controls();schedule();$('#beginner-status').textContent='Tự chuyển mỗi 10 giây. Bấm Tạm dừng để đọc kỹ hơn.';
  });
  const pause=message=>{if(playing){stop();$('#beginner-status').textContent=message;}};
  preference.addEventListener('change',()=>{if(preference.matches) pause('Đã dừng theo cài đặt giảm chuyển động. Bạn vẫn đọc bằng nút bước tiếp.');controls();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause('Đã dừng khi chuyển thẻ trình duyệt.');});
  window.addEventListener('beforeprint',()=>pause('Đã dừng để in.'));
  if('IntersectionObserver' in window) new IntersectionObserver(entries=>{if(!entries[0].isIntersecting) pause('Đã dừng khi luồng ra ngoài màn hình.');}).observe(player);
  if('ResizeObserver' in window) new ResizeObserver(align).observe($('#beginner-stages'));
  else window.addEventListener('resize',align);
  const chapters=$$('.foundation');
  function syncExpand() {const all=chapters.every(item=>item.open);$('#foundation-toggle').textContent=all?'Thu gọn 12 bài':'Mở toàn bộ 12 bài';$('#foundation-toggle').setAttribute('aria-expanded',String(all));}
  $('#foundation-toggle').addEventListener('click',()=>{const open=!chapters.every(item=>item.open);chapters.forEach(item=>{item.open=open;});syncExpand();});
  chapters.forEach(item=>item.addEventListener('toggle',syncExpand));
  function openChapterHash() {const chapter=document.getElementById(location.hash.slice(1));if(chapter?.classList.contains('foundation')) {chapter.open=true;chapter.scrollIntoView();}}
  window.addEventListener('hashchange',openChapterHash);

  const quiz=[
    {question:'Nạp một PDF vào kho RAG có làm LLM được huấn luyện lại không?',options:['Có, trọng số model đổi ngay.','Không, hệ thống tạo/cập nhật kho tra cứu.'],answer:1,why:'Ingestion đọc, chia đoạn và tạo chỉ mục. Fine-tuning là một quy trình cập nhật tham số model khác, cần artifact và đánh giá riêng.'},
    {question:'Nguồn chỉ nói cách đăng ký học bù. Khách hỏi mức phí chưa có trong nguồn. Nên làm gì?',options:['Nói chưa có thông tin xác minh và hướng dẫn liên hệ hỗ trợ.','Chọn một mức phí có vẻ hợp lý.'],answer:0,why:'Liên quan chủ đề chưa đủ để trả lời con số. Nhánh strict có thể dùng template và bỏ qua LLM; không cần ép model luôn có đáp án.'},
    {question:'Trong graph, “node” có nghĩa là gì?',options:['Một model AI riêng.','Một bước xử lý có thể đọc/cập nhật state.'],answer:1,why:'Node có thể là SQL, luật nghiệp vụ hoặc gọi model. Edge nối bước; conditional edge chọn nhánh. Graph không nhất thiết là agent tự quyết định.'},
    {question:'Cờ handoff đã bật, action là none. Kết quả đúng trong ví dụ là gì?',options:['Bot vẫn gửi một lời chào trước.','Bot không gửi thêm phản hồi, nhường nhân viên.'],answer:1,why:'Nhánh đã tiếp quản bỏ qua model và không tạo tin bot mới. Một turn thành công không nhất thiết phải gửi văn bản.'},
    {question:'Langfuse có trace thành công nghĩa là câu trả lời chắc chắn đúng?',options:['Không, cần đánh giá claim và nguồn riêng.','Có, trace xanh chứng minh nội dung chính xác.'],answer:0,why:'Trace cho biết công việc đã diễn ra ra sao. Correctness, grounding, citation và khả năng từ chối cần tiêu chí đánh giá riêng; tracing mặc định còn đang tắt trong repo.'},
    {question:'Có checkpoint rồi thì tin gửi ra Meta bảo đảm không bao giờ trùng?',options:['Có, checkpoint tự bảo đảm mọi side effect.','Không, cần xử lý outbox/retry/idempotency và giới hạn API ngoài.'],answer:1,why:'Lưu tiến trình graph khác với ghi nhận kết quả gửi ra ngoài. Crash sau lúc gửi nhưng trước lúc lưu receipt có thể gây rủi ro lặp khi thử lại.'}
  ];
  $('#beginner-quiz').replaceChildren(...quiz.map((q,i)=>{
    const fieldset=create('fieldset'),legend=create('legend',(i+1)+'. '+q.question),options=create('div',undefined,'beginner-quiz-options');
    const feedback=create('p',undefined,'beginner-feedback');feedback.id='beginner-feedback-'+i;feedback.setAttribute('role','status');feedback.hidden=true;
    q.options.forEach((option,j)=>{
      const label=create('label'),input=create('input');input.type='radio';input.name='beginner-question-'+i;input.value=String(j);input.setAttribute('aria-describedby',feedback.id);
      input.addEventListener('change',()=>{feedback.hidden=false;feedback.textContent=(j===q.answer?'Đúng. ':'Chưa đúng. ')+q.why;feedback.dataset.result=j===q.answer?'correct':'retry';});
      label.append(input,create('span',option));options.append(label);
    });
    fieldset.append(legend,options,feedback);return fieldset;
  }));
  selectCase();syncExpand();openChapterHash();
}());
