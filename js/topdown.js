/**
 * js/topdown.js – Fase 3: Jacaré-de-papo-amarelo
 * Répteis da Caatinga – O Museu Vivo
 */
;(function () {
  'use strict';

  const TILE = 96, COLS = 25, ROWS = 15;
  const WORLD_W = COLS * TILE, WORLD_H = ROWS * TILE; // 2400 x 1440
  const W = 800, H = 428, TIMER_MAX = 300; // 5 Minutos
  const START_FISH = 30, START_MINES = 8, MAX_MINES = 24;
  const RAIO_COLETA = 40;

  /* ══ CONFIG DE DIFICULDADE DINÂMICA — Fase 3 ══
   *
   *  SPD_BASE        : velocidade inicial do jacaré (px/s).
   *  SPD_MAX         : speed cap do jacaré.
   *  STEP_POR_PEIXE  : aumento de SPD por gatilho de peixe coletado.
   *  PEIXE_INTERVALO : número de peixes que dispara uma aceleração.
   *  STEP_POR_TEMPO  : aumento de SPD por gatilho de tempo.
   *  TEMPO_INTERVALO : intervalo em ms do difficultyTimerId.
   */
  const DIFF3 = Object.freeze({
    SPD_BASE:        110,  // px/s — reduzida a pedido do usuário
    SPD_MAX:         310,  // speed cap humano para top-down 2D
    STEP_POR_PEIXE:  12,   // +12 px/s por gatilho de peixe
    PEIXE_INTERVALO: 2,    // a cada 2 peixes coletados
    STEP_POR_TEMPO:  10,   // +10 px/s por gatilho de tempo
    TEMPO_INTERVALO: 30000,// 30 s em ms
  });

  // ── Orientação do sprite ──────────────────────────────────────────────────
  // Math.atan2 retorna 0 quando o personagem move para DIREITA (Leste).
  // Se a sua imagem jacara.png aponta originalmente para:
  //   DIREITA  (Leste)  → ORIENT_OFFSET = 0              ← padrão
  //   CIMA     (Norte)  → ORIENT_OFFSET = -Math.PI / 2
  //   BAIXO    (Sul)    → ORIENT_OFFSET = +Math.PI / 2
  //   ESQUERDA (Oeste)  → ORIENT_OFFSET = Math.PI
  // Ajuste aqui até o jacaré apontar na direção certa ao mover para a direita.
  const ORIENT_OFFSET = 0;

  /* ── TILEMAP (0=água, 1=margem, 2=ponte) ── */
  const TILEMAP = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  ];

  /* tile type at world pixel position */
  function tileAt(wx, wy) {
    const c = Math.floor(wx / TILE), r = Math.floor(wy / TILE);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return 1;
    return TILEMAP[r][c];
  }

  function isWaterPosition(x, y) {
    return tileAt(x, y) === 0;
  }

  function randomInRange(min, max) {
    return Math.random() * (max - min) + min;
  }

  function pickWaterCoordinate() {
    let x, y, tries = 0;
    do {
      x = randomInRange(120, WORLD_W - 120);
      y = randomInRange(120, WORLD_H - 120);
      tries++;
      if (tries > 200) break;
    } while (!isWaterPosition(x, y));
    return {x, y};
  }

  function gerarPeixes(n) {
    return Array(n).fill(0).map(() => {
      const pos = pickWaterCoordinate();
      const rnd = Math.random();
      let tipo = 'comum';
      let speedMult = 1;
      let scoreReward = 15;
      let raioFuga = 70;
      
      if (rnd > 0.85) {
        tipo = 'veloz';
        speedMult = 2; // Dobro da velocidade
        scoreReward = 30; // Maior recompensa
      } else if (rnd > 0.65) {
        tipo = 'arisco';
        raioFuga = 150; // Monitora o jogador de longe (foge mais cedo)
        scoreReward = 25; // Maior recompensa
      }

      return {
        x: pos.x,
        y: pos.y,
        vx: (Math.random() - 0.5) * 35 * speedMult,
        vy: (Math.random() - 0.5) * 35 * speedMult,
        alive: true,
        fugindo: false,
        raioFuga: raioFuga,
        tipo: tipo,
        scoreReward: scoreReward,
        speedMult: speedMult
      };
    });
  }

  function gerarLixos(n) {
    return Array(n).fill(0).map(() => {
      const pos = pickWaterCoordinate();
      return { x: pos.x, y: pos.y, alive: true };
    });
  }

  function gerarMinas(n) {
    return Array(n).fill(0).map(() => {
      const pos = pickWaterCoordinate();
      // Velocidade inicial baixa (15 a 30 px/s) para dar tempo de reação
      const vx = (Math.random() > 0.5 ? 1 : -1) * randomInRange(15, 30);
      const vy = (Math.random() > 0.5 ? 1 : -1) * randomInRange(15, 30);
      return {
        x: pos.x,
        y: pos.y,
        vx: vx,
        vy: vy,
        raio: 28,
        raioDetect: 55,
        ativa: true,
        pulseTick: Math.random() * Math.PI * 2,
      };
    });
  }

  /* ── DOM ── */
  const canvas  = document.getElementById('gameCanvas');
  const ctx     = canvas.getContext('2d');
  function redimensionar() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Define o tamanho lógico base do jogo (onde a sua física foi construída)
    // Vamos manter o tamanho padrão para NÃO quebrar o tamanho dos seus personagens
    const BASE_WIDTH = 800; 
    const BASE_HEIGHT = 428; 

    // Melhora a nitidez detetando a densidade de pixels do ecrã (PC ou Mobile)
    const dpr = window.devicePixelRatio || 1;
    canvas.width = BASE_WIDTH * dpr;
    canvas.height = BASE_HEIGHT * dpr;

    // Ajusta o scale do contexto para que o seu código original continue a desenhar tudo no tamanho certo
    ctx.scale(dpr, dpr);

    // Desativa o suavizador de imagem para garantir gráficos ultra-nítidos (Pixel-Art Perfect)
    ctx.imageSmoothingEnabled = false;
    ctx.webkitImageSmoothingEnabled = false;
    ctx.mozImageSmoothingEnabled = false;
    ctx.msImageSmoothingEnabled = false;
  }
  window.addEventListener('resize', redimensionar);
  redimensionar();
  const elPts   = document.getElementById('hud-pontos');
  const elTimer = document.getElementById('hud-timer');
  const elFish  = document.getElementById('hud-peixes');
  const elStun  = document.getElementById('hud-stun');
  const btnPausa= document.getElementById('btn-pausa');
  const btnMudo = document.getElementById('btn-mudo');

  let jacaraImg = new Image();
  jacaraImg.src = 'assets/jacara.png?v=3';
  jacaraImg.onerror = () => {
    console.warn('[topdown] jacara.png não encontrado — usando fallback visual.');
    jacaraImg = null; // garante que o fallback desenhado no canvas será usado
  };

  // Remove pixels escuros tornando-os transparentes
  function removeBlackBg(img, tolerancia = 40) {
    const off = document.createElement('canvas');
    off.width  = img.naturalWidth  || img.width;
    off.height = img.naturalHeight || img.height;
    const ctx2 = off.getContext('2d');
    ctx2.drawImage(img, 0, 0);

    const dados = ctx2.getImageData(0, 0, off.width, off.height);
    const px = dados.data;

    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i+1], b = px[i+2];
      // Pixel escuro (próximo de preto) → transparente
      if (r < tolerancia && g < tolerancia && b < tolerancia) {
        px[i + 3] = 0;
      }
    }

    ctx2.putImageData(dados, 0, 0);

    // Retorna nova imagem com canal alpha limpo
    const limpa = new Image();
    limpa.src = off.toDataURL('image/png');
    return limpa;
  }

  /* ── ESTADO ── */
  let G, keys = {}, lastTime, rafId, timerId, difficultyTimerId, frame = 0;
  let mudo = false;

  function criarEstado() {
    return {
      player: {x:800, y:400, vx:0, vy:0, w:52, h:34,
               stunned:false, stunTimer:0, angle:0},
      fish:   gerarPeixes(START_FISH),
      trash:  gerarLixos(15), // Aumento de densidade de lixo para exigir maior destreza
      minas:  gerarMinas(START_MINES),
      boats:  [
        {x:150,  y:240, speed:55, dir:1,  vx:55,  w:90,h:34},
        {x:1700, y:620, speed:55, dir:-1, vx:-55, w:90,h:34},
        {x:600,  y:1020,speed:55, dir:1,  vx:55,  w:90,h:34},
      ],
      explosoes: [],
      score:0, fishGot:0,
      timeLeft:TIMER_MAX, tempoJogado:0,
      alive:true, paused:false, gameStarted:false,
      lives:3,
      camX:0, camY:0,
      msgText:'', msgTimer:0,
      placaPopup:false,
      placaScore:false,
      /*
       * playerSpeed — velocidade atual do jacaré (px/s).
       * Inicia em DIFF3.SPD_BASE e cresce a cada gatilho de dificuldade,
       * limitado por DIFF3.SPD_MAX.  Reset obrigatório em iniciarJogo().
       */
      playerSpeed: DIFF3.SPD_BASE,
      fishSpeedMultiplier: 1.0, // Multiplicador de velocidade dos peixes por score
    };
  }

  /* ── SISTEMA DE PROGRESSÃO DE VELOCIDADE BASEADO EM PONTUAÇÃO (SCORE) ──
   * Aplica a curva de dificuldade baseada em faixas de score de forma suave (lerp)
   * e ajusta a velocidade dos peixes com escalonamento gradual.
   */
  function atualizarVelocidadesPorScore() {
    if (!G) return;

    // --- CURVA DE PROGRESSÃO DO JACARÉ (PLAYER) ---
    // Faixas de Score e seus multiplicadores de velocidade base (110 px/s)
    let targetSpeed = DIFF3.SPD_BASE; // Default: 110 px/s
    if (G.score < 200) {
      targetSpeed = DIFF3.SPD_BASE * 1.00; // 100% (110 px/s)
    } else if (G.score < 500) {
      targetSpeed = DIFF3.SPD_BASE * 1.15; // 115% (126.5 px/s)
    } else if (G.score < 800) {
      targetSpeed = DIFF3.SPD_BASE * 1.30; // 130% (143.0 px/s)
    } else {
      targetSpeed = DIFF3.SPD_BASE * 1.45; // 145% (159.5 px/s)
    }

    // Suavização (Lerp) de velocidade a cada frame para evitar acelerações bruscas
    G.playerSpeed += (targetSpeed - G.playerSpeed) * 0.05;

    // --- CURVA DE PROGRESSÃO DOS PEIXES ---
    // Multiplicador gradual: 1 + (score * 0.00015), limitado entre 1.0 (100%) e 1.18 (118%)
    const rawFishMult = 1 + G.score * 0.00015;
    G.fishSpeedMultiplier = Math.max(1.0, Math.min(1.18, rawFishMult));
  }

  /* ── INICIAR ── */
  function iniciarJogo() {
    G = criarEstado();        // criarEstado já inclui G.playerSpeed = DIFF3.SPD_BASE
    G.gameStarted = true;
    keys = {};
    lastTime = performance.now();

    /* Anti-leak: limpa timers anteriores antes de criar novos */
    clearInterval(timerId);
    clearInterval(difficultyTimerId);

    if (window.AudioEngine) window.AudioEngine.tocarTrack('gameplay');

    /* Timer de contagem regressiva (Limite de Tempo) */
    timerId = setInterval(function(){
      if (!G.alive || G.paused) return;
      G.timeLeft = Math.max(0, G.timeLeft - 1);
      G.tempoJogado++;
      atualizarHUD();
      if (G.timeLeft <= 0) finalizarFase('gameover'); // Tempo esgotado = Derrota
    }, 1000);

    /* ── Progressão por tempo ──
     * A cada DIFF3.TEMPO_INTERVALO ms aplica:
     *   • +1 mina ao tabuleiro (até MAX_MINES)
     *   • +15 ao raioFuga dos peixes (até 200)
     *   • +15 ao speed dos barcos (até 200)
     *   • (Nota: A velocidade do jacaré agora progride via Score)
     */
    difficultyTimerId = setInterval(function(){
      if (!G || !G.gameStarted || G.paused || !G.alive) return;

      /* Mina extra */
      if (G.minas.filter(m => m.ativa).length < MAX_MINES) {
        G.minas.push(gerarMinas(1)[0]);
      }

      /* Peixes mais ágeis */
      G.fish.forEach(p => {
        p.raioFuga = Math.min(p.raioFuga + 15, 200);
      });

      /* Barcos mais rápidos */
      G.boats.forEach(b => {
        b.speed = Math.min(b.speed + 15, 200);
        b.vx = Math.sign(b.vx || b.dir) * b.speed;
      });
    }, DIFF3.TEMPO_INTERVALO);

    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
    document.getElementById('overlay-gameover').classList.remove('ativo');
    document.getElementById('overlay-pausa').classList.remove('ativo');
    fecharPlacaPopup();
    atualizarHUD();
  }

  /* ── LOOP ── */
  function loop(now) {
    if (!G.alive) return;
    rafId = requestAnimationFrame(loop);
    let dt = Math.min((now-lastTime)/1000, 0.05);
    lastTime = now;
    frame++;
    if (!G.paused) { update(dt); desenhar(); }
  }

  /* ── UPDATE ── */
  function update(dt) {
    atualizarVelocidadesPorScore(); // Recalcula playerSpeed (com interpolação) e fishSpeedMultiplier com base na pontuação
    const p = G.player;

    /* Stun */
    if (p.stunned) {
      p.stunTimer -= dt;
      if (p.stunTimer <= 0) { p.stunned = false; elStun.style.display='none'; }
      p.vx = 0; p.vy = 0;
    } else {
      /* Input */
      let dx=0, dy=0;
      if (keys['ArrowLeft'] ||keys['a']||keys['A']) dx-=1;
      if (keys['ArrowRight']||keys['d']||keys['D']) dx+=1;
      if (keys['ArrowUp']   ||keys['w']||keys['W']) dy-=1;
      if (keys['ArrowDown'] ||keys['s']||keys['S']) dy+=1;
      /* Normalizar diagonal */
      if (dx!==0&&dy!==0) { dx*=0.7071; dy*=0.7071; }
      /*
       * G.playerSpeed substitui o hardcoded 160.
       * Nunca ultrapassa DIFF3.SPD_MAX (garantido no setter do difficultyTimerId
       * e no gatilho por peixe).
       */
      const spd = G.playerSpeed;
      if (dx!==0||dy!==0) {
        p.vx = dx*spd; p.vy = dy*spd;
        p.angle = Math.atan2(dy, dx);
      } else {
        p.vx *= 0.85; p.vy *= 0.85;
      }
    }

    /* Mover e checar colisão com tiles sólidos */
    const nx = p.x + p.vx*dt;
    const ny = p.y + p.vy*dt;

    /* Checar 4 cantos */
    function solidAt(wx,wy){ return tileAt(wx,wy)===1; }
    const hl = p.w/2-2, hh = p.h/2-2;

    const blockX = solidAt(nx-hl,p.y-hh)||solidAt(nx+hl,p.y-hh)||
                   solidAt(nx-hl,p.y+hh)||solidAt(nx+hl,p.y+hh);
    if (!blockX) p.x = nx;

    const blockY = solidAt(p.x-hl,ny-hh)||solidAt(p.x+hl,ny-hh)||
                   solidAt(p.x-hl,ny+hh)||solidAt(p.x+hl,ny+hh);
    if (!blockY) p.y = ny;

    p.x = Math.max(p.w/2, Math.min(WORLD_W-p.w/2, p.x));
    p.y = Math.max(p.h/2, Math.min(WORLD_H-p.h/2, p.y));

    /* Câmera */
    G.camX = Math.max(0, Math.min(WORLD_W-W, p.x - W/2));
    G.camY = Math.max(0, Math.min(WORLD_H-H, p.y - H/2));

    updatePeixes(dt);
    updateMinas(dt);

    /* Lixo */
    G.trash.forEach(function(t){
      if (!t.alive) return;
      if (dist(p,t)<28) {
        t.alive=false; G.score=Math.max(0,G.score-5);
        if (window.AudioEngine) window.AudioEngine.sfx('dano');
        mostrarMsg('-5 🗑️',1.5); atualizarHUD();
      }
    });

    /* Barcos */
    G.boats.forEach(function(b){
      b.x += b.vx*dt;
      if (b.x > WORLD_W+100) b.x=-100;
      if (b.x < -100) b.x=WORLD_W+100;
      if (!p.stunned && aabb(p, b)) {
        p.stunned=true; p.stunTimer=1.2; p.vx=0; p.vy=0;
        elStun.style.display='block';
      }
    });

    /* Explosões temporais */
    G.explosoes = G.explosoes.filter(function(exp){
      exp.t += dt * 1000;
      return exp.t < exp.maxT;
    });

    /* Placa Açude Velho */
    if (!G.placaScore && dist(p,{x:750,y:480})<40) {
      G.placaScore=true; G.score+=50; atualizarHUD();
      abrirPlacaPopup();
    }

    /* Mensagem */
    if (G.msgTimer>0) G.msgTimer-=dt;
  }

  function dist(a,b){ return Math.hypot(a.x-b.x, a.y-b.y); }
  function aabb(p,b){ return Math.abs(p.x-b.x)<(p.w/2+b.w/2) && Math.abs(p.y-b.y)<(p.h/2+b.h/2); }

  function updatePeixes(dt) {
    const p = G.player;
    const AGUA_X1 = 120, AGUA_X2 = WORLD_W - 120;
    const AGUA_Y1 = 120, AGUA_Y2 = WORLD_H - 120;

    // Multiplicador de velocidade dos peixes (calculado com base na pontuação)
    const fishMult = G.fishSpeedMultiplier || 1.0;

    G.fish.forEach(function(f){
      if (!f.alive) return;
      const dx = f.x - p.x, dy = f.y - p.y;
      const distToCroc = Math.hypot(dx, dy);
      
      // Lógica de Fuga Aprimorada
      if (distToCroc < f.raioFuga) {
        f.fugindo = true;
        const ang = Math.atan2(dy, dx);
        // Peixes ariscos e velozes nadam mais rápido na fuga, escalados pelo multiplicador de score
        const escapeSpeed = (f.tipo === 'arisco' ? 110 : (f.tipo === 'veloz' ? 85 : 60)) * fishMult;
        f.vx = Math.cos(ang) * escapeSpeed;
        f.vy = Math.sin(ang) * escapeSpeed;
      } else {
        f.fugindo = false;
        // Velocidade normal de nado (wander) dos peixes escalada pelo multiplicador
        f.vx += (Math.random() - 0.5) * 14 * f.speedMult * fishMult;
        f.vy += (Math.random() - 0.5) * 14 * f.speedMult * fishMult;
        const spd = Math.hypot(f.vx, f.vy);
        const maxSpd = 35 * f.speedMult * fishMult;
        if (spd > maxSpd) {
          f.vx = (f.vx / spd) * maxSpd;
          f.vy = (f.vy / spd) * maxSpd;
        }
      }
      
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      
      // Limites da área de água
      if (f.x < AGUA_X1) { f.x = AGUA_X1; f.vx = Math.abs(f.vx); }
      if (f.x > AGUA_X2) { f.x = AGUA_X2; f.vx = -Math.abs(f.vx); }
      if (f.y < AGUA_Y1) { f.y = AGUA_Y1; f.vy = Math.abs(f.vy); }
      if (f.y > AGUA_Y2) { f.y = AGUA_Y2; f.vy = -Math.abs(f.vy); }
      
      // Colisão / Coleta
      if (distToCroc < RAIO_COLETA) {
        f.alive = false;
        G.score += f.scoreReward;
        G.fishGot += 1;
        
        // Bônus de tempo proporcional para peixes difíceis
        if (f.tipo !== 'comum') {
          G.timeLeft += 3; 
        }
        
        if (window.AudioEngine) window.AudioEngine.sfx('coletar');
        atualizarHUD();

        if (G.fishGot >= START_FISH) finalizarFase();
      }
    });
  }

  function updateMinas(dt) {
    const AGUA_X1 = 60, AGUA_X2 = WORLD_W - 60;
    const AGUA_Y1 = 60, AGUA_Y2 = WORLD_H - 60;

    // Fator de velocidade baseada na dificuldade (playerSpeed / baseSpeed)
    // Se o jogo ficar mais rápido, as minas ficam proporcionalmente mais ágeis.
    const diffMultiplier = G.playerSpeed / DIFF3.SPD_BASE;

    G.minas.forEach(function(mina){
      if (!mina.ativa) return;
      mina.pulseTick += dt / 400;

      // ── Movimento e Quique (Bouncing) ──
      mina.x += mina.vx * diffMultiplier * dt;
      mina.y += mina.vy * diffMultiplier * dt;

      // Bate e volta ao encostar nas bordas da água
      if (mina.x < AGUA_X1) { mina.x = AGUA_X1; mina.vx = Math.abs(mina.vx); }
      if (mina.x > AGUA_X2) { mina.x = AGUA_X2; mina.vx = -Math.abs(mina.vx); }
      if (mina.y < AGUA_Y1) { mina.y = AGUA_Y1; mina.vy = Math.abs(mina.vy); }
      if (mina.y > AGUA_Y2) { mina.y = AGUA_Y2; mina.vy = -Math.abs(mina.vy); }

      const dx = G.player.x - mina.x, dy = G.player.y - mina.y;
      const distToCroc = Math.hypot(dx, dy);
      if (distToCroc < mina.raioDetect) mina.pulseTick += dt / 150;
      if (distToCroc < mina.raio) {
        mina.ativa = false;
        mostrarExplosao(mina.x, mina.y);
        if (window.AudioEngine) window.AudioEngine.sfx('gameover');

        // Retirar 1 vida
        G.lives = (G.lives || 3) - 1;
        atualizarHUD();

        if (G.lives <= 0) {
          // Sem vidas → encerrar fase com Derrota
          finalizarFase('gameover');
          return;
        }

        // Ainda tem vidas → respawn no centro com invencibilidade
        G.player.x = WORLD_W / 2;
        G.player.y = WORLD_H / 2;
        G.player.vx = 0;
        G.player.vy = 0;
        G.player.stunned = true;
        G.player.stunTimer = 2.5;  // 2.5s invencível após mina

        mostrarMsg('💥 -1 VIDA!', 1.5);
      }
    });
  }

  function mostrarExplosao(wx, wy) {
    G.explosoes.push({ x: wx, y: wy, t: 0, maxT: 800 });
  }

  function desenharPeixe(f) {
    if (!f.alive) return;
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.vx < 0) ctx.scale(-1, 1);
    
    // Cores de Acordo com a Raridade/Variante
    let colorBody = '#2060CC';
    let colorTail = '#1040AA';
    if (f.tipo === 'veloz') {
      colorBody = '#FFD700'; // Dourado
      colorTail = '#DAA520';
    } else if (f.tipo === 'arisco') {
      colorBody = '#00FFFF'; // Ciano Brilhante
      colorTail = '#008B8B';
    }
    
    ctx.fillStyle = f.fugindo ? '#FF6060' : colorBody;
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI*2); ctx.fill();
    
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.ellipse(-3, -3, 5, 3, -0.5, 0, Math.PI*2); ctx.fill();
    
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(9, -2, 2.5, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(9.5, -2.5, 1, 0, Math.PI*2); ctx.fill();
    
    ctx.fillStyle = f.fugindo ? '#CC0000' : colorTail;
    ctx.beginPath(); ctx.moveTo(-12,0); ctx.lineTo(-20,-7); ctx.lineTo(-20,7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function desenharJacare(ctx, croc) {
    // Chamada DENTRO de ctx.translate(-camX, -camY):
    // usamos coordenadas de MUNDO (croc.x, croc.y) para não duplicar o offset de câmera.
    
    // 1. AUMENTAR A ESCALA: Multiplicador (ex: 1.8x) para deixá-lo imponente
    const escala = 1.8;
    const IW = 80 * escala;
    const IH = 52 * escala;

    ctx.save();
    
    // 2. QUALIDADE: 
    // true = renderização suave/interpolada (evita pixelamento feio em fotos)
    // false = renderização em blocos nítidos (melhor se for pixel art estrito)
    ctx.imageSmoothingEnabled = true;

    ctx.translate(croc.x, croc.y);          // posição no mundo → câmera cuida do resto
    ctx.rotate(croc.angle + ORIENT_OFFSET); // rotação nas 8 direções

    // Piscar durante stun
    if (croc.stunned && Math.floor(Date.now() / 150) % 2 === 0) {
      ctx.globalAlpha = 0.25;
    }

    if (jacaraImg && jacaraImg.complete && jacaraImg.naturalWidth > 0) {
      ctx.drawImage(jacaraImg, -IW / 2, -IH / 2, IW, IH);
    } else {
      // Fallback: elipse verde + seta amarela mostrando a direção
      ctx.fillStyle = '#2A5A18';
      ctx.beginPath(); ctx.ellipse(0, 0, 30, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFD700'; // seta aponta para a direita (Leste) antes da rotação
      ctx.beginPath(); ctx.moveTo(28, 0); ctx.lineTo(14, -9); ctx.lineTo(14, 9); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function desenharMina(mina) {
    if (!mina.ativa) return;
    const pulse = 0.6 + Math.sin(mina.pulseTick) * 0.4;
    ctx.fillStyle = `rgba(255,60,0,${pulse * 0.2})`;
    ctx.beginPath(); ctx.arc(mina.x, mina.y, mina.raioDetect, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#222222'; ctx.beginPath(); ctx.arc(mina.x, mina.y, mina.raio, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#444'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(mina.x + Math.cos(ang) * mina.raio, mina.y + Math.sin(ang) * mina.raio);
      ctx.lineTo(mina.x + Math.cos(ang) * (mina.raio + 10), mina.y + Math.sin(ang) * (mina.raio + 10));
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(255,0,0,${pulse})`;
    ctx.beginPath(); ctx.arc(mina.x, mina.y, 5, 0, Math.PI*2); ctx.fill();
  }

  /* ── DESENHAR ── */
  function desenhar() {
    ctx.save();
    ctx.translate(-G.camX, -G.camY);

    /* ─ Tiles ─ */
    for (let r=0;r<ROWS;r++) {
      for (let c=0;c<COLS;c++) {
        const tx=c*TILE, ty=r*TILE, t=TILEMAP[r][c];
        if (t===0) {
          /* Água */
          const wv = Math.sin(frame*0.04 + c*0.5 + r*0.3)*6;
          const gr=ctx.createLinearGradient(tx,ty,tx+TILE,ty+TILE);
          gr.addColorStop(0,'#0A2A3A'); gr.addColorStop(1,'#0F3A50');
          ctx.fillStyle=gr; ctx.fillRect(tx,ty,TILE,TILE);
          /* Ondas */
          ctx.strokeStyle=`rgba(30,120,180,${0.2+Math.abs(Math.sin(frame*.03+c))*0.2})`;
          ctx.lineWidth=1.5;
          ctx.beginPath();
          ctx.moveTo(tx+8+wv,ty+TILE/3);
          ctx.quadraticCurveTo(tx+TILE/2,ty+TILE/3-5,tx+TILE-8+wv,ty+TILE/3);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(tx+12-wv,ty+TILE*2/3);
          ctx.quadraticCurveTo(tx+TILE/2,ty+TILE*2/3+5,tx+TILE-12-wv,ty+TILE*2/3);
          ctx.stroke();
        } else if (t===1) {
          /* Margem */
          ctx.fillStyle='#1A4A18'; ctx.fillRect(tx,ty,TILE,TILE);
          /* Gramas */
          ctx.fillStyle='#2A6A28';
          for (let g=0;g<4;g++) {
            const gx=tx+8+g*14, gy=ty+TILE-12;
            ctx.beginPath(); ctx.moveTo(gx,gy); ctx.lineTo(gx-3,gy-10); ctx.lineTo(gx+3,gy-10); ctx.fill();
          }
          ctx.fillStyle='#3A7A38';
          ctx.beginPath(); ctx.ellipse(tx+TILE/2,ty+TILE/2,TILE/2-4,TILE/2-4,0,0,Math.PI*2); ctx.fill();
        } else if (t===2) {
          /* Ponte */
          ctx.fillStyle='#5A3A10'; ctx.fillRect(tx,ty,TILE,TILE);
          /* Tábuas */
          ctx.fillStyle='#6B4A18';
          for(let tb=0;tb<4;tb++) { ctx.fillRect(tx+2,ty+2+tb*15,TILE-4,12); }
          /* Postes */
          ctx.fillStyle='#3A2008';
          ctx.fillRect(tx+4,ty,8,TILE); ctx.fillRect(tx+TILE-12,ty,8,TILE);
          /* Ripple */
          ctx.strokeStyle=`rgba(90,58,16,${0.3+Math.sin(frame*.05)*0.2})`;
          ctx.lineWidth=2;
          ctx.beginPath(); ctx.ellipse(tx+8,ty+TILE,10,4,0,0,Math.PI*2); ctx.stroke();
        }
      }
    }

    /* ─ Placa Açude Velho ─ */
    ctx.save();
    const psc=1+Math.sin(frame*.05)*.04;
    ctx.translate(750,480); ctx.scale(psc,psc);
    ctx.fillStyle='#5A3A00'; ctx.fillRect(-50,-18,100,36);
    ctx.fillStyle='#F5E6C8'; ctx.font='bold 11px Teko'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText('📍 AÇUDE VELHO',0,0);
    ctx.restore();

    /* ─ Lixo ─ */
    G.trash.forEach(function(t){
      if(!t.alive) return;
      const fl=Math.sin(frame*.07)*4;
      ctx.fillStyle='#00BBBB'; ctx.fillRect(t.x-11,t.y-14+fl,22,28);
      ctx.fillStyle='rgba(0,180,180,0.5)'; ctx.font='16px serif'; ctx.textAlign='center';
      ctx.fillText('🗑️',t.x,t.y+fl+4);
    });

    /* ─ Minas ─ */
    G.minas.forEach(desenharMina);

    /* ─ Peixes ─ */
    G.fish.forEach(desenharPeixe);

    /* ─ Explosões ─ */
    G.explosoes.forEach(function(exp){
      const prog = exp.t / exp.maxT;
      const r = prog * 80;
      const sx = exp.x, sy = exp.y;
      ctx.fillStyle = `rgba(255,${Math.floor(160*(1-prog))},0,${1-prog})`;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI*2); ctx.fill();
    });

    /* ─ Barcos ─ */
    G.boats.forEach(function(b){
      const dir=b.vx>0?1:-1;
      ctx.save();
      if(dir<0){ctx.scale(-1,1); ctx.translate(-b.x*2-b.w,0);}
      /* Casco */
      ctx.fillStyle='#8B4513';
      ctx.beginPath(); ctx.roundRect(b.x,b.y,b.w,b.h,6); ctx.fill();
      /* Detalhe */
      ctx.fillStyle='#A0522D';
      ctx.fillRect(b.x+8,b.y+4,b.w-16,b.h/2-4);
      /* Motor */
      ctx.fillStyle='#555';
      ctx.fillRect(b.x+b.w-14,b.y+b.h-8,12,10);
      /* Espuma */
      ctx.fillStyle='rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.ellipse(b.x-10,b.y+b.h/2,8,4,0,0,Math.PI*2); ctx.fill();
      ctx.restore();
    });

    /* ─ Player (Jacaré) ─ */
    desenharJacare(ctx, G.player);

    ctx.restore(); /* fim câmera */

    /* ─ HUD overlay (sem câmera) ─ */
    /* Barra de progresso dinâmica */
    const bw=200,bh=6,bx=W/2-bw/2,by=H-14;
    ctx.fillStyle='rgba(0,0,0,0.5)'; ctx.fillRect(bx,by,bw,bh);
    ctx.fillStyle='#2060CC';
    ctx.fillRect(bx,by,bw*Math.min(1,G.fishGot/START_FISH),bh);
    ctx.strokeStyle='rgba(32,96,204,0.5)'; ctx.lineWidth=1; ctx.strokeRect(bx,by,bw,bh);

    /* Mensagem flutuante */
    if(G.msgTimer>0){
      ctx.save(); ctx.globalAlpha=Math.min(1,G.msgTimer);
      ctx.fillStyle='#FF8888'; ctx.font='bold 15px "Press Start 2P"';
      ctx.textAlign='center'; ctx.fillText(G.msgText,W/2,55);
      ctx.restore();
    }
  }

  /* ── HUD ── */
  function atualizarHUD(){
    elPts.textContent=String(G.score).padStart(5,'0');
    elFish.textContent=G.fishGot+'/'+START_FISH;
    const m=Math.floor(G.timeLeft/60),s=G.timeLeft%60;
    elTimer.textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
    elTimer.style.color=G.timeLeft<=30?'#FF4444':'#F5E6C8';
    const vidasEl=document.getElementById('h3-vidas');
    if(vidasEl){
      vidasEl.textContent=Array(3).fill(0)
        .map((_,i)=>i<(G.lives||0)?'❤️':'🖤').join(' ');
    }
  }

  /* ── ESTRELAS ── */
  function calcEstrelas(){
    // Total de 30 peixes, onde peixes ariscos e velozes concedem bônus extra (+25/+30)
    if(G.score>=500) return 3; // Praticamente limpa o lago capturando todos os raros
    if(G.score>=300) return 2;
    return 1;
  }

  /* ── FINALIZAR ── */
  function finalizarFase(motivo = 'vitoria'){
    if(!G.alive) return;
    G.alive=false;
    clearInterval(timerId);
    clearInterval(difficultyTimerId);
    
    if (window.AudioEngine) { 
      if (motivo === 'gameover') {
        window.AudioEngine.sfx('gameover'); 
      } else {
        window.AudioEngine.sfx('vitoria'); 
      }
      window.AudioEngine.pararTudo(); 
    }
    
    const e=calcEstrelas();
    window.Progresso.salvarFase(3,G.score,e,G.tempoJogado);
    setTimeout(function(){ window.location.href='resultado.html?fase=3'; },800);
  }

  /* ── PAUSA ── */
  function togglePausa(){
    if(!G.gameStarted) return;
    G.paused=!G.paused;
    btnPausa.textContent=G.paused?'▶':'⏸';
    document.getElementById('overlay-pausa').classList.toggle('ativo',G.paused);
    if(!G.paused){ lastTime=performance.now(); rafId=requestAnimationFrame(loop); }
  }

  function mostrarMsg(txt,dur){ G.msgText=txt; G.msgTimer=dur; }

  /* ── PLACA POPUP ── */
  function abrirPlacaPopup(){
    document.getElementById('popup-placa').style.display='flex';
  }
  function fecharPlacaPopup(){
    const el=document.getElementById('popup-placa');
    if(el) el.style.display='none';
  }

  /* ── CONTROLES ── */
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'||e.key==='p'||e.key==='P'){togglePausa();return;}
    keys[e.key]=true;
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
  });
  document.addEventListener('keyup',function(e){ keys[e.key]=false; });

  /* Mobile joystick */
  ['mb-up','mb-down','mb-left','mb-right',
   'mb-ul','mb-ur','mb-dl','mb-dr'].forEach(function(id){
    const el=document.getElementById(id);
    if(!el) return;
    const map={'mb-up':'ArrowUp','mb-down':'ArrowDown','mb-left':'ArrowLeft','mb-right':'ArrowRight',
               'mb-ul':'ArrowUp','mb-ur':'ArrowUp','mb-dl':'ArrowDown','mb-dr':'ArrowDown'};
    const map2={'mb-ul':'ArrowLeft','mb-ur':'ArrowRight','mb-dl':'ArrowLeft','mb-dr':'ArrowRight'};
    el.addEventListener('pointerdown',function(e){
      keys[map[id]]=true; if(map2[id]) keys[map2[id]]=true; e.preventDefault();
    },{passive:false});
    el.addEventListener('pointerup',function(){
      keys[map[id]]=false; if(map2[id]) keys[map2[id]]=false;
    });
    el.addEventListener('pointerleave',function(){
      keys[map[id]]=false; if(map2[id]) keys[map2[id]]=false;
    });
  });

  btnPausa.addEventListener('click',togglePausa);
  btnMudo.addEventListener('click',function(){ mudo=!mudo; btnMudo.textContent=mudo?'🔇':'🔊'; if(window.AudioEngine) window.AudioEngine.setMudo(mudo); });
  document.getElementById('btn-retomar').addEventListener('click',togglePausa);
  document.getElementById('btn-sair-pausa').addEventListener('click',function(){ window.location.href='mapa.html'; });
  document.getElementById('btn-fechar-placa').addEventListener('click',fecharPlacaPopup);

  /* Clique na placa via canvas */
  canvas.addEventListener('click',function(e){
    const rect=canvas.getBoundingClientRect();
    const mx=(e.clientX-rect.left)*(W/rect.width)+G.camX;
    const my=(e.clientY-rect.top)*(H/rect.height)+G.camY;
    if(Math.hypot(mx-750,my-480)<50){ if(!G.placaScore){G.placaScore=true;G.score+=50;atualizarHUD();} abrirPlacaPopup(); }
  });

  /* ── INIT ── */
  document.addEventListener('DOMContentLoaded',function(){
    ctx.fillStyle='#0A2A3A'; ctx.fillRect(0,0,W,H);
    window.CardEducativo.mostrarCard(3,function(){
      window.CardEducativo.pararSpeech();
      window.CardEducativo.mostrarTutorial(3,function(){ iniciarJogo(); });
    });
  });

  window.TopdownGame={ iniciarJogo, togglePausa, fecharPlacaPopup };
})();
