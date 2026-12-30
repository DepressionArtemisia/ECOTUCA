# Formato do pacote de curso (ecotuca-course/1)

Um arquivo JSON por curso. A coordenação importa o arquivo pelo painel. Tudo entra como rascunho.
Reimportar o mesmo arquivo atualiza os textos e preserva matrícula e progresso, porque os vínculos usam o campo `ref`.

`ref`: identificador estável, minúsculo, sem espaço (`m03-a02`). Único no pacote inteiro. Nunca mude depois de publicado.
A ordem é a ordem das listas. Não é preciso numerar.

```json
{
  "format": "ecotuca-course/1",
  "track": {
    "ref": "formacao-tbc",
    "title": "…", "description": "…", "category": "…", "difficulty": "Iniciante",
    "estimated_hours": 40,
    "sequential": true,
    "certificate": true
  },
  "modules": [
    { "ref": "m01", "title": "…", "description": "…",
      "lessons": [
        { "ref": "m01-a01", "kind": "lesson", "title": "…", "description": "…",
          "duration_minutes": 25, "required": true,
          "video_id": null,
          "content": "Markdown…",
          "materials": [{ "ref": "m01-a01-l1", "kind": "link", "title": "…", "url": "https://…", "credit": "…" }],
          "activities": [] }
      ] }
  ]
}
```

## Aula (`kind`)
- `lesson`: leitura, vídeo e atividades com retorno imediato.
- `review`: revisão do módulo. Funciona como `lesson`, com outra apresentação.
- `exam`: prova. As respostas vão todas juntas. Campos extras: `passing_score` (0 a 100, padrão 70) e `retry_minutes` (espera entre tentativas, padrão 0). Sem limite de tentativas. Só aceita atividades de correção automática.
- `project`: projeto final. Use atividades `open_text` com `"requires_review": true`: só conclui quando o professor aprova.

`sequential: true` libera a próxima aula quando a anterior termina (ou quando só falta o professor avaliar).
O certificado sai quando todas as aulas `required` publicadas estão concluídas, com o nome do aluno e a carga `estimated_hours`.

## Texto (`content`)
Markdown com tabelas, listas, imagens (`![alt](/curso/arquivo.webp)`) e links. HTML é ignorado. Comece os títulos em `##`.
Quadros de destaque:

```
> [!PERIGO] Título opcional
> Texto.
```
Tipos: `[!PERIGO]`, `[!DICA]`, `[!HISTORIA]`, `[!CAMPO]` (faça no território), `[!FONTE]`.

## Atividades
Campos comuns: `ref`, `type`, `title`, `prompt` (Markdown), `config` (o aluno vê), `answer` (gabarito, o aluno nunca recebe), `explanation` (aparece depois da resposta), `required` (padrão true), `min_score` (padrão 60), `critical` (padrão false, só na prova: quem não atinge o `min_score` desta questão não é aprovado, mesmo com média suficiente).
Os `id` internos são curtos e únicos na atividade.

| type | config | answer |
|---|---|---|
| `single_choice` | `{"options":[{"id":"a","text":"…"}]}` | `{"correct":"a","feedback":{"b":"Por que não é b"}}` (`feedback` opcional, por alternativa) |
| `multiple_choice` | igual | `{"correct":["a","c"]}` |
| `true_false` | `{"statements":[{"id":"1","text":"…"}]}` | `{"values":{"1":true}}` |
| `ordering` | `{"items":[{"id":"a","text":"…"}]}` (já embaralhados) | `{"order":["c","a","b"]}` |
| `matching` | `{"left":[{"id":"1","text":"…"}],"right":[{"id":"a","text":"…"}]}` | `{"pairs":{"1":"a"}}` |
| `classify` | igual a `matching`; `right` são as categorias e podem repetir | igual |
| `fill_blank` | `{"text":"A serra fica em {{1}}.","bank":["…"]}` (`bank` opcional) | `{"blanks":{"1":["resposta","variação"]}}` |
| `scenario` | `{"start":"n1","nodes":[{"id":"n1","text":"…","choices":[{"id":"n1a","text":"…","next":"n2"}]},{"id":"n2","text":"Desfecho","choices":[]}]}` | `{"choices":{"n1a":{"score":1,"feedback":"…"}}}` |
| `checklist` | `{"items":[{"id":"a","text":"…"}]}` | sem gabarito: conclui com tudo marcado |
| `reflection` | `{"min_words":30}` | sem gabarito: diário do aluno, conclui ao enviar |
| `open_text` | `{"min_words":120,"criteria":["…"]}` | sem gabarito: vai para o professor. Com `requires_review: true`, só conclui após aprovação |

`scenario`: caso com decisões. Cada escolha leva ao próximo nó, que conta a consequência. `score` vai de 0 a 1. Todo caminho precisa terminar em um nó com `choices: []` e não pode ter ciclo.
`fill_blank` ignora acento, maiúscula e pontuação nas pontas.
`multiple_choice`, `true_false`, `ordering`, `matching`, `classify`, `fill_blank` e `scenario` dão nota parcial.
