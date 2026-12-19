// History API: адрес является источником текущего экрана.
export function matchRoute(path) {
  const routes = {'/':'home','/spaces':'catalog','/my-bookings':'history'};
  if (Object.hasOwn(routes,path)) return {name:routes[path]};
  let m = /^\/spaces\/(\d+)$/.exec(path);
  if (m) return {name:'detail',id:Number(m[1])};
  m = /^\/booking\/(\d+)\/([1-4])$/.exec(path);
  if (m) return {name:'booking',id:Number(m[1]),step:Number(m[2])};
  m = /^\/confirmation\/(\d+)$/.exec(path);
  if (m) return {name:'confirmation',id:Number(m[1])};
  return {name:'notFound'};
}

export function startRouter(render) {
  const show = () => render(matchRoute(location.pathname));
  const navigate = (url,{replace=false}={}) => {
    const target = new URL(url,location.href);
    if (target.origin !== location.origin) return;
    if (target.href !== location.href) {
      history[replace?'replaceState':'pushState'](null,'',target.href);
    }
    show();
  };
  document.addEventListener('click',event => {
    const link = event.target.closest('a[data-route]');
    if (!link || event.defaultPrevented || event.button!==0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        link.target || link.hasAttribute('download') || link.origin!==location.origin) return;
    event.preventDefault();
    navigate(link.href);
  });
  window.addEventListener('popstate',show);
  return {navigate,show};
}
