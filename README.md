# 🦎 Museu Vivo – Répteis da Caatinga

**Répteis da Caatinga** é um Progressive Web App (PWA) educativo, focado na conscientização ambiental e na preservação da fauna da Caatinga brasileira. O projeto foi diretamente inspirado pelo acervo de animais resgatados no **Museu Vivo de Puxinanã – PB**.

O jogo é desenvolvido inteiramente em **HTML5, CSS3 e Vanilla JavaScript (Canvas 2D API)**, garantindo altíssimo desempenho, funcionamento offline e compatibilidade entre computadores e dispositivos móveis.

---

## 🏛️ Sobre o Projeto

Este projeto educativo foi desenvolvido para o **Museu Vivo Répteis da Caatinga**, localizado em Puxinanã – PB. 

**Objetivo:** Ensinar crianças e visitantes sobre espécies de répteis através de experiências interativas e gamificadas, estimulando a preservação da fauna nativa da Caatinga e combatendo preconceitos comuns relacionados a esses animais.

---

## 🎮 Fases do Jogo

O jogo é dividido em 3 recintos educativos distintos acessíveis pelo mapa central:

### Fase 1 – Juquinha (Snake Game)
Jogo clássico inspirado em *Snake*.
- **Objetivos:** Alimentação, crescimento e coleta de itens especiais.
- **Espécie:** Píton Albina.
- **Diferencial Técnico:** Renderização modular avançada no Canvas. O corpo do réptil segue um histórico posicional com sobreposição sutil, eliminando frestas visuais e gerando movimento contínuo e realista.

### Fase 2 – Dragão Barbudo (Plataforma 2D)
Jogo clássico de plataforma horizontal de precisão.
- **Objetivos:** Saltar obstáculos, coletar itens e aprender sobre a espécie.
- **Espécie:** Dragão Barbudo (*Pogona vitticeps*).
- **Diferencial Técnico:** Engine física customizada para gerenciar Gravidade Parabólica e detecção de colisão *AABB*. A coleta de insetos ativa a mecânica de pulo duplo, necessária para esquivar de escorpiões inimigos.

### Fase 3 – Jacaré-de-papo-amarelo (Top-down Aquático)
Jogo de navegação aquática livre em 360 graus.
- **Objetivos:** Capturar peixes, evitar barcos poluidores e minas marinhas, sobreviver e pontuar antes do tempo acabar.
- **Espécie:** Jacaré-de-papo-amarelo (*Caiman latirostris*).
- **Diferencial Técnico:** Inteligência artificial de fuga de peixes, marolas concêntricas dinâmicas reativas à velocidade do jacaré, rastro de espuma lateral, sombra de leito com gradiente e transição de velocidades física interpolada suavemente (lerp) com base na pontuação (Score).

---

## 🏆 Sistema Educativo

- **Cartas Educativas:** Exibição de cards explicativos e curiosidades biológicas ao iniciar e pausar cada fase.
- **Síntese de Voz:** Acessibilidade integrada via Web Speech API (`speechSynthesis`) que narra os textos informativos para os visitantes.
- **Certificado de Guardião da Caatinga:** Ao concluir a jornada, o jogador insere seu nome e visualiza um certificado personalizado pronto para impressão física ou download no formato ideal para Stories (9:16).
- **Atividade de Colorir:** O certificado para impressão física inclui automaticamente uma segunda página contendo uma atividade de colorir oficial (`certificado_colorir.png`), reduzindo desperdícios e estendendo a experiência didática para fora das telas.
- **Acessibilidade:** O jogo inclui recursos voltados à inclusão: síntese de voz, navegação simplificada, interface responsiva, funcionamento direto no navegador.

---

## 🛠️ Tecnologias

- **HTML5 & CSS3:** Interfaces semânticas estruturadas com estilizações flexíveis e responsivas.
- **Vanilla JavaScript (ES6+):** Lógicas de colisão, física procedural e renderização.
- **Canvas 2D API:** Mecanismo gráfico otimizado e renderização procedural direta a 60 FPS.
- **Web Audio API:** Motor de áudio procedural exclusivo (`audio.js`) que sintetiza ondas sonoras diretamente em tempo de execução, eliminando arquivos pesados de som (.mp3 ou .wav) e tornando o download instantâneo.
- **PWA (Progressive Web App):** Service Worker (`sw.js`) com cache-first robusto e manifesto de instalação (`manifest.json`) que permitem que o jogo seja executado 100% offline em dispositivos móveis e desktops.

---

## 🚀 Funcionalidades

- **Design Responsivo:** Adaptado para telas de celulares, tablets e desktops em modo paisagem.
- **Modo Story & Progresso:** Persistência automática das fases desbloqueadas e do score acumulado via `localStorage`.
- **Impressão Otimizada:** Layout A4 paisagem configurado via CSS `@media print` com quebras de página controladas para o certificado e atividade de colorir.
- **Salvamento de Conquista:** Geração dinâmica do certificado de super resolução (1440x2560) sob proporção de Stories 9:16 para compartilhamento rápido.

---

## 📸 Demonstração

