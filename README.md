# Morph (uso pessoal)

Site de treino e dieta: **Início, Treinos, Dieta, Evolução e Perfil**, mais Biblioteca de exercícios.
Não precisa de build, Node, Docker ou PostgreSQL: é HTML + JavaScript e um servidor Python de um arquivo só.

## Rodar

```powershell
cd "C:\Users\gusta\Claude Code\Projeto fitness AI\Site Fitness"
python serve.py
```

Abra http://127.0.0.1:8090

## Onde ficam os dados

- Treinos, dieta, metas, IMC etc.: `localStorage` do navegador (funciona offline). Use **Perfil → Backup** para
  exportar/importar um JSON. Backups antigos (versão 1) são migrados automaticamente.
- Fotos de evolução: IndexedDB do navegador (privadas, não são enviadas a nenhum servidor). Entram no backup JSON
  (em base64); ao importar um backup com fotos, elas substituem as atuais. Backups sem fotos mantêm as atuais.

## Funcionalidades

- **Perfil → Dados e IMC:** IMC automático com classificação por idade (OMS para adultos, Lipschitz para 60+,
  orientação de curva IMC-para-idade da OMS para menores de 18), histórico e gráfico.
- **Perfil → TMB e TDEE:** Mifflin-St Jeor (adultos) ou Schofield (10–17 anos) e gasto diário por nível de atividade,
  com sugestão do nível pela frequência real de treinos.
- **Perfil → Planejador nutricional:** metas de calorias, proteínas, carboidratos, gorduras, fibras e água por objetivo
  (manutenção, perda, ganho, recomposição). Metas sugeridas e personalizadas ficam separadas, com histórico;
  mudanças no perfil nunca sobrescrevem metas em uso. Menores de 18 anos não recebem déficit calórico.
- **Perfil → Categorias de série:** aquecimento, preparação, válida, até a falha, drop set e categorias próprias.
- **Treino:** cada série tem categoria, carga, reps, RPE, RIR, observação, conclusão e exclusão; feedback de
  execução/amplitude/dificuldade; progressão dupla explicada (“Por quê?”), dica de carga abaixo de cada exercício
  (aumentar/manter/diminuir pela faixa de reps) e aquecimento/preparação calculados pela carga máxima. Nada muda sozinho.
- **Ficha:** botão de séries por exercício para configurar o esquema (ex.: 1 aquecimento + 3 válidas + 1 drop).
- **Evolução → Fotos:** upload, data, frente/costas/lateral, ordem cronológica, comparação lado a lado, exclusão.
- **Evolução:** filtro “Só dia A / Só dia B”, RPE médio por exercício, categorias nas sessões.
- **Perfil → Aparência:** modo escuro ou claro e 9 cores de destaque (verde, amarelo, laranja, vermelho, rosa, roxo,
  azul, ciano e monocromático). O tema fica salvo e entra no backup.
- **Início:** depois do primeiro treino, uma frase motivacional diferente por dia (30 frases que se revezam).

## Identidade visual

Arquivos em `assets/`:

| Arquivo | Onde é usado |
|---|---|
| `morph-icon.svg` | Ícone da aba do navegador e ícone ao salvar na tela inicial do celular |
| `morph-mark.svg` (marca branca + detalhe verde) | Logo com o nome MORPH no menu lateral (PC) e no topo (celular) |
| `morph-mark-green.svg` | Marca d'água no destaque da página inicial e no card de metas |
| `morph-identidade.png` | Imagem original da identidade (referência) |

Cores padrão: preto `#0a0a0a`, cinza escuro `#151515` e verde-limão `#8ae21e` (o usuário pode trocar em Perfil → Aparência; o logo acompanha a cor escolhida). Fonte do nome: Saira expandida (Google Fonts).

## Fontes externas

| O quê | Fonte | Licença |
|---|---|---|
| 887 exercícios + fotos | [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) (cópia local em `data/exercises.json`, fotos via GitHub) | Unlicense (domínio público) |
| Alimentos básicos | Valores aproximados da Tabela TACO (UNICAMP) | — |
| Produtos industrializados | [Open Food Facts](https://world.openfoodfacts.org) (busca online) | ODbL |
| Gráficos | Chart.js (CDN) | MIT |
| Imagem de capa | Unsplash | Unsplash License |

## Regras do projeto mantidas

- Ficha planejada ≠ treino realizado: cada sessão guarda cópia do rótulo do dia e da prescrição.
- Gráfico de evolução: um ponto por sessão realizada, em uma única linha por grupo muscular (S1-A, S1-B, S2-A...).
  Clicar no ponto abre a sessão. Semanas sem treino não geram pontos.
- Cargas de exercícios diferentes nunca são somadas como equivalentes; grupos usam volume.
- Progressão de carga é só sugestão (aceitar ou ignorar).
- Aquecimento/preparação não contam como séries válidas nem volume; drop sets entram no volume sem contar como série extra.
