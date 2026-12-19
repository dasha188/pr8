// Чистые проверки: текущая дата передаётся сервером через meta.today.
export function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value+'T12:00:00');
  return Number.isFinite(+d) &&
    [String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')===value;
}
export function validateStep(step,draft,room,meta,tariffs) {
  const errors = {};
  if (step===1 || step===4) {
    if (!room || draft.spaceId!==room.id) errors.spaceId='Выберите существующее помещение.';
  }
  if (step===2 || step===4) {
    if (!isCalendarDate(draft.date) || draft.date<meta.today) errors.date='Укажите сегодняшнюю или будущую календарную дату.';
    if (!Number.isInteger(draft.startHour) || draft.startHour<tariffs.openHour || draft.startHour>=tariffs.closeHour) errors.startHour='Начало должно быть целым часом с 9 до 19.';
    if (!Number.isInteger(draft.hours) || draft.hours<tariffs.minHours || draft.hours>tariffs.maxHours) errors.hours='Продолжительность — от 1 до 8 целых часов.';
    else if (!errors.startHour && draft.startHour+draft.hours>tariffs.closeHour) errors.hours='Бронирование должно закончиться не позже 20:00.';
    if (!Number.isInteger(draft.people) || draft.people<1 || !room || draft.people>room.capacity) errors.people='Укажите целое число участников от 1 до '+(room?.capacity??'вместимости')+'.';
  }
  if (step===3 || step===4) {
    if (!room || !Array.isArray(draft.serviceIds) || new Set(draft.serviceIds).size!==draft.serviceIds.length || draft.serviceIds.some(id=>!room.services.includes(id))) errors.serviceIds='Выберите только совместимые услуги без повторов.';
  }
  return {valid:Object.keys(errors).length===0,errors};
}
export function firstIncomplete(draft,room,meta,tariffs) {
  for (let step=1;step<=3;step++) if (!validateStep(step,draft,room,meta,tariffs).valid) return step;
  return 4;
}
export function overlaps(a,b) {
  return a.startHour<b.startHour+b.hours && b.startHour<a.startHour+a.hours;
}
export function freeStart(hours,bookings,tariffs) {
  for (let h=tariffs.openHour;h+hours<=tariffs.closeHour;h++) {
    if (!bookings.some(b=>overlaps({startHour:h,hours},b))) return h;
  }
  return null;
}
