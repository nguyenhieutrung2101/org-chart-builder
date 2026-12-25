/* [nền] Kho bản nháp trong IndexedDB của trình duyệt (chỉ nằm trên máy này), và khoá Web Locks cho biết bản nháp nào đang có tab mở. */

export const canDraft = typeof indexedDB !== 'undefined';
/** @type {Promise<IDBDatabase> | null} */
let db = null;                                           // kết nối IndexedDB
/** @type {Record<string, (v?: any) => void>} */
const held = {};                                         // khoá tab này đang giữ: id bản nháp -> hàm nhả

/** @param {IDBTransactionMode} mode @param {(st: IDBObjectStore) => IDBRequest} fn @returns {Promise<any>} */
export function draftStore(mode, fn){                           // chạy một yêu cầu trên kho nháp -> Promise kết quả
  if (!db) db = new Promise(function(ok, no){
    var r = indexedDB.open('orgbuilder', 1);
    r.onupgradeneeded = function(){ r.result.createObjectStore('drafts', { keyPath:'id' }); };
    r.onsuccess = function(){ r.result.onversionchange = function(){ r.result.close(); db = null; }; ok(r.result); };
    r.onerror = function(){ no(r.error); };
  });
  return db.then(function(d){ return new Promise(function(ok, no){
    var tx = d.transaction('drafts', mode), rq = fn(tx.objectStore('drafts'));
    tx.oncomplete = function(){ ok(rq.result); };
    tx.onerror = tx.onabort = function(){ no(tx.error); };
    if (mode === 'readwrite' && tx.commit) tx.commit();  // chốt ngay: trang có thể bị đóng ngay sau dòng này
  }); });
}
/** @param {string} id */
export function draftLock(id){ return 'orgbuilder-draft-' + id; }
/** @param {string} id */
export function holdDraft(id){                           // giữ khoá chừng nào tab còn mở, hoặc tới khi freeDraft
  if (navigator.locks) navigator.locks.request(draftLock(id), function(){ return new Promise(function(free){ held[id] = free; }); }).catch(function(){/* không có khoá: cùng lắm tab khác hỏi thừa một lần */});
}
/** @param {string} id */
export function freeDraft(id){ if (held[id]) held[id](); delete held[id]; }
/** @returns {Promise<Set<string>>} */
export function heldDrafts(){                            // -> Promise<Set tên khoá> của mọi tab đang mở
  return navigator.locks ? navigator.locks.query().then(function(r){ return new Set(r.held.map(function(l){ return l.name; })); }) : Promise.resolve(new Set());
}
