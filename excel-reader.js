// Leitor XLSX local, sem dependências novas. Só lê; nunca altera a planilha.
const fs = require('fs');
const zlib = require('zlib');

function zipEntries(file) {
  const buf = fs.readFileSync(file);
  const eocd = buf.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));
  if (eocd < 0) throw new Error('Arquivo não é um XLSX/ZIP válido.');
  const count = buf.readUInt16LE(eocd + 10);
  let pos = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error('Estrutura ZIP inválida.');
    const method = buf.readUInt16LE(pos + 10);
    const size = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const offset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    entries.set(name, () => {
      const start = offset + 30 + buf.readUInt16LE(offset + 26) + buf.readUInt16LE(offset + 28);
      const chunk = buf.subarray(start, start + size);
      if (method === 0) return chunk.toString('utf8');
      if (method === 8) return zlib.inflateRawSync(chunk).toString('utf8');
      throw new Error('Compressão ZIP não suportada: ' + method);
    });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}
function unescapeXml(s) {
  return String(s || '').replace(/&#x([\da-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(Number(x)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
function attr(tag, name) {
  const m = tag.match(new RegExp('(?:\\s|^)' + name.replace(':','\\:') + '="([^"]*)"'));
  return m ? unescapeXml(m[1]) : '';
}
function plainText(xml) {
  return unescapeXml([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''));
}
function normalize(s) { return String(s ?? '').normalize('NFKC').trim().toUpperCase().replace(/\s+/g,' '); }
function readRequests(file) {
  const entries = zipEntries(file);
  const get = name => entries.has(name) ? entries.get(name)().replace(/(<\/?)[\w.-]+:(?=[\w.-]+(?:\s|\/?>))/g, '$1') : ''; 
  const workbook = get('xl/workbook.xml');
  const sheet = [...workbook.matchAll(/<sheet\s[^>]*\/?\s*>/g)].find(m => normalize(attr(m[0],'name')) === 'SOLICITAÇÕES');
  if (!sheet) throw new Error('A aba "Solicitações" não foi encontrada.');
  const rid = attr(sheet[0], 'r:id');
  const rels = get('xl/_rels/workbook.xml.rels');
  const rel = [...rels.matchAll(/<Relationship\s[^>]*\/?\s*>/g)].find(m => attr(m[0], 'Id') === rid);
  if (!rel) throw new Error('Não foi possível localizar a aba Solicitações.');
  const target = attr(rel[0], 'Target').replace(/^\//,'');
  const sheetPath = target.startsWith('xl/') ? target : 'xl/' + target;
  const xml = get(sheetPath);
  if (!xml) throw new Error('Conteúdo da aba Solicitações não encontrado.');
  const ss = get('xl/sharedStrings.xml');
  const strings = [...ss.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map(m => plainText(m[1]));
  const rows = [];
  for (const row of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const numero = Number(attr(row[1], 'r'));
    const values = {};
    for (const cell of row[2].matchAll(/<c\b([^>]*?)(?:\/\s*>|>([\s\S]*?)<\/c>)/g)) {
      const column = (attr(cell[1], 'r').match(/^[A-Z]+/) || [])[0];
      if (!column) continue;
      const type = attr(cell[1], 't');
      const body = cell[2] || '';
      const v = body.match(/<v>([\s\S]*?)<\/v>/);
      let value = v ? unescapeXml(v[1]) : '';
      if (type === 's') value = strings[Number(value)] ?? '';
      else if (type === 'inlineStr') value = plainText(body);
      values[column] = value;
    }
    rows.push({ numero, values });
  }
  if (!rows.length) throw new Error('Não foram encontradas linhas na planilha.');
  const header = rows[0].values;
  const cols = {};
  for (const [column,value] of Object.entries(header)) cols[normalize(value)] = column;
  const cLote = cols['LOTE'], cSituacao = cols['SITUAÇÃO'];
  if (!cLote || !cSituacao) throw new Error('Colunas obrigatórias LOTE e SITUAÇÃO não encontradas.');
  const cNF = cols['NOTA FISCAL'], cFornecedor = cols['FORNECEDOR'] || cols['FORNECEDOR OU CHAVE'];
  const pendentes = rows.slice(1).filter(r => normalize(r.values[cSituacao]) === 'PENDENTE').map(r => ({
    linha: r.numero, lote: String(r.values[cLote] || '').trim(),
    nf: String(r.values[cNF] || '').trim(), fornecedor: String(r.values[cFornecedor] || '').trim()
  }));
  return { pendentes, linhas: rows.length - 1, arquivo: file };
}
module.exports = { readRequests };
