# language: pt
Funcionalidade: Abrir chamado
  Como solicitante, quero abrir um chamado com título, descrição,
  categoria e prioridade, para registrar o meu problema.

  Cenário: Abrir chamado com dados válidos
    Dado que estou logado como solicitante
    Quando preencho título "Computador não liga", descrição "O computador da sala 3 não liga desde ontem", categoria "Hardware" e prioridade "Alta"
    E envio o chamado
    Então o chamado é criado com um identificador único
    E o status do chamado é "Aberto"

  Cenário: Abrir chamado sem título
    Dado que estou logado como solicitante
    Quando deixo o título vazio e envio o chamado
    Então vejo a mensagem de que o título é obrigatório
    E nenhum chamado é criado

  Cenário: Abrir chamado com descrição curta demais
    Dado que estou logado como solicitante
    Quando informo uma descrição com menos de 10 caracteres e envio o chamado
    Então vejo a mensagem de que a descrição é muito curta
    E nenhum chamado é criado