*(Placeholders para screenshots da publicação no GitHub)*
- 🖥️ **Menu Principal:** Tela inicial com botões táteis dourados.
- <img width="1918" height="908" alt="meun" src="https://github.com/user-attachments/assets/44c5d88b-9a3f-4016-8255-0f554e74812c" />

- 🐍 **Fase 1:** Juquinha movendo-se em grid e coletando itens.
- <img width="1918" height="911" alt="fase" src="https://github.com/user-attachments/assets/a12dde73-400b-41ff-bb3c-530622b3bc15" />

- 🐉 **Fase 2:** Dragão desviando de escorpiões no bioma da Caatinga.
- <img width="1918" height="908" alt="fase2" src="https://github.com/user-attachments/assets/3d4c8daa-4831-446a-89cc-309853bfefeb" />

- 🐊 **Fase 3:** Jacaré nadando no açude cercado de peixes e marolas realistas.
- <img width="1918" height="910" alt="fase3" src="https://github.com/user-attachments/assets/b3fc43a7-17ad-4642-b6e1-72b3dfb4bf6e" />

- 🏆 **Certificado:** Visualização do diploma digital gerado com o nome do Guardião.
<img width="1918" height="913" alt="Cerficado" src="https://github.com/user-attachments/assets/a587095e-4ea0-4bc1-9a72-bd77a6bc23c4" />

---

## 🎮 Como Executar o Projeto Localmente

Por ser um Progressive Web App, os navegadores restringem o Service Worker caso o projeto seja aberto diretamente através do protocolo `file://`. Por isso, é necessário executar um servidor HTTP local.

### 1. Clonar o repositório:
```bash
git clone https://github.com/kaiojnsc/repteis-da-caatinga-games.git
```

### 2. Iniciar um servidor local:
- Se estiver utilizando o **VS Code**, basta iniciar a extensão **Live Server** ("Go Live").
- Se tiver o **Python** instalado no sistema, execute no terminal da pasta raiz:
```bash
python -m http.server 5500
```

### 3. Acessar no navegador:
Abra o endereço:
```text
http://localhost:5500
```

> 💡 **Dica para Desenvolvimento:** Para evitar que o Service Worker sirva arquivos antigos em cache ao realizar alterações de código, mantenha as ferramentas de desenvolvedor (F12) abertas com a opção **"Disable Cache"** habilitada.

---

## 🗂️ Estrutura do Projeto

```text
/
├── assets/                       # Sprites dos répteis e ilustrações em PNG
├── css/                          # Estilizações da interface e HUD responsivo
│   ├── app_snake.css             # Estilos específicos da Fase 1
│   └── style.css                 # Estilos globais e da tela final
├── js/                           # Motores lógicos e de rendering
│   ├── audio.js                  # Sintetizador de áudio procedural (Web Audio)
│   ├── card.js                   # Cartas pedagógicas e narração por voz
│   ├── fase2-visual-enhancements.js # Efeitos visuais e backgrounds da Fase 2
│   ├── fase3-visual-enhancements.js # Animações orgânicas e rendering do Jacaré
│   ├── game-fase2.js             # Engine de física plataforma da Fase 2
│   ├── progresso.js              # Controlador de persistência (localStorage)
│   ├── snake.js                  # Algoritmo de grid e overlap da Fase 1
│   └── topdown.js                # Lógica e movimentação aquática da Fase 3
├── tests/                        # Páginas de testes manuais e responsividade
│   ├── checklist.html            # Verificador diagnóstico de assets e salvamento
│   └── responsividade.html       # Diagnóstico de escala e viewport
├── index.html                    # Entrada do jogo / Menu principal
├── mapa.html                     # HUB de seleção dos recintos
├── fase1.html                    # Instância do recinto da Cobra
├── fase2.html                    # Instância do recinto do Dragão
├── fase3.html                    # Instância do recinto do Jacaré
├── resultado.html                # Intervenção de pontos entre fases
├── final.html                    # Tela de finalização e certificado
├── manifest.json                 # Manifesto PWA de instalação mobile
├── sw.js                         # Service Worker para carregamento offline
├── LICENSE                       # Licença de código aberto do projeto
├── .gitignore                    # Arquivo de exclusões do Git
```

---

## 👥 Créditos

- **Institucional:** Museu Vivo Répteis da Caatinga (Puxinanã – Paraíba – Brasil)
- **Desenvolvimento & Programação:** Kaio Pereira
- **Curadoria e Conteúdo Educativo:** Silvaney Medeiros

---

## 🌵 Considerações Finais

O Museu Vivo – Répteis da Caatinga demonstra como jogos digitais podem ser utilizados como ferramentas de educação ambiental, aproximando conhecimento científico, tecnologia e cultura regional em uma experiência acessível e significativa.

Se este projeto contribuiu de alguma forma com seus estudos ou pesquisas, fique à vontade para utilizá-lo como referência, sempre respeitando os créditos e a licença do projeto.

---

## 📄 Licença

Este projeto está sob a Licença MIT. Desenvolvido para fins estritamente educativos, científicos e de preservação da fauna.
