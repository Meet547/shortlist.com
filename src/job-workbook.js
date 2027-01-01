import {zipSync,strToU8} from 'fflate';

const xmlText = value => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function jobWorkbook(jobs) {
  const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packageNs='http://schemas.openxmlformats.org/package/2006/relationships';
  const sheetNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const headers=['Rank','Job title','Company','Location','Remote','Skill coverage (%)','Matched skills','Skills to check','Listing','Listed date','Source','Mini ATS estimate (%)'];
  const rows=[headers,...jobs.map((job,i)=>[i+1,job.title,job.company,job.location,job.remote?'Yes':'No',
    Math.round(job.coverage*100),job.matched.join(', '),job.missing.join(', '),'Open job listing',job.posted?new Date(job.posted*1000).toISOString().slice(0,10):job.updated?'Updated '+new Date(job.updated*1000).toISOString().slice(0,10):'',job.source??'',job.miniAts?.score??''])];
  const data=rows.map((row,i)=>{
    const cells=row.map((value,j)=>{
      const address=String.fromCharCode(65+j)+(i+1);
      return typeof value==='number' ? `<c r="${address}"><v>${value}</v></c>` :
        `<c r="${address}" t="inlineStr"><is><t>${xmlText(value)}</t></is></c>`;
    });
    return `<row r="${i+1}">${cells.join('')}</row>`;
  }).join('');
  const links=jobs.map((job,i)=>`<hyperlink ref="I${i+2}" r:id="rId${i+1}"/>`).join('');
  const targets=jobs.map((job,i)=>`<Relationship Id="rId${i+1}" Type="${office}/hyperlink" Target="${xmlText(job.url)}" TargetMode="External"/>`).join('');
  const columns=[9,48,30,24,12,20,50,50,22,20,24,24].map((width,i)=>`<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join('');
  const files={
    '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':`<Relationships xmlns="${packageNs}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':`<workbook xmlns="${sheetNs}" xmlns:r="${office}"><sheets><sheet name="Shortlist" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':`<Relationships xmlns="${packageNs}"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml':`<worksheet xmlns="${sheetNs}" xmlns:r="${office}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:L${rows.length}"/>${links?`<hyperlinks>${links}</hyperlinks>`:''}</worksheet>`,
    'xl/worksheets/_rels/sheet1.xml.rels':`<Relationships xmlns="${packageNs}">${targets}</Relationships>`
  };
  const content=zipSync(Object.fromEntries(Object.entries(files).map(([path,xml])=>[path,strToU8(xml)])));
  return {name:'shortlist-jobs.xlsx',type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',content};
}
