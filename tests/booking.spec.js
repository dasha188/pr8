import {test,expect} from '@playwright/test';

const key='spacebook:draft:v1';
const next=page=>page.getByRole('button',{name:'Продолжить'});
const confirm=page=>page.getByRole('button',{name:'Подтвердить',exact:true});
const draft=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
async function getMeta(request){return (await request.get('/api/meta')).json();}
async function enterTime(page,date,startHour=9,hours=2,people=2,id=2) {
  await page.goto('/booking/'+id+'/1');await next(page).click();
  await page.locator('[name=date]').fill(date);
  await page.locator('[name=startHour]').fill(String(startHour));
  await page.locator('[name=hours]').fill(String(hours));
  await page.locator('[name=people]').fill(String(people));
}
async function review(page,withProjector=false) {
  await next(page).click();
  if(withProjector)await page.getByRole('checkbox',{name:/Проектор/}).check();
  await next(page).click();
  await expect(page.getByRole('heading',{name:'Проверьте данные'})).toBeVisible();
}

test('T01–T03: каталог, карточка, перезагрузка, история браузера и 404',async({page})=>{
  await page.goto('/spaces/2');await expect(page.locator('#space-name')).toHaveText('Переговорная «Север»');
  await page.reload();await expect(page.locator('#space-rate')).toContainText('1\u00a0200');
  await page.goto('/spaces');await expect(page.locator('.space-card')).toHaveCount(20);
  await page.getByRole('link',{name:'Подробнее: Переговорная «Север»'}).click();await expect(page).toHaveURL(/\/spaces\/2$/);
  await page.goBack();await expect(page.locator('.space-card')).toHaveCount(20);
  await page.goForward();await expect(page.locator('#space-name')).toHaveText('Переговорная «Север»');
  for(const path of ['/unknown','/spaces/999','/confirmation/999','/booking/2/5']){
    await page.goto(path);await expect(page.getByRole('heading',{name:/404/})).toBeVisible();
  }
});

test('T04, T05, T06: guard, F5 и смена помещения',async({page,request})=>{
  const meta=await getMeta(request);
  await page.goto('/booking/2/4');await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await page.locator('[name=date]').fill(meta.fixtureDates.weekday);
  await page.locator('[name=hours]').fill('2');
  await page.locator('[name=people]').fill('3');
  await next(page).click();await page.getByRole('checkbox',{name:/Проектор/}).check();
  await page.reload();await expect(page.getByRole('checkbox',{name:/Проектор/})).toBeChecked();
  await page.getByRole('button',{name:'Назад'}).click();
  await expect(page.locator('[name=people]')).toHaveValue('3');
  await expect(page.locator('[name=hours]')).toHaveValue('2');
  await page.getByRole('button',{name:'Назад'}).click();
  await page.locator('#space-select').selectOption('1');await expect(page).toHaveURL(/\/booking\/1\/1$/);
  await next(page).click();await expect(page.locator('[name=people]')).toHaveValue('3');
  expect((await draft(page)).data.serviceIds).toEqual([]);
  await next(page).click();await expect(page.locator('#error-people')).toBeVisible();
  await page.locator('[name=people]').fill('1');await next(page).click();
  await expect(page.getByText('Для этого помещения дополнительные услуги не предусмотрены.')).toBeVisible();
});

test('T07, T08, T09: границы и три контрольные цены',async({page,request})=>{
  const meta=await getMeta(request);
  await enterTime(page,meta.fixtureDates.weekday,19,2);
  await next(page).click();await expect(page.locator('#error-hours')).toBeVisible();
  await page.locator('[name=date]').fill('2000-01-01');await next(page).click();
  await expect(page.locator('#error-date')).toBeVisible();
  await page.locator('[name=date]').fill(meta.fixtureDates.weekday);
  await page.locator('[name=startHour]').fill('9');
  await page.locator('[name=hours]').fill('3');
  await expect(page.locator('#total')).toContainText('3\u00a0600');
  await page.locator('[name=hours]').fill('4');
  await expect(page.locator('#total')).toContainText('4\u00a0320');
  await page.locator('[name=date]').fill(meta.fixtureDates.weekend);
  await next(page).click();await page.getByRole('checkbox',{name:/Проектор/}).check();
  await expect(page.locator('#total')).toContainText('5\u00a0684');
});

