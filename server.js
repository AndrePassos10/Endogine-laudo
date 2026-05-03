const http = require('http');
const fs   = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PORT     = process.env.PORT || 3000;
const LOGO_B64 = fs.readFileSync(path.join(__dirname,'logo_b64.txt'),'utf8').trim();
const LOGO_SRC = `data:image/jpeg;base64,${LOGO_B64}`;

function fmtDate(v) {
  if (!v) return '';
  if (v.includes('/')) return v;
  const [y,m,d] = v.split('-');
  return `${d}/${m}/${y}`;
}

// ══════════════════════════════
// TEXTOS — HISTEROSCOPIA
// ══════════════════════════════
const HISTO_TIPO = {
  ambulatorial: "Videohisteroscopia ambulatorial realizada com ótica de 2,9 mm, sem necessidade de sedação ou anestesia, utilizando soro fisiológico como meio de distensão sob pressão de 100 mmHg, com distensão da cavidade uterina satisfatória.",
  cirurgica29:  "Videohisteroscopia cirúrgica realizada sob anestesia geral, com ótica de 2,9 mm, utilizando soro fisiológico como meio de distensão sob pressão de 100 mmHg, com distensão da cavidade uterina satisfatória.",
  cirurgica40:  "Videohisteroscopia cirúrgica realizada sob anestesia geral, com ótica de 4,0 mm, com prévia dilatação do colo uterino, utilizando soro fisiológico como meio de distensão sob pressão de 100 mmHg, com distensão da cavidade uterina satisfatória.",
};

const HISTO_COLO = "Colo uterino de aspecto habitual, epitélio regular, orifício externo pérvio, sem lesões aparentes.";
const HISTO_CANAL_BASE = "Canal cervical pérvio, com mucosa endocervical rósea e regular, apresentando pregueamento longitudinal característico e criptas glandulares preservadas.";
const HISTO_OSTIOS_BASE = "Óstios tubários identificados bilateralmente, de aspecto habitual.";

const HISTO_ENDO = {
  proliferativo: "Endométrio com aspecto proliferativo, mucosa rósea e regular, espessura 3–5 mm, vascularização delicada e distribuição homogênea",
  secretor:      "Endométrio com aspecto secretor, mucosa espessada 6–7 mm, discretamente ondulada, coloração rósea-amarelada e vascularização moderada, distribuída de forma homogênea",
  medicamentoso: "Endométrio com aspecto compatível com efeito medicamentoso, mucosa pálida, superfície regular e padrão glandular pouco evidente. Espessura 0–3 mm",
  atrofico:      "Endométrio hipotrófico, mucosa delgada e pálida, superfície lisa, com vascularização subendometrial visível. Espessura 0–3 mm",
};

const HISTO_ENDO_DIAG = {
  proliferativo: "Proliferativo",
  secretor:      "Secretor",
  medicamentoso: "Sob efeito medicamentoso",
  atrofico:      "Hipotrófico / Atrófico",
};

const HISTO_PROC = {
  diagnostica:   "Exame diagnóstico realizado sem intercorrências.",
  polipectomia:  "Realizada polipectomia endometrial com pinça tipo jacaré sob visão direta, com revisão da cavidade e hemostasia satisfatória.",
  miomectomia:   "Realizada miomectomia histeroscópica com ressectoscópio, com ressecção completa do mioma submucoso, revisão da cavidade e hemostasia satisfatória.",
  lise:          "Realizada lise de sinéquias com tesoura histeroscópica sob visão direta, com restauração da cavidade uterina e hemostasia satisfatória.",
  septo:         "Realizada metroplastia histeroscópica com ressecção do septo uterino sob visão direta, com hemostasia satisfatória.",
  biopsia:       "Realizada biópsia de endométrio com obtenção de material adequado para análise histopatológica.",
  aspiracao:     "Realizada aspiração intrauterina com cânula de Karman, com esvaziamento satisfatório da cavidade uterina.",
  implante_diu:  "Realizado implante de dispositivo intrauterino (DIU) sob visão histeroscópica direta, com posicionamento satisfatório.",
  retirada_diu:  "Realizada retirada de dispositivo intrauterino (DIU) sob visão histeroscópica direta, sem intercorrências.",
};

