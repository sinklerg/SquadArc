// Fetching and validation run in the native host. Make a map selectable
// as soon as both assets are present, including on an offline restart.
export function setupLibrary(catalog,select,open){
  const bridge=window.chrome?.webview;
  const report=document.getElementById('sync');
  const retry=document.getElementById('retry');
  const status=document.getElementById('status');
  const ready=new Set(), errors=new Map();
  const options=new Map();
  const preferred=localStorage.getItem('arcMap')||'gorodok';
  let started=false;
  for(const entry of catalog){
    const opt=new Option(entry.name,entry.id);
    opt.disabled=true;select.add(opt);options.set(entry.id,opt);
  }
  select.disabled=true;
  select.value=options.has(preferred)?preferred:catalog[0].id;
  select.onchange=()=>open();
  function receive({data:m}){
    if(!m||typeof m!=='object')return;
    if(m.type==='available'){
      if(!options.has(m.id))return;
      ready.add(m.id);errors.delete(m.id);
      options.get(m.id).disabled=false;
      if(!started){
        started=true;select.disabled=false;select.value=m.id;open();
      }
    }else if(m.type==='missing'){
      errors.set(m.id,m.error);
    }else if(m.type==='complete'){
      const done=ready.size===catalog.length;
      retry.hidden=done;
      report.textContent=done?ready.size+' карт · офлайн':ready.size+' из '+catalog.length+' карт';
      const reason=m.error||errors.values().next().value||'Проверьте интернет.';
      report.title=done?'Карты сохранены на компьютере':reason;
      if(!started)status.textContent=reason;
      return;
    }else if(m.type!=='loading')return;
    report.textContent='Подготовка карт  '+ready.size+' / '+catalog.length;
    if(!started)status.textContent='Подготовка карты…';
  }
  function sync(){
    retry.hidden=true;
    report.textContent='Проверка карт…';
    errors.clear();
    if(bridge)bridge.postMessage('maps:'+select.value);
    else{
      for(const id of [select.value,...options.keys()])receive({data:{type:'available',id}});
      receive({data:{type:'complete'}});
    }
  }
  bridge?.addEventListener('message',receive);
  retry.onclick=()=>{sync();};
  sync();
}
