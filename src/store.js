import {blank,validate,check} from './model.js'
const open=(name,create)=>new Promise((resolve,reject)=>{
 const r=indexedDB.open(name)
 r.onupgradeneeded=()=>r.result.createObjectStore(create)
 r.onsuccess=()=>resolve(r.result)
 r.onerror=()=>reject(r.error)
})
const read=(db,table,key)=>new Promise((resolve,reject)=>{
 const r=db.transaction(table).objectStore(table).get(key)
 r.onsuccess=()=>resolve(r.result)
 r.onerror=()=>reject(r.error)
})
let db
export async function restore(id){
 db=await open('atlant-finance:2','books')
 const saved=await read(db,'books',id)
 if(saved)return {...saved,data:validate(saved.data)}
 const old=await open('ATLANT_FINANCE_DEV','state')
 const raw=await read(old,'state',id==='guest'?'data':'core:'+id)
 old.close()
 const previous=id==='guest'?{data:raw}:raw
 check(raw===undefined||previous?.data,'Не удалось прочитать старую базу. Исходные данные сохранены')
 const initial={data:validate(previous?.data??blank()),rev:previous?.rev??0,dirty:!!previous?.dirty,stamp:0}
 return commit(id,initial,initial,raw?'До миграции':'')
}
// Compare and write in the same transaction, including recovery points.
export function commit(id,before,next,reason=''){
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('books','readwrite'),s=tx.objectStore('books')
   const r=s.get(id)
   const result={...next,stamp:before.stamp+1}
   let stale=false
   r.onsuccess=()=>{
     if((r.result?.stamp??0)!==before.stamp){stale=true;tx.abort();return}
     if(reason==='Загрузка из облака'&&next.rev>0){
       const original=s.get(id+':original')
       original.onsuccess=()=>{
         if(!original.result)s.put({reason:'Первое получение из облака',data:next.data,at:new Date().toISOString()},id+':original')
       }
     }
     if(reason)s.put({reason,at:new Date().toISOString(),data:before.data},id+':'+(reason==='До миграции'?'original':'undo'))
     s.put(result,id)
   }
   tx.oncomplete=()=>resolve(result)
   tx.onabort=()=>reject(Error(stale?'Данные изменились в другой вкладке. Обновите страницу':'Не удалось сохранить. Проверьте свободное место'))
 })
}
export const backup=(id,key)=>read(db,'books',id+':'+key)
