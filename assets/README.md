# Assets do Cripta

Todas as imagens do jogo. O carregador é `src/assets.js`; o HTML e o CSS também usam algumas imagens de `ui/` e `enemies/`.
Pastas marcadas como **reserva** não são carregadas hoje e ficam disponíveis para funcionalidades futuras.

| Pasta | Conteúdo | Uso |
|---|---|---|
| `tiny-swords/` | Tiny Swords (versão atual), da Pixel Frog: construções, unidades, terreno, decoração, efeitos e interface. Ver `tiny-swords/LEIA-ME.md` e `catalog.json`. | Em uso |
| `tiny-swords-classic/` | Tiny Swords original (v1), da Pixel Frog, copiado do repositório github.com/Hdisa/Tiny-Swords, incluindo os goblins inimigos. Detalhes abaixo. | Reserva |
| `enemies/gnome/` | Gnomo de martelo: `Idle`, `Run`, `Strike-Combat` (quadros de 192 px) e `Badge`. | Em uso |
| `enemies/yellow-gnome/` | Gnomo de estilingue: `Idle`, `Run`, `Strike` (24 quadros de 192 px) e `Badge`. | Em uso |
| `enemies/bear/` | Urso, o chefe: `Idle`, `Run` (192 px), `Strike` (256 px) e `Badge`. | Em uso |
| `enemies/minotaur/` | Minotauro, chefe do deserto: `Idle`, `Run`, `Strike` (quadros de 280 px) e `Badge`. Os quadros soltos recortados do GIF ficam em `idle/`, `run/`, `attack/` e `emblem/`. | Em uso |
| `enemies/hyena/` | Hiena do deserto, mesmo formato (quadros de 120 px). Em `Strike` o osso arremessado foi removido e o jogo o desenha a parte; em `attack/` o osso continua nos quadros originais. | Em uso |
| `enemies/snake/` | Cobra do deserto, mesmo formato (quadros de 168 px). | Em uso |
| `boats/` | Barcos e cavalos-marinhos animados, 24 quadros. `boat-empty.png` é o barco das invasões; os demais são reserva. | Em uso / reserva |
| `fences/` | Cerca da obra: `fence-v4-horizontal`, `-vertical` e `-post`. Os cantos `-corner` são reserva. | Em uso / reserva |
| `tools/shovel/` | Pá: ícone e animações do Pawn (repouso, corrida e escavação, 192 px). | Reserva |
| `desert/cactus/` | Cactos do deserto, a partir de `tiny-swords/Terrain/Resources/Wood/Trees/cacto.png` (fundo removido): `Cactus1` a `Cactus4` (8 quadros de 144×192, no formato das árvores) e `Stump1` a `Stump4`. | Em uso |
| `ui/` | Peças de interface próprias: painéis de construção, pergaminho, barras de vida e XP, moedas e cursores. | Em uso |

## Origem e licença

- **Tiny Swords** (`tiny-swords/` e `tiny-swords-classic/`): Pixel Frog, https://pixelfrog-assets.itch.io/tiny-swords. A licença permite usar e modificar em projetos pessoais e comerciais, com crédito opcional, e proíbe redistribuir ou revender os assets, inclusive modificados.
- **Gnomos, urso e barcos**: recortes dos GIFs promocionais do Enemy Pack da Pixel Frog no itch.io. Cores originais; a transparência foi reconstruída, então as bordas podem ter pequenas diferenças em relação aos arquivos oficiais.
- **Cerca e pá**: arte nova gerada para o Cripta com a ferramenta de imagens, no estilo do Tiny Swords. Não é arte oficial.

O histórico do Git guarda os GIFs de referência, os scripts de extração e as prévias removidos na organização.

## `tiny-swords-classic/`

Construções, terreno, decoração, recursos, efeitos e os goblins inimigos. Somente PNGs; os arquivos `.aseprite` e `.meta` do projeto Unity de origem não foram copiados. Salvo indicação, as animações são tiras horizontais de quadros do mesmo tamanho.

- `Buildings/Knights/`: casa, torre e castelo nas quatro cores, mais `_Construction` (obra) e `_Destroyed` (ruína). Casa 128×192, torre 128×256, castelo 320×256.
- `Buildings/Goblins/`: casa de goblin e torre de madeira. A torre colorida é animada, com 4 quadros de 256×192, e tem versões em obra e destruída.
- `Buildings/Gold Mine/`: mina de ouro ativa, inativa e destruída, 192×128.
- `Terrain/Ground/`: `Tilemap_Flat` (grama e areia), `Tilemap_Elevation` (penhascos e rampas) e `Shadows`.
- `Terrain/Water/`: água, espuma animada (8 quadros de 192 px) e pedras na água (8 quadros de 128 px).
- `Terrain/Bridge/`: peças de ponte de madeira.
- `Decorations/`: 18 decorações. 01–03 cogumelos, 04–06 pedras, 07–09 arbustos, 10–11 plantas, 12–13 abóboras, 14–15 ossos, 16 placa de aviso com caveira, 17 placa de direção, 18 espantalho.
- `Resources/`: árvore animada (`Tree`, uma grade de 4×3 quadros de 192 px, não uma tira), recursos no chão com animação de surgimento (`G` ouro, `M` carne, `W` madeira; 7 quadros de 128 px) e ovelha animada.
- `Effects/`: fogo (7 quadros de 128 px) e explosões (9 quadros de 192 px).
- `Enemies/Goblins/`: goblins inimigos nas quatro cores. Cada folha é uma grade: uma linha por animação, lidas da esquerda para a direita. As descrições das linhas vêm da leitura visual dos quadros.
  - `Torch/`: goblin com tocha, quadros de 192 px, 7 colunas × 5 linhas. Linha 0 repouso (7), 1 corrida (6), 2 ataque para o lado (6), 3 ataque para baixo (6), 4 ataque para cima (6).
  - `TNT/`: goblin com dinamite, quadros de 192 px, 7 colunas × 3 linhas. Linha 0 repouso (6), 1 corrida (6), 2 arremesso (7). `TNT/Dynamite/Dynamite.png` é o projétil, 6 quadros de 64 px girando com o pavio aceso.
  - `Barrel/`: goblin escondido num barril explosivo, quadros de 128 px, 6 colunas × 6 linhas. Linhas 0 e 2 barril fechado (1), 1 e 3 o goblin espia e volta para o barril (6), 4 o barril anda (3), 5 o pavio acende antes de explodir (3). Combina com `Effects/Explosion` para a explosão.
