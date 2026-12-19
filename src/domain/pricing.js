// Цена вычисляется из параметров, никогда не сохраняется в черновике.
export function calculatePrice(room,draft,services,tariffs) {
  const weekend=[0,6].includes(new Date(draft.date+'T12:00:00').getDay());
  const rent=room.hourlyRate*draft.hours*(weekend?tariffs.weekendFactor:1);
  const discount=draft.hours>=tariffs.discountFromHours?rent*tariffs.discountRate:0;
  const extras=services.filter(s=>draft.serviceIds.includes(s.id)).reduce((sum,s)=>sum+s.price,0);
  return {rent,discount,extras,total:Math.round(rent-discount+extras),weekend};
}
