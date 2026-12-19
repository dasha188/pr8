import {test,expect} from '@playwright/test';
test('Стартовая страница доступна',async({page})=>{await page.goto('/');await expect(page.getByRole('heading',{name:'Найдите место для продуктивной работы'})).toBeVisible();await expect(page.getByRole('link',{name:'Открыть каталог'})).toHaveAttribute('href','/spaces')});
