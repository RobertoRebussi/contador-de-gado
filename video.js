// Contagem automática no vídeo: segue cada animal e conta quando cruza a linha do meio
function criaSeguidor(linha){
  let trilhas = [], direita = 0, esquerda = 0;
  const iou = (a,b) => { const I = Math.max(0, Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1)) * Math.max(0, Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1)); return I/((a.x2-a.x1)*(a.y2-a.y1)+(b.x2-b.x1)*(b.y2-b.y1)-I); };
  return {
    passo(caixas){
      const pares = [];
      trilhas.forEach((t,i) => caixas.forEach((c,j) => {
        const p = {x1:t.c.x1+t.vx, x2:t.c.x2+t.vx, y1:t.c.y1, y2:t.c.y2};
        const parecido = q => iou(q,c) + Math.max(0, 1 - Math.hypot((q.x1+q.x2-c.x1-c.x2)/2, (q.y1+q.y2-c.y1-c.y2)/2)/((q.x2-q.x1)*0.8));
        // testa onde deveria estar e onde estava (o animal pode parar ou voltar)
        const nota = Math.max(parecido(p), parecido(t.c));
        if (nota > 0.25) pares.push({i,j,nota});
      }));
      const usaT = new Set(), usaC = new Set();
      pares.sort((a,b) => b.nota-a.nota).forEach(({i,j}) => {
        if (usaT.has(i) || usaC.has(j)) return;
        usaT.add(i); usaC.add(j);
        const t = trilhas[i], c = caixas[j], antes = (t.c.x1+t.c.x2)/2, agora = (c.x1+c.x2)/2;
        t.vx = (agora-antes)/(t.perdida+1); t.c = c; t.perdida = 0;
        const lado = agora > linha ? 1 : -1;
        if (lado !== t.lado) {
          // voltou pela linha: desfaz a contagem em vez de contar de novo
          if (t.contada === -lado) { if (t.contada > 0) direita--; else esquerda--; t.contada = 0; }
          else { if (lado > 0) direita++; else esquerda++; t.contada = lado; }
          t.lado = lado;
        }
      });
      trilhas.forEach((t,i) => { if (!usaT.has(i)) { t.perdida++; t.c = {...t.c, x1:t.c.x1+t.vx, x2:t.c.x2+t.vx}; } });
      trilhas = trilhas.filter(t => t.perdida <= 4);
      caixas.forEach((c,j) => { if (!usaC.has(j)) trilhas.push({c, vx:0, perdida:0, contada:0, lado: (c.x1+c.x2)/2 > linha ? 1 : -1}); });
      return {direita, esquerda, total: Math.max(direita, esquerda)};
    }
  };
}
let parar = false, contando = false, totalVideo = 0;
function esperaEvento(alvo, nome, ms){
  return new Promise(ok => { const fim = () => { clearTimeout(t); alvo.removeEventListener(nome, fim); ok(); }; const t = setTimeout(fim, ms); alvo.addEventListener(nome, fim); });
}
async function contaVideo(arquivo){
  if (contando) return;
  contando = true; parar = false; totalVideo = 0; atualiza();
  const v = document.getElementById('vauto'), tela2 = document.getElementById('vtela'), x = tela2.getContext('2d'), txt = document.getElementById('vtexto');
  const botaoParar = document.getElementById('vparar');
  botaoParar.hidden = false; document.getElementById('varq').disabled = true;
  if (v.src) URL.revokeObjectURL(v.src);
  try {
    txt.textContent = 'Abrindo o vídeo...';
    v.src = URL.createObjectURL(arquivo); v.muted = true;
    await esperaEvento(v, 'loadedmetadata', 15000);
    try { await v.play(); v.pause(); } catch (e) {}
    if (!v.videoWidth) throw new Error('não consegui abrir este vídeo');
    let duracao = v.duration;
    if (!isFinite(duracao)) { v.currentTime = 1e7; await esperaEvento(v, 'seeked', 8000); duracao = v.duration; }
    tela2.width = v.videoWidth; tela2.height = v.videoHeight;
    const seguidor = criaSeguidor(v.videoWidth/2), PASSO = 0.25, quadros = Math.max(1, Math.floor(duracao/PASSO));
    let r = {direita:0, esquerda:0, total:0};
    const inicio = Date.now();
    for (let i = 0; i < quadros && !parar; i++) {
      v.currentTime = i*PASSO + 0.01; await esperaEvento(v, 'seeked', 4000);
      x.drawImage(v, 0, 0);
      const caixas = await detectaCaixas(tela2, 640, 0.25);
      r = seguidor.passo(caixas); totalVideo = r.total; atualiza();
      x.lineWidth = Math.max(3, tela2.width/200);
      x.strokeStyle = '#ffd400'; x.beginPath(); x.moveTo(tela2.width/2,0); x.lineTo(tela2.width/2,tela2.height); x.stroke();
      x.strokeStyle = '#e22'; caixas.forEach(c => x.strokeRect(c.x1, c.y1, c.x2-c.x1, c.y2-c.y1));
      const falta = Math.round((Date.now()-inicio)/(i+1)*(quadros-i-1)/1000);
      txt.textContent = `Contando ${Math.round((i+1)/quadros*100)}% · faltam uns ${falta > 90 ? Math.round(falta/60)+' min' : falta+' s'}`;
    }
    txt.textContent = (parar ? '⏹️ Parado. ' : '✅ Terminou. ') + `Passaram ${r.total} cabeças` + (r.direita && r.esquerda ? ` (para a direita ${r.direita}, para a esquerda ${r.esquerda})` : '') + '. Confira com o lote.';
  } catch (e) {
    console.error(e); txt.textContent = '⚠️ Não consegui contar este vídeo. Use a aba "Um por um" com vídeo lento. (' + String(e.message||e).slice(0,80) + ')';
  } finally {
    contando = false; botaoParar.hidden = true; document.getElementById('varq').disabled = false;
  }
}
