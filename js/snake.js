/**
 * js/snake.js – Fase 1: Jogo da Cobra (Juquinha)
 * Répteis da Caatinga – O Museu Vivo
 *
 * v4 – Correções:
 *   • Sem acúmulo de keydown listeners ao retry (listener global único)
 *   • Efeito de flash vermelho ao colidir
 *   • togglePausa() respeita velocidade de turbo ao retomar
 *   • gerarComida() nunca colide com powerup existente
 *   • Mandacaru com espinhos pontudos no topo
 */
;(function () {
  'use strict';

  /* ══ CONSTANTES ══ */
  const BASE_WIDTH  = 800;
  const BASE_HEIGHT = 416;
  const CELL      = 32;
  const COLS      = 25;
  const ROWS      = 13;
  const TIMER_MAX = 300;
  const DELAY_BASE= 200;  // intervalo inicial do loop (ms) — vel. base Fase 1 (reduzida)

  function obterDelayTurbo() {
    return Math.max(delayAtual / 2, 50);
  }

  /* ══ CONFIG DE DIFICULDADE DINÂMICA — Fase 1 ══
   *
   *  DELAY_MIN    : intervalo mínimo permitido (speed cap).  Abaixo disso
   *                 o grid de 32px não consegue ser percorrido de forma legível.
   *  STEP_POR_RACÃO: redução em ms a cada X rações coletadas.
   *  RACÃO_INTERVALO: coletar este número de rações dispara uma aceleração.
   *  STEP_POR_TEMPO: redução em ms a cada Y segundos de sobrevivência.
   *  TEMPO_INTERVALO: intervalo em segundos para a aceleração por tempo.
   */
  const DIFF = Object.freeze({
    DELAY_MIN:        80,   // ms — floor humano para Fase 1
    STEP_POR_RACAO:   5,    // ms por cada gatilho de ração
    RACAO_INTERVALO:  3,    // a cada 3 rações
    STEP_POR_TEMPO:   3,    // ms por cada gatilho de tempo
    TEMPO_INTERVALO:  20,   // a cada 20 segundos
  });

  const MANDACARUS = [
    {c:3,r:2},{c:8,r:10},{c:13,r:5},
    {c:18,r:2},{c:21,r:9},{c:6,r:6}
  ];

  /* Conjunto para lookup rápido */
  const MANDU_SET = new Set(MANDACARUS.map(m => m.c + ',' + m.r));

  /* ══ ELEMENTOS DOM ══ */
  const canvas  = document.getElementById('gameCanvas');
  const ctx     = canvas.getContext('2d');
  function redimensionar() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Define o tamanho lógico base do jogo (onde a sua física foi construída)
    // Vamos manter o tamanho padrão para NÃO quebrar o tamanho dos seus personagens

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
  const elTamanho = document.getElementById('hud-tamanho');
  const btnPausa  = document.getElementById('btn-pausa');
  const btnMudo   = document.getElementById('btn-mudo');

  // Inicialização do jogo e carregamento de assets ativos
  // Certifique-se de que não restaram referências ou loaders para cabecaImg ou caudaImg aqui.
  

  /* ══ ESTADO ══ */
  let S = criarEstado();
  let loopId       = null;
  let timerId      = null;
  let mudo         = false;
  let pulsoT       = 0;   // para animação do power-up
  let flashTimer   = 0;   // frames de flash vermelho após colisão
  let keyListenerRegistered = false; // evita listeners duplicados no retry

  /*
   * delayAtual — intervalo corrente do game loop (ms).
   * Inicia em DELAY_BASE e decresce a cada gatilho de dificuldade,
   * nunca abaixo de DIFF.DELAY_MIN.  É distinto do delay do turbo:
   * o turbo usa seu próprio delay dinâmico enquanto ativo (obterDelayTurbo()), mas ao expirar
   * o loop retoma delayAtual (não DELAY_BASE), preservando a progressão.
   */
  let delayAtual = DELAY_BASE;

  // Converte (dc, dr) em ângulo em radianos para ctx.rotate
  function dirParaAngulo(dc, dr) {
    if (dc ===  1 && dr ===  0) return 0;             // Leste
    if (dc ===  0 && dr ===  1) return Math.PI / 2;  // Sul
    if (dc === -1 && dr ===  0) return Math.PI;       // Oeste
    if (dc ===  0 && dr === -1) return -Math.PI / 2; // Norte
    return 0;
  }

  function criarEstado() {
    // Cada segmento: { c, r, angle } — angle = direção que esse segmento estava seguindo
    return {
      snake: [
        {c:12, r:6, angle: 0},
        {c:11, r:6, angle: 0},
        {c:10, r:6, angle: 0},
      ],
      direction:   {dc:1, dr:0},
      nextDir:     {dc:1, dr:0},
      score:       0,
      tamanho:     3,
      food:        null,
      powerup:     null,
      racoesCom:   0,
      timeLeft:    TIMER_MAX,
      tempoJogado: 0,
      turbo:       false,
      turboTimer:  0,
      alive:       true,
      paused:      false,
      gameStarted: false,
      particles:   [],
    };
  }

  /* ══ INÍCIO ══ */
  function iniciarJogo() {
    S = criarEstado();
    S.gameStarted = true;
    flashTimer    = 0;
    delayAtual    = DELAY_BASE;  // ← reset da dificuldade dinâmica
    S.food = gerarComida();
    atualizarHUD();
    pararTimers();
    if (window.AudioEngine) window.AudioEngine.tocarTrack('gameplay');
    iniciarTimers();
  }

  /**
   * iniciarTimers() — arranca setInterval de passo e de timer.
   * Usa delayAtual (não DELAY_BASE) para preservar progressão após pausa.
   * Em turbo, usa obterDelayTurbo().
   */
  function iniciarTimers() {
    const delay = S.turbo ? obterDelayTurbo() : delayAtual;
    loopId  = setInterval(passo, delay);
    timerId = setInterval(tickTimer, 1000);
  }

  function pararTimers() {
    if (loopId  !== null) clearInterval(loopId);
    if (timerId !== null) clearInterval(timerId);
    loopId  = null;
    timerId = null;
  }

  /**
   * aplicarVelocidade(novoDelay)
   *
   * Ponto único de mudança de velocidade do game loop.
   *
   * Regras:
   *   1. Não aplica se turbo estiver ativo (turbo tem prioridade).
   *   2. Respeita o speed cap (DIFF.DELAY_MIN).
   *   3. Limpa o setInterval antigo ANTES de criar o novo (anti-memory-leak).
   *   4. Não reinicia timerId (ticker de 1s não precisa mudar).
   */
  function aplicarVelocidade(novoDelay) {
    novoDelay = Math.max(novoDelay, DIFF.DELAY_MIN);
    if (novoDelay === delayAtual) return;  // sem mudança necessária
    delayAtual = novoDelay;
    if (S.turbo) return;  // turbo já controla o loop; será aplicado ao expirar
    if (loopId !== null) clearInterval(loopId);
    loopId = setInterval(passo, delayAtual);
  }

  /* ══ TIMER ══ */
  function tickTimer() {
    if (!S.alive || S.paused || !S.gameStarted) return;
    S.timeLeft    = Math.max(0, S.timeLeft - 1);
    S.tempoJogado++;

    /* ── Gerência do turbo ── */
    if (S.turbo) {
      S.turboTimer--;
      if (S.turboTimer <= 0) {
        S.turbo = false;
        /* Volta para delayAtual (já pode ter sido reduzido pela dificuldade) */
        pararTimers();
        loopId  = setInterval(passo, delayAtual);
        timerId = setInterval(tickTimer, 1000);
        document.getElementById('hud-turbo')?.classList.remove('ativo');
      }
    }

    /* ── Progressão por tempo ──
     * A cada DIFF.TEMPO_INTERVALO segundos de jogo, reduz delayAtual
     * em DIFF.STEP_POR_TEMPO ms (até o speed cap DIFF.DELAY_MIN).
     */
    if (S.tempoJogado > 0 && S.tempoJogado % DIFF.TEMPO_INTERVALO === 0) {
      aplicarVelocidade(delayAtual - DIFF.STEP_POR_TEMPO);
    }

    atualizarHUD();
    if (S.timeLeft <= 0) triggerGameOver('Tempo esgotado!');
  }

  /* ══ PASSO DO JOGO ══ */
  function passo() {
    if (!S.alive || S.paused || !S.gameStarted) return;

    S.direction = S.nextDir;
    const head = S.snake[0];
    // Novo segmento carrega o ângulo da direção atual (usado para rotacionar a cabeça)
    const angAtual = dirParaAngulo(S.direction.dc, S.direction.dr);
    const novo = { c: head.c + S.direction.dc, r: head.r + S.direction.dr, angle: angAtual };

    /* ── CHECAGEM DE COLISÃO ── */
    const bateuParede = (novo.c < 0 || novo.c >= COLS || novo.r < 0 || novo.r >= ROWS);
    const bateuMandacaru = !bateuParede && MANDU_SET.has(novo.c + ',' + novo.r);
    
    let bateuCorpo = false;
    if (!bateuParede && !bateuMandacaru) {
      for (let i = 0; i < S.snake.length - 1; i++) {
        if (S.snake[i].c === novo.c && S.snake[i].r === novo.r) {
          bateuCorpo = true;
          break;
        }
      }
    }

    /* Se bateu, desenha a batida antes de encerrar para o visual bater com a parede */
    if (bateuParede || bateuMandacaru || bateuCorpo) {
      /*
       * BUG-FIX: salva os ângulos ANTES do unshift.
       * Após unshift o array desloca 1 posição, entao snake[i-1] no loop
       * já é um segmento diferente. Sem o snapshot, snake[1] receberia
       * angAtual (direção nova da cabeça) em vez do seu próprio ângulo anterior,
       * causando a rotação incorreta do gomo logo atrás da cabeça.
       */
      const prevAnglesCol = S.snake.map(s => s.angle);
      S.snake.unshift(novo);
      S.snake.pop(); // Mantém o tamanho
      for (let i = S.snake.length - 1; i >= 1; i--) {
        S.snake[i].angle = prevAnglesCol[i - 1];
      }
      S.snake[0].angle = angAtual;

      desenhar(); // Renderiza a cabeça invadindo o obstáculo

      if (bateuParede)    return triggerGameOver('Bateu na parede!');
      if (bateuMandacaru) return triggerGameOver('Espetou no mandacaru!');
      if (bateuCorpo)     return triggerGameOver('Mordeu o próprio rabo!');
    }

    /* Movimento válido: prossegue normalmente */
    /*
     * BUG-FIX: mesma correção do path de colisão.
     * Snapshot antes do unshift garante que cada segmento[i] receba
     * exatamente o ângulo que era do segmento[i-1] ANTES do deslocamento.
     *
     * Rastreio do bug original:
     *   snake = [A(ang=0), B(ang=0), C(ang=0)]   // andando para direita
     *   cobra vira para cima: angAtual = -PI/2
     *   após unshift:  snake = [novo, A, B, C]
     *   loop bugádo (i=1): snake[1].angle = snake[0].angle = -PI/2
     *     → A recebe o ângulo novo da cabeça, mas ainda está na célula à direita
     *     → visual: gomo A gira para cima enquanto está deslocado, parece flutuar
     *
     *   com o fix:
     *   prevAngles = [0, 0, 0]
     *   após unshift:  snake = [novo, A, B, C]
     *   snake[1].angle = prevAngles[0] = 0  → A continua apontando para direita ✓
     */
    const prevAngles = S.snake.map(s => s.angle);
    S.snake.unshift(novo);

    for (let i = S.snake.length - 1; i >= 1; i--) {
      S.snake[i].angle = prevAngles[i - 1];
    }
    S.snake[0].angle = angAtual; // cabeça sempre com ângulo atual

    /* Comer ração */
    if (S.food && novo.c === S.food.c && novo.r === S.food.r) {
      S.score    += 10;
      S.tamanho++;
      S.racoesCom++;
      S.food = gerarComida();
      if (window.AudioEngine) window.AudioEngine.sfx('coletar');
      _animarScore('+10');
      criarParticulasColeta(novo.c * CELL + CELL/2, novo.r * CELL + CELL/2, '#D4A843');

      /* ── Progressão por alimento ──
       * A cada DIFF.RACAO_INTERVALO rações reduz o delay em DIFF.STEP_POR_RACAO ms.
       */
      if (S.racoesCom % DIFF.RACAO_INTERVALO === 0) {
        aplicarVelocidade(delayAtual - DIFF.STEP_POR_RACAO);
      }

      /* Gerar power-up a cada 5 rações */
      if (S.racoesCom % 5 === 0) {
        S.powerup = gerarComida();
      }
    } else if (S.powerup && novo.c === S.powerup.c && novo.r === S.powerup.r) {
      /* Comer power-up: turbo + pontos extras */
      S.score    += 20;
      S.turbo     = true;
      S.turboTimer= 3;
      S.powerup   = null;
      /* Acelerar loop para velocidade turbo */
      pararTimers();
      loopId  = setInterval(passo, obterDelayTurbo());
      timerId = setInterval(tickTimer, 1000);
      document.getElementById('hud-turbo')?.classList.add('ativo');
      _animarScore('+20 ⚡');
      criarParticulasColeta(novo.c * CELL + CELL/2, novo.r * CELL + CELL/2, '#FFD700');
    } else {
      S.snake.pop();
    }

    atualizarHUD();
    desenhar();
  }

  /* ══ POSIÇÃO ALEATÓRIA LIVRE ══ */
  /**
   * Gera uma célula livre de: mandacaru, corpo da cobra, ração atual e powerup atual.
   * Limite de segurança de 500 tentativas para evitar loop infinito em grids quase cheios.
   */
  function gerarComida() {
    let pos;
    let tentativas = 0;
    do {
      pos = { c: Math.floor(Math.random() * COLS), r: Math.floor(Math.random() * ROWS) };
      tentativas++;
    } while (
      tentativas < 500 && (
        MANDU_SET.has(pos.c + ',' + pos.r) ||
        S.snake.some(s => s.c === pos.c && s.r === pos.r) ||
        (S.food    && S.food.c    === pos.c && S.food.r    === pos.r) ||
        (S.powerup && S.powerup.c === pos.c && S.powerup.r === pos.r)
      )
    );
    return pos;
  }

  /* ══ HUD ══ */
  function atualizarHUD() {
    elPts.textContent     = String(S.score).padStart(5, '0');
    elTamanho.textContent = S.tamanho;
    const m = Math.floor(S.timeLeft / 60);
    const s = S.timeLeft % 60;
    elTimer.textContent = String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
    elTimer.style.color = S.timeLeft <= 30 ? '#FF4444' : '#F5E6C8';
  }

  /* ══ DESENHO ══ */
  function desenhar() {
    pulsoT += 0.08;
    if (flashTimer > 0) flashTimer--;

    /* Fundo — areia da Caatinga (vermelho pulsante ao morrer) */
    if (flashTimer > 0) {
      const alpha = flashTimer / 12;
      ctx.fillStyle = '#A87020';
      ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
      ctx.fillStyle = `rgba(220,40,40,${(alpha * 0.55).toFixed(2)})`;
      ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
    } else {
      // 1. Gradiente de Areia Suave
      const sandGrad = ctx.createLinearGradient(0, 0, 0, BASE_HEIGHT);
      sandGrad.addColorStop(0, '#B88636');
      sandGrad.addColorStop(0.5, '#C99748');
      sandGrad.addColorStop(1, '#A87020');
      ctx.fillStyle = sandGrad;
      ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

      // 2. Ondulações da Areia (Dunas)
      ctx.strokeStyle = 'rgba(145, 95, 25, 0.14)';
      ctx.lineWidth = 3;
      for (let y = 40; y < BASE_HEIGHT; y += 80) {
        ctx.beginPath();
        ctx.moveTo(-20, y);
        ctx.bezierCurveTo(BASE_WIDTH * 0.3, y - 25, BASE_WIDTH * 0.7, y + 25, BASE_WIDTH + 20, y);
        ctx.stroke();
      }

      // 3. Vinheta de Iluminação (Luz do Sol centralizada / bordas escuras)
      const vignette = ctx.createRadialGradient(
        BASE_WIDTH / 2, BASE_HEIGHT / 2, 80,
        BASE_WIDTH / 2, BASE_HEIGHT / 2, BASE_WIDTH * 0.65
      );
      vignette.addColorStop(0, 'rgba(255, 235, 190, 0.18)');
      vignette.addColorStop(0.5, 'rgba(0, 0, 0, 0.08)');
      vignette.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
    }

    /* Grid sutil */
    ctx.strokeStyle = 'rgba(122,80,0,0.1)';
    ctx.lineWidth = 1;
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath(); ctx.moveTo(c * CELL, 0); ctx.lineTo(c * CELL, ROWS * CELL); ctx.stroke();
    }
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * CELL); ctx.lineTo(COLS * CELL, r * CELL); ctx.stroke();
    }

    /* Mandacarus */
    MANDACARUS.forEach(m => desenharMandacaru(m.c, m.r));

    /* Ração */
    if (S.food) desenharRacao(S.food.c, S.food.r);

    /* Power-up */
    if (S.powerup) desenharPowerup(S.powerup.c, S.powerup.r);

    /* Cobra */
    desenharCobra();

    /* Efeitos de Partículas */
    desenharEAtualizarParticulas();
  }

  function celX(c) { return c * CELL; }
  function celY(r) { return r * CELL; }

  function desenharMandacaru(c, r) {
    const x = celX(c), y = celY(r);

    /* Sombra no chão */
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath();
    ctx.ellipse(x + 16, y + CELL - 1, 11, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    /* Ramo esquerdo (corpo arredondado) */
    ctx.fillStyle = '#2A6B15';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 4, 6, 14, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 10, 10, 6, 2);
    ctx.fill();

    /* Ramo direito */
    ctx.beginPath();
    ctx.roundRect(x + 24, y + 6, 6, 16, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + 20, y + 12, 10, 6, 2);
    ctx.fill();

    /* Tronco central (desenhado por cima dos ramos) */
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 1, 12, CELL - 1, 3);
    ctx.fill();

    /* Espinhos no topo do tronco */
    ctx.fillStyle = '#C8D880';
    // centro
    ctx.beginPath(); ctx.moveTo(x+16, y-5); ctx.lineTo(x+14, y+1); ctx.lineTo(x+18, y+1); ctx.closePath(); ctx.fill();
    // esquerda
    ctx.beginPath(); ctx.moveTo(x+11, y-3); ctx.lineTo(x+10, y+2); ctx.lineTo(x+14, y+2); ctx.closePath(); ctx.fill();
    // direita
    ctx.beginPath(); ctx.moveTo(x+21, y-3); ctx.lineTo(x+18, y+2); ctx.lineTo(x+22, y+2); ctx.closePath(); ctx.fill();

    /* Espinhos no topo do ramo esquerdo */
    ctx.beginPath(); ctx.moveTo(x+5, y+2); ctx.lineTo(x+3, y+6); ctx.lineTo(x+7, y+6); ctx.closePath(); ctx.fill();
    /* Espinhos no topo do ramo direito */
    ctx.beginPath(); ctx.moveTo(x+27, y+4); ctx.lineTo(x+25, y+8); ctx.lineTo(x+29, y+8); ctx.closePath(); ctx.fill();
  }

  function desenharRacao(c, r) {
    const x = celX(c) + CELL/2, y = celY(r) + CELL/2;
    const hoverY = Math.sin(pulsoT * 1.5) * 2.5;
    const shadowScale = 1 - Math.sin(pulsoT * 1.5) * 0.12;

    /* Sombra dinâmica */
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x + 2, y + 5, 8 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI*2); ctx.fill();

    /* Glow aura */
    const glow = ctx.createRadialGradient(x, y + hoverY, 1, x, y + hoverY, 14);
    glow.addColorStop(0, 'rgba(212, 168, 67, 0.4)');
    glow.addColorStop(1, 'rgba(212, 168, 67, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y + hoverY, 14, 0, Math.PI*2); ctx.fill();

    /* Corpo (Semente/Fruto) */
    ctx.fillStyle = '#8C4312';
    ctx.beginPath(); ctx.arc(x, y + hoverY, 7.5, 0, Math.PI*2); ctx.fill();

    /* Brilho 3D */
    ctx.fillStyle = '#E3A366';
    ctx.beginPath(); ctx.arc(x - 2, y + hoverY - 2, 2.5, 0, Math.PI*2); ctx.fill();

    /* Pequena folha no topo */
    ctx.fillStyle = '#4A8B20';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + hoverY - 7, 3.5, 1.8, Math.PI/4, 0, Math.PI*2);
    ctx.fill();
  }

  function desenharPowerup(c, r) {
    const x = celX(c) + CELL/2, y = celY(r) + CELL/2;
    const hoverY = Math.sin(pulsoT * 1.8) * 3;
    const shadowScale = 1 - Math.sin(pulsoT * 1.8) * 0.15;
    const pulso = 1 + Math.sin(pulsoT) * 0.2;

    /* Sombra dinâmica */
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(x + 2, y + 6, 9 * shadowScale, 3.8 * shadowScale, 0, 0, Math.PI*2); ctx.fill();

    /* Glow de energia */
    const glow = ctx.createRadialGradient(x, y + hoverY, 2, x, y + hoverY, 18);
    glow.addColorStop(0, 'rgba(255, 215, 0, 0.55)');
    glow.addColorStop(1, 'rgba(255, 215, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y + hoverY, 18, 0, Math.PI*2); ctx.fill();

    /* Estrela rotativa */
    ctx.save();
    ctx.translate(x, y + hoverY);
    ctx.rotate(pulsoT * 0.6);
    ctx.fillStyle = '#FFF8DC';
    ctx.font = '14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, 0);
    ctx.restore();
  }

  /**
   * desenharCobra() — Sistema 100% programatico, sem drawImage.
   *
   * ESTRUTURA:
   *   • Passo 1: Conectores de borda a borda entre células adjacentes.
   *             Sela frestas de 1-2px nas retas sem afetar as curvas.
   *   • Passo 2: Gomos de trás para frente (cauda → cabeça) para que
   *             a cabeça sempre fique por cima.
   *
   * CABEÇA (i=0)
   *   Bloco CELL×CELL com borda dourada mais grossa e dois olhos
   *   cujo offset muda dinamicamente conforme seg.angle:
   *     angle=0        → direita  : olhos no quadrante direito-superior/inferior
   *     angle=PI/2     → baixo    : olhos no quadrante inferior-esquerda/direita
   *     angle=PI/-PI   → esquerda : olhos no quadrante esquerdo-superior/inferior
   *     angle=-PI/2    → cima     : olhos no quadrante superior-esquerda/direita
   *
   * CORPO (1 .. n-2)
   *   Bloco CELL×CELL, cor alternada (escamas), elipse interna sutil.
   *
   * CAUDA (n-1)
   *   Bloco ligeiramente menor (CELL-6) × (CELL-6) e mais arredondado,
   *   colorídio idêntico ao corpo, sem rotação dependente de sprite.
   *
   * ALINHAMENTO: todos os elementos usam coordenadas inteiras {c,r}
   *   → px = c*CELL + CELL/2, py = r*CELL + CELL/2 (centro da célula).
   */
  function desenharCobra() {
    const n      = S.snake.length;
    const ultimo = n - 1;

    /* ── Paleta ── */
    const turbo    = S.turbo;
    // Corpo
    const COR_A   = turbo ? '#6AE86A' : '#D4A843';   // gomo par (mais claro)
    const COR_B   = turbo ? '#3EC83E' : '#B88A2E';   // gomo ímpar (mais escuro)
    const COR_BRD = turbo ? '#1A8A1A' : '#7A5200';   // borda corpo
    // Cabeça
    const COR_CAB = turbo ? '#A0FFA0' : '#EEC84A';   // face da cabeça
    const COR_CAB_BRD = turbo ? '#22CC22' : '#5A3A00'; // borda cabeça
    // Cauda
    const COR_CAU = turbo ? '#3EC83E' : '#B88A2E';   // mesma que COR_B

    /* ──────────────────────────────────────────────
       PASSO 0 — Sombra Dinâmica Projetada (desenhado abaixo da cobra)
    ────────────────────────────────────────────── */
    ctx.fillStyle = 'rgba(26, 12, 0, 0.22)';
    const SH_OFF = 5;

    // Sombra dos Conectores
    const ESP_SH = CELL - 10;
    for (let i = 0; i < ultimo; i++) {
      const cur  = S.snake[i];
      const prox = S.snake[i + 1];
      const dc   = prox.c - cur.c;
      const dr   = prox.r - cur.r;
      if (dc === 0 && dr === 0) continue;

      const x1 = cur.c  * CELL + CELL / 2 + SH_OFF;
      const y1 = cur.r  * CELL + CELL / 2 + SH_OFF;
      const x2 = prox.c * CELL + CELL / 2 + SH_OFF;
      const y2 = prox.r * CELL + CELL / 2 + SH_OFF;

      if (dc !== 0) {
        ctx.fillRect(Math.min(x1, x2), y1 - ESP_SH / 2, Math.abs(x2 - x1), ESP_SH);
      } else {
        ctx.fillRect(x1 - ESP_SH / 2, Math.min(y1, y2), ESP_SH, Math.abs(y2 - y1));
      }
    }

    // Sombra dos Gomos
    for (let i = 0; i < n; i++) {
      const seg = S.snake[i];
      const cx  = seg.c * CELL + CELL / 2;
      const cy  = seg.r * CELL + CELL / 2;
      const shX = cx + SH_OFF;
      const shY = cy + SH_OFF;

      ctx.beginPath();
      if (i === 0) {
        // Cabeça
        ctx.roundRect(shX - CELL/2 + 1, shY - CELL/2 + 1, CELL - 2, CELL - 2, 6);
      } else if (i === ultimo) {
        // Cauda
        const margCauda = 3 + Math.floor((ultimo + 1) / 8);
        const mCap  = Math.min(margCauda, CELL / 2 - 4);
        ctx.roundRect(shX - CELL/2 + mCap, shY - CELL/2 + mCap, CELL - mCap*2, CELL - mCap*2, 7);
      } else {
        // Corpo
        ctx.roundRect(shX - CELL/2 + 1, shY - CELL/2 + 1, CELL - 2, CELL - 2, 4);
      }
      ctx.fill();
    }

    /* ──────────────────────────────────────────────
       PASSO 1 — Conectores (corpo principal)
    ────────────────────────────────────────────── */
    ctx.fillStyle = COR_B;
    const ESP = CELL - 10;
    for (let i = 0; i < ultimo; i++) {
      const cur  = S.snake[i];
      const prox = S.snake[i + 1];
      const dc   = prox.c - cur.c;
      const dr   = prox.r - cur.r;
      if (dc === 0 && dr === 0) continue;

      const x1 = cur.c  * CELL + CELL / 2;
      const y1 = cur.r  * CELL + CELL / 2;
      const x2 = prox.c * CELL + CELL / 2;
      const y2 = prox.r * CELL + CELL / 2;

      if (dc !== 0) {
        ctx.fillRect(Math.min(x1, x2), y1 - ESP / 2, Math.abs(x2 - x1), ESP);
      } else {
        ctx.fillRect(x1 - ESP / 2, Math.min(y1, y2), ESP, Math.abs(y2 - y1));
      }
    }

    /* ──────────────────────────────────────────────
       PASSO 2 — Segmentos: cauda → corpo → cabeça
    ────────────────────────────────────────────── */
    for (let i = ultimo; i >= 0; i--) {
      const seg = S.snake[i];
      const cx  = seg.c * CELL + CELL / 2;
      const cy  = seg.r * CELL + CELL / 2;

      ctx.save();
      if (turbo) { ctx.shadowColor = '#80FF80'; ctx.shadowBlur = 8; }

      /* ════════════ CABEÇA (i === 0) ════════════ */
      if (i === 0) {
        const r = 6;
        const m = 1;

        ctx.fillStyle = COR_CAB;
        ctx.beginPath();
        ctx.roundRect(cx - CELL/2 + m, cy - CELL/2 + m, CELL - m*2, CELL - m*2, r);
        ctx.fill();

        ctx.strokeStyle = COR_CAB_BRD;
        ctx.lineWidth   = 2.5;
        ctx.beginPath();
        ctx.roundRect(cx - CELL/2 + m, cy - CELL/2 + m, CELL - m*2, CELL - m*2, r);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.roundRect(cx - CELL/2 + m + 2, cy - CELL/2 + m + 2, CELL/2 - 4, CELL/2 - 4, 3);
        ctx.fill();

        const ang  = seg.angle;
        const cos  = Math.round(Math.cos(ang));
        const sin  = Math.round(Math.sin(ang));

        const eyeFront  = CELL * 0.22;
        const eyeLat    = CELL * 0.18;
        const eyeRadius = CELL * 0.09;

        const lx = -sin;
        const ly =  cos;

        const ox = cx + cos * eyeFront;
        const oy = cy + sin * eyeFront;

        ctx.fillStyle = '#FFFDE0';
        ctx.beginPath();
        ctx.arc(ox + lx * eyeLat, oy + ly * eyeLat, eyeRadius * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ox - lx * eyeLat, oy - ly * eyeLat, eyeRadius * 1.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1A0800';
        ctx.beginPath();
        ctx.arc(ox + lx * eyeLat, oy + ly * eyeLat, eyeRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ox - lx * eyeLat, oy - ly * eyeLat, eyeRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(ox + lx * eyeLat - eyeRadius * 0.3, oy + ly * eyeLat - eyeRadius * 0.3,
                eyeRadius * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ox - lx * eyeLat - eyeRadius * 0.3, oy - ly * eyeLat - eyeRadius * 0.3,
                eyeRadius * 0.35, 0, Math.PI * 2);
        ctx.fill();

      /* ════════════ CAUDA (i === ultimo) ════════════ */
      } else if (i === ultimo) {
        const margCauda = 3 + Math.floor((ultimo + 1) / 8);
        const mCap  = Math.min(margCauda, CELL / 2 - 4);
        const rCauda = 7;

        ctx.fillStyle = COR_CAU;
        ctx.beginPath();
        ctx.roundRect(cx - CELL/2 + mCap, cy - CELL/2 + mCap,
                      CELL - mCap*2, CELL - mCap*2, rCauda);
        ctx.fill();

        ctx.strokeStyle = COR_BRD;
        ctx.lineWidth   = 1;
        ctx.beginPath();
        ctx.roundRect(cx - CELL/2 + mCap, cy - CELL/2 + mCap,
                      CELL - mCap*2, CELL - mCap*2, rCauda);
        ctx.stroke();

      /* ════════════ CORPO (1 .. n-2) ════════════ */
      } else {
        const cor = (i % 2 === 0) ? COR_A : COR_B;
        const rr  = 4;

        ctx.fillStyle = cor;
        ctx.beginPath();
        ctx.roundRect(cx - CELL/2 + 1, cy - CELL/2 + 1, CELL - 2, CELL - 2, rr);
        ctx.fill();

        ctx.strokeStyle = COR_BRD;
        ctx.lineWidth   = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx - CELL/2 + 1, cy - CELL/2 + 1, CELL - 2, CELL - 2, rr);
        ctx.stroke();

        // Reflexo 3D de brilho diagonal (glossy look)
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.roundRect(cx - CELL/2 + 3, cy - CELL/2 + 3, CELL / 2 - 4, CELL / 2 - 4, rr);
        ctx.fill();

        ctx.fillStyle = 'rgba(0,0,0,0.09)';
        ctx.beginPath();
        ctx.ellipse(cx, cy,
                    CELL / 2 - 4,
                    CELL / 2 - 8,
                    seg.angle,
                    0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }



  /* ══ CALC ESTRELAS ══ */
  function calcEstrelas() {
    if (S.score >= 300) return 3;
    if (S.score >= 150) return 2;
    return 1;
  }

  /* ══ GAME OVER ══ */
  function triggerGameOver(motivo) {
    S.alive = false;
    flashTimer = 12; // inicia flash vermelho (12 frames ~200ms a 60fps)
    pararTimers();
    /* Pequeno delay para o flash ser visível antes do overlay */
    setTimeout(function () {
      if (window.AudioEngine) { window.AudioEngine.sfx('gameover'); window.AudioEngine.pararTudo(); }
      const estrelas = calcEstrelas();
      if (window.Progresso) window.Progresso.salvarFase(1, S.score, estrelas, S.tempoJogado);
      mostrarOverlayGameOver(motivo, estrelas);
    }, 220);
  }

  function mostrarOverlayGameOver(motivo, estrelas) {
    const el = document.getElementById('overlay-gameover');
    document.getElementById('go-motivo').textContent  = motivo;
    document.getElementById('go-score').textContent   = S.score;
    document.getElementById('go-estrelas').textContent = '★'.repeat(estrelas) + '☆'.repeat(3 - estrelas);
    el.style.display = 'flex';
  }

  /* ══ FINALIZAR FASE (Vitória por tempo esgotado de 5 Minutos) ══ */
  function finalizarFase() {
    S.alive = false;
    pararTimers();
    if (window.AudioEngine) { window.AudioEngine.sfx('vitoria'); window.AudioEngine.pararTudo(); }
    const estrelas = calcEstrelas();
    window.Progresso.salvarFase(1, S.score, estrelas, S.tempoJogado);
    setTimeout(function () { window.location.href = 'resultado.html?fase=1'; }, 800);
  }

  /* ══ PAUSA ══ */
  function togglePausa() {
    if (!S.alive || !S.gameStarted) return;
    S.paused = !S.paused;
    if (btnPausa) btnPausa.textContent = S.paused ? '▶' : '⏸';
    const ovPausa = document.getElementById('overlay-pausa');
    if (ovPausa) ovPausa.style.display = S.paused ? 'flex' : 'none';
    if (!S.paused) {
      /* Retomar: reinicia intervalos com velocidade correta (turbo ou base) */
      iniciarTimers();
    } else {
      pararTimers();
    }
  }

  /* ══ CONTROLES TECLADO ══
   * Listener registrado UMA VEZ (keyListenerRegistered) para evitar
   * acúmulo de handlers ao chamar iniciarJogo() múltiplas vezes (retry).
   */
  const DIRS = {
    ArrowUp:    {dc:0,dr:-1}, w:{dc:0,dr:-1}, W:{dc:0,dr:-1},
    ArrowDown:  {dc:0,dr:1},  s:{dc:0,dr:1},  S:{dc:0,dr:1},
    ArrowLeft:  {dc:-1,dr:0}, a:{dc:-1,dr:0}, A:{dc:-1,dr:0},
    ArrowRight: {dc:1,dr:0},  d:{dc:1,dr:0},  D:{dc:1,dr:0},
  };

  function _onKeydown(e) {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      togglePausa(); return;
    }
    if (!S.alive || S.paused || !S.gameStarted) return;
    const d = DIRS[e.key];
    if (!d) return;
    e.preventDefault();
    /* Impede inversão de 180° */
    if (d.dc !== -S.direction.dc || d.dr !== -S.direction.dr) {
      S.nextDir = d;
    }
  }

  if (!keyListenerRegistered) {
    document.addEventListener('keydown', _onKeydown);
    keyListenerRegistered = true;
  }

  /* ══ SWIPE TOUCH ══ */
  let touchX = 0, touchY = 0;
  canvas.addEventListener('touchstart', function (e) {
    touchX = e.touches[0].clientX;
    touchY = e.touches[0].clientY;
    e.preventDefault();
  }, {passive: false});
  canvas.addEventListener('touchend', function (e) {
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    let d;
    if (Math.abs(dx) > Math.abs(dy)) {
      d = dx > 0 ? DIRS.ArrowRight : DIRS.ArrowLeft;
    } else {
      d = dy > 0 ? DIRS.ArrowDown : DIRS.ArrowUp;
    }
    if (d.dc !== -S.direction.dc || d.dr !== -S.direction.dr) S.nextDir = d;
    e.preventDefault();
  }, {passive: false});

  /* ══ BOTÕES HUD ══ */
  if (btnPausa) btnPausa.addEventListener('click', togglePausa);
  if (btnMudo) btnMudo.addEventListener('click', function () {
    mudo = !mudo;
    btnMudo.textContent = mudo ? '🔇' : '🔊';
    if (window.AudioEngine) window.AudioEngine.setMudo(mudo);
  });

  const elRetry = document.getElementById('btn-go-retry');
  if (elRetry) elRetry.addEventListener('click', function () {
    const ov = document.getElementById('overlay-gameover'); if (ov) ov.style.display = 'none';
    iniciarJogo();
  });
  const elGoMapa = document.getElementById('btn-go-mapa');
  if (elGoMapa) elGoMapa.addEventListener('click', function () { window.location.href = 'mapa.html'; });
  const elRetomar = document.getElementById('btn-retomar'); if (elRetomar) elRetomar.addEventListener('click', togglePausa);
  const elSairPausa = document.getElementById('btn-sair-pausa'); if (elSairPausa) elSairPausa.addEventListener('click', function () { window.location.href = 'mapa.html'; });

  /* ══ LOOP DE ANIMAÇÃO ══
   * renderLoop: responsável APENAS por renderização (canvas).
   * passo():    responsável pela lógica do jogo (via setInterval).
   * Separados para evitar que pausar o jogo pare a animação do flash.
   */
  function renderLoop() {
    /* Desenha se: jogo ativo, ou se há flash em andamento (morte) */
    if (S.gameStarted && (S.alive || flashTimer > 0) && !S.paused) desenhar();
    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);

  /* ══ SISTEMA DE PARTÍCULAS LEVES ══ */
  function criarParticulasColeta(x, y, cor) {
    if (!S.particles) S.particles = [];
    for (let i = 0; i < 8; i++) {
      const ang = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 2.5;
      S.particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        size: 1.5 + Math.random() * 2,
        alpha: 1,
        color: cor,
        decay: 0.04 + Math.random() * 0.03
      });
    }
  }

  function desenharEAtualizarParticulas() {
    if (!S.particles) return;
    for (let i = S.particles.length - 1; i >= 0; i--) {
      const p = S.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;
      if (p.alpha <= 0) {
        S.particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /* ══ POP-UP DE SCORE ANIMADO ══ */
  (function _setupScorePopup() {
    /* Injetamos um elemento flutuante acima do HUD */
    const el = document.createElement('div');
    el.id = 'score-popup';
    el.style.cssText = [
      'position:fixed',
      'top:14px',
      'left:50%',
      'transform:translateX(-50%) translateY(0)',
      'font-family:\'Press Start 2P\',monospace',
      'font-size:11px',
      'color:#FFD700',
      'text-shadow:0 0 8px rgba(255,215,0,.7),1px 1px 0 #5A3A00',
      'pointer-events:none',
      'opacity:0',
      'z-index:99',
      'transition:opacity .15s ease,transform .45s cubic-bezier(.22,.61,.36,1)',
      'white-space:nowrap',
    ].join(';');
    document.body.appendChild(el);
    let popupTimer = null;
    window._scorePopupEl = el;
    window._scorePopupTimer = function (t) { popupTimer = t; };
    window._clearScorePopup = function () { if (popupTimer) clearTimeout(popupTimer); };
  })();

  function _animarScore(texto) {
    const el = window._scorePopupEl;
    if (!el) return;
    window._clearScorePopup();
    el.textContent = texto;
    el.style.opacity = '1';
    el.style.transform = 'translateX(-50%) translateY(-28px)';
    window._scorePopupTimer(setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateX(-50%) translateY(0)';
    }, 700));
  }

  /* ══ FLUXO INICIAL ══ */
  document.addEventListener('DOMContentLoaded', function () {
    /* Desenha tela inicial no canvas enquanto aguarda card */
    ctx.fillStyle = '#A87020';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(13,5,0,0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (window.CardEducativo) {
      window.CardEducativo.mostrarCard(1, function () {
        window.CardEducativo.pararSpeech();
        window.CardEducativo.mostrarTutorial(1, function () {
          iniciarJogo();
        });
      });
    } else {
      iniciarJogo();
    }
  });

  /* Expõe para os botões inline, se necessário */
  window.SnakeGame = { iniciarJogo, togglePausa };

})();
