export const $=(selector,root=document)=>root.querySelector(selector);
export const setText=(selector,value,root=document)=>{$(selector,root).textContent=value;};
export function element(tag,text,className) {
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(className)node.className=className;
  return node;
}
export const money=value=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(value)+' ₽';
export const time=hour=>String(hour).padStart(2,'0')+':00';
export const interval=b=>time(b.startHour)+'–'+time(b.startHour+b.hours);
export const typeName=room=>({desk:'Рабочее место',meeting:'Переговорная',office:'Кабинет',hall:'Конференц-зал'}[room.type]||'Помещение');
export function link(text,href,className='button') {
  const a=element('a',text,className);a.href=href;a.dataset.route='';return a;
}
export function showFieldErrors(form,errors) {
  form.querySelectorAll('.field-error').forEach(el=>el.remove());
  form.querySelectorAll('[aria-invalid]').forEach(el=>{el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');});
  for (const [field,message] of Object.entries(errors)) {
    const input=form.querySelector('[name="'+field+'"]');
    const target=input?.closest('label')??form.querySelector('fieldset');
    if(!target)continue;
    const error=element('span',message,'field-error error');
    error.id='error-'+field;target.append(error);
    if(input){input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',error.id);}
  }
}
