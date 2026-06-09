let CW = 800, CH = 428;

/* ══ CONFIG DE DIFICULDADE DINÂMICA — Fase 2 ══
 *
 * SPD_BASE       : velocidade horizontal de player no início da fase.
 * SPD_MAX        : speed cap do player (humanamente jogável).
 * SCORP_SPD_MAX  : speed cap dos escorpiões.
 * STEP_POR_INSETO: aumento de SPD por inseto coletado (a cada X insetos).
 * INSETO_INTERVALO: número de insetos que dispara uma aceleração.
 * STEP_POR_TEMPO : aumento de SPD por intervalo de tempo.
 * TEMPO_INTERVALO: intervalo em ms do speedInterval.
 */
const DIFF2 = Object.freeze({
  SPD_BASE:        3.5,   // px/frame base — média para Fase 2
  SPD_MAX:         7.0,   // speed cap do player
  SCORP_SPD_MAX:   1.4,   // speed cap dos escorpiões
  STEP_POR_INSETO: 0.20,  // +0.20 px/frame por gatilho de inseto
  INSETO_INTERVALO:7,     // a cada 7 insetos
  STEP_POR_TEMPO:  0.18,  // +0.18 px/frame por gatilho de tempo
  TEMPO_INTERVALO: 20000, // 20 s em ms
});

const GRAVITY    = 0.55;
const JUMP_FORCE = -13;
const MAX_FALL   = 14;
const SPD_BASE   = DIFF2.SPD_BASE;
const SPD_MAX    = DIFF2.SPD_MAX;
const WORLD_W    = 15000;
const TIMER_MAX  = 300;

// ESTADO GLOBAL
let state = {
  running: false,
  paused: false,
  gameOver: false,
  tempoJogado: 0,
  timeLeft: TIMER_MAX,
  score: 0,
  insectsGot: 0,
  lives: 3,
  playerSpeed: DIFF2.SPD_BASE,  // velocidade atual (cresce com a dificuldade)
  cameraX: 0,
};

let keys = {};          // estado atual do teclado
let lastTime = 0;       // timestamp do último frame
let timerInterval = null;
let speedInterval = null;
let animFrameId = null; // requestAnimationFrame id
let jogoInicializado = false; // previne inicialização múltipla

// PLAYER (Juquinha)
const player = {
  x: 80, y: 300,        // posição mundo
  w: 28, h: 18,         // hitbox menor e mais justa
  vx: 0, vy: 0,         // velocidade
  onGround: false,
  facingRight: true,
  invincible: false,
  invTimer: 0,
  crouching: false,
  doubleJump: false,     // desbloqueado após 3 insetos
  canDoubleJump: false,
  jumpCount: 0,
  spawnX: 80, spawnY: 300,  // ponto de respawn
};

// Imagem do Dragão Barbudo
const dragonImgRaw = new Image();
dragonImgRaw.src = 'assets/dragao.png';

// Imagem limpa (sem fundo preto) — preenchida após carregar
let dragonImg = null;

dragonImgRaw.onload = () => {
  dragonImg = removeBlackBg(dragonImgRaw, 40);
};

// Remove pixels escuros com suavização nas bordas (feathering/anti-aliasing caseiro)
function removeBlackBg(img, tolerancia = 40) {
  const off = document.createElement('canvas');
  off.width  = img.naturalWidth  || img.width;
  off.height = img.naturalHeight || img.height;
  const ctx2 = off.getContext('2d');
  ctx2.drawImage(img, 0, 0);

  const dados = ctx2.getImageData(0, 0, off.width, off.height);
  const px = dados.data;
  
  const fadeGrip = 35; // Margem de transição suave

  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i+1], b = px[i+2];
    const maxVal = Math.max(r, g, b); // Mais preciso que média para luzes puras
    
    if (maxVal <= tolerancia) {
      px[i + 3] = 0;
    } else if (maxVal < tolerancia + fadeGrip) {
      // Suavização alpha progressiva nas bordas escuras
      const alpha = ((maxVal - tolerancia) / fadeGrip) * 255;
      px[i + 3] = Math.min(255, Math.max(0, alpha));
    }
  }

  ctx2.putImageData(dados, 0, 0);

  // Retorna nova imagem com canal alpha limpo e bordas suaves
  const limpa = new Image();
  limpa.src = off.toDataURL('image/png');
  return limpa;
}

// PLATFORMS — array de { x, y, w, h }
let PLATFORMS = [];

// Bandeira de chegada
let FLAG = { x: WORLD_W - 200, y: 210, w: 20, h: 180 };

// INSETOS (coletáveis) — array de { x, y, w:16, h:16, alive:true }
let INSECTS = [];

// ESCORPIÕES — array de { x, y, w:24, h:20, vx, dir, minX, maxX, alive:true }
let SCORPIONS = [];