// ══════════════════════════════
// BUILD HTML — HISTEROSCOPIA
// ══════════════════════════════
function buildHistoHTML(d, fotos) {
  const tipo    = HISTO_TIPO[d.histoTipo] || HISTO_TIPO.ambulatorial;
  const canal   = d.canalAlteracao ? `${HISTO_CANAL_BASE} ${d.canalDescricao}` : HISTO_CANAL_BASE;
  const ostios  = d.ostiosAlteracao ? `${HISTO_OSTIOS_BASE.replace(' de aspecto habitual.','')} ${d.ostiosDescricao}` : HISTO_OSTIOS_BASE;
  const endoBase = HISTO_ENDO[d.endometrioPadrao] || HISTO_ENDO.secretor;
  const cavEndo = d.cavAlteracao
    ? `Cavidade uterina de formato e dimensões preservadas, paredes regulares. ${endoBase}. ${d.cavDescricao}`
    : `Cavidade uterina de formato e dimensões preservadas, paredes regulares. ${endoBase}, sem lesões focais.`;

  const proc    = d.procedimento === 'outro' ? d.procedimentoLivre : (HISTO_PROC[d.procedimento] || '');
  const diagColo   = "Habitual";
  const diagCanal  = d.canalAlteracao  ? d.canalDescricao  : "Habitual";
  const diagCav    = d.cavAlteracao    ? d.cavDescricao    : "Sem alterações";
  const diagOstios = d.ostiosAlteracao ? d.ostiosDescricao : "Visíveis bilateralmente";
  const diagEndo   = HISTO_ENDO_DIAG[d.endometrioPadrao] || "Secretor";

  const medico = d.medicoNome;
  const crm    = d.medicoCRM;
  const espec  = d.medicoEspec;

  const header = `<img src="${LOGO_SRC}" style="width:100%;display:block;margin-bottom:14pt;"/>`;
  const sig    = `<div style="margin-top:20pt;font-size:10pt;line-height:1.8;font-family:Arial;">${medico}<br>${espec}<br>${crm}</div>`;
  const field  = (l,v) => `<p style="margin:0 0 3pt;font-size:10pt;line-height:1.45;font-family:Arial;"><b>${l}:</b> ${v||'—'}</p>`;
  const sec    = (t)   => `<p style="margin:10pt 0 4pt;font-size:10.5pt;font-weight:bold;font-family:Arial;">${t}</p>`;
  const desc   = (l,v) => `<p style="margin:0 0 3.5pt;font-size:10pt;line-height:1.5;font-family:Arial;"><b>${l}:</b> ${v||'—'}</p>`;

  let pages = `
  <div style="width:210mm;height:297mm;padding:12mm 18mm;page-break-after:always;background:white;overflow:hidden;">
    ${header}
    <p style="font-size:13pt;font-weight:bold;font-family:Arial;margin:0 0 10pt;">LAUDO DE VÍDEO-HISTEROSCOPIA</p>
    ${field('Nome', d.nome)}
    ${field('Idade', d.idade ? d.idade+' anos' : '')}
    ${field('Data do Procedimento', fmtDate(d.data))}
    ${field('DUM', d.dum)}
    ${field('Medicamentos em uso', d.medicacao || 'Não faz uso de medicamentos')}
    ${field('Indicação', d.indicacao)}
    ${sec('METODOLOGIA')}
    <p style="margin:0 0 8pt;font-size:10pt;line-height:1.5;font-family:Arial;">${tipo}</p>
    ${sec('DESCRIÇÃO HISTEROSCÓPICA')}
    ${desc('Colo uterino', HISTO_COLO)}
    ${desc('Canal cervical', canal)}
    ${desc('Cavidade uterina / Endométrio', cavEndo)}
    ${desc('Óstios tubários', ostios)}
    ${sec('PROCEDIMENTO')}
    <p style="margin:0 0 8pt;font-size:10pt;line-height:1.5;font-family:Arial;">${proc}</p>
    ${sec('DIAGNÓSTICO HISTEROSCÓPICO')}
    ${desc('Colo uterino', diagColo)}
    ${desc('Canal cervical', diagCanal)}
    ${desc('Cavidade uterina', diagCav)}
    ${desc('Óstios tubários', diagOstios)}
    ${desc('Endométrio', diagEndo)}
    ${sig}
  </div>`;

  fotos.forEach(foto => {
    pages += `
    <div style="width:210mm;height:297mm;padding:12mm 18mm;page-break-after:always;background:white;overflow:hidden;">
      ${header}
      ${foto ? `<img src="${foto}" style="width:100%;height:188mm;object-fit:contain;display:block;"/>` : `<div style="width:100%;height:188mm;border:1pt dashed #ccc;background:#f9f9f9;display:flex;align-items:center;justify-content:center;color:#bbb;font-size:11pt;font-family:Arial;">[Imagem do exame]</div>`}
      ${sig}
    </div>`;
  });

  return wrapHTML(pages);
}

