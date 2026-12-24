/* [nền] Giao diện đang dùng tiếng nào, và tra chữ. Là lựa chọn của người dùng, nhớ trong trình duyệt, không nằm trong tài liệu. */
import { STR } from './strings.js';

export let LANG = (function(){ try{ return localStorage.getItem('ob_lang') === 'vi' ? 'vi' : 'en'; }catch(_){ return 'en'; } })();   // mặc định English
export function useLang(l){ LANG = l; try{ localStorage.setItem('ob_lang', l); }catch(_){/* trình duyệt chặn: lần mở sau về mặc định */} }
export function t(k){ var d = STR[LANG]; return (d && d[k] !== undefined ? d[k] : STR.vi[k]) || k; }
export function tf(k, p){ return t(k).replace(/\{(\w+)\}/g, function(_, n){ return p[n]; }); }
