// Không chạy, chỉ để tsc đọc (`npm run check`). Câu nào dưới đây cũng cố ý sửa tài liệu qua bản chỉ đọc D, nên câu nào cũng phải là lỗi kiểu. Câu nào
// thôi báo lỗi thì tsc báo ngược lại ở đúng dòng @ts-expect-error của nó: kiểu của D (core/doc.js) hoặc Frozen (types.d.ts) vừa bị nới lỏng.
import { D } from '../public/js/core/doc.js';
import { dropCell } from '../public/js/core/rules.js';

/** @param {string} id @param {(n: OrgNode) => void} rename @param {(c: Cell) => void} clear */
export function everyLineHereMustBeAnError(id, rename, clear){
  // @ts-expect-error  sửa một trường
  D.nodes.get(id).title = 'x';
  // @ts-expect-error  bớt một box
  D.nodes.delete(id);
  // @ts-expect-error  thêm vào một danh sách
  D.fcs.push(null);
  // @ts-expect-error  đổi thứ tự
  D.rootIds.sort();
  // @ts-expect-error  sửa sâu bên trong
  D.doc.notes[0].text = 'x';
  // @ts-expect-error  đưa cho một hàm sẽ sửa nó
  rename(D.nodes.get(id));
  // @ts-expect-error
  clear(D.ruleGrids['']['Xanh']['PD']);
  // @ts-expect-error
  dropCell(D.ruleGrids, '', 'Xanh', 'PD');
  // @ts-expect-error  sửa qua một biến khai là ghi được
  /** @type {FcGroup} */ var g = D.fcGroups[0];
  g.name = 'x';
}
