const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const pasta=$('pasta'), lote=$('lote');
const themeButton=$('btnTema');
const savedTheme=localStorage.getItem('laudos-theme');
if(savedTheme==='light'||savedTheme==='dark')document.body.dataset.theme=savedTheme;
function refreshTheme(){themeButton.textContent=document.body.dataset.theme==='dark'?'☀ Tema claro':'☾ Tema escuro';}
refreshTheme();
themeButton.onclick=()=>{document.body.dataset.theme=document.body.dataset.theme==='dark'?'light':'dark';localStorage.setItem('laudos-theme',document.body.dataset.theme);refreshTheme();};
let toastTimeout;
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('visible');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>el.classList.remove('visible'),2500);}
function setStatus(text,kind){const el=$('status');el.textContent=text;el.className='status'+(kind?' '+kind:'');}
async function copyPath(value){try{await window.laudosAPI.copiarCaminho(value);toast('Caminho copiado!');}catch(e){toast('Não foi possível copiar o caminho.');}}

window.laudosAPI.pastaPadrao().then(p=>pasta.value=p);
for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>{
  for(const x of document.querySelectorAll('[data-tab]'))x.classList.toggle('ativa',x===b);
  $('individual').hidden=b.dataset.tab!=='individual'; $('massa').hidden=b.dataset.tab!=='massa';
});
async function pesquisaIndividual(){
  const b=$('btnPesquisar');if(!lote.value.trim()){lote.focus();return;}
  b.disabled=true;setStatus('Pesquisando...');$('lista').innerHTML='';$('contador').textContent='';
  try{
    const r=await window.laudosAPI.pesquisarLote(pasta.value.trim(),lote.value.trim());
    if(r.erro)throw Error(r.erro);
    setStatus(r.resultados.length?'✓ Encontrado — confira os arquivos':'✕ Não encontrado',r.resultados.length?'found':'missing');
    $('contador').textContent=r.resultados.length+' resultado(s)';
    $('detalhes').textContent=`Lote: ${r.loteOriginal} · chave: ${r.loteNormalizado}`;
    $('lista').innerHTML=r.resultados.length?'':'<div class="vazio">Nenhum PDF correspondente foi encontrado.</div>';
    for(const a of r.resultados){const div=document.createElement('div');div.className='resultado '+(a.tipo==='NORMALIZADO'?'normalizado':'exato');
      div.innerHTML=`<span class="badge">${esc(a.tipo)}</span><div class="arquivo">${esc(a.nome)}</div><div class="caminho">${esc(a.caminho)}</div><div class="acoes"><button data-abrir>Abrir PDF</button><button class="btn-secundario" data-pasta>Abrir pasta</button><button class="btn-secundario" data-copiar>Copiar caminho</button></div>`;
      div.querySelector('[data-abrir]').onclick=()=>window.laudosAPI.abrirArquivo(a.caminho);
      div.querySelector('[data-pasta]').onclick=()=>window.laudosAPI.abrirPasta(a.caminho);div.querySelector('[data-copiar]').onclick=()=>copyPath(a.caminho);$('lista').append(div);
    }
  }catch(e){setStatus('Erro na pesquisa','failed');$('lista').textContent=e.message;}finally{b.disabled=false;}
}
$('btnPesquisar').onclick=pesquisaIndividual;lote.onkeydown=e=>{if(e.key==='Enter')pesquisaIndividual();};
$('btnImportar').onclick=async()=>{try{const data=await window.laudosAPI.importarPlanilha();if(!data)return;
  $('infoPlanilha').textContent=`${data.arquivo} · ${data.pendentes} registros PENDENTE · ${data.distintos} lotes distintos · ${data.linhas} linhas de dados`;
  $('btnMassa').disabled=false;$('btnExportar').disabled=true;$('progresso').textContent='Pronto para pesquisar.';
  $('tabelaPendentes').innerHTML='<tr><td colspan="6" class="vazio">Clique em pesquisar para visualizar os resultados.</td></tr>';$('indicadores').hidden=true;$('resumo').textContent='';
}catch(e){$('infoPlanilha').textContent='Erro: '+e.message;}};
window.laudosAPI.progresso(d=>{$('progresso').textContent=`Pesquisando... ${d.pastas} pastas e ${d.arquivos} PDFs verificados.`;});
$('btnMassa').onclick=async()=>{const b=$('btnMassa');b.disabled=true;$('btnImportar').disabled=true;$('btnExportar').disabled=true;$('progresso').textContent='Lendo a pasta de laudos...';
  try{
    const data=await window.laudosAPI.pesquisarPendentes(pasta.value.trim());
    const r=data.rows;let encontrado=r.filter(x=>x.arquivos.length).length;
    $('resumo').textContent=`${r.length} registros pendentes · ${encontrado} com PDF correspondente · ${r.length-encontrado} sem correspondência · ${data.contagem.arquivos} PDFs examinados`;
    $('progresso').textContent=`Pesquisa concluída. ${data.contagem.pastas} pastas verificadas. ${data.contagem.inacessiveis} pastas inacessíveis.`;
    const multiple=r.filter(x=>x.arquivos.length>1).length;
    const foundSingle=r.filter(x=>x.arquivos.length===1).length;
    const missing=r.filter(x=>x.arquivos.length===0).length;
    const ind=$('indicadores');ind.hidden=false;
    ind.innerHTML=`<div class="kpi ok"><strong>${foundSingle}</strong><span>Encontrados (1 PDF)</span></div><div class="kpi warn"><strong>${multiple}</strong><span>Conferir múltiplos PDFs</span></div><div class="kpi bad"><strong>${missing}</strong><span>Sem PDF correspondente</span></div>`;
    const body=$('tabelaPendentes');body.innerHTML='';
    for(const x of r){
      const tr=document.createElement('tr');
      const cls=x.arquivos.length===0?'erro':x.arquivos.length>1?'aviso-status':'ok';
      tr.innerHTML=`<td>${esc(x.linha)}</td><td>${esc(x.nf)}</td><td>${esc(x.lote)}</td><td>${esc(x.fornecedor)}</td><td><span class="pill ${cls}">${esc(x.resultado)}</span></td><td class="links"></td>`;
      const cell=tr.lastElementChild;
      if(!x.arquivos.length){cell.innerHTML='<span class="no-file">—</span>';}
      for(const a of x.arquivos){
        const line=document.createElement('div');line.className='file-line';
        const link=document.createElement('button');link.className='path-button';link.textContent=a.caminho;
        link.title='Abrir PDF: '+a.caminho;link.onclick=()=>window.laudosAPI.abrirArquivo(a.caminho);
        const cp=document.createElement('button');cp.className='copy-button';cp.textContent='Copiar';cp.title='Copiar caminho completo';cp.onclick=()=>copyPath(a.caminho);
        line.append(link,cp);cell.append(line);
      }
      body.append(tr);
    }
    $('btnExportar').disabled=false;
  }catch(e){$('progresso').textContent='Erro: '+e.message;}finally{b.disabled=false;$('btnImportar').disabled=false;}
};
$('btnExportar').onclick=async()=>{try{const file=await window.laudosAPI.exportarRelatorio();if(file)$('progresso').textContent='Relatório salvo em: '+file;}catch(e){$('progresso').textContent='Erro ao exportar: '+e.message;}};
