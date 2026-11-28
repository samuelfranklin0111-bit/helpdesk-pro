# language: pt
Funcionalidade: Concluir chamado com solução
  Como técnico, quero registrar a solução e concluir o chamado,
  para que o solicitante veja o resultado.

  Cenário: Concluir com solução registrada
    Dado que estou logado como técnico
    E sou o responsável por um chamado "Em andamento"
    Quando registro a solução "Troquei a fonte de energia e o computador voltou a ligar" e concluo o chamado
    Então o status passa para "Concluído"
    E o solicitante consegue ver a solução

  Cenário: Concluir sem registrar a solução
    Dado que estou logado como técnico
    E sou o responsável por um chamado "Em andamento"
    Quando tento concluir o chamado sem solução
    Então vejo a mensagem de que a solução é obrigatória
    E o status continua "Em andamento"

  Cenário: Alterar um chamado já concluído
    Dado que existe um chamado com status "Concluído"
    Quando tento alterar o status desse chamado
    Então a alteração é recusada