// GERADOR PROCEDURAL DE NÍVEL
function generateLevel() {
  PLATFORMS = [];
  INSECTS = [];
  SCORPIONS = [];

  // Chão principal
  PLATFORMS.push({ x: 0, y: 390, w: WORLD_W, h: 38 });

  let currentX = 400; // Margem inicial segura
  
  // AABB Auxiliar para verificar se o espaço para o inseto está livre de obstáculos
  const checkPlatformOverlap = (x, y, w, h) => {
    return PLATFORMS.some(p => {
      // Ignorar o chão principal
      if (p.y === 390 && p.w === WORLD_W) return false;
      return x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y;
    });
  };

  while (currentX < WORLD_W - 600) {
    let isGroundObstacle = Math.random() > 0.45;
    let progresso = currentX / WORLD_W; // 0.0 a 1.0
    
    // Espaçamento progressivo: Vão aumenta conforme a velocidade aumenta via DDA
    let maxSpacing = progresso < 0.5 ? 140 : 240; 
    let minSpacing = progresso < 0.5 ? 90 : 120;
    
    if (isGroundObstacle) {
      // Criação de Obstáculo no Chão (ex: Pedra/Canos)
      let obsW = Math.floor(Math.random() * 50) + 50;  // 50 a 100 de largura
      let obsH = Math.floor(Math.random() * 30) + 20;  // 20 a 50 de altura
      PLATFORMS.push({ x: currentX, y: 390 - obsH, w: obsW, h: obsH });
      
      // Chance de inseto flutuando acima do obstáculo
      if (Math.random() > 0.3) {
        INSECTS.push({ x: currentX + obsW/2 - 8, y: 390 - obsH - 30, w: 16, h: 16, alive: true });
      }
      currentX += obsW + Math.floor(Math.random() * (maxSpacing - minSpacing)) + minSpacing;
    } else {
      // Criação de Plataforma Flutuante
      let platW = Math.floor(Math.random() * 90) + 90; // 90 a 180
      let platY = Math.floor(Math.random() * 80) + 190; // 190 a 270
      PLATFORMS.push({ x: currentX, y: platY, w: platW, h: 20 });
      
      // Sorteia um inseto flutuante estritamente dentro dos limites da plataforma
      let espacoLivre = platW - 40 - 16; // Margem de 20px de cada lado
      if (espacoLivre > 0) {
        let insX = currentX + 20 + (Math.random() * espacoLivre);
        INSECTS.push({ x: insX, y: platY - 24, w: 16, h: 16, alive: true });
      } else {
        // Fallback caso a plataforma seja muito pequena
        INSECTS.push({ x: currentX + platW/2 - 8, y: platY - 24, w: 16, h: 16, alive: true });
      }
      
      // INIMIGO NA PLATAFORMA ALTA? (Povoando as alturas - Maior chance agora)
      if (Math.random() > 0.2) { // 80% de chance de ter inimigo
         let spd = 0.55 + (Math.random() * 0.3);
         let tipo = Math.random() > 0.5 ? 'scorpion' : 'spider';
         SCORPIONS.push({
           x: currentX + platW/2 - 12, y: platY - 20, w: 24, h: 20, 
           vx: spd, 
           dir: Math.random() > 0.5 ? 1 : -1,
           minX: currentX, maxX: currentX + platW - 24, // Limita patrulha apenas ao comprimento da plataforma
           alive: true,
           type: tipo
         });
      }
      
      // Embaixo da plataforma o chão está livre, então podemos gerar inimigos no solo se houver espaço
      if (Math.random() > 0.1) { // 90% de chance de emboscada no solo
        let scorpX = currentX + platW/2 - 12;
        // Verifica se há 200px de zona livre (clearance) para patrulha do escorpião
        let clearanceOK = !checkPlatformOverlap(scorpX - 200, 370, 400, 20);
        
        if (clearanceOK) {
           let spd = 0.55 + (Math.random() * 0.3); // Velocidade inicial variada
           let tipo = Math.random() > 0.5 ? 'scorpion' : 'spider';
           SCORPIONS.push({
             x: scorpX, y: 370, w: 24, h: 20, 
             vx: spd, 
             dir: Math.random() > 0.5 ? 1 : -1,
             minX: scorpX - 180, maxX: scorpX + 180,
             alive: true,
             type: tipo
           });
        }
      }
      currentX += platW + Math.floor(Math.random() * (maxSpacing - minSpacing)) + minSpacing;
    }
  }

  // Preenchimento Adicional de Insetos (Densidade Progressiva) e Inimigos soltos
  let ix = 600;
  while (ix < WORLD_W - 400) {
     let iy = 362; // Inseto rentinho ao chão
     // Prevenir Overlap com Blocos Terrestres: se houver colisão, flutua o inseto exatamente sobre o bloco
     let colidiuPlataforma = PLATFORMS.find(p => p.y < 390 && ix < p.x + p.w && ix + 16 > p.x && iy < p.y + p.h && iy + 16 > p.y);
     if (colidiuPlataforma) {
         iy = colidiuPlataforma.y - 24; // Alinhado estaticamente ao topo do obstáculo
     }
     INSECTS.push({ x: ix, y: iy, w: 16, h: 16, alive: true }); // Insetos 100% estáticos (apenas animação no draw)
     
     // Introduz um inimigo no chão se a área estiver livre (Alta Densidade de Inimigos)
     if (iy === 362 && Math.random() > 0.3) { // 70% de chance de spawn
       let inimigoX = ix + 50;
       if (!checkPlatformOverlap(inimigoX - 200, 370, 400, 20)) {
         SCORPIONS.push({
           x: inimigoX, y: 370, w: 24, h: 20, 
           vx: 0.60 + (Math.random() * 0.4), 
           dir: Math.random() > 0.5 ? 1 : -1,
           minX: inimigoX - 200, maxX: inimigoX + 200,
           alive: true,
           type: 'spider' // Variante: Aranha da Caatinga
         });
       }
     }
     
     // A Fórmula da Progressão de Insetos (Menos frenética, mais esparsa)
     // O espaçamento começa em 1000px e cai até 500px conforme se aproxima do final do mapa
     let progresso = ix / WORLD_W;
     let espacamento = 1000 - (500 * progresso);
     ix += espacamento;
  }
}

// FÍSICA

// AABB: checa se dois retângulos se sobrepõem
function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

