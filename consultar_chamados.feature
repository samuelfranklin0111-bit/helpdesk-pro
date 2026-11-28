# language: pt
Funcionalidade: Consultar os próprios chamados
  Como solicitante, quero ver a lista dos meus chamados e o status de cada um,
  para acompanhar o andamento.

  Cenário: Ver somente os meus chamados
    Dado que existem chamados de dois solicitantes diferentes
    E estou logado como um deles
    Quando abro a lista de chamados
    Então vejo apenas os meus chamados

  Cenário: Ver o status atualizado
    Dado que abri um chamado com status "Aberto"
    E um técnico assumiu esse chamado
    Quando abro os detalhes do chamado
    Então o status é "Em andamento"
    E o histórico mostra a mudança de status

  Cenário: Tentar abrir o chamado de outra pessoa
    Dado que existe um chamado de outro solicitante
    Quando tento abrir esse chamado
    Então o acesso é negado
