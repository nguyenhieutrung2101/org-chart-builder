/* [lõi] Chữ đi và về từ Excel: ghi một ô ra TSV, đọc bảng được dán vào, và so khớp chữ người dùng gõ. */
import { DataError } from './file.js';

/* ---------- ghi ra ---------- */
// Ô TSV cho Excel: quote ô có tab / xuống dòng / ngoặc kép; ô bắt đầu bằng = + - @ thêm dấu ' để Excel
// hiểu là text thay vì công thức (chặn formula injection; "-abc" cũng khỏi thành #NAME?). Dùng cho MỌI đường copy.
/** @param {any} s @returns {string} */
export function q(s){
  s = String(s == null ? '' : s);
  if (/^\s*[=+\-@]/.test(s)) s = "'" + s;
  return /[\t\r\n"]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s;
}

/* ---------- đọc vào ---------- */
/** @param {string} c */
function unguard(c){ return /^'\s*[=+\-@]/.test(c) ? c.slice(1) : c; }   // nghịch đảo của q(): ' (+ khoảng trắng) + ký tự công thức -> bỏ dấu nháy
// Dòng tiêu đề khi dán từ Excel: ô đầu phải KHỚP TRỌN một nhãn thật (nhãn nút Copy của app xuất ra, cả 2 ngôn ngữ, hoặc
// "Mã"/"Code"/"Mã FC"/"FC code"). Không bắt theo tiền tố, và không nhận từ có thể là mã thật: "FC 001", "ID", "FC", "FCG" đều là dữ liệu.
const HEADERS = ['mã', 'code', 'mã fc', 'fc code', 'mã fcg', 'fcg code'];
/** @param {string | string[]} row */
export function isHeaderRow(row){                                 // row: mảng ô (parsePaste) hoặc một dòng text
  var cells = Array.isArray(row) ? row : String(row || '').split('\t');
  var first = String(cells[0] || '').trim().toLowerCase();
  return HEADERS.indexOf(first) >= 0;
}
// Tách text dán (TSV của Excel hoặc của nút Copy) thành mảng dòng × ô. Hiểu ô trong ngoặc kép như Excel/q(): "" là một dấu ngoặc,
// tab và xuống dòng bên trong ngoặc thuộc về ô; CRLF; ô cuối rỗng. Bỏ dấu nháy đơn chống công thức mà q() thêm (chỉ khi đứng trước = + - @),
// nên copy ở app rồi dán lại ra đúng dữ liệu gốc (trừ dấu nháy đơn gốc đứng trước ký tự công thức — hợp đồng giống Excel).
// Ngoặc kép mở mà không đóng -> ném lỗi nêu dòng, để không nhập nhầm nhiều dòng thành một ô. Bỏ dòng tiêu đề.
// header: true/false = quyết định của người dùng (checkbox); bỏ trống = tự đoán bằng isHeaderRow (nhãn thật ở ô đầu).
/** @param {string} txt @param {boolean} [header] */
export function parsePaste(txt, header){
  /** @type {string[][]} */ var rows = [];
  /** @type {string[]} */ var row = [];
  var s = String(txt || ''), cell = '', inQ = false, atStart = true, line = 1, qLine = 0;
  function endCell(){ row.push(unguard(cell.trim()).trim()); cell = ''; atStart = true; }
  function endRow(){ endCell(); if (row.some(function(c){ return c; })) rows.push(row); row = []; }
  for (var i = 0; i < s.length; i++){
    var ch = s[i];
    if (ch === '\n') line++;
    if (inQ){
      if (ch !== '"') cell += ch;
      else if (s[i + 1] === '"'){ cell += '"'; i++; }
      else inQ = false;
    }
    else if (ch === '"' && atStart){ inQ = true; atStart = false; qLine = line; }
    else if (ch === '\t') endCell();
    else if (ch === '\n' || ch === '\r'){ if (ch === '\r' && s[i + 1] === '\n'){ i++; line++; } endRow(); }
    else { cell += ch; atStart = false; }
  }
  if (inQ) throw new DataError('errTsvQuote', { line:qLine });
  endRow();
  if (rows.length && (header == null ? isHeaderRow(rows[0]) : header)) rows.shift();
  return rows;
}

/* ---------- so khớp ---------- */
// Khoá so khớp cho chữ dán từ Excel và ô lọc: cùng một chữ thì ra cùng một khoá, dù dấu gõ liền hay tách rời (Excel / tên file trên macOS),
// có dấu cách cứng, khoảng trắng thừa hay ký tự vô hình, viết hoa hay thường.
/** @param {any} v */
export function normKey(v){ return String(v == null ? '' : v).normalize('NFC').replace(/[\u200B-\u200D\u2060\u00AD]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
// key chuẩn hoá -> MẢNG mục trùng key. Chỉ tự gán khi đúng một mục; trùng thì để trống và báo — không còn "mục sau đè mục trước"
// (cùng một người kiêm nhiệm hai box ★, hai nhóm cùng tên: gán nhầm người duyệt mà không ai biết nguy hiểm hơn để trống).
// Map chứ không phải object: tên "constructor" / "__proto__" từ Excel không được đụng thuộc tính kế thừa.
/** @template T @param {readonly T[]} list @param {(x: T) => any} keyFn */
export function multiIndex(list, keyFn){
  /** @type {Map<string, T[]>} */ var m = new Map();
  list.forEach(function(x){ var k = normKey(keyFn(x)); if (k){ if (!m.has(k)) m.set(k, []); m.get(k).push(x); } });
  return m;
}