// Aplica gravidade e resolve colisão com plataformas
function updatePhysics(dt) {
  // Gravidade
  player.vy += GRAVITY;
  if (player.vy > MAX_FALL) player.vy = MAX_FALL;

  // Mover verticalmente primeiro
  const prevY = player.y;
  player.y += player.vy;
  player.onGround = false;

  PLATFORMS.forEach(p => {
    if (!overlaps(player, p)) return;

    if (player.vy > 0 && prevY + player.h <= p.y + 4) {
      // Caindo — pousar no topo da plataforma
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
      player.jumpCount = 0;
    } else if (player.vy < 0 && prevY >= p.y + p.h - 4) {
      // Subindo — bater na parte de baixo
      player.y = p.y + p.h;
      player.vy = 0;
    }
  });

  // Mover horizontalmente
  const prevX = player.x;
  player.x += player.vx;

  PLATFORMS.forEach(p => {
    if (!overlaps(player, p)) return;
    // Colisão lateral
    if (prevX + player.w <= p.x) {
      player.x = p.x - player.w;  // parede à direita
    } else if (prevX >= p.x + p.w) {
      player.x = p.x + p.w;       // parede à esquerda
    }
    player.vx = 0;
  });

  // Limitar dentro do mundo
  if (player.x < 0) { player.x = 0; player.vx = 0; }
  if (player.y > CH + 100) respawnPlayer();  // caiu no buraco

  // Câmera segue o jogador (com margem de 300px)
  const targetCam = player.x - CW / 2 + player.w / 2;
  state.cameraX = Math.max(0, Math.min(targetCam, WORLD_W - CW));

  // Invencibilidade timer
  if (player.invincible) {
    player.invTimer -= dt;
    if (player.invTimer <= 0) player.invincible = false;
  }
}

// INPUT — teclas e pulo
document.addEventListener('keydown', e => {
  keys[e.code] = true;

  // Pulo (aceita W, ArrowUp, Space)
  if (['ArrowUp','KeyW','Space'].includes(e.code)) {
    if (player.onGround) {
      player.vy = JUMP_FORCE;
      player.jumpCount = 1;
      if (window.AudioEngine) window.AudioEngine.sfx('coletar');
    } else if (player.doubleJump && player.jumpCount < 2) {
      player.vy = JUMP_FORCE * 0.8;
      player.jumpCount = 2;
    }
    e.preventDefault();
  }

  // Agachar
  if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    player.crouching = true;
  }

  // Pausa
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
});

document.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') player.crouching = false;
});

// Suporte para Controles Mobile (Botões Virtuais na Tela)
function setupMobileControls() {
  const bindBtn = (id, keyCode) => {
    const el = document.getElementById(id);
    if (!el) return;
    const trigger = (val) => (e) => {
      e.preventDefault();
      keys[keyCode] = val;
      
      // Simula o keydown de pulo no touchstart
      if (val && keyCode === 'ArrowUp') {
        if (player.onGround) {
          player.vy = JUMP_FORCE;
          player.jumpCount = 1;
          if (window.AudioEngine) window.AudioEngine.sfx('coletar');
        } else if (player.doubleJump && player.jumpCount < 2) {
          player.vy = JUMP_FORCE * 0.8;
          player.jumpCount = 2;
        }
      }
      // Simula o agachar
      if (keyCode === 'ArrowDown') {
        player.crouching = val;
      }
    };
    el.addEventListener('touchstart', trigger(true), {passive:false});
    el.addEventListener('touchend', trigger(false), {passive:false});
    el.addEventListener('mousedown', trigger(true));
    el.addEventListener('mouseup', trigger(false));
    el.addEventListener('mouseleave', trigger(false));
  };

  bindBtn('btn-left', 'ArrowLeft');
  bindBtn('btn-right', 'ArrowRight');
  bindBtn('btn-jump', 'ArrowUp');
  bindBtn('btn-duck', 'ArrowDown');
}

function updateInput() {
  // Movimento horizontal
  const moving = keys['ArrowLeft'] || keys['KeyA'] ||
                 keys['ArrowRight'] || keys['KeyD'];

  if (keys['ArrowRight'] || keys['KeyD']) {
    player.vx = Math.min(player.vx + 0.5, state.playerSpeed);
    player.facingRight = true;
  } else if (keys['ArrowLeft'] || keys['KeyA']) {
    player.vx = Math.max(player.vx - 0.5, -state.playerSpeed);
    player.facingRight = false;
  } else {
    // Desaceleração (inércia)
    player.vx *= 0.75;
    if (Math.abs(player.vx) < 0.1) player.vx = 0;
  }
}

// COLISÕES DE JOGO (inimigos, itens, bandeira)
function checkGameCollisions() {
  // Insetos (Itens de coleta)
  INSECTS.forEach(ins => {
    if (!ins.alive) return;
    if (overlaps(player, ins)) {
      ins.alive = false;
      state.score += 15;
      state.insectsGot++;
      showFloatingText('+15 🦗', ins.x - state.cameraX, ins.y);
      if (window.AudioEngine) window.AudioEngine.sfx('coletar');

      if (state.insectsGot === 3) {
        player.doubleJump = true;
        showMessage('↑↑ Double Jump desbloqueado!', '#88EEFF');
      }

      /* ── Progressão por inseto ──
       * A cada DIFF2.INSETO_INTERVALO insetos coletados acelera player
       * e escorpiões em DIFF2.STEP_POR_INSETO, respeitando speed caps.
       */
      if (state.insectsGot % DIFF2.INSETO_INTERVALO === 0) {
        state.playerSpeed = Math.min(
          state.playerSpeed + DIFF2.STEP_POR_INSETO,
          DIFF2.SPD_MAX
        );
        SCORPIONS.forEach(sc => {
          const absVx = Math.min(Math.abs(sc.vx) + 0.04, DIFF2.SCORP_SPD_MAX);
          sc.vx = absVx * sc.dir;
        });
      }

      updateHUD();
    }
  });

  // Escorpiões
  SCORPIONS.forEach(sc => {
    if (!sc.alive || player.invincible) return;
    if (!overlaps(player, sc)) return;

    const stomping = player.vy > 0 && player.y + player.h <= sc.y + 8;

    if (stomping) {
      // Pisou em cima: mata inimigo
      sc.alive = false;
      state.score += 20;
      player.vy = JUMP_FORCE * 0.5;  // bounce
      let emoji = sc.type === 'spider' ? '🕷️' : '🦂';
      showFloatingText('+20 ' + emoji, sc.x - state.cameraX, sc.y);
      if (window.AudioEngine) window.AudioEngine.sfx('coletar');
    } else {
      // Toque lateral: perde vida
      playerTakeDamage();
    }
  });

  // Bandeira de chegada
  if (overlaps(player, FLAG)) {
    concludeFase('flag');
  }
}

