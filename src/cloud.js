import {validate} from './model.js';
const url='https://oxincivuxcponxqissca.supabase.co';
const apikey='sb_publishable_PjA_QsX7_b1NrXcQlOgjmw_brR5m_ZL';
const storage='atlant-finance-auth-v1';
async function request(path,token,method='GET',data){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
    const headers={apikey,'Content-Type':'application/json'};
    if(token)headers.Authorization='Bearer '+token;
    if(path.startsWith('/rest')&&method!=='GET')headers.Prefer='return=representation';
    const res=await fetch(url+path,{headers,method,body:JSON.stringify(data),signal:controller.signal,cache:'no-store'});
    if(!res.ok){
      const err=Error(res.status===401?'Войдите повторно':res.status===409?'Конфликт версий':path.startsWith('/auth')?'Проверьте почту, пароль и подтверждение аккаунта':'Сервер недоступен · '+res.status);
      err.status=res.status;throw err;
    }
    const raw=await res.text();return raw?JSON.parse(raw):null;
  }finally{clearTimeout(timer)}
}
export function current(){
  const v=JSON.parse(localStorage.getItem(storage)||'null');
  if(v?.linked&&sharedSession()?.user?.id!==v.user?.id)return null;
  return v?.user?.id&&v?.access_token?v:null;
}
const numberKey=id=>'atlant:registration:'+id;
function idLabel(n){
  return Number.isSafeInteger(n)&&n>0?'ID:'+String(n).padStart(6,'0'):'';
}
export function cachedNumber(id){
  try{return idLabel(Number(localStorage.getItem(numberKey(id))))}catch{return ''}
}
export async function accountNumber(id,token){
  const [row]=await request('/rest/v1/atlant_numbers?select=number&user_id=eq.'+encodeURIComponent(id),token);
  const label=idLabel(row?.number);
  if(label)try{localStorage.setItem(numberKey(id),String(row.number))}catch{}
  return label;
}
export async function login(email,password,signup){
  const s=await request(signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password',null,'POST',{email,password});
  if(!s?.access_token)return false;
  localStorage.setItem(storage,JSON.stringify(s));return true;
}
const sharedKey='atlant-id-auth-v2';
const sharedSession=()=>JSON.parse(localStorage.getItem(sharedKey)||'null');
async function ensureShared(id){
  // Serialize rotation across apps and re-read after acquiring the auth lock.
  const run=async()=>{
    const s=sharedSession();
    if(!id||s?.user?.id!==id||!s.access_token)throw Error('Войдите в ATLANT ID');
    if(s.expires_at>Date.now()/1000+60)return s;
    if(!s.refresh_token)throw Error('Войдите повторно в ATLANT ID');
    const fresh=await request('/auth/v1/token?grant_type=refresh_token',null,'POST',{refresh_token:s.refresh_token});
    const live=sharedSession();
    if(live?.user?.id!==id||live.refresh_token!==s.refresh_token||fresh?.user?.id!==id||!fresh.access_token||!fresh.refresh_token)
      throw Error('Сессия изменилась. Войдите повторно');
    localStorage.setItem(sharedKey,JSON.stringify(fresh));
    return fresh;
  };
  return navigator.locks?navigator.locks.request('lock:'+sharedKey,run):run();
}
export async function connectId(){
  const s=await ensureShared(sharedSession()?.user?.id);
  const user=await request('/auth/v1/user',s.access_token);
  if(user?.id!==s.user.id||sharedSession()?.user?.id!==user.id)throw Error('Аккаунт изменился');
  localStorage.setItem(storage,JSON.stringify({user,access_token:s.access_token,expires_at:s.expires_at,linked:true}));
}
export async function tokenFor(id){
  const run=async()=>{
    const s=current();
    if(s?.user.id!==id)throw Error('Аккаунт изменился. Обновите страницу');
    if(s.linked){
      const shared=await ensureShared(id);
      if(current()?.user.id!==id)throw Error('Аккаунт изменился');
      return shared.access_token;
    }
    if(s.expires_at>Date.now()/1000+60)return s.access_token;
    const updated=await request('/auth/v1/token?grant_type=refresh_token',null,'POST',{refresh_token:s.refresh_token});
    if(updated?.user?.id!==id||current()?.refresh_token!==s.refresh_token)throw Error('Нужен повторный вход');
    localStorage.setItem(storage,JSON.stringify(updated));return updated.access_token;
  };
  return navigator.locks?navigator.locks.request('atlant-finance-auth',run):run();
}
export async function logout(){
  const s=current();localStorage.removeItem(storage);
  if(s&&!s.linked)await request('/auth/v1/logout?scope=local',s.access_token,'POST').catch(()=>{});
}
export async function profile(id,token){
  return (await request('/rest/v1/profiles?select=display_name,avatar&user_id=eq.'+encodeURIComponent(id),token))[0]||{};
}
export async function exchange(state,id,token){
  const table='/rest/v1/finance_state',match='?user_id=eq.'+encodeURIComponent(id);
  const [metadata]=await request(table+match+'&select=revision',token);
  let rev=metadata?.revision||0;
  let remote;
  if(rev!==state.rev&&metadata){
    [remote]=await request(table+match+'&select=revision,payload',token);
    rev=remote?.revision||0;
  }
  // A response can be lost after the server commits an offline edit.
  if(state.dirty&&rev>state.rev&&same(validate(remote.payload),validate(state.data)))
    return {next:{...state,rev,dirty:false}};
  if(rev!==state.rev){
    if(!remote||rev<state.rev)throw Error('Облачная версия недоступна')
    if(state.dirty)return {conflict:true,remote:{...remote,payload:validate(remote.payload)}};
    return {next:{...state,data:validate(remote.payload),rev}};
  }
  if(!state.dirty)return {};
  // finance_state allows writes to payload only. The database supplies owner and revision.
  const data={payload:state.data};
  const rows=await request(rev?table+match+'&revision=eq.'+rev+'&select=revision':table+'?select=revision',token,rev?'PATCH':'POST',data);
  if(rows?.[0]?.revision!==rev+1)throw Error('Версия изменилась. Повторите синхронизацию.');
  return {next:{...state,rev:rev+1,dirty:false}};
}

function same(a,b){
 if(a===b)return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
}
