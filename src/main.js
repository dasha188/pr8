import {startRouter} from './router.js';
import * as T from './views/templates.js';
import {$,setText,element,link,money,time,interval,typeName,showFieldErrors} from './views/ui.js';
import {api} from './services/api.js';
import {calculatePrice} from './domain/pricing.js';
import {validateStep,firstIncomplete,freeStart} from './domain/validation.js';
import {emptyDraft,loadDraft,saveDraft,resetDraft,changeRoom,getStorageWarning} from './state/draft.js';

const app=$('#app');
let draft=loadDraft(), controller, pending=null, flash=null;
const bookingURL=(id,step)=>'/booking/'+id+'/'+step;
const router=startRouter(render);
router.show();

function title(label) {document.title=label+' | SpaceBook';}
function focusScreen() {
  const target=$('#step-content h2')||$('h1')||app;
  target.tabIndex=-1;target.focus({preventScroll:true});
  window.scrollTo(0,0);
}
function display(template,label) {
  app.innerHTML=template;title(label);focusScreen();
}
function notFound(){display(T.notFound,'404 — Страница не найдена');}
function updateNavigation(route) {
  document.querySelectorAll('header a[data-route]').forEach(a=>{
    const active=(a.pathname==='/'&&route.name==='home') ||
      (a.pathname==='/spaces'&&['catalog','detail','booking'].includes(route.name)) ||
      (a.pathname==='/my-bookings'&&['history','confirmation'].includes(route.name));
    if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
}
function errorScreen(error) {
  if(error.status===404){notFound();return;}
  display('<section class="panel"><h1>Не удалось загрузить данные</h1><p role="alert" id="load-error"></p><button id="retry">Повторить попытку</button></section>','Ошибка загрузки');
  setText('#load-error',error.status?error.message:'Проверьте подключение к сети и работу учебного сервера.');
  $('#retry').onclick=()=>router.show();
}

async function render(route) {
  controller?.abort();
  controller=new AbortController();
  const signal=controller.signal;
  updateNavigation(route);
  if(route.name==='home'){display(T.home,'Главная');return;}
  if(route.name==='notFound'){notFound();return;}
  display('<p role="status" class="notice">Загрузка данных…</p>','Загрузка');
  try {
    if(route.name==='catalog') {
      const rooms=await api.spaces(signal);if(signal.aborted)return;
      display(T.catalog,'Каталог помещений');setText('#catalog-count',rooms.length+' помещений · актуальные тарифы');
      if(!rooms.length)setText('#catalog-status','Нет доступных помещений.');
      for(const room of rooms) {
        const card=T.card();setText('.thumb',typeName(room),card);setText('h2',room.name,card);
        setText('.muted','До '+room.capacity+' чел.',card);setText('.price',money(room.hourlyRate)+'/час',card);
        const a=$('a',card);a.href='/spaces/'+room.id;a.setAttribute('aria-label','Подробнее: '+room.name);
        $('#space-list').append(card);
      }
    } else if(route.name==='detail') {
      const [room,services]=await Promise.all([api.space(route.id,signal),api.services(signal)]);
      if(signal.aborted)return;
      display(T.detail,room.name);setText('.thumb',typeName(room));
      setText('#space-name',room.name);setText('#space-description',room.description);
      setText('#space-capacity','До '+room.capacity+' участников');
      setText('#space-rate',money(room.hourlyRate)+' / час');
      setText('#space-services',room.services.length?'Услуги: '+services.filter(s=>room.services.includes(s.id)).map(s=>s.name).join(', '):'Дополнительных услуг нет.');
      $('#start-booking').href=bookingURL(room.id,1);
    } else if(route.name==='booking') {
      const [room,rooms,services,meta,tariffs]=await Promise.all([
        api.space(route.id,signal),api.spaces(signal),api.services(signal),api.meta(signal),api.tariffs(signal)
      ]);
      if(signal.aborted)return;
      if(draft.spaceId!==room.id){draft=emptyDraft(room.id);saveDraft(draft);}
      const incomplete=firstIncomplete(draft,room,meta,tariffs);
      if(route.step>incomplete){router.navigate(bookingURL(room.id,incomplete),{replace:true});return;}
      renderBooking(route,room,rooms,services,meta,tariffs,signal);
    } else if(route.name==='confirmation') {
      const result=await api.booking(route.id,signal);
      const [room,services]=await Promise.all([api.space(result.spaceId,signal),api.services(signal)]);
      if(signal.aborted)return;
      display(T.confirmation,'Бронирование оформлено');
      $('#booking-result').append(...bookingDetails(result,room,services));
    } else if(route.name==='history') {
      const [bookings,rooms,services]=await Promise.all([api.bookings({},signal),api.spaces(signal),api.services(signal)]);
      if(signal.aborted)return;
      display(T.history,'Мои бронирования');
      const list=$('#bookings-list'),created=bookings.filter(b=>b.seed===false).reverse();
      if(!created.length)list.append(element('p','Вы ещё не создали ни одного бронирования.'),link('Выбрать помещение','/spaces'));
      for(const b of created) {
        const card=element('article',undefined,'space-card');
        card.append(...bookingDetails(b,rooms.find(r=>r.id===b.spaceId),services),link('Подробнее','/confirmation/'+b.id));
        list.append(card);
      }
    }
  } catch(error) {
    if(!signal.aborted)errorScreen(error);
  }
}

function bookingDetails(b,room,services) {
  return [
    element('h2','Бронь № '+b.id+' · '+money(b.total)),
    element('p',room?.name??'Помещение № '+b.spaceId),
    element('p',b.date+' · '+interval(b)+' · '+b.people+' чел.'),
    element('p','Услуги: '+(services.filter(s=>b.serviceIds.includes(s.id)).map(s=>s.name).join(', ')||'нет'))
  ];
}

function renderBooking(route,room,rooms,services,meta,tariffs,signal) {
  const {step}=route;
  display(T.booking,'Бронирование — шаг '+step);
  const form=$('#booking-form'),content=$('#step-content'),next=$('#next-step'),prev=$('#prev-step');
  content.innerHTML=T['step'+step];
  $('[data-step="'+step+'"]').setAttribute('aria-current','step');
  next.textContent=step===4?'Подтвердить':'Продолжить';
  const notice=$('#storage-warning');
  const storageStatus=()=>{notice.textContent=getStorageWarning();notice.hidden=!notice.textContent;};
  storageStatus();
  const persist=()=>{saveDraft(draft);storageStatus();};
  let availability=null,availabilitySeq=0;
  let error=flash?.id===room.id&&flash?.step===step?flash:null;
  if(error){flash=null;setText('#form-error',error.message);}
  const bookCheck=(s)=>validateStep(s,draft,room,meta,tariffs);
  function updateSummary() {
    const summary=$('#summary');summary.replaceChildren(
      element('p',room.name),element('p',money(room.hourlyRate)+' / час','muted'));
    if(!bookCheck(4).valid) {
      setText('#total','Итого: — ₽');
      summary.append(element('p','Заполните корректные параметры для расчёта.','muted'));return;
    }
    const p=calculatePrice(room,draft,services,tariffs);
    summary.append(element('p','Аренда: '+money(p.rent)+(p.weekend?' (выходной +20%)':'')),element('p','Скидка: '+money(p.discount)),element('p','Услуги: '+money(p.extras)));
    setText('#total','Итого: '+money(p.total));
  }
  function editField() {
    setText('#form-error','');
    showFieldErrors(form,{});
    persist();updateSummary();
  }
  async function showAvailability() {
    if(!availability)return;
    const seq=++availabilitySeq,date=draft.date;
    availability.replaceChildren();
    if(bookCheck(2).errors.date)return;
    availability.append(element('p','Проверяем занятость…'));
    try {
      const busy=await api.bookings({spaceId:room.id,date},signal);
      if(signal.aborted||seq!==availabilitySeq)return;
      availability.replaceChildren(element('p',busy.length?'Занятые интервалы: '+busy.map(interval).join(', '):'Занятых интервалов нет.'));
      if(Number.isInteger(draft.hours)&&draft.hours>=tariffs.minHours&&draft.hours<=tariffs.maxHours) {
        const start=freeStart(draft.hours,busy,tariffs);
        if(start!==null) {
          const suggestion=element('button','Выбрать '+interval({startHour:start,hours:draft.hours}),'secondary');
          suggestion.type='button';
          suggestion.onclick=()=>{draft={...draft,startHour:start};form.elements.startHour.value=start;editField();};
          availability.append(suggestion);
        } else availability.append(element('p','На эту дату нет свободного интервала такой длительности.'));
      }
    } catch {
      if(!signal.aborted&&seq===availabilitySeq)availability.replaceChildren(element('p','Не удалось получить занятые интервалы. Проверьте сеть.','error'));
    }
  }

  if(step===1) {
    const select=$('#space-select');
    for(const r of rooms){const option=element('option',r.name+' · до '+r.capacity+' чел.');option.value=r.id;select.append(option);}
    select.value=room.id;
    content.append(element('p','Вместимость: '+room.capacity+' чел.'));
    if(draft.people>room.capacity)content.append(element('p','На следующем шаге исправьте количество участников.','notice'));
    select.onchange=()=>{
      const newRoom=rooms.find(r=>r.id===Number(select.value));
      if(!newRoom)return;
      draft=changeRoom(draft,newRoom);persist();
      router.navigate(bookingURL(newRoom.id,1),{replace:true});
    };
  }
  if(step===2) {
    form.elements.date.min=meta.today;
    form.elements.people.max=room.capacity;
    for(const key of ['date','startHour','hours','people']) {
      const input=form.elements[key];input.value=draft[key]??'';
      input.addEventListener('input',()=>{
        const value=key==='date'?input.value:(input.value===''?null:input.valueAsNumber);
        draft={...draft,[key]:Number.isNaN(value)?null:value};
        editField();if(key==='date'||key==='hours')showAvailability();
      });
    }
    availability=element('div',undefined,'notice availability');
    availability.setAttribute('role','status');content.append(availability);
    if(error?.errors)showFieldErrors(form,error.errors);
    showAvailability();
  }
  if(step===3) {
    const options=$('#service-options'),available=services.filter(s=>room.services.includes(s.id));
    if(!available.length)options.append(element('p','Для этого помещения дополнительные услуги не предусмотрены.'));
    for(const s of available) {
      const label=element('label',undefined,'check'),input=element('input');
      input.type='checkbox';input.name='serviceIds';input.value=s.id;
      input.checked=draft.serviceIds.includes(s.id);
      label.append(input,element('span',s.name+' +'+money(s.price)));options.append(label);
      input.onchange=()=>{
        // Пересобираем список разрешённых отмеченных услуг, исключая дубли.
        draft={...draft,serviceIds:[...options.querySelectorAll('input:checked')].map(i=>i.value)};
        editField();
      };
    }
    if(!bookCheck(3).valid) {
      draft={...draft,serviceIds:[...new Set(draft.serviceIds)].filter(id=>room.services.includes(id))};
      persist();
      setText('#form-error','Недоступные или повторяющиеся услуги удалены. Проверьте выбор.');
    }
  }
  if(step===4) {
    const review=$('#review'),chosen=services.filter(s=>draft.serviceIds.includes(s.id));
    review.append(element('p',room.name),element('p','Дата: '+draft.date),element('p',interval(draft)+' · '+draft.people+' чел.'),element('p','Услуги: '+(chosen.map(s=>s.name+' — '+money(s.price)).join(', ')||'нет')));
  }
  updateSummary();
  focusScreen();
  prev.onclick=()=>router.navigate(step===1?'/spaces/'+room.id:bookingURL(room.id,step-1));
  $('#cancel-draft').onclick=()=>{
    if(pending)return;
    if(window.confirm('Отменить оформление и удалить черновик?')) {
      draft=resetDraft();router.navigate('/spaces',{replace:true});
    }
  };

  function setPending(value) {
    for(const button of [next,prev,$('#cancel-draft')])button.disabled=value;
    next.textContent=value?'Подтверждаем…':step===4?'Подтвердить':'Продолжить';
  }
  if(pending&&step===4){setPending(true);pending.finally(()=>{if(!signal.aborted)setPending(false);});}
  form.onsubmit=async event=>{
    event.preventDefault();
    if(pending)return;
    const result=bookCheck(step);
    showFieldErrors(form,result.errors);
    if(!result.valid) {
      setText('#form-error','Исправьте отмеченные поля.');
      form.querySelector('[aria-invalid]')?.focus();return;
    }
    persist();
    if(step<4){router.navigate(bookingURL(room.id,step+1));return;}
    const snapshot=draft;
    setPending(true);setText('#form-error','');
    // POST намеренно не отменяется при навигации: сервер мог уже принять бронь.
    let finish;
    pending=new Promise(resolve=>{finish=resolve;});
    try {
      const created=await api.createBooking(snapshot);
      if(draft===snapshot){draft=resetDraft();}
      if(!signal.aborted)router.navigate('/confirmation/'+created.id,{replace:true});
    } catch(e) {
      if(signal.aborted)return;
      if(e.status===409) {
        flash={id:room.id,step:2,message:e.message+'. Выберите другое время; остальные данные сохранены.'};
        router.navigate(bookingURL(room.id,2),{replace:true});
      } else if(e.status===422) {
        const target=/услуг/i.test(e.message)?3:/помещ/i.test(e.message)?1:2;
        flash={id:room.id,step:target,message:e.message+'. Исправьте данные.'};
        router.navigate(bookingURL(room.id,target),{replace:true});
      } else {
        setText('#form-error','Не удалось подтвердить бронь. Данные сохранены. Если ответ мог потеряться, сначала проверьте историю бронирований.');
      }
    } finally {
      pending=null;finish();
      if(!signal.aborted)setPending(false);
    }
  };
}
