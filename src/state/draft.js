export const DRAFT_KEY='spacebook:draft:v1';
export const emptyDraft=(spaceId=null)=>({spaceId,date:'',startHour:9,hours:1,people:1,serviceIds:[]});
let storageWarning='';
export function getStorageWarning(){return storageWarning;}
function remove() {
  try { localStorage.removeItem(DRAFT_KEY); storageWarning=''; }
  catch { storageWarning='Хранилище недоступно. Черновик сохраняется только до перезагрузки.'; }
}
export function loadDraft() {
  try {
    const raw=localStorage.getItem(DRAFT_KEY);
    if (!raw) return emptyDraft();
    const item=JSON.parse(raw),d=item?.data;
    if (item?.version!==1 || !d || !Number.isSafeInteger(d.spaceId) || d.spaceId<1 ||
        typeof d.date!=='string' || !['startHour','hours','people'].every(k=>d[k]===null || Number.isFinite(d[k])) ||
        !Array.isArray(d.serviceIds) || !d.serviceIds.every(id=>typeof id==='string')) {
      remove();return emptyDraft();
    }
    // Копируем только ожидаемые поля, цены и посторонние свойства игнорируются.
    return {spaceId:d.spaceId,date:d.date,startHour:d.startHour,hours:d.hours,people:d.people,serviceIds:[...d.serviceIds]};
  } catch {
    remove();
    return emptyDraft();
  }
}
export function saveDraft(draft) {
  try {localStorage.setItem(DRAFT_KEY,JSON.stringify({version:1,data:draft}));storageWarning='';}
  catch {storageWarning='Хранилище недоступно. Черновик сохраняется только до перезагрузки.';}
}
export function resetDraft(){remove();return emptyDraft();}
export function changeRoom(draft,room) {
  return {...draft,spaceId:room.id,serviceIds:draft.serviceIds.filter(id=>room.services.includes(id))};
}
