const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { readRequests } = require('./excel-reader');
const PASTA_PADRAO = path.join(__dirname, 'exemplos', 'documentos');
const normalizar = t => String(t ?? '').trim().normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
let planilha = null;
function scan(pasta, keys, progress) {
  if (!fs.existsSync(pasta)) throw Error('Não foi possível acessar a pasta de laudos: ' + pasta);
  const found = new Map([...keys].map(k => [k, []]));
  const stack = [pasta]; let arquivos = 0, pastas = 0, inacessiveis = 0;
  while(stack.length) {
    const dir = stack.pop(); let items;
    try { items = fs.readdirSync(dir,{withFileTypes:true}); } catch { inacessiveis++; continue; }
    pastas++;
    for(const entry of items) {
      const absolute = path.join(dir, entry.name);
      if(entry.isDirectory()) { stack.push(absolute); continue; }
      if(!entry.isFile() || path.extname(entry.name).toLowerCase() !== '.pdf') continue;
      arquivos++;
      const key = normalizar(path.parse(entry.name).name);
      if(found.has(key)) found.get(key).push({nome:entry.name, caminho:absolute});
    }
    if(pastas % 25 === 0) progress({pastas, arquivos});
  }
  return {found, pastas, arquivos, inacessiveis};
}
function pesquisarLote(pasta, lote) {
  const key=normalizar(lote);
  if(!key) return {resultados:[], erro:'Digite um lote.'};
  try {
    const result=scan(pasta,new Set([key]),()=>{}).found.get(key).map(f=>({...f,tipo:normalizar(path.parse(f.nome).name)===key && path.parse(f.nome).name.toLowerCase()===lote.trim().toLowerCase()?'EXATO':'NORMALIZADO'}));
    return {resultados:result,loteOriginal:lote,loteNormalizado:key,pasta};
  } catch(e) {return {resultados:[],erro:e.message};}
}
function createWindow() {
  const win=new BrowserWindow({width:1280,height:850,minWidth:850,minHeight:600,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false}});
  win.loadFile('index.html');
}
ipcMain.handle('pasta-padrao',()=>PASTA_PADRAO);
ipcMain.handle('pesquisar-lote',(_,{pasta,lote})=>pesquisarLote(pasta||PASTA_PADRAO,lote));
ipcMain.handle('abrir-arquivo',(_,p)=>shell.openPath(p));
ipcMain.handle('abrir-pasta',(_,p)=>shell.openPath(path.dirname(p)));
ipcMain.handle('importar-planilha',async()=>{
  const d=await dialog.showOpenDialog({title:'Selecionar cópia da planilha de laudos',properties:['openFile'],filters:[{name:'Planilhas Excel',extensions:['xlsx']}]});
  if(d.canceled||!d.filePaths.length) return null;
  planilha=readRequests(d.filePaths[0]);
  return {arquivo:path.basename(planilha.arquivo),pendentes:planilha.pendentes.length, distintos:new Set(planilha.pendentes.map(x=>normalizar(x.lote)).filter(Boolean)).size, linhas:planilha.linhas};
});
ipcMain.handle('pesquisar-pendentes',async(event,pasta)=>{
  if(!planilha) throw Error('Importe uma planilha antes de pesquisar.');
  const keys = new Set(planilha.pendentes.map(r=>normalizar(r.lote)).filter(Boolean));
  // Executado em processo auxiliar para não bloquear a interface enquanto lê a rede.
  const {fork} = require('child_process');
  return await new Promise((resolve,reject)=>{
    const worker = fork(path.join(__dirname,'search-worker.js'),[],{stdio:['ignore','ignore','ignore','ipc']});
    let done=false;
    worker.on('message',m=>{
      if(m.type==='progress') event.sender.send('progresso-pesquisa',m.data);
      else if(m.type==='error') {done=true;reject(new Error(m.message));worker.disconnect();}
      else if(m.type==='result') {
        done=true;
        const map=new Map(m.matches);
        const rows=planilha.pendentes.map(r=>{
          const k=normalizar(r.lote); const arquivos=map.get(k)||[];
          return {...r,resultado:!k?'LOTE VAZIO':arquivos.length===0?'NÃO ENCONTRADO':arquivos.length===1?'ENCONTRADO':'CONFERIR MÚLTIPLOS',arquivos};
        });
        global.ultimoResultado={rows,contagem:m.contagem};
        resolve({rows,contagem:m.contagem});worker.disconnect();
      }
    });
    worker.on('error',e=>{if(!done)reject(e);});
    worker.on('exit',code=>{if(!done)reject(new Error('A pesquisa foi interrompida (código '+code+').'));});
    worker.send({pasta:pasta||PASTA_PADRAO,keys:[...keys]});
  });
});
function csvValue(v){return '"'+String(v??'').replace(/^[=+@\-\t\r]/,'\'$&').replace(/"/g,'""')+'"';}
ipcMain.handle('exportar-relatorio',async()=>{
  if(!global.ultimoResultado) throw Error('Faça a pesquisa antes de exportar.');
  const d=await dialog.showSaveDialog({title:'Salvar relatório',defaultPath:'resultado-laudos-pendentes.csv',filters:[{name:'CSV',extensions:['csv']}]});
  if(d.canceled||!d.filePath)return null;
  const lines=[['LINHA','NOTA FISCAL','LOTE','FORNECEDOR','RESULTADO','ARQUIVOS','CAMINHOS'].map(csvValue).join(';')];
  for(const r of global.ultimoResultado.rows)lines.push([r.linha,r.nf,r.lote,r.fornecedor,r.resultado,r.arquivos.map(x=>x.nome).join(' | '),r.arquivos.map(x=>x.caminho).join(' | ')].map(csvValue).join(';'));
  fs.writeFileSync(d.filePath,'\ufeff'+lines.join('\r\n'),'utf8');
  return d.filePath;
});
app.whenReady().then(()=>{createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