// Spawn Dinâmico Injetado pela Coleta (Popula o mapa exponencialmente)
function spawnInsectsOnStar() {
  const qtd = Math.floor(Math.random() * 4) + 5; // Adiciona entre 5 a 8 novos insetos
  
  for (let i = 0; i < qtd; i++) {
    // Sorteia posição X entre 300px e 1500px à frente do jogador
    let ix = player.x + 300 + (Math.random() * 1200);
    
    // Não deixa spawnar após a bandeira final
    if (ix > WORLD_W - 200) continue;
    
    let iy = 362; // Chão padrão
    
    // Procura uma plataforma que esteja na coordenada X sorteada
    let pSupport = PLATFORMS.find(p => p.y < 390 && ix >= p.x && ix <= p.x + p.w);
    
    if (pSupport) {
      iy = pSupport.y - 24; // Põe acima da plataforma
      // Trava dentro dos limites de forma segura
      ix = Math.max(pSupport.x + 10, Math.min(ix, pSupport.x + pSupport.w - 26));
    }
    
    // Empurra o inseto no ecossistema ativo
    INSECTS.push({ x: ix, y: iy, w: 16, h: 16, alive: true });
  }
}

// Move escorpiões e aranhas (patrulha clássica com colisão e vai-vém)
function updateScorpions() {
  SCORPIONS.forEach(sc => {
    if (!sc.alive) return;
    
    // Guardrail Mecânico: Garante que o inimigo JAMAIS pare por arredondamento ou bug
    if (sc.vx <= 0) sc.vx = 0.5; // Força arranque mínimo
    if (sc.dir === 0) sc.dir = 1; // Força vetor diretor
    
    // Tanto escorpiões quanto aranhas agora utilizam o modelo unificado de patrulha
    const prevX = sc.x;
    sc.x += sc.vx * sc.dir;
    
    let bateuParede = false;
    
    // Colisão física contra blocos/plataformas do cenário
    PLATFORMS.forEach(p => {
      if (p.y === 390 && p.w === WORLD_W) return; // Ignora o chão global
      
      // Verifica colisão lateral ignorando se estiver perfeitamente em cima da plataforma
      if (sc.y + sc.h > p.y + 4 && overlaps(sc, p)) {
        bateuParede = true;
        // Guardrail: Empurra firmemente 2 pixels FORA da colisão para evitar travamento
        if (sc.dir === 1) sc.x = p.x - sc.w - 2;
        else sc.x = p.x + p.w + 2;
      }
    });
    
    // Edge Detection (Evitar cair de plataformas flutuantes)
    let pontoFrenteX = sc.dir === 1 ? sc.x + sc.w + 2 : sc.x - 2;
    let pontoChaoY = sc.y + sc.h + 4; // Checa 4px abaixo do inimigo
    let temChao = PLATFORMS.some(p => {
       return pontoFrenteX >= p.x && pontoFrenteX <= p.x + p.w &&
              pontoChaoY >= p.y && pontoChaoY <= p.y + p.h + 4;
    });
    
    // Inverte o movimento se bateu num obstáculo, precipício ou no fim da zona demarcada (fallback)
    if (bateuParede || !temChao || sc.x <= sc.minX || sc.x >= sc.maxX) {
      sc.dir *= -1; // Patrulha Clássica: Vai e Vem
    }
  });
}

// DANO E VIDAS
function playerTakeDamage() {
  if (player.invincible) return;
  state.lives--;
  updateHUD();
  if (window.AudioEngine) window.AudioEngine.sfx('gameover');

  if (state.lives <= 0) {
    concludeFase('gameover');
    return;
  }
  // Invencibilidade 2s + reposicionar
  player.invincible = true;
  player.invTimer = 2000;
  player.x = Math.max(state.cameraX - 100, player.spawnX);
  player.y = 300;
  player.vx = 0; player.vy = 0;
}

function respawnPlayer() {
  playerTakeDamage();
}