// ══════════════════════════════
// BUILD HTML — LAPAROSCOPIA
// ══════════════════════════════
function buildLaparoHTML(d, fotos) {
  const medico = d.medicoNome;
  const crm    = d.medicoCRM;
  const espec  = d.medicoEspec;

  const header = `<img src="${LOGO_SRC}" style="width:100%;display:block;margin-bottom:14pt;"/>`;
  const sig    = `<div style="margin-top:20pt;font-size:10pt;line-height:1.8;font-family:Arial;">${medico}<br>${espec}<br>${crm}</div>`;
  const field  = (l,v) => `<p style="margin:0 0 3pt;font-size:10pt;line-height:1.45;font-family:Arial;"><b>${l}:</b> ${v||'—'}</p>`;
  const sec    = (t)   => `<p style="margin:10pt 0 4pt;font-size:10.5pt;font-weight:bold;font-family:Arial;">${t}</p>`;

  let pages = `
  <div style="width:210mm;height:297mm;padding:12mm 18mm;page-break-after:always;background:white;overflow:hidden;">
    ${header}
    <p style="font-size:13pt;font-weight:bold;font-family:Arial;margin:0 0 10pt;">LAUDO DE VIDEOLAPAROSCOPIA</p>
    ${field('Nome', d.nome)}
    ${field('Idade', d.idade ? d.idade+' anos' : '')}
    ${field('Data do Procedimento', fmtDate(d.data))}
    ${field('Medicamentos em uso', d.medicacao || 'Não faz uso de medicamentos')}
    ${field('Indicação', d.indicacao)}
    ${field('Procedimento cirúrgico', d.procedimentoCirurgico)}
    ${sec('DESCRIÇÃO CIRÚRGICA')}
    <p style="margin:0 0 8pt;font-size:10pt;line-height:1.6;font-family:Arial;white-space:pre-wrap;">${d.descricaoCirurgica||'—'}</p>
    ${sig}
  </div>`;

  fotos.forEach(foto => {
    pages += `
    <div style="width:210mm;height:297mm;padding:12mm 18mm;page-break-after:always;background:white;overflow:hidden;">
      ${header}
      ${foto ? `<img src="${foto}" style="width:100%;height:205mm;object-fit:contain;display:block;"/>` : `<div style="width:100%;height:205mm;border:1pt dashed #ccc;background:#f9f9f9;display:flex;align-items:center;justify-content:center;color:#bbb;font-size:11pt;font-family:Arial;">[Imagem cirúrgica]</div>`}
      ${sig}
    </div>`;
  });

  return wrapHTML(pages);
}

function wrapHTML(pages) {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    body{background:white;}
    @page{size:A4;margin:0;}
  </style>
  </head><body>${pages}</body></html>`;
}

// ══════════════════════════════
// SERVIDOR
// ══════════════════════════════
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if (req.method==='OPTIONS'){res.writeHead(200);res.end();return;}

  if (req.method==='GET' && req.url==='/') {
    res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});
    res.end(fs.readFileSync(path.join(__dirname,'index.html'),'utf8'));
    return;
  }

  if (req.method==='POST' && req.url==='/gerar-pdf') {
    try {
      const chunks=[]; for await(const c of req) chunks.push(c);
      const d = JSON.parse(Buffer.concat(chunks).toString());
      const fotos = d.fotos || [];
      const html  = d.tipo==='laparo' ? buildLaparoHTML(d,fotos) : buildHistoHTML(d,fotos);
      const browser = await chromium.launch({args:['--no-sandbox','--disable-setuid-sandbox']});
      const page = await browser.newPage();
      await page.setContent(html,{waitUntil:'networkidle'});
      const pdf = await page.pdf({format:'A4',printBackground:true,margin:{top:0,bottom:0,left:0,right:0}});
      await browser.close();
      const nome = (d.nome||'Laudo').replace(/\s+/g,'_');
      res.writeHead(200,{
        'Content-Type':'application/pdf',
        'Content-Disposition':`attachment; filename="${nome}.pdf"`,
        'Content-Length':pdf.length
      });
      res.end(pdf);
    } catch(e) {
      res.writeHead(500,{'Content-Type':'application/json'});
      res.end(JSON.stringify({error:e.message}));
    }
    return;
  }
  res.writeHead(404);res.end('not found');
});

server.listen(PORT,'0.0.0.0',()=>console.log(`✅ ENDOGINE na porta ${PORT}`));
