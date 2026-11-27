const fs=require('fs');const path=require('path');
const norm=t=>String(t??'').trim().normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
process.on('message',({pasta,keys})=>{
  try{
    if(!fs.existsSync(pasta))throw Error('Pasta não acessível: '+pasta);
    const found=new Map(keys.map(k=>[k,[]]));
    const stack=[pasta];let pastas=0,arquivos=0,inacessiveis=0;
    while(stack.length){
      const dir=stack.pop();let entries;
      try{entries=fs.readdirSync(dir,{withFileTypes:true});}catch{inacessiveis++;continue;}
      pastas++;
      for(const entry of entries){
        const full=path.join(dir,entry.name);
        if(entry.isDirectory()){stack.push(full);continue;}
        if(!entry.isFile()||path.extname(entry.name).toLowerCase()!=='.pdf')continue;
        arquivos++;
        const key=norm(path.parse(entry.name).name);
        if(found.has(key))found.get(key).push({nome:entry.name,caminho:full});
      }
      if(pastas%25===0)process.send({type:'progress',data:{pastas,arquivos}});
    }
    process.send({type:'result',matches:[...found],contagem:{pastas,arquivos,inacessiveis}});
  }catch(e){process.send({type:'error',message:e.message});}
});
