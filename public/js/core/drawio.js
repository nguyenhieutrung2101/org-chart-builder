/* [lõi] Sơ đồ -> file .drawio, để vẽ tiếp bằng diagrams.net. */
import { D } from './doc.js';
import { BH, BW, TCOLOR } from './schema.js';

// Chữ -> XML. Ký tự điều khiển và nửa cặp surrogate lẻ không được phép có trong XML (một ký tự là hỏng cả file .drawio) nên bị bỏ;
// xuống dòng ghi thành &#10; vì xuống dòng thật trong thuộc tính bị đọc thành dấu cách.
/** @param {any} s */
export function xesc(s){
  return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, function(m){ return m.length === 2 ? m : ''; })
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/\r\n?|\n/g, '&#10;');
}
// L = layout() của những box đang hiện
/** @param {ChartLayout} L */
export function drawioXml(L){
  var cells = '<mxCell id="0"/><mxCell id="1" parent="0"/>', i = 0;
  /** @param {string} s */
  function html(s){ return xesc(s).replace(/&#10;/g, '<br>'); }      // nhãn là HTML: nhiều người = nhiều dòng
  L.vis.forEach(function(id){
    var n = D.nodes.get(id), pv = L.pos.get(id);
    var fill = TCOLOR[n.t] || '#FFFFFF';
    var parts = [];
    if (n.dept)   parts.push('<b>' + html(n.dept) + '</b>');
    if (n.title)  parts.push('<b>' + html(n.title) + '</b>');
    if (n.person) parts.push('<i>' + html(n.person) + '</i>');
    cells += '<object label="' + xesc(parts.join('<br>')) + '" cap_T="' + xesc(n.t) + '"'
          +  ' dept="' + xesc(n.dept) + '" title_role="' + xesc(n.title) + '"'
          +  ' person="' + xesc(n.person) + '"' + (n.star ? ' cbqlns="1"' : '') + ' id="' + id + '">'
          +  '<mxCell style="rounded=0;whiteSpace=wrap;html=1;fillColor=' + fill + ';strokeColor=#000000;" vertex="1" parent="1">'
          +  '<mxGeometry x="' + pv.x + '" y="' + pv.y + '" width="' + BW + '" height="' + BH + '" as="geometry"/>'
          +  '</mxCell></object>';
  });
  L.vis.forEach(function(id){
    D.nodes.get(id).children.forEach(function(c){
      if (!L.vis.has(c)) return;
      cells += '<mxCell id="e' + (++i) + '" style="edgeStyle=orthogonalEdgeStyle;html=1;endArrow=none;"'
            +  ' edge="1" parent="1" source="' + id + '" target="' + c + '">'
            +  '<mxGeometry relative="1" as="geometry"/></mxCell>';
    });
  });
  return '<mxfile host="app.diagrams.net"><diagram name="Org" id="org1">'
       + '<mxGraphModel dx="1000" dy="800" grid="1" gridSize="10" page="1" pageWidth="1600" pageHeight="1200"><root>'
       + cells + '</root></mxGraphModel></diagram></mxfile>';
}
