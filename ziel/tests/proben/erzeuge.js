/* proben/erzeuge.js: Erzeugt die Testdateien für den Import im Browser (mit den Bibliotheken der Seite), damit keine Binärdateien im Repo liegen.
   Wird von browser/test-import.js in der Seite ausgeführt. Rückgabe: { docx, pptx } als Base64. */
async function erzeugeProben() {
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  await LW.ladeSkript('lib/jszip.min.js');
  // Word: von Hand, so klein wie möglich, mit Überschrift (Formatvorlage), Absatz, Fett und Tabelle
  const z = new JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  z.file('word/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Standard"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="berschrift1"><w:name w:val="heading 1"/><w:basedOn w:val="Standard"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style></w:styles>');
  const p = (t, stil, fett) => '<w:p>' + (stil ? '<w:pPr><w:pStyle w:val="' + stil + '"/></w:pPr>' : '') + '<w:r>' + (fett ? '<w:rPr><w:b/></w:rPr>' : '') + '<w:t xml:space="preserve">' + t + '</w:t></w:r></w:p>';
  const zelle = t => '<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr>' + p(t) + '</w:tc>';
  z.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
    + p('Probe Überschrift Word', 'berschrift1') + p('Erster Absatz der Word-Probe.') + p('Fetter Satz.', null, true)
    + '<w:tbl><w:tblPr><w:tblW w:w="4000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid><w:tr>' + zelle('Name') + zelle('Note') + '</w:tr><w:tr>' + zelle('Anna') + zelle('5.5') + '</w:tr></w:tbl>'
    + p('Letzter Absatz.') + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>');
  const docx = await z.generateAsync({ type: 'uint8array' });
  // PowerPoint: mit PptxGenJS (nicht mit dem eigenen Export), zwei Folien
  await LW.ladeSkript('lib/pptxgen.bundle.js');
  const pp = new PptxGenJS();
  const f1 = pp.addSlide(); f1.addText('Probe Folie eins', { x: 0.5, y: 0.5, w: 8, h: 1, fontSize: 32 }); f1.addText('Text auf Folie eins', { x: 0.5, y: 2, w: 8, h: 1 });
  const f2 = pp.addSlide(); f2.addText('Probe Folie zwei', { x: 0.5, y: 0.5, w: 8, h: 1, fontSize: 32 });
  const pptx = await pp.write({ outputType: 'uint8array' });
  return { docx: b64(docx), pptx: b64(pptx) };
}
if (typeof module !== 'undefined') module.exports = erzeugeProben;