test('T10, T11: реальный 409, свободное время, 201, история',async({page,request})=>{
  const meta=await getMeta(request);
  await enterTime(page,meta.fixtureDates.weekday,12,2,2);
  await review(page,true);
  const conflict=page.waitForResponse(r=>r.url().endsWith('/api/bookings')&&r.request().method()==='POST');
  await confirm(page).click();expect((await conflict).status()).toBe(409);
  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await expect(page.locator('#form-error')).toContainText('уже занято');
  await expect(page.getByText(/Занятые интервалы:.*12:00–14:00/)).toBeVisible();
  expect((await draft(page)).data.serviceIds).toEqual(['projector']);
  await page.getByRole('button',{name:'Выбрать 09:00–11:00'}).click();await next(page).click();
  await expect(page.getByRole('checkbox',{name:/Проектор/})).toBeChecked();await next(page).click();
  const success=page.waitForResponse(r=>r.url().endsWith('/api/bookings')&&r.request().method()==='POST');
  await confirm(page).click();const response=await success;expect(response.status()).toBe(201);
  const body=await response.json();expect(body.total).toBe(2900);
  await expect(page).toHaveURL('/confirmation/'+body.id);await expect(page.locator('#booking-result')).toContainText('2\u00a0900');
  expect(await draft(page)).toBeNull();
  await page.getByRole('link',{name:'Мои бронирования',exact:true}).last().click();
  await expect(page.locator('#bookings-list')).toContainText('Бронь № '+body.id);
  await expect(page.locator('#bookings-list article')).toHaveCount(1);
});

test('T12, T13: шесть разрешений, клавиатура и отсутствие ошибок JS',async({page,request})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const meta=await getMeta(request);
  for(const width of [320,375,768,1024,1440,1920]){
    await page.setViewportSize({width,height:900});
    await page.goto('/spaces');await expect(page.locator('.space-card')).toHaveCount(20);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await enterTime(page,meta.fixtureDates.weekday,9,2,2);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.goto('/');await expect(page.getByRole('heading',{name:/Найдите место/})).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.getByRole('link',{name:'Открыть каталог'})).toBeFocused();
  await page.keyboard.press('Enter');await expect(page).toHaveURL('/spaces');
  await page.goto('/booking/2/2');await page.locator('[name=date]').fill('');
  await next(page).focus();await page.keyboard.press('Enter');
  await expect(page.locator('[name=date]')).toBeFocused();
  await expect(page.locator('#error-date')).toBeVisible();
  expect(errors).toEqual([]);
});

test('T14, отмена: испорченные данные и удаление только своего ключа',async({page})=>{
  await page.goto('/');
  await page.evaluate(k=>{localStorage.setItem(k,'{bad');localStorage.setItem('test-other','keep');},key);
  await page.reload();await page.goto('/booking/2/4');await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await expect(page.locator('[name=date]')).toHaveValue('');
  page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:/Отменить оформление/}).click();
  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:/Отменить оформление/}).click();
  await expect(page).toHaveURL('/spaces');expect(await draft(page)).toBeNull();
  expect(await page.evaluate(()=>localStorage.getItem('test-other'))).toBe('keep');
});

test('T15: повторная отправка блокируется',async({page,request})=>{
  const meta=await getMeta(request);await enterTime(page,meta.fixtureDates.weekday,9,2,2,3);await review(page);
  let count=0;
  await page.route('**/api/bookings',async route=>{
    if(route.request().method()==='POST'){count++;await new Promise(r=>setTimeout(r,350));}
    await route.continue();
  });
  await confirm(page).click();
  await expect(page.getByRole('button',{name:'Подтверждаем…'})).toBeDisabled();
  await page.locator('#booking-form').evaluate(form=>form.requestSubmit());
  await expect(page.getByRole('heading',{name:'Бронирование оформлено'})).toBeVisible();
  expect(count).toBe(1);
});
test('T16, 422: ошибка сети сохраняет черновик, 422 возвращает к полям',async({page,request})=>{
  const meta=await getMeta(request);await enterTime(page,meta.fixtureDates.weekday,9,2,2,2);await review(page,true);
  await page.route('**/api/bookings',r=>r.request().method()==='POST'?r.abort('failed'):r.continue());
  await confirm(page).click();await expect(page.locator('#form-error')).toContainText('Данные сохранены');
  expect((await draft(page)).data.serviceIds).toEqual(['projector']);
  await expect(confirm(page)).toBeEnabled();await page.unroute('**/api/bookings');
  // Сервер получает намеренно изменённое тело: проверка реального ответа 422.
  await page.route('**/api/bookings',r=>r.request().method()==='POST'?r.continue({postData:JSON.stringify({...r.request().postDataJSON(),people:999})}):r.continue());
  const rejected=page.waitForResponse(r=>r.url().endsWith('/api/bookings')&&r.request().method()==='POST');
  await confirm(page).click();expect((await rejected).status()).toBe(422);
  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await expect(page.locator('#form-error')).toContainText('Превышена вместимость');
  await expect(page.locator('[name=people]')).toHaveValue('2');
});
