# language: pt
Funcionalidade: Cadastro e login
  Como visitante, quero me cadastrar e fazer login,
  para acessar o sistema com a minha conta.

  Cenário: Cadastro com dados válidos
    Dado que estou na tela de cadastro
    Quando informo nome "Ana Lima", e-mail "ana@exemplo.com" e senha "senha1234"
    E confirmo o cadastro
    Então minha conta é criada com o perfil Solicitante

  Cenário: Cadastro com e-mail já usado
    Dado que já existe um usuário com o e-mail "ana@exemplo.com"
    Quando tento me cadastrar com esse e-mail
    Então vejo a mensagem "E-mail já cadastrado"
    E nenhuma conta nova é criada

  Cenário: Login com dados corretos
    Dado que tenho uma conta com e-mail "ana@exemplo.com" e senha "senha1234"
    Quando faço login com esses dados
    Então acesso o sistema

  Cenário: Login com senha errada
    Dado que tenho uma conta com e-mail "ana@exemplo.com" e senha "senha1234"
    Quando faço login com a senha "errada999"
    Então vejo a mensagem "E-mail ou senha inválidos"
    E não acesso o sistema
