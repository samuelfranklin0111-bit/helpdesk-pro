# language: pt
Funcionalidade: Assumir chamado
  Como técnico, quero assumir um chamado aberto,
  para começar o atendimento.

  Cenário: Assumir um chamado aberto
    Dado que estou logado como técnico
    E existe um chamado com status "Aberto" sem responsável
    Quando assumo esse chamado
    Então o status passa para "Em andamento"
    E eu sou o técnico responsável

  Cenário: Assumir um chamado que já tem responsável
    Dado que estou logado como técnico
    E existe um chamado "Em andamento" atribuído a outro técnico
    Quando tento assumir esse chamado
    Então vejo a mensagem de que o chamado já foi assumido
    E o responsável continua sendo o outro técnico

  Cenário: Solicitante não pode assumir chamado
    Dado que estou logado como solicitante
    Quando tento assumir um chamado
    Então o acesso é negado