// DESENHO (render premium)
function draw() {
  const canvas = document.getElementById('canvas-fase2');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, CW, CH);

  // FUNDO: céu rico com gradiente radial e linear combinados (Pôr do Sol)
  const grad = ctx.createLinearGradient(0, 0, 0, CH);
  grad.addColorStop(0, '#2b1055'); // Roxo escuro no topo
  grad.addColorStop(0.5, '#75225c'); // Magenta
  grad.addColorStop(1, '#e27b58'); // Laranja do pôr do sol na base
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CW, CH);

  // O "Sol" ao fundo
  const solGrad = ctx.createRadialGradient(CW/2 + (state.cameraX*0.02) % CW, CH*0.6, 10, CW/2 + (state.cameraX*0.02) % CW, CH*0.6, 200);
  solGrad.addColorStop(0, 'rgba(255, 220, 100, 0.8)');
  solGrad.addColorStop(1, 'rgba(255, 220, 100, 0)');
  ctx.fillStyle = solGrad;
  ctx.fillRect(0, 0, CW, CH);

  // PARALLAX — montanhas suaves e ricas
  drawBackground(ctx, state.cameraX);

  ctx.save();
  ctx.translate(-state.cameraX, 0);  // aplica câmera

  // PLATAFORMAS - Texturas Ricas com Sombra e Bevel
  PLATFORMS.forEach(p => {
    if (p.x + p.w < state.cameraX - 50 || p.x > state.cameraX + CW + 50) return;
    
    // Sombra Projetada da plataforma no cenário (Drop Shadow do cenário)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(p.x + 8, p.y + 12, p.w, p.h);

    // Corpo da Rocha (Gradiente de Profundidade)
    const rockGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
    rockGrad.addColorStop(0, '#664a30');
    rockGrad.addColorStop(1, '#2e1c0d');
    ctx.fillStyle = rockGrad;
    
    // Cantos arredondados na base da plataforma para naturalidade
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, [0, 0, 6, 6]);
    ctx.fill();

    // Texturas Rochosas (Linhas Internas para dar volume)
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(p.x, p.y + p.h - 8, p.w, 8); // Sombra base forte
    ctx.fillRect(p.x + p.w*0.2, p.y + p.h*0.3, p.w*0.6, 2); // Fenda
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(p.x, p.y + 6, p.w, 2); // Highlight chanfrado

    // Topo de Musgo/Grama Rica
    const mossGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + 10);
    mossGrad.addColorStop(0, '#8ecf4e');
    mossGrad.addColorStop(1, '#4a7a21');
    ctx.fillStyle = mossGrad;
    ctx.fillRect(p.x, p.y, p.w, 8);
    
    // Detalhes de folhagens descendo pelas bordas
    ctx.fillStyle = '#4a7a21';
    for (let i = 0; i < p.w; i += 14) {
      if(i + 6 < p.w) {
         ctx.beginPath();
         ctx.arc(p.x + i + 4, p.y + 8, 4, 0, Math.PI);
         ctx.fill();
      }
    }
  });

  // BANDEIRA DE CHEGADA com mastro de metal e pano realista
  const mastroGrad = ctx.createLinearGradient(FLAG.x, FLAG.y, FLAG.x + 8, FLAG.y);
  mastroGrad.addColorStop(0, '#b0b0b0'); mastroGrad.addColorStop(0.5, '#ffffff'); mastroGrad.addColorStop(1, '#707070');
  ctx.fillStyle = mastroGrad; 
  ctx.fillRect(FLAG.x, FLAG.y, 8, FLAG.h);
  // Pano vibrante
  ctx.fillStyle = '#e62e00';
  ctx.beginPath();
  ctx.moveTo(FLAG.x + 8, FLAG.y + 4);
  const flagWave = Math.sin(Date.now()/200) * 4;
  ctx.quadraticCurveTo(FLAG.x + 28, FLAG.y + 4 + flagWave, FLAG.x + 48, FLAG.y + 8);
  ctx.quadraticCurveTo(FLAG.x + 28, FLAG.y + 26 + flagWave, FLAG.x + 8, FLAG.y + 26);
  ctx.fill();
  ctx.fillStyle = '#FFD700'; ctx.beginPath(); ctx.arc(FLAG.x+20, FLAG.y+15+flagWave/2, 4, 0, Math.PI*2); ctx.fill();

  // INSETOS (Colecionáveis) - Com Glow e Asas
  INSECTS.forEach(ins => {
    if (!ins.alive) return;
    if (ins.x + ins.w < state.cameraX || ins.x > state.cameraX + CW) return;
    
    const time = Date.now();
    const hoverY = Math.sin(time / 200) * 3; // Flutuando
    const rx = ins.x + 8;
    const ry = ins.y + 8 + hoverY;

    // Glow verde (Ambient Light)
    ctx.shadowColor = '#66ff66';
    ctx.shadowBlur = 15;
    ctx.fillStyle = '#88ff88';
    ctx.beginPath(); ctx.arc(rx, ry, 6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; // Reseta o blur
    
    // Asinhas batendo velozes
    const wingFlap = Math.abs(Math.sin(time / 40)) * 6;
    ctx.fillStyle = 'rgba(200, 255, 255, 0.7)';
    ctx.beginPath(); ctx.ellipse(rx - 5, ry - wingFlap, 4, 2 + wingFlap/2, -Math.PI/4, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(rx + 5, ry - wingFlap, 4, 2 + wingFlap/2, Math.PI/4, 0, Math.PI*2); ctx.fill();
  });

  // INIMIGOS COM ANIMAÇÃO PROCEDURAL
  SCORPIONS.forEach(sc => {
    if (!sc.alive) return;
    if (sc.x + sc.w < state.cameraX || sc.x > state.cameraX + CW) return;
    if (sc.type === 'spider') drawSpider(ctx, sc);
    else drawScorpion(ctx, sc);
  });

  // DRAGÃO BARBUDO COM SQUASH & STRETCH
  drawPlayer(ctx);

  ctx.restore();  // remove câmera

  // VIGNETTE GLOBAL P/ FOCO NA TELA (Iluminação dramática)
  const vignette = ctx.createRadialGradient(CW/2, CH/2, CH*0.4, CW/2, CH/2, CW*0.8);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(10,0,20,0.5)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, CW, CH);
}

