# Design system ECOTUCA

## Direção visual e de voz

A ECOTUCA é a escola de ecoturismo do Complexo do Alemão. A Perifa Ecotour assina o trabalho territorial e as propostas de roteiro. A voz é de quem conhece o território e ensina com clareza. Use frases diretas e explique a próxima ação. Em avisos, diga o que aconteceu e o que a pessoa pode fazer. Em indicadores, informe se os dados são de exemplo.

O site público tem composição editorial, títulos de peso, fotografia documental e espaços de leitura amplos. Os painéis dão prioridade à tarefa de cada perfil. A interface usa as assinaturas oficiais extraídas do manual em `public/brand/official/from-manual/png/`, respeitando suas proporções. Fotos de acervo mantêm autoria e licença em `/creditos-imagens`.

## Paleta e estados

- Marrom `#3A1A16` sustenta a marca, texto sobre fundos quentes e áreas institucionais densas.
- Amarelo `#FCC224` identifica a ação principal, seleção atual e pontos de atenção. Use texto marrom sobre amarelo. Mantenha uma ação principal por grupo.
- Azul `#335595` identifica links e informação. O tema escuro usa azul claro para legibilidade.
- Menta `#2ACCB5` sinaliza progresso e confirmação. Coral `#E9635D` sinaliza correção, recusa ou alerta. Laranja `#FE9440` é um acento editorial e territorial. Para estados escritos, use o componente Badge com os pares de cor definidos.
- Tema claro com fundo e superfície `#FFFFFF`, superfície secundária `#F7F3F1` e texto auxiliar `#5A403B`.
- Tema escuro com fundo `#1F1210`, superfície `#2A1A16`, superfície secundária `#36231E` e texto auxiliar `#D3BFB4`.
- Tokens semânticos e valores de contraste em `app/globals.css`. Use `--foreground`, `--muted`, `--card`, `--surface-alt`, `--control-border`, `--link-text` e `--accent-text` ao estender a interface.

## Recorte de papel

- O manual desenha a marca com papel recortado: lados levemente tortos, cor chapada, casas com janelas. A interface usa a mesma forma em um lugar por vez: botões, item atual do menu e casas da trilha.
- Botões usam `--cut-a` e trocam para `--cut-b` ao passar o mouse. A forma fica no `::before`, para preservar o contorno de foco. Campos, tabelas e cartões continuam retos, para leitura e alinhamento.
- `Casa` (`components/brand/casa.tsx`) é a unidade de progresso. Janela acesa quer dizer etapa concluída. Sempre acompanhe de texto, porque cor e luz não bastam.
- Sem degradê, sem sombra e sem ícone dentro de quadradinho colorido.

## Tipografia e densidade

- Títulos em Londrina Solid Black, inspirada nas letras populares de rua de São Paulo e próxima do desenho irregular da Troika do manual. É condensada: use tamanhos grandes e linha curta.
- Gabarito Variable em texto, controles e dados. Foi desenhada para uma plataforma de ensino brasileira e tem as formas redondas da Lufga do manual. Corpo de 16–20 px, texto auxiliar de 14 px. Campos mantêm 16 px no celular para evitar zoom ao digitar no iOS.
- As duas são SIL OFL, servidas pelo próprio site com `next/font/local` (cerca de 32 KB cada).
- Parágrafos ficam em torno de 45–70 caracteres por linha. Use números tabulares nas tabelas e indicadores.

## Espaço, layout e movimento

- Espaçamento em incrementos de 4 e 8 px. Use 16–24 px de respiro interno para cartões e 24–40 px para áreas de trabalho.
- Site com largura máxima de 1.440 px e painéis com conteúdo limitado a 1.648 px. Margens e tipografia fluidas do celular ao ultrawide. Uma coluna em telas estreitas, duas ou três a partir de tablet e grades maiores quando o conteúdo pede.
- A barra lateral dos painéis aparece em 1.024 px. Abaixo disso, o menu abre em um painel inferior modal, com cabeçalho e ações fixos e rolagem reservada à lista de destinos. As linhas de navegação têm cerca de 54 px de altura. O foco entra no botão de fechar e retorna ao gatilho. Conteúdos largos, como tabelas, rolam dentro de regiões identificadas.
- Controles com altura mínima de 44 px. Cartões com raio de 8 px, controles com 6 px. Bordas discretas, sem sombra. Prefira faixas de cor e listas a grades de cartões iguais.
- Tema claro na primeira visita. A escolha manual é lembrada no navegador. Topo e rodapé consideram áreas seguras. Transições de 140 ms em controles, sem movimento obrigatório. Respeite `prefers-reduced-motion`.

## Componentes e linguagem de interface

- Use `Button` para uma ação e `EcoLink` ou `buttonVariants` para navegação. Use secundário contornado para alternativas. Desabilite durante envio, descreva erros e preserve o contexto até a confirmação.
- Use `Badge` para categoria ou situação, sempre com rótulo textual. Use `Progress` com valor e nome acessível. Link e campo devem mostrar foco ao navegar por teclado.
- Use `PublicShell`, `PageBand` (faixa de cor com casas na borda, para páginas públicas) e `WorkspaceShell` como pontos de entrada de layout. Mantenha um título principal por página e hierarquia consistente.
- Formulários mostram rótulos visíveis, mensagens perto da ação e etapa atual. Salvar rascunho no navegador é opcional. Em confirmação, informe se houve envio à coordenação ou apenas simulação.
- A voz do aluno usa verbos concretos, como continuar, conferir e praticar. A do professor usa turma, entrega e devolutiva. A da coordenação nomeia a decisão e distingue inscrição aprovada de conta criada.

## A noite no morro

- `MorroNoite` (`components/brand/morro-noite.tsx`) desenha um morro com uma casa por etapa. As concluídas acendem de baixo para cima. Abre o painel do aluno, a trilha e as telas de entrada.
- `HouseRow` mostra as etapas de um trecho em fila. `Casa` com `dim` é etapa fechada, com `lit` é etapa concluída.
- `.night-panel` é o fundo azul-noite recortado. Use uma vez por tela, na abertura, e outra só no certificado.
- Cada trecho tem uma cor do manual, na ordem de `casaTones`. A aula herda a cor do trecho.
- O aluno é representado pela casa que escolheu, nunca por foto.
- Aula em partes: `lib/lesson-parts.ts` divide o texto e `features/course/reading.tsx` mostra uma parte por vez. Atividades e materiais aparecem depois da leitura. Quem já concluiu, ou é da equipe, vê o texto inteiro.
- O índice do curso nas páginas públicas está em `lib/content/course-outline.ts`. Atualize junto com os títulos do curso. Nunca coloque gabarito nele.
