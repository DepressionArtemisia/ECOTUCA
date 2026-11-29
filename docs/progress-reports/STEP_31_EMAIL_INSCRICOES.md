# E-mail e inscrições oficiais

- O modelo HTML usa a marca ECOTUCA, links do domínio oficial e texto alternativo para as mensagens do processamento da fila.
- O recibo contém o protocolo. O aviso à coordenação contém nome e perfil, com link para a fila de aprovações. O retorno ao candidato é enviado depois da decisão.
- As inscrições de aluno aplicam a idade mínima de 16 anos. Candidaturas de estudantes de 16 ou 17 anos ficam sujeitas à confirmação da coordenação com o responsável.
- A troca de senha começa por uma confirmação explícita no site. O link usa o fragmento da URL, fora da requisição inicial ao site.
- O envio possui fila persistente, limite por destinatário e rede, tentativas progressivas e detecção de conflito com contas existentes.
- A abertura pública tem configuração própria. Ainda depende da publicação do aviso de privacidade aprovado e da definição dos responsáveis pelo tratamento.

[Roteiro de operação](../production-platform/SIGNUP_EMAIL_OPERATIONS.md)
