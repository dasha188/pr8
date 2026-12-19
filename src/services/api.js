async function request(path,options={}) {
  const res=await fetch('/api'+path,{...options,headers:{'Content-Type':'application/json',...options.headers}});
  let data;
  try {data=await res.json();} catch(e) {if(e.name==='AbortError')throw e;data={};}
  if(!res.ok){const e=new Error(data.message||'Ошибка сервера');e.status=res.status;throw e;}
  return data;
}
export const api={
  spaces:signal=>request('/spaces',{signal}),
  space:(id,signal)=>request('/spaces/'+id,{signal}),
  services:signal=>request('/services',{signal}),
  tariffs:signal=>request('/tariffs',{signal}),
  meta:signal=>request('/meta',{signal}),
  bookings:(query={},signal)=>request('/bookings?'+new URLSearchParams(query),{signal}),
  booking:(id,signal)=>request('/bookings/'+id,{signal}),
  createBooking:draft=>request('/bookings',{method:'POST',body:JSON.stringify(draft)})
};