// Player Rendering c/ Animação Procedural de Squash & Stretch e Inclinação
function drawPlayer(ctx) {
  const drawW = 68;
  const drawH = 56;   
  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;

  // Sombra dinâmica de Contato
  let distToGround = 0;
  let hasGroundBelow = PLATFORMS.some(p => {
    if (cx >= p.x && cx <= p.x + p.w && cy <= p.y) { distToGround = p.y - cy; return true; } return false;
  });
  if (hasGroundBelow && distToGround < 120) {
     const shadowAlpha = 1 - (distToGround / 120);
     ctx.fillStyle = `rgba(0,0,0,${shadowAlpha * 0.4})`;
     ctx.beginPath(); ctx.ellipse(cx, cy + distToGround, 16 + (distToGround*0.1), 4, 0, 0, Math.PI*2); ctx.fill();
  }

  ctx.save();
  ctx.translate(cx, cy);

  // Piscar quando Invencível
  if (player.invincible && Math.floor(Date.now() / 100) % 2 === 0) {
    ctx.globalAlpha = 0.3;
  }

  // Tilt/Inclinação baseada na velocidade horizontal
  const targetAngle = (player.vx / DIFF2.SPD_MAX) * 0.15; // até ~8.5 graus inclinando pra frente
  ctx.rotate(targetAngle);

  // Bobbing de corrida e Squash/Stretch de pulo
  let scaleX = 1;
  let scaleY = 1;
  let offY = 0;

  if (!player.onGround) {
    // No Ar: Estica vertical e afina horizontal
    scaleY = 1.05 + Math.min(Math.abs(player.vy) / 40, 0.2); 
    scaleX = 0.95 - Math.min(Math.abs(player.vy) / 40, 0.1);
  } else {
    // No Chão: Bobbing de corrida (pula-pula sutil) e Squash
    if (Math.abs(player.vx) > 0.5) {
       offY = Math.abs(Math.sin(Date.now() / 80)) * 2;
    }
    // Impacto leve se acabou de pousar
    if (player.vy === 0 && Math.abs(player.vx) < 1) { scaleY = 0.95; scaleX = 1.05; }
    if (player.crouching) { scaleY = 0.7; scaleX = 1.1; offY = drawH * 0.15; }
  }

  ctx.scale(scaleX, scaleY);
  ctx.translate(0, offY);

  if (!player.facingRight) ctx.scale(-1, 1);

  if (dragonImg && dragonImg.complete && dragonImg.naturalWidth > 0) {
    ctx.drawImage(dragonImg, -drawW / 2, -drawH / 2, drawW, drawH);
  } else {
    // Placeholder estiloso
    ctx.fillStyle = '#C89030';
    ctx.beginPath(); ctx.roundRect(-drawW / 2, -drawH / 2, drawW, drawH, 6); ctx.fill();
  }
  ctx.restore();
}

function drawScorpion(ctx, sc) {
  const time = Date.now();
  const legSwing = Math.sin(time / 100 + sc.x) * 4; // Animação procedural c/ offset global
  const bobY = Math.abs(legSwing) * 0.5;

  ctx.save();
  ctx.translate(sc.x + sc.w/2, sc.y + sc.h/2 + bobY);
  if (sc.dir === -1) ctx.scale(-1, 1);

  // Sombra suave do escorpião
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 8 - bobY, 12, 3, 0, 0, Math.PI*2); ctx.fill();

  // Pernas articuladas (Desenho c/ Strokes)
  ctx.strokeStyle = '#5a3b00';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Perna esq trás
  ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(-12, 0 - legSwing); ctx.lineTo(-14, 8); ctx.stroke();
  // Perna esq frente
  ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-8, 2 + legSwing); ctx.lineTo(-10, 8); ctx.stroke();
  // Perna dir trás
  ctx.beginPath(); ctx.moveTo(6, 2); ctx.lineTo(12, 0 + legSwing); ctx.lineTo(14, 8); ctx.stroke();

  // Corpo / Carapaça
  const bodyGrad = ctx.createLinearGradient(0, -6, 0, 6);
  bodyGrad.addColorStop(0, '#c9910c'); bodyGrad.addColorStop(1, '#8f6400');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 6, 0, 0, Math.PI*2); ctx.fill();
  
  // Garras frontais c/ animação
  const clawA = Math.sin(time / 150) * 0.2;
  ctx.save(); ctx.translate(8, -2); ctx.rotate(clawA);
  ctx.fillStyle = '#a67200'; ctx.beginPath(); ctx.ellipse(4, 2, 6, 3, 0.4, 0, Math.PI*2); ctx.fill();
  ctx.restore();

  // Cauda em arco orgânico
  ctx.strokeStyle = '#a67200';
  ctx.lineWidth = 4;
  ctx.beginPath();
  const tailWave = Math.sin(time / 200) * 2;
  ctx.moveTo(-8, 0);
  ctx.quadraticCurveTo(-18, -4, -14, -14 + tailWave);
  ctx.stroke();

  // Ferrão fatal (com glow)
  ctx.shadowColor = 'red'; ctx.shadowBlur = 10;
  ctx.fillStyle = '#ff2200';
  ctx.beginPath(); ctx.arc(-14, -14 + tailWave, 3, 0, Math.PI*2); ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
}

function drawSpider(ctx, sc) {
  const time = Date.now();
  const legCycle = (time / 80 + sc.x*0.1); 
  const bobY = Math.abs(Math.sin(legCycle))*1.5;

  ctx.save();
  ctx.translate(sc.x + sc.w/2, sc.y + sc.h/2 + bobY - 2); // Levemente mais alta p/ as patas
  if (sc.dir === -1) ctx.scale(-1, 1);

  // Glow sombrio para destacar no escuro
  ctx.shadowColor = '#d900ff';
  ctx.shadowBlur = 8;

  // Corpo / Abdômen
  const bodyGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 8);
  bodyGrad.addColorStop(0, '#ff47eb'); bodyGrad.addColorStop(1, '#610258');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI*2); ctx.fill();
  ctx.shadowBlur = 0;

  // Cabeçote
  ctx.fillStyle = '#9b1b8b';
  ctx.beginPath(); ctx.arc(7, 2, 5, 0, Math.PI*2); ctx.fill();

  // Patas Animadas com FK simples
  ctx.strokeStyle = '#c942ba';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  const patas = [
    {x:-4, y:2, out:-12, reach: -8, phase: 0},
    {x:-1, y:4, out:-5, reach: 0, phase: Math.PI},
    {x:4, y:4, out:5, reach: 6, phase: 0},
    {x:7, y:2, out:14, reach: 12, phase: Math.PI}
  ];

  patas.forEach(p => {
    const osc = Math.sin(legCycle + p.phase);
    // Articulação sobe quando move p/ frente, desce p/ trás
    const jointY = p.y - 6 - Math.max(0, osc * 6);
    const footX = p.reach + (osc * 4);
    const footY = 12 - bobY;

    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.out, jointY, footX, footY);
    ctx.stroke();
  });

  // Olhos malignos neon
  ctx.fillStyle = '#00ffff';
  ctx.shadowColor = '#00ffff'; ctx.shadowBlur = 5;
  ctx.beginPath(); ctx.arc(9, 0, 1.5, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -1, 1, 0, Math.PI*2); ctx.fill();

  ctx.restore();
}

