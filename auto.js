// Contagem automática: modelo YOLO rodando no próprio celular (sem internet)
let sessao = null, rodada = 0;
async function modelo(){
  if (!sessao) {
    ort.env.wasm.wasmPaths = new URL('./', location.href).href;
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = true;
    sessao = ort.InferenceSession.create('modelo.onnx', {executionProviders:['wasm']}).catch(e => { sessao = null; throw e; });
  }
  return sessao;
}
// devolve um retângulo por animal encontrado
let fila = Promise.resolve();
async function detectaCaixas(foto, LADO, minimo){
  const e = LADO / Math.max(foto.width, foto.height);
  const w = Math.round(foto.width*e), h = Math.round(foto.height*e);
  const W = Math.ceil(w/32)*32, H = Math.ceil(h/32)*32, dx = (W-w)>>1, dy = (H-h)>>1;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', {willReadFrequently:true});
  x.fillStyle = 'rgb(114,114,114)'; x.fillRect(0,0,W,H); x.drawImage(foto, dx, dy, w, h);
  const p = x.getImageData(0,0,W,H).data, n = W*H, dados = new Float32Array(3*n);
  for (let i = 0; i < n; i++) { dados[i] = p[4*i]/255; dados[n+i] = p[4*i+1]/255; dados[2*n+i] = p[4*i+2]/255; }
  const s = await modelo();
  const vez = fila.then(() => s.run({[s.inputNames[0]]: new ort.Tensor('float32', dados, [1,3,H,W])}));
  fila = vez.catch(() => {});
  const saida = (await vez)[s.outputNames[0]];
  const d = saida.data, N = saida.dims[2], achados = [];
  for (let i = 0; i < N; i++) {
    const nota = Math.max(d[(4+19)*N+i], d[(4+17)*N+i], d[(4+18)*N+i]); // boi, cavalo, ovelha
    if (nota < minimo) continue;
    const cx = d[i], cy = d[N+i], bw = d[2*N+i], bh = d[3*N+i];
    achados.push({nota, x1:cx-bw/2, y1:cy-bh/2, x2:cx+bw/2, y2:cy+bh/2});
  }
  achados.sort((a,b) => b.nota - a.nota);
  const area = q => (q.x2-q.x1)*(q.y2-q.y1), ficam = [];
  for (const a of achados) {
    const repetido = ficam.some(b => { const I = Math.max(0, Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1)) * Math.max(0, Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1)); return I/(area(a)+area(b)-I) > 0.6; });
    if (!repetido) ficam.push(a);
  }
  return ficam.map(q => ({x1:(q.x1-dx)/e, y1:(q.y1-dy)/e, x2:(q.x2-dx)/e, y2:(q.y2-dy)/e, nota:q.nota}));
}
// para a foto: um ponto na altura da cabeça de cada animal
async function detecta(foto){
  // se o celular não aguentar o tamanho grande, tenta menor
  const caixas = await detectaCaixas(foto, 1920, 0.1).catch(() => { sessao = null; return detectaCaixas(foto, 1280, 0.1); });
  return caixas.map(q => ({x:(q.x1+q.x2)/2, y:q.y1+(q.y2-q.y1)*0.3}));
}
async function contaSozinho(){
  const minha = ++rodada, foto = img, espera = document.getElementById('espera');
  espera.textContent = '🤖 Contando... aguarde'; espera.hidden = false;
  try {
    await new Promise(r => setTimeout(r, 60));
    const achou = await detecta(foto);
    if (minha !== rodada || foto !== img) return;
    marcas = achou.concat(marcas); desenha();
    espera.textContent = `🤖 Achei ${achou.length}. Toque nas que faltaram.`;
    setTimeout(() => { if (minha === rodada) espera.hidden = true; }, 5000);
  } catch (e) {
    console.error(e);
    if (minha === rodada) espera.textContent = '⚠️ Não consegui contar sozinho. Toque em cada cabeça. (' + String(e.message || e).slice(0,80) + ')';
  }
}
