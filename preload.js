const {contextBridge,ipcRenderer,clipboard}=require('electron');
contextBridge.exposeInMainWorld('laudosAPI',{
  pesquisarLote:(pasta,lote)=>ipcRenderer.invoke('pesquisar-lote',{pasta,lote}),
  abrirArquivo:caminho=>ipcRenderer.invoke('abrir-arquivo',caminho),
  abrirPasta:caminho=>ipcRenderer.invoke('abrir-pasta',caminho),
  pastaPadrao:()=>ipcRenderer.invoke('pasta-padrao'),
  copiarCaminho:async caminho=>clipboard.writeText(String(caminho)),
  importarPlanilha:()=>ipcRenderer.invoke('importar-planilha'),
  pesquisarPendentes:pasta=>ipcRenderer.invoke('pesquisar-pendentes',pasta),
  exportarRelatorio:()=>ipcRenderer.invoke('exportar-relatorio'),
  progresso:fn=>ipcRenderer.on('progresso-pesquisa',(_e,data)=>fn(data))
});