function drawBackground(ctx, camX) {
  // Parallax Ricos em Multi-Camadas (Deep Layering)
  
  // Camada 1: Montanhas e Serras distantes (0.05x scroll)
  const offX1 = camX * 0.05;
  ctx.fillStyle = '#4c264a'; // Roxo poeirento
  ctx.beginPath();
  ctx.moveTo(0, CH);
  for (let i = 0; i <= CW + 300; i += 150) {
    const rx = i - (offX1 % 150);
    const mHeight = 180 + Math.sin(i * 0.01) * 60;
    ctx.lineTo(rx, CH - mHeight);
    ctx.lineTo(rx + 75, CH - mHeight - 40); // Picos angulosos
  }
  ctx.lineTo(CW, CH);
  ctx.fill();

  // Camada 2: Colinas e Serrado Mid-Ground (0.15x scroll)
  const offX2 = camX * 0.15;
  const colinaGrad = ctx.createLinearGradient(0, CH-180, 0, CH);
  colinaGrad.addColorStop(0, '#5a2e3f'); colinaGrad.addColorStop(1, '#331722');
  ctx.fillStyle = colinaGrad;
  ctx.beginPath();
  ctx.moveTo(0, CH);
  for (let i = -100; i <= CW + 300; i += 180) {
    const rx = i - (offX2 % 180);
    const curveH = 120 + Math.cos(i * 0.02) * 40;
    ctx.quadraticCurveTo(rx + 90, CH - curveH - 60, rx + 180, CH - curveH);
  }
  ctx.lineTo(CW, CH);
  ctx.fill();

  // Camada 3: Cactos Mandacaru e Árvores Silhueta (0.35x scroll)
  const offX3 = camX * 0.35;
  ctx.fillStyle = '#1c0c11'; // Quase preto avermelhado
  const baseLine = CH - 40;
  [100, 350, 580, 850, 1050, 1350, 1600, 1950].forEach((bx, idx) => {
    const rx = (bx - offX3 % 2000 + 2000) % 2000 - 100; // range estendido para sumir bem fora da tela
    if (rx > -50 && rx < CW + 50) {
      // Diferencia entre cactos e árvores tortas baseado no indice
      if (idx % 3 === 0) {
         // Árvore da Caatinga torta
         ctx.beginPath(); ctx.moveTo(rx, baseLine); ctx.quadraticCurveTo(rx+15, baseLine-80, rx+40, baseLine-130); ctx.lineTo(rx+36, baseLine-130); ctx.quadraticCurveTo(rx+10, baseLine-80, rx-5, baseLine); ctx.fill();
         // Galhos esparsos
         ctx.beginPath(); ctx.arc(rx+40, baseLine-130, 25, 0, Math.PI*2); ctx.fill();
         ctx.beginPath(); ctx.arc(rx+15, baseLine-90, 18, 0, Math.PI*2); ctx.fill();
      } else {
         // Cacto Clássico Mandacaru
         ctx.beginPath(); ctx.roundRect(rx, baseLine - 110, 12, 110, [8,8,0,0]); ctx.fill();
         // Braço 1
         ctx.beginPath(); ctx.roundRect(rx - 16, baseLine - 80, 16, 8, 4); ctx.fill();
         ctx.beginPath(); ctx.roundRect(rx - 16, baseLine - 100, 8, 28, [4,4,0,0]); ctx.fill();
         // Braço 2
         ctx.beginPath(); ctx.roundRect(rx + 12, baseLine - 60, 20, 8, 4); ctx.fill();
         ctx.beginPath(); ctx.roundRect(rx + 24, baseLine - 90, 8, 38, [4,4,0,0]); ctx.fill();
      }
    }
  });

  // Chão Distante (Terra da Caatinga que une com o gameplay real)
  const terraGrad = ctx.createLinearGradient(0, CH-40, 0, CH);
  terraGrad.addColorStop(0, '#1c0c11'); terraGrad.addColorStop(1, '#000000');
  ctx.fillStyle = terraGrad;
  ctx.fillRect(0, CH-40, CW, 40);
}

// Ajusta o tamanho do canvas para preencher a área visível (responsivo)
function resizeCanvas() {
  const canvas = document.getElementById('canvas-fase2') || document.getElementById('gameCanvas');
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

  // Ativa renderização ultra-suave HD (Premium Look) e antialiasing padrão do navegador
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  CW = BASE_WIDTH;
  CH = BASE_HEIGHT;
}

window.addEventListener('resize', resizeCanvas);

// GAME LOOP principal
function gameLoop(timestamp) {
  animFrameId = requestAnimationFrame(gameLoop);
  if (!state.running) return;
  if (state.paused) return;

  const dt = Math.min(timestamp - lastTime, 50);  // limita delta a 50ms
  lastTime = timestamp;

  updateInput();
  updatePhysics(dt);
  updateScorpions();
  checkGameCollisions();
  draw();
  updateHUD();
}

// INÍCIO, CONCLUSÃO E INTEGRAÇÃO
function iniciarJogo() {
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }

  /* ── Reset de dificuldade dinâmica ── */
  generateLevel(); // Recria a fase processualmente a cada início/tentativa
  
  state.running     = true;
  state.paused      = false;
  state.playerSpeed = DIFF2.SPD_BASE;        // volta para vel. base da fase

  if (window.AudioEngine) window.AudioEngine.tocarTrack('gameplay');

  /* Timer de 5 minutos (Limite de Tempo) */
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (state.paused || !state.running) return;
    state.timeLeft--;
    state.tempoJogado++;
    if (state.timeLeft <= 0) concludeFase('gameover'); // Tempo esgotado = Derrota
  }, 1000);

  /* ── Progressão por tempo ──
   * A cada DIFF2.TEMPO_INTERVALO ms aumenta a velocidade do player
   * e dos escorpiões em DIFF2.STEP_POR_TEMPO, respeitando os speed caps.
   * clearInterval anterior garante zero memory leak ao reiniciar.
   */
  clearInterval(speedInterval);
  speedInterval = setInterval(() => {
    if (state.paused || !state.running) return;
    state.playerSpeed = Math.min(state.playerSpeed + DIFF2.STEP_POR_TEMPO, DIFF2.SPD_MAX);
    SCORPIONS.forEach(sc => {
      sc.vx = Math.min(Math.abs(sc.vx) + 0.05, DIFF2.SCORP_SPD_MAX) * sc.dir;
    });
  }, DIFF2.TEMPO_INTERVALO);

  lastTime = performance.now();
  animFrameId = requestAnimationFrame(gameLoop);
}

