/**
 * js/fase3-visual-enhancements.js
 * Remasterização Visual Elegante - Fase 3
 * 
 * Polimento artístico: Coerência visual, profundidade natural, efeitos sutis.
 * Sem elementos decorativos excessivos. Apenas o que torna genuinamente mais bonito.
 * 
 * Inspirações: Rayman Legends, DKC Tropical Freeze, Mario Wonder
 */

;(function() {
  'use strict';

  /* ══════════════════════════════════════════════════════════════════
     PALETA OCEÂNICA - NATURAL E COERENTE
     ═══════════════════════════════════════════════════════════════════ */
  const PALETTE = {
    // Água - Gradientes naturais
    waterSurface:   '#1A4A70',
    waterMid:       '#0F3A50',
    waterDeep:      '#0A2835',
    
    // Fundo marinho - Natureza
    sandLight:      '#4A3A20',
    sandDark:       '#2A1A10',
    rockMed:        '#3A3A38',
    rockDark:       '#1A1A18',
    
    // Vegetação - Integrada
    weedGreen:      '#1A4A2A',
    weedDark:       '#0D2A15',
    
    // Luz natural
    sunRay:         '#FFD080',
    
    // Personagens - Coerência
    fishStd:        '#2A7FFF',
    fishFast:       '#FFD700',
    fishSkittish:   '#00CCDD',
  };

  /* ══════════════════════════════════════════════════════════════════
     RENDERIZAÇÃO PREMIUM DO JACARÉ - Sprite Original, Máxima Qualidade
     ═══════════════════════════════════════════════════════════════════ */
  
  const ORIENT_OFFSET = 0;
  
  let cachedDpr = 0;
  let cachedImgWidth = 0;
  let cachedImgHeight = 0;
  let offscreenCanvas = null;
  
  let ultimoAngulo = 0;
  let inclinacaoAtual = 0;

  function desenharJacareProfissional(ctx, croc) {
    const escala = 1.8;
    const IW = 80 * escala;
    const IH = 52 * escala;
    const dpr = window.devicePixelRatio || 1;

    // Inicializar / Atualizar o cache off-screen se a imagem estiver carregada
    if (jacaraImg && jacaraImg.complete && jacaraImg.naturalWidth > 0) {
      if (!offscreenCanvas || cachedDpr !== dpr || cachedImgWidth !== jacaraImg.naturalWidth) {
        cachedDpr = dpr;
        cachedImgWidth = jacaraImg.naturalWidth;
        cachedImgHeight = jacaraImg.naturalHeight;
        
        offscreenCanvas = document.createElement('canvas');
        const targetW = Math.ceil(IW * dpr);
        const targetH = Math.ceil(IH * dpr);
        offscreenCanvas.width = targetW;
        offscreenCanvas.height = targetH;
        
        const offCtx = offscreenCanvas.getContext('2d');
        offCtx.imageSmoothingEnabled = true;
        offCtx.imageSmoothingQuality = 'high';
        offCtx.drawImage(jacaraImg, 0, 0, targetW, targetH);
      }
    }

    // Lógica de velocidade e movimento (estritamente para efeitos visuais)
    const speed = Math.sqrt(croc.vx * croc.vx + croc.vy * croc.vy) || 0;
    const isMoving = speed > 10;

    // 1. Oscilação vertical suave (Bobbing) - mais lenta quando parado, levemente mais rápida em movimento
    const bobFreq = isMoving ? 0.07 : 0.04;
    const bobAmp = isMoving ? 1.5 : 1.0;
    const bob = Math.sin(frame * bobFreq) * bobAmp;

    // 2. Ondulação da cauda (Sway) - ativa apenas ao nadar
    const sway = isMoving ? Math.sin(frame * 0.08) * 0.025 : 0;

    // 3. Inclinação lateral nas curvas (Turn Lean) - limitada a +-0.07 rad (~4 graus)
    let diff = croc.angle - ultimoAngulo;
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;

    if (isMoving) {
      // suaviza o acompanhamento do ângulo da curva
      inclinacaoAtual += (diff * 1.8 - inclinacaoAtual) * 0.12;
    } else {
      inclinacaoAtual += (0 - inclinacaoAtual) * 0.15;
    }
    const maxLean = 0.07;
    inclinacaoAtual = Math.max(-maxLean, Math.min(maxLean, inclinacaoAtual));
    ultimoAngulo = croc.angle;

    const finalAngle = croc.angle + ORIENT_OFFSET + sway + inclinacaoAtual;

    /* ─ A. SOMBRA DINÂMICA SUAVE ─ */
    // Projetada no leito do açude com gradiente radial
    ctx.save();
    ctx.translate(croc.x + 8, croc.y + 12);
    ctx.rotate(finalAngle);
    ctx.scale(1, IH / IW);

    const shadowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, IW * 0.6);
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.4)');
    shadowGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.2)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, IW * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* ─ B. INTEGRAÇÃO AMBIENTAL: MAROLAS CONCÊNTRICAS (RIPPLES) ─ */
    // Geradas apenas se a velocidade for perceptível (nado ativo)
    if (isMoving) {
      ctx.save();
      ctx.translate(croc.x, croc.y);
      ctx.rotate(finalAngle);

      const rippleAlpha = 0.22;
      for (let i = 0; i < 3; i++) {
        const cycle = (frame * 0.5 + i * 20) % 60;
        const radiusX = 20 + cycle * 1.6;
        const radiusY = radiusX * 0.45;
        const alpha = (1 - (cycle / 60)) * rippleAlpha;

        if (alpha > 0) {
          ctx.strokeStyle = `rgba(160, 220, 255, ${alpha})`;
          ctx.lineWidth = 1 + (1 - (cycle / 60)) * 1.5;
          ctx.beginPath();
          // Onda gerada ligeiramente atrás do centro do jacaré (-30px)
          ctx.ellipse(-30, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    /* ─ C. RASTROS DE ESPUMA LATERAL (WAKE) ─ */
    if (isMoving) {
      ctx.save();
      ctx.translate(croc.x, croc.y);
      ctx.rotate(finalAngle);

      ctx.strokeStyle = `rgba(255, 255, 255, ${0.12 + Math.random() * 0.05})`;
      ctx.lineWidth = 1.2;

      // Estria de marola lateral esquerda
      ctx.beginPath();
      ctx.moveTo(30, -10);
      ctx.quadraticCurveTo(0, -20 + Math.sin(frame * 0.1) * 2, -50, -26);
      ctx.stroke();

      // Estria de marola lateral direita
      ctx.beginPath();
      ctx.moveTo(30, 10);
      ctx.quadraticCurveTo(0, 20 - Math.sin(frame * 0.1) * 2, -50, 26);
      ctx.stroke();

      ctx.restore();
    }

    /* ─ D. REFLEXO DISCRETO NA ÁGUA (SEM FILTROS PESADOS) ─ */
    ctx.save();
    // Reflexo oscila levemente na horizontal acompanhando o bobbing vertical
    ctx.translate(croc.x, croc.y + 6 + Math.sin(frame * 0.04) * 1.2 + bob);
    ctx.rotate(finalAngle);
    ctx.scale(1, -0.25); // Invertido e achatado verticalmente
    ctx.globalAlpha = 0.12; // Opacidade estritamente limitada a 12% (abaixo do teto de 15%)

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (offscreenCanvas && offscreenCanvas.width > 0) {
      ctx.drawImage(offscreenCanvas, -IW / 2, -IH / 2, IW, IH);
    } else if (jacaraImg && jacaraImg.complete && jacaraImg.naturalWidth > 0) {
      ctx.drawImage(jacaraImg, -IW / 2, -IH / 2, IW, IH);
    }
    ctx.restore();

    /* ─ E. RENDERIZAÇÃO DO CORPO DO JACARÉ ─ */
    ctx.save();
    ctx.translate(croc.x, croc.y + bob); // Aplica oscilação vertical
    ctx.rotate(finalAngle);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (offscreenCanvas && offscreenCanvas.width > 0) {
      ctx.drawImage(offscreenCanvas, -IW / 2, -IH / 2, IW, IH);
    } else if (jacaraImg && jacaraImg.complete && jacaraImg.naturalWidth > 0) {
      ctx.drawImage(jacaraImg, -IW / 2, -IH / 2, IW, IH);
    } else {
      // Fallback
      ctx.fillStyle = 'rgba(45, 92, 15, 0.8)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(14, -9);
      ctx.lineTo(14, 9);
      ctx.closePath();
      ctx.fill();
    }

    // 1. Efeito de Iluminação Subaquática (Gradiente)
    const lightGrad = ctx.createLinearGradient(0, -IH / 2, 0, IH / 2);
    lightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
    lightGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
    ctx.fillStyle = lightGrad;
    ctx.fillRect(-IW / 2, -IH / 2, IW, IH);

    // 2. Caustics Subaquáticos Ultra Sutis (Opcional - Opacidade 3%)
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let j = 0; j < 2; j++) {
      const cx = ((frame * 0.35 + j * 60) % 180) - 90;
      ctx.beginPath();
      ctx.moveTo(cx - 15, -IH / 2);
      ctx.lineTo(cx + 5, -IH / 2);
      ctx.lineTo(cx + 20, IH / 2);
      ctx.lineTo(cx, IH / 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3. Efeito de Piscada Redesenhado (Stunned - limitado à silhueta do jacaré)
    if (croc.stunned && Math.floor(Date.now() / 150) % 2 === 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255, 68, 68, 0.55)'; // Flash vermelho sobre o jacaré
      ctx.fillRect(-IW / 2, -IH / 2, IW, IH);
      ctx.restore();
    }

    // 4. Contorno Suave para Pop Visual
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, IW / 2 - 2, IH / 2 - 2, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore(); // Restaura o contexto do corpo do jacaré
  }
  const bolhas = [];

  function criarBolha(x, y) {
    if (Math.random() < 0.4) {
      bolhas.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y,
        vy: -0.3 - Math.random() * 0.2,
        size: 1.5 + Math.random() * 1.5,
        alpha: 0.5,
        age: 0,
        maxAge: 80 + Math.random() * 40,
      });
    }
  }

  function atualizarBolhas(dt) {
    for (let i = bolhas.length - 1; i >= 0; i--) {
      const b = bolhas[i];
      b.age += dt;
      b.y += b.vy;
      b.alpha = 0.5 * (1 - b.age / b.maxAge);
      
      if (b.age >= b.maxAge) {
        bolhas.splice(i, 1);
      }
    }
  }

  function renderizarBolhas(ctx) {
    bolhas.forEach(b => {
      ctx.save();
      ctx.globalAlpha = b.alpha;
      
      // Borda da bolha (reflexo suave)
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
      ctx.stroke();
      
      // Preenchimento translúcido
      ctx.fillStyle = 'rgba(100,200,255,0.1)';
      ctx.fill();
      
      ctx.restore();
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     RAIOS DE LUZ - Suave e natural
     ═══════════════════════════════════════════════════════════════════ */
  function desenharRaiosSutis(ctx, frame, width, height) {
    ctx.save();
    ctx.globalAlpha = 0.04;

    // Apenas 2-3 raios sutis, não muitos
    for (let i = 0; i < 3; i++) {
      const offset = (frame * 0.2 + i * 200) % width;
      
      ctx.fillStyle = PALETTE.sunRay;
      ctx.beginPath();
      ctx.moveTo(offset - 40, -50);
      ctx.lineTo(offset + 40, height + 100);
      ctx.lineTo(offset + 80, height + 100);
      ctx.lineTo(offset + 20, -50);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  /* ══════════════════════════════════════════════════════════════════
     FUNDO MARINHO - Natural, sem repetição
     ═══════════════════════════════════════════════════════════════════ */
  function desenharFundoMarinho(ctx, frame, width, height) {
    ctx.save();

    // Variação de areia e rochas no fundo
    for (let i = 0; i < 12; i++) {
      const x = (i * 250 - (frame * 0.01) % 3000) % (width + 200);
      const y = height * 0.75 + Math.sin(i * 0.7 + frame * 0.005) * 15;
      const size = 30 + Math.sin(i * 1.3) * 20;

      // Sombra discreta
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.ellipse(x, y + 8, size + 5, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rocha/Areia (alternado)
      if (i % 3 === 0) {
        const rockGrad = ctx.createLinearGradient(x - size, y - size, x + size, y + size);
        rockGrad.addColorStop(0, PALETTE.rockMed);
        rockGrad.addColorStop(1, PALETTE.rockDark);
        ctx.fillStyle = rockGrad;
      } else {
        ctx.fillStyle = PALETTE.sandLight;
      }

      ctx.beginPath();
      ctx.ellipse(x, y, size, size * 0.6, (i * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Alga baixa ocasional
    for (let i = 0; i < 6; i++) {
      const x = (i * 400 + frame * 0.02) % (width + 200);
      const baseY = height * 0.78;

      ctx.fillStyle = PALETTE.weedGreen;
      ctx.globalAlpha = 0.6;
      
      // Forma de alga simples
      ctx.beginPath();
      ctx.ellipse(x, baseY, 8, 30, Math.sin(frame * 0.03 + i) * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /* ══════════════════════════════════════════════════════════════════
     SOBRESCRITA: desenhar() - VERSÃO ELEGANTE
     ═══════════════════════════════════════════════════════════════════ */
  
  const desenharOriginal = window.desenhar;

  window.desenhar = function() {
    ctx.save();
    ctx.translate(-G.camX, -G.camY);

    /* ═══ FUNDO - GRADIENTE SUTIL ═══ */
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 1440);
    bgGrad.addColorStop(0, PALETTE.waterSurface);
    bgGrad.addColorStop(0.5, PALETTE.waterMid);
    bgGrad.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-G.camX, -G.camY, 2400, 1440);

    /* ═══ RAIOS DE LUZ ═══ */
    desenharRaiosSutis(ctx, frame, 2400, 1440);

    /* ═══ FUNDO MARINHO ═══ */
    desenharFundoMarinho(ctx, frame, 2400, 1440);

    /* ═══ TILES APRIMORADOS ═══ */
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tx = c * TILE, ty = r * TILE, t = TILEMAP[r][c];
        
        if (t === 0) {
          /* ÁGUA */
          const wv = Math.sin(frame * 0.04 + c * 0.5 + r * 0.3) * 6;
          
          // Gradiente suave
          const gr = ctx.createLinearGradient(tx, ty, tx + TILE, ty + TILE);
          gr.addColorStop(0, PALETTE.waterMid);
          gr.addColorStop(1, PALETTE.waterSurface);
          ctx.fillStyle = gr;
          ctx.fillRect(tx, ty, TILE, TILE);
          
          // Ondulação suave e natural
          ctx.strokeStyle = `rgba(200,220,255,${0.12 + Math.abs(Math.sin(frame * 0.03 + c)) * 0.08})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx + 8 + wv, ty + TILE / 3);
          ctx.quadraticCurveTo(tx + TILE / 2, ty + TILE / 3 - 3, tx + TILE - 8 + wv, ty + TILE / 3);
          ctx.stroke();
          
          ctx.beginPath();
          ctx.moveTo(tx + 12 - wv, ty + TILE * 2 / 3);
          ctx.quadraticCurveTo(tx + TILE / 2, ty + TILE * 2 / 3 + 3, tx + TILE - 12 - wv, ty + TILE * 2 / 3);
          ctx.stroke();

        } else if (t === 1) {
          /* MARGEM - Estilo coerente */
          const margemGrad = ctx.createLinearGradient(tx, ty, tx, ty + TILE);
          margemGrad.addColorStop(0, PALETTE.weedGreen);
          margemGrad.addColorStop(0.5, PALETTE.weedDark);
          margemGrad.addColorStop(1, PALETTE.sandDark);
          ctx.fillStyle = margemGrad;
          ctx.fillRect(tx, ty, TILE, TILE);
          
          // Gramas animadas naturais
          ctx.fillStyle = 'rgba(50,150,80,0.7)';
          for (let g = 0; g < 4; g++) {
            const gx = tx + 10 + g * 16, gy = ty + TILE - 14;
            const wiggle = Math.sin(frame * 0.08 + g * 1.5) * 1.5;
            ctx.beginPath();
            ctx.moveTo(gx + wiggle, gy);
            ctx.lineTo(gx + wiggle - 2, gy - 10);
            ctx.lineTo(gx + wiggle + 2, gy - 8);
            ctx.fill();
          }

        } else if (t === 2) {
          /* PONTE */
          const ponteGrad = ctx.createLinearGradient(tx, ty, tx, ty + TILE);
          ponteGrad.addColorStop(0, '#7B5A28');
          ponteGrad.addColorStop(1, '#4A2A08');
          ctx.fillStyle = ponteGrad;
          ctx.fillRect(tx, ty, TILE, TILE);
          
          // Tábuas
          for (let tb = 0; tb < 4; tb++) {
            ctx.fillStyle = '#6B4A18';
            ctx.fillRect(tx + 2, ty + 2 + tb * 15, TILE - 4, 11);
            ctx.fillStyle = '#3A1A08';
            ctx.fillRect(tx + 2, ty + 13 + tb * 15, TILE - 4, 2);
          }
          
          // Postes
          ctx.fillStyle = '#5A4A28';
          ctx.fillRect(tx + 4, ty, 8, TILE);
          ctx.fillRect(tx + TILE - 12, ty, 8, TILE);
        }
      }
    }

    /* ═══ LIXO ═══ */
    G.trash.forEach(function(t) {
      if (!t.alive) return;
      
      const fl = Math.sin(frame * 0.07) * 3;
      
      // Sombra
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(t.x - 11, t.y - 14 + fl + 8, 22, 3);
      
      // Cesto com tons azul-turquesa coerente
      const cestaGrad = ctx.createLinearGradient(t.x - 11, t.y - 14 + fl, t.x + 11, t.y + 14 + fl);
      cestaGrad.addColorStop(0, '#00CCDD');
      cestaGrad.addColorStop(1, '#0099AA');
      ctx.fillStyle = cestaGrad;
      ctx.fillRect(t.x - 11, t.y - 14 + fl, 22, 28);
      
      // Brilho discreto
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(t.x - 9, t.y - 12 + fl, 5, 5);
      
      ctx.font = '16px serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#00FFFF';
      ctx.fillText('🗑️', t.x, t.y + fl + 4);
    });

    /* ═══ MINAS ═══ */
    G.minas.forEach(function(mina) {
      if (!mina.ativa) return;
      
      const pulse = 0.6 + Math.sin(mina.pulseTick) * 0.4;
      
      // Aura de perigo
      ctx.fillStyle = `rgba(200,50,0,${pulse * 0.08})`;
      ctx.beginPath();
      ctx.arc(mina.x, mina.y, mina.raioDetect, 0, Math.PI * 2);
      ctx.fill();
      
      // Sombra
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(mina.x, mina.y + 6, mina.raio + 3, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Corpo da mina
      const minaGrad = ctx.createRadialGradient(mina.x - 2, mina.y - 2, 1, mina.x, mina.y, mina.raio);
      minaGrad.addColorStop(0, '#444');
      minaGrad.addColorStop(1, '#111');
      ctx.fillStyle = minaGrad;
      ctx.beginPath();
      ctx.arc(mina.x, mina.y, mina.raio, 0, Math.PI * 2);
      ctx.fill();
      
      // Contorno
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      // Espinhos
      ctx.strokeStyle = `rgba(200,80,0,${0.3 + pulse * 0.3})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(mina.x + Math.cos(ang) * mina.raio, mina.y + Math.sin(ang) * mina.raio);
        ctx.lineTo(mina.x + Math.cos(ang) * (mina.raio + 10), mina.y + Math.sin(ang) * (mina.raio + 10));
        ctx.stroke();
      }
      
      // Centro perigoso
      ctx.fillStyle = `rgba(255,40,0,${pulse * 0.8})`;
      ctx.beginPath();
      ctx.arc(mina.x, mina.y, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    /* ═══ PEIXES - Coerência visual ═══ */
    G.fish.forEach(function(f) {
      if (!f.alive) return;
      
      ctx.save();
      ctx.translate(f.x, f.y);
      if (f.vx < 0) ctx.scale(-1, 1);
      
      // Sombra suave
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.ellipse(0, 5, 14, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Cores coerentes
      let colorBody = PALETTE.fishStd;
      let colorTail = '#1060CC';
      
      if (f.tipo === 'veloz') {
        colorBody = PALETTE.fishFast;
        colorTail = '#CC9900';
      } else if (f.tipo === 'arisco') {
        colorBody = PALETTE.fishSkittish;
        colorTail = '#0088AA';
      }
      
      // Corpo com gradiente sutil
      const bodyGrad = ctx.createLinearGradient(-10, 0, 10, 0);
      bodyGrad.addColorStop(0, colorBody);
      bodyGrad.addColorStop(1, colorBody);
      
      ctx.fillStyle = f.fugindo ? '#FF5555' : bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Reflexo discreto
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.ellipse(-2, -2, 4, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      
      // Olho
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(9, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(9.5, -2.5, 0.8, 0, Math.PI * 2);
      ctx.fill();
      
      // Cauda animada suave
      const tailWave = Math.sin(frame * 0.1 + f.x * 0.01) * 2;
      ctx.fillStyle = f.fugindo ? '#AA2222' : colorTail;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.quadraticCurveTo(-16 + tailWave, -6, -20, -7);
      ctx.lineTo(-20, 7);
      ctx.quadraticCurveTo(-16 + tailWave, 6, -12, 0);
      ctx.closePath();
      ctx.fill();
      
      ctx.restore();
    });

    /* ═══ EXPLOSÕES ═══ */
    G.explosoes.forEach(function(exp) {
      const prog = exp.t / exp.maxT;
      const r = prog * 80;
      const sx = exp.x, sy = exp.y;
      
      // Onda suave
      ctx.strokeStyle = `rgba(200,100,0,${(1 - prog) * 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 15, 0, Math.PI * 2);
      ctx.stroke();
      
      // Núcleo
      ctx.fillStyle = `rgba(255,${Math.floor(100 * (1 - prog))},0,${1 - prog})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    });

    /* ═══ BARCOS ═══ */
    G.boats.forEach(function(b) {
      const dir = b.vx > 0 ? 1 : -1;
      ctx.save();
      if (dir < 0) {
        ctx.scale(-1, 1);
        ctx.translate(-b.x * 2 - b.w, 0);
      }
      
      // Sombra
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, b.y + b.h + 4, b.w / 2 + 3, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Casco
      const cascoGrad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      cascoGrad.addColorStop(0, '#9B5A2D');
      cascoGrad.addColorStop(1, '#6B3A13');
      ctx.fillStyle = cascoGrad;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 6);
      ctx.fill();
      
      // Detalhe
      ctx.fillStyle = '#B07A3D';
      ctx.fillRect(b.x + 8, b.y + 4, b.w - 16, b.h / 2 - 5);
      
      // Motor
      ctx.fillStyle = '#333';
      ctx.fillRect(b.x + b.w - 14, b.y + b.h - 8, 12, 10);
      
      ctx.restore();
    });

    /* ═══ JACARÉ ═══ */
    desenharJacareProfissional(ctx, G.player);
    ctx.restore(); /* fim câmera */

    /* ═══ HUD ═══ */
    const bw = 200, bh = 6, bx = W / 2 - bw / 2, by = H - 14;
    
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    
    const progress = Math.min(1, G.fishGot / START_FISH);
    const progressGrad = ctx.createLinearGradient(bx, by, bx + bw * progress, by + bh);
    progressGrad.addColorStop(0, '#2080FF');
    progressGrad.addColorStop(1, '#1060CC');
    
    ctx.fillStyle = progressGrad;
    ctx.fillRect(bx, by, bw * progress, bh);
    
    ctx.strokeStyle = 'rgba(72,170,255,0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);

    /* Mensagem */
    if (G.msgTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, G.msgTimer);
      ctx.fillStyle = '#FF8888';
      ctx.font = 'bold 15px "Press Start 2P"';
      ctx.textAlign = 'center';
      ctx.fillText(G.msgText, W / 2, 55);
      ctx.restore();
    }

    /* Bolhas discretas */
    renderizarBolhas(ctx);
  };

  /* ══════════════════════════════════════════════════════════════════
     ATUALIZAÇÃO - BOLHAS DISCRETAS
     ═══════════════════════════════════════════════════════════════════ */

  const atualizar_original = window.atualizar;

  window.atualizar = function(dt) {
    atualizar_original.call(this, dt);
    
    // Atualizar bolhas
    atualizarBolhas(dt);

    // Gerar bolhas sutis e ocasionais
    if (frame % 12 === 0) {
      G.fish.forEach(f => {
        if (f.alive && Math.random() < 0.3) {
          criarBolha(f.x, f.y - 8);
        }
      });
    }
  };

})();
