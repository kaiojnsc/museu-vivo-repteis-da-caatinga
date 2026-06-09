/**
 * js/fase2-visual-enhancements.js
 * 
 * Enhancements Visuais para Fase 2 - Remasterização Visual Premium
 * 
 * Este arquivo SOBRESCREVE as funções de desenho do game-fase2.js
 * mantendo 100% da lógica, física e gameplay intactos.
 * 
 * Carregado APÓS game-fase2.js para fazer o override das funções
 */

(function() {
  'use strict';

  // ═══════════════════════════════════════════════════════════════
  // PALETA DE CORES MODERNA
  // ═══════════════════════════════════════════════════════════════
  
  const PALETTE = {
    // Céu
    skyDark:        '#0B0700',
    skyMid:         '#1A0F06',
    skyHorizon:     '#3D2B12',
    
    // Terra
    soil:           '#8B5A18',
    soilLight:      '#A67A28',
    soilDark:       '#5C3A0F',
    stone:          '#6B5A4F',
    stoneBright:    '#9A8A7F',
    stoneShadow:    '#4A3A2F',
    
    // Vegetação
    caatingaGreen:  '#2D5C0F',
    caatingaAccent: '#4A8B20',
    moss:           '#8ecf4e',
    mossAcc:        '#4a7a21',
    
    // Destaques
    gold:           '#FFD700',
    goldDark:       '#D4A843',
    cactusGreen:    '#3A6B20',
    
    // Sombras e efeitos
    shadowLight:    'rgba(0,0,0,0.2)',
    shadowMedium:   'rgba(0,0,0,0.35)',
  };

  // ═══════════════════════════════════════════════════════════════
  // SOBRESCREVER: drawBackground
  // ═══════════════════════════════════════════════════════════════
  
  window.drawBackground = function(ctx, camX) {
    // Céu com gradiente rico
    const grad = ctx.createLinearGradient(0, 0, 0, 428);
    grad.addColorStop(0, '#2b1055');      // Roxo/azul escuro
    grad.addColorStop(0.4, '#3d2220');    // Marrom
    grad.addColorStop(0.7, '#5d3a20');    // Marrom mais claro
    grad.addColorStop(1, '#e27b58');      // Laranja horizonte
    
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 800, 428);
    
    // Sol/Glare ao fundo
    const solGrad = ctx.createRadialGradient(400 + (camX * 0.02) % 200, 250, 20, 400 + (camX * 0.02) % 200, 250, 240);
    solGrad.addColorStop(0, 'rgba(255, 200, 80, 0.6)');
    solGrad.addColorStop(0.3, 'rgba(255, 180, 60, 0.25)');
    solGrad.addColorStop(1, 'rgba(255, 150, 40, 0)');
    
    ctx.fillStyle = solGrad;
    ctx.fillRect(0, 0, 800, 428);
    
    // Montanhas parallaxadas - Camada 1 (mais distante)
    const parallax1 = camX * 0.15;
    ctx.fillStyle = 'rgba(60, 35, 15, 0.4)';
    const mts1 = [
      { x: 100 - (parallax1 % 800), y: 280, w: 140, h: 130 },
      { x: 300 - (parallax1 % 800), y: 290, w: 160, h: 120 },
      { x: 500 - (parallax1 % 800), y: 270, w: 150, h: 140 },
      { x: 700 - (parallax1 % 800), y: 300, w: 130, h: 110 },
    ];
    
    mts1.forEach(m => {
      ctx.beginPath();
      ctx.moveTo(m.x, m.y + m.h);
      ctx.lineTo(m.x + m.w * 0.5, m.y);
      ctx.lineTo(m.x + m.w, m.y + m.h);
      ctx.closePath();
      ctx.fill();
    });
    
    // Cactos no fundo - Camada 2 (parallax 0.4)
    const cactiX = camX * 0.4;
    const cactiPositions = [120, 300, 480, 680];
    
    cactiPositions.forEach(cx => {
      const sx = cx - (cactiX % 800);
      if (sx < -40 || sx > 840) return;
      
      // Tronco
      const trunkGrad = ctx.createLinearGradient(sx - 8, 300, sx + 8, 350);
      trunkGrad.addColorStop(0, '#5FA030');
      trunkGrad.addColorStop(1, '#1F3D08');
      ctx.fillStyle = trunkGrad;
      ctx.fillRect(sx - 7, 300, 14, 50);
      
      // Espinhos
      ctx.strokeStyle = '#6BAB30';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 50; i += 12) {
        ctx.beginPath();
        ctx.moveTo(sx - 7, 300 + i);
        ctx.lineTo(sx - 13, 300 + i + 2);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(sx + 7, 300 + i);
        ctx.lineTo(sx + 13, 300 + i + 2);
        ctx.stroke();
      }
      
      // Topo
      ctx.fillStyle = PALETTE.caatingaAccent;
      ctx.beginPath();
      ctx.ellipse(sx, 296, 8, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  // ═══════════════════════════════════════════════════════════════
  // SOBRESCREVER: drawPlayer
  // ═══════════════════════════════════════════════════════════════
  
  window.drawPlayer = function(ctx) {
    if (typeof player === 'undefined') return;
    
    const drawW = 68;
    const drawH = 56;
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    
    // Sombra dinâmica
    let distToGround = 0;
    const hasGround = PLATFORMS.some(p => {
      if (cx >= p.x && cx <= p.x + p.w && cy <= p.y) {
        distToGround = p.y - cy;
        return true;
      }
      return false;
    });
    
    if (hasGround && distToGround < 120) {
      const shadowAlpha = Math.max(0, 1 - distToGround / 120);
      ctx.fillStyle = `rgba(0,0,0,${shadowAlpha * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy + distToGround, 14 + distToGround * 0.1, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    
    ctx.save();
    ctx.translate(cx, cy);
    
    // Piscada invencibilidade
    if (player.invincible && Math.floor(Date.now() / 120) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }
    
    // Rotação baseada em velocidade
    const tiltAngle = (player.vx / (typeof DIFF2 !== 'undefined' ? DIFF2.SPD_MAX : 7)) * 0.12;
    ctx.rotate(tiltAngle);
    
    // Squash & Stretch
    let scaleX = 1, scaleY = 1, offY = 0;
    
    if (!player.onGround) {
      scaleY = 1.04 + Math.min(Math.abs(player.vy) / 50, 0.15);
      scaleX = 0.96 - Math.min(Math.abs(player.vy) / 50, 0.08);
    } else {
      if (Math.abs(player.vx) > 0.5) {
        offY = Math.abs(Math.sin(Date.now() / 90)) * 1.5;
      }
      if (Math.abs(player.vx) < 0.8) {
        scaleY = 0.98;
        scaleX = 1.02;
      }
      if (player.crouching) {
        scaleY = 0.7;
        scaleX = 1.1;
        offY = drawH * 0.15;
      }
    }
    
    ctx.scale(scaleX, scaleY);
    ctx.translate(0, offY);
    if (!player.facingRight) ctx.scale(-1, 1);
    
    // Desenhar sprite
    if (typeof dragonImg !== 'undefined' && dragonImg && dragonImg.complete && dragonImg.naturalWidth > 0) {
      ctx.drawImage(dragonImg, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      // Fallback estiloso
      ctx.fillStyle = PALETTE.goldDark;
      ctx.beginPath();
      ctx.roundRect(-drawW / 2, -drawH / 2, drawW, drawH, 6);
      ctx.fill();
    }
    
    ctx.restore();
  };

  // ═══════════════════════════════════════════════════════════════
  // SOBRESCREVER: drawScorpion
  // ═══════════════════════════════════════════════════════════════
  
  window.drawScorpion = function(ctx, sc) {
    const time = Date.now();
    const legSwing = Math.sin(time / 100 + sc.x) * 3;
    const bobY = Math.abs(legSwing) * 0.4;
    
    ctx.save();
    ctx.translate(sc.x + sc.w / 2, sc.y + sc.h / 2 + bobY);
    if (sc.dir === -1) ctx.scale(-1, 1);
    
    // Sombra
    ctx.fillStyle = PALETTE.shadowMedium;
    ctx.beginPath();
    ctx.ellipse(0, 10 - bobY, sc.w * 0.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Pernas
    ctx.strokeStyle = '#5a3b00';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    
    for (let i = 0; i < 3; i++) {
      const legX = -6 + i * 6;
      ctx.beginPath();
      ctx.moveTo(legX, 1);
      ctx.lineTo(legX + (i === 1 ? 0 : (i === 0 ? -5 : 5)), 1 + (i === 1 ? legSwing : -legSwing));
      ctx.lineTo(legX + (i === 0 ? -7 : (i === 1 ? -2 : 7)), 7);
      ctx.stroke();
    }
    
    // Corpo
    const bodyGrad = ctx.createLinearGradient(0, -5, 0, 5);
    bodyGrad.addColorStop(0, '#c9910c');
    bodyGrad.addColorStop(1, '#8f6400');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Garras
    const clawA = Math.sin(time / 150) * 0.2;
    ctx.save();
    ctx.translate(7, -1);
    ctx.rotate(clawA);
    ctx.fillStyle = '#a67200';
    ctx.beginPath();
    ctx.ellipse(3, 1.5, 5, 2.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    
    // Cauda
    ctx.strokeStyle = '#a67200';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    const tailWave = Math.sin(time / 200) * 1.5;
    ctx.moveTo(-7, 0);
    ctx.quadraticCurveTo(-16, -3, -12, -12 + tailWave);
    ctx.stroke();
    
    // Ferrão
    ctx.fillStyle = '#FF3300';
    ctx.beginPath();
    ctx.moveTo(-12, -11 + tailWave);
    ctx.lineTo(-8, -18 + tailWave);
    ctx.lineTo(-11, -9 + tailWave);
    ctx.closePath();
    ctx.fill();
    
    // Olhos
    ctx.fillStyle = '#FF1100';
    ctx.beginPath();
    ctx.arc(-3, -1, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(3, -1, 2, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
  };

  // ═══════════════════════════════════════════════════════════════
  // SOBRESCREVER: drawSpider (se existir)
  // ═══════════════════════════════════════════════════════════════
  
  window.drawSpider = function(ctx, sp) {
    const time = Date.now();
    const legWave = Math.sin(time / 120 + sp.x) * 2;
    
    ctx.save();
    ctx.translate(sp.x + sp.w / 2, sp.y + sp.h / 2);
    if (sp.dir === -1) ctx.scale(-1, 1);
    
    // Sombra
    ctx.fillStyle = PALETTE.shadowMedium;
    ctx.beginPath();
    ctx.ellipse(0, 8, sp.w * 0.45, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Corpo
    ctx.fillStyle = '#4a3a1a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Pernas (8 patas)
    ctx.strokeStyle = '#3a2a0a';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * i) / 4;
      const legLen = 9;
      const wave = Math.sin(time / 100 + i) * legWave;
      
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(
        Math.cos(angle) * (legLen + wave),
        Math.sin(angle) * (legLen + wave)
      );
      ctx.stroke();
    }
    
    ctx.restore();
  };

  console.log('[Fase 2] Visual Enhancements carregado com sucesso!');
})();