function concludeFase(motivo) {
  if (!state.running) return;
  state.running = false;
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
  clearInterval(timerInterval); clearInterval(speedInterval);
  if (window.AudioEngine) {
    window.AudioEngine.sfx(motivo === 'gameover' ? 'gameover' : 'vitoria');
    window.AudioEngine.tocarTrack('menu');
  }
  const stars = calcEstrelas();
  window.Progresso.salvarFase(2, state.score, stars, state.tempoJogado);
  setTimeout(() => { window.location.href = 'resultado.html?fase=2'; }, 2000);
}

function calcEstrelas() {
  // Mapa expandido de 8000 para 15000px e densidade extrema de inimigos
  if (state.score >= 1200) return 3; // Nível Elite: Destruir muitos inimigos e coletar insetos
  if (state.score >= 600) return 2;
  return 1;
}

// Textos flutuantes de pontuação
function showFloatingText(txt, x, y) {
  const el = document.createElement('div');
  el.textContent = txt;
  el.style.cssText = `position:fixed;left:${x}px;top:${y+52}px;
    font-family:'Press Start 2P';font-size:10px;color:#FFD700;
    pointer-events:none;z-index:100;transition:all 0.8s ease`;
  document.body.appendChild(el);
  setTimeout(() => { el.style.transform='translateY(-40px)'; el.style.opacity='0'; }, 50);
  setTimeout(() => el.remove(), 900);
}

function showMessage(txt, color) {
  showFloatingText(txt, CW/2 - 100, CH/2);
}

// HUD
function updateHUD() {
  const m = Math.floor(state.timeLeft / 60);
  const s = String(state.timeLeft % 60).padStart(2, '0');
  
  const scoreEl = document.getElementById('h2-score');
  const timerEl = document.getElementById('h2-timer');
  const vidasEl = document.getElementById('h2-vidas');
  const insetEl = document.getElementById('h2-insetos');
  
  if (scoreEl) scoreEl.textContent = String(state.score).padStart(5, '0');
  if (timerEl) {
    timerEl.textContent = `${m}:${s}`;
    timerEl.style.color = state.timeLeft <= 30 ? '#FF4444' : '#F5E6C8';
  }
  if (vidasEl) {
    vidasEl.textContent = Array(3).fill(0)
      .map((_, i) => i < state.lives ? '❤️' : '🖤').join(' ');
  }
  if (insetEl) insetEl.textContent = String(state.insectsGot).padStart(2, '0');
}

// Mudo
const mudoBtn = document.getElementById('h2-mudo');
if (mudoBtn) {
  mudoBtn.addEventListener('click', () => {
    if (window.AudioEngine) {
      const mudo = window.AudioEngine.toggleMudo();
      mudoBtn.textContent = mudo ? '🔇' : '🔊';
    }
  });
}

const pauseBtn = document.getElementById('h2-pause');
if (pauseBtn) {
  pauseBtn.addEventListener('click', togglePause);
}

// Pausa
function togglePause() {
  state.paused = !state.paused;
  const ov = document.getElementById('overlay-fase2');
  if (!ov) return;
  
  ov.style.display = state.paused ? 'flex' : 'none';
  if (state.paused) {
    ov.innerHTML = `
      <p style="font-family:'Press Start 2P';color:#FFD700;font-size:14px">⏸ PAUSA</p>
      <p style="font-family:Teko;font-size:18px;color:#F5E6C8;text-align:center;">
        Dragão Barbudo · Pogona vitticeps<br>
        Quando ameaçado, infla a barba preta!
      </p>
      <button id="btn-continue-pause" style="font-family:'Press Start 2P';font-size:10px;
        padding:12px 24px;background:#D4A843;border:none;cursor:pointer;margin-bottom:8px;">CONTINUAR</button>
      <button id="btn-mapa-pause" class="btn-mapa-navegacao">🗺️ MAPA</button>`;
        
    document.getElementById('btn-continue-pause').addEventListener('click', togglePause);
    document.getElementById('btn-mapa-pause').addEventListener('click', () => window.location.href='mapa.html');
  }
}

// Entrada via card educativo → tutorial → contagem → jogo
document.addEventListener('DOMContentLoaded', () => {
  if (jogoInicializado) return;
  jogoInicializado = true;

  setupMobileControls(); // Ativa botões mobile
  
  if (window.CardEducativo) {
    window.CardEducativo.mostrarCard(2, () => {
      window.CardEducativo.pararSpeech();
      window.CardEducativo.mostrarTutorial(2, () => {
        redimensionar();
        resizeCanvas();
        iniciarJogo();
      });
    });
  } else {
    redimensionar();
    resizeCanvas();
    iniciarJogo();
  }
});

function redimensionar() {
  const canvas = document.getElementById('canvas-fase2');
  if (!canvas) return;
  const ratio = 800 / 480;
  const ww = window.innerWidth;
  const wh = window.innerHeight - 52;
  let w = ww, h = ww / ratio;
  if (h > wh) { h = wh; w = h * ratio; }
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
}

window.addEventListener('resize', redimensionar);
redimensionar();
// garantir que o buffer interno do canvas seja ajustado inicialmente
resizeCanvas();
