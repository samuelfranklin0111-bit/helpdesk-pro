# HelpDesk Pro — Documento do Marco 1

## 1. Identificação do projeto

**Nome:** HelpDesk Pro  
**Tipo:** Sistema web de gerenciamento de chamados de suporte técnico.  
**Repositório:** https://github.com/samuelfranklin0111-bit/helpdesk-pro

### 1.1 Integrantes e responsabilidades

| Integrante | Responsabilidade |
|---|---|
| Samuel Franklin Valença Pilar | Product Owner, requisitos e DevOps |
| José Ricardo Vergueira de Oliveira | Líder de SQA e Arquiteto |
| Eduardo Silva de Siqueira Vasconcelos | Desenvolvedor e responsável por testes unitários/BDD |
| Jeyfesson de Souza Freire | Desenvolvedor e responsável por testes de integração e carga |
| Kauã Gabriel Gomes | Desenvolvedor Full Stack |

## 2. Visão do produto

### 2.1 Problema identificado

Pequenas empresas e equipes de suporte técnico frequentemente recebem solicitações de atendimento por diferentes canais, como WhatsApp, e-mail e telefone. Essa dispersão dificulta a organização dos pedidos, o acompanhamento das solicitações, a identificação dos responsáveis e o controle do histórico de atendimento.

O HelpDesk Pro busca centralizar esse processo em uma aplicação web, permitindo que os usuários registrem solicitações e acompanhem seu andamento, enquanto a equipe técnica administra e resolve os chamados.

### 2.2 Objetivo

Desenvolver um sistema web que permita:

- Registrar e autenticar usuários.
- Abrir chamados de suporte técnico.
- Consultar chamados e acompanhar seus status.
- Permitir que técnicos assumam e resolvam chamados.
- Registrar comentários, soluções e histórico de alterações.
- Administrar usuários e seus respectivos perfis.
- Consultar indicadores gerais por meio de um painel administrativo.

### 2.3 Público-alvo

- **Solicitantes:** funcionários ou usuários que precisam solicitar suporte.
- **Técnicos:** profissionais responsáveis pelo atendimento e resolução dos chamados.
- **Administradores:** responsáveis pelo gerenciamento de usuários e acompanhamento geral do sistema.

### 2.4 Principais módulos

1. **Autenticação e usuários:** cadastro, login, logout e controle de perfis.
2. **Gerenciamento de chamados:** abertura, consulta, atribuição, atualização de status, comentários e histórico.
3. **Dashboard:** apresentação de indicadores de chamados por status e prioridade.
4. **Administração:** consulta de usuários e alteração de seus perfis.

### 2.5 Tecnologias utilizadas

- JavaScript.
- HTML5.
- CSS3.
- Node.js.
- Express.
- SQLite, utilizando `node:sqlite`.
- Vitest e Supertest para testes automatizados.
- Playwright para testes de ponta a ponta.
- K6 para teste de carga.
- GitHub Actions para integração contínua.

## 3. Levantamento de requisitos e elicitação

### 3.1 Método utilizado

Foi elaborado um questionário online por meio do Google Forms, contendo 10 perguntas relacionadas à experiência dos usuários com solicitações de suporte técnico.

O questionário foi aplicado em 30/10/2026 e recebeu quatro respostas. A participação foi anônima.

A amostra foi utilizada para identificar necessidades e orientar a definição dos requisitos do sistema.

### 3.2 Resultados do questionário

Os principais resultados foram:

- Todos os participantes já haviam solicitado suporte técnico.
- Os canais utilizados incluíram WhatsApp (3 respostas), sistema de chamados (2), e-mail (1) e telefone (1).
- Três participantes disseram que às vezes conseguem acompanhar a etapa do atendimento; um respondeu que quase nunca consegue.
- Três participantes consideraram importante fornecer uma descrição detalhada do problema.
- Acompanhamento dos chamados foi considerado importante por todos os participantes.
- Todos demonstraram interesse em receber avisos sobre mudanças no status.
- Três participantes utilizam computador e celular; um utiliza computador.

As respostas também apontaram interesse em consultar o andamento das solicitações e conhecer o status do atendimento.

### 3.3 Limitações da pesquisa

A pesquisa contou com apenas quatro participantes, incluindo uma resposta do próprio autor do projeto. Portanto, os resultados possuem caráter exploratório e não representam necessariamente todas as pequenas empresas ou equipes de suporte.

As personas de solicitante foram orientadas pelas respostas coletadas. As personas de técnico e administrador foram definidas como hipóteses de utilização do sistema.

### 3.4 Personas

**Mariana — Solicitante**

Funcionária que precisa registrar problemas técnicos e acompanhar o andamento de suas solicitações. Necessita de uma interface simples para descrever problemas e consultar atualizações.

**Carlos — Técnico**

Profissional responsável por receber, assumir e resolver chamados. Precisa visualizar solicitações disponíveis, atualizar status e registrar as soluções realizadas.

**Patrícia — Administradora**

Responsável pela administração do sistema. Precisa gerenciar os usuários, controlar perfis e acompanhar indicadores gerais dos chamados.

### 3.5 Transformação dos resultados em requisitos

| Necessidade identificada | Requisito relacionado |
|---|---|
| Registrar solicitações em um local centralizado | RF05 |
| Acompanhar o andamento dos chamados | RF06 e RF09 |
| Identificar responsáveis pelo atendimento | RF07 |
| Registrar soluções | RF08 |
| Gerenciar usuários e perfis | RF03 e RF04 |
| Consultar indicadores gerais | RF10 |
| Utilizar o sistema em diferentes dispositivos | RNF04 |

## 4. Requisitos funcionais

| Código | Requisito | Descrição |
|---|---|---|
| RF01 | Cadastro de usuários | O sistema deve permitir o cadastro de usuários. |
| RF02 | Autenticação | O sistema deve permitir login e logout. |
| RF03 | Controle de acesso | O sistema deve controlar funcionalidades conforme o perfil do usuário. |
| RF04 | Administração de usuários | O administrador deve consultar usuários e alterar seus perfis. |
| RF05 | Abertura de chamados | O solicitante deve registrar chamados informando título, descrição, categoria e prioridade. |
| RF06 | Consulta de chamados | O usuário deve visualizar os chamados aos quais possui acesso. |
| RF07 | Atendimento de chamados | O técnico deve assumir chamados e atualizar seus status conforme as regras do sistema. |
| RF08 | Comentários e soluções | Os usuários autorizados devem registrar comentários e o técnico responsável deve registrar a solução. |
| RF09 | Histórico | O sistema deve registrar informações sobre alterações relevantes dos chamados. |
| RF10 | Dashboard | O sistema deve apresentar indicadores de chamados por status e prioridade, com possibilidade de filtros. |

## 5. Requisitos não funcionais

| Código | Requisito | Meta |
|---|---|---|
| RNF01 | Desempenho | 95% das respostas em menos de 500 ms, considerando 20 usuários simultâneos. |
| RNF02 | Segurança de senhas | 100% das senhas armazenadas em formato de hash, sem armazenamento em texto puro. |
| RNF03 | Controle de acesso | 100% das rotas que exigem autenticação ou autorização devem impedir acessos não autorizados. |
| RNF04 | Responsividade | Interface adaptável a larguras de 360 a 1920 pixels, sem rolagem horizontal indevida. |
| RNF05 | Confiabilidade | 100% dos chamados registrados devem permanecer disponíveis após reinicialização do sistema. |

As metas representam critérios definidos para o projeto. Seu cumprimento deve ser avaliado com base nas evidências de testes disponíveis, não sendo considerado automaticamente comprovado apenas pela implementação.

## 6. Regras de negócio

| Código | Regra |
|---|---|
| RN01 | O título do chamado deve possuir entre 1 e 100 caracteres. |
| RN02 | A descrição deve possuir entre 10 e 1000 caracteres. |
| RN03 | A prioridade deve ser Baixa, Média ou Alta. |
| RN04 | A categoria deve ser Hardware, Software, Rede, Acesso e conta ou Outros. |
| RN05 | Cada chamado deve possuir identificador único e iniciar com status Aberto. |
| RN06 | O solicitante só pode visualizar seus próprios chamados. |
| RN07 | O técnico pode visualizar chamados abertos, atribuídos a ele e aqueles que ele próprio abriu. O administrador pode visualizar todos. |
| RN08 | Somente técnicos e administradores podem alterar o status dos chamados. |
| RN09 | O fluxo permitido é Aberto → Em andamento → Concluído. O técnico responsável ou administrador também pode devolver um chamado Em andamento para Aberto. |
| RN10 | Somente chamados abertos e sem responsável podem ser assumidos por um técnico. |
| RN11 | Para concluir um chamado, é obrigatório informar uma solução entre 10 e 1000 caracteres. |
| RN12 | Chamados concluídos não podem ser alterados ou reabertos. |
| RN13 | O histórico deve registrar alterações relevantes, incluindo responsável, status, autor, data e valores anteriores e posteriores. |
| RN14 | Novos cadastros recebem o perfil Solicitante. Somente administradores podem alterar perfis. |
| RN15 | O e-mail deve ser único. A senha deve possuir entre 8 e 64 caracteres, contendo letras e números. |
| RN16 | Comentários devem possuir entre 1 e 500 caracteres e só podem ser registrados em chamados não concluídos por usuários autorizados. |

## 7. Priorização do backlog — MoSCoW

### 7.1 Must Have — Obrigatórios

- RF01 — Cadastro de usuários.
- RF02 — Autenticação.
- RF03 — Controle de acesso.
- RF05 — Abertura de chamados.
- RF06 — Consulta de chamados.
- RF07 — Atendimento de chamados.
- RF08 — Comentários e soluções.
- RF09 — Histórico.
- RF10 — Dashboard.

### 7.2 Should Have — Importantes

- RF04 — Administração de usuários e alteração de perfis.

### 7.3 Could Have — Desejáveis

- Notificações dentro do sistema.
- Status adicional para indicar que o chamado aguarda o solicitante.
- Busca textual de chamados.
- Paginação de resultados.

### 7.4 Won't Have — Fora do escopo atual

- Notificações por e-mail ou mensagens externas.
- Reabertura de chamados concluídos.
- Envio de anexos.
- Controle de SLA.
- Recuperação de senha.
- Autenticação em dois fatores.
- Aplicativo nativo para dispositivos móveis.
- Integrações com serviços externos.

O backlog define a priorização do escopo. A entrega de cada funcionalidade deve ser demonstrada e validada no sistema.

## 8. Histórias de usuário e cenários BDD

As histórias de usuário estão documentadas em `docs/historias-de-usuario.md`.

Os cenários comportamentais estão organizados na pasta `features/`, utilizando a linguagem Gherkin.

As histórias contemplam:

- Cadastro e autenticação de usuários.
- Abertura de chamados.
- Consulta de chamados e acompanhamento de status.
- Assunção de chamados por técnicos.
- Registro de solução e conclusão.

Os arquivos `.feature` documentam o comportamento esperado do sistema. Eles não devem ser confundidos com testes automatizados executados pelo Cucumber, pois essa integração não está configurada no projeto.

## 9. Testes e qualidade de software

### 9.1 Testes unitários e de integração

Foram utilizados Vitest e Supertest para verificar o comportamento dos serviços e a integração dos componentes da aplicação.

Resultados registrados:

- Testes unitários: 239 aprovados.
- Testes de integração: 163 aprovados.
- Total: 402 testes aprovados.

### 9.2 Cobertura de código

A cobertura foi medida com Vitest e o provedor V8.

Resultados:

| Métrica | Resultado |
|---|---:|
| Linhas | 100% |
| Statements | 100% |
| Funções | 100% |
| Branches | 99,2% |

O projeto possui o arquivo `docs/coverage-badge.svg`, gerado a partir do relatório real de cobertura.

### 9.3 Testes de ponta a ponta (E2E)

Foi utilizado Playwright para verificar fluxos de utilização da aplicação.

Os quatro fluxos executados foram:

1. Login como solicitante.
2. Abertura de chamado.
3. Visualização dos próprios pedidos.
4. Logout.

Os quatro testes foram aprovados na execução registrada.

### 9.4 Teste não funcional de carga

Foi utilizado o K6 para avaliar o comportamento da aplicação sob carga.

**Configuração:**

- Ferramenta: K6.
- Usuários virtuais: 5.
- Duração: 30 segundos.

**Resultados:**

| Indicador | Resultado |
|---|---:|
| Total de requisições | 149 |
| Requisições com falha | 0% |
| Checks aprovados | 100% |
| Tempo médio | 32,25 ms |
| Mediana | 29,33 ms |
| P90 | 31,04 ms |
| P95 | 46,88 ms |
| Maior tempo registrado | 155,06 ms |

O teste demonstrou que, nas condições avaliadas, as requisições foram concluídas sem falhas e com tempos de resposta baixos.

**Limitação:** o teste foi realizado com 5 usuários virtuais. Portanto, não comprova o atendimento à meta de 20 usuários simultâneos definida no RNF01.

O script utilizado está localizado em `tests/non-functional/load-test.js`.

### 9.5 Evidências de segurança

Além do teste de carga, foram implementados testes unitários relacionados à segurança.

As verificações realizadas incluem:

- **Proteção de senhas:** utilização de `scrypt` com salt aleatório, verificando que a senha não é armazenada em texto puro.
- **Validação de credenciais:** rejeição de senhas incorretas e respostas genéricas para credenciais inválidas.
- **Proteção de sessões:** armazenamento do hash do token, validação de sessões e tratamento de tokens expirados.
- **Proteção de informações:** verificação de que os dados retornados não expõem senhas ou hashes.
- **Controle de visibilidade:** testes das regras de acesso aos chamados conforme o perfil do usuário.
- **Gerenciamento de usuários:** testes de validação e alteração de perfis.

Essas verificações são evidências de segurança realizadas por testes unitários. Não representam uma auditoria completa, um teste de invasão ou uma comprovação de ausência de vulnerabilidades.

### 9.6 Integração contínua

O projeto utiliza GitHub Actions para automatizar verificações no repositório.

O pipeline principal executa:

1. Instalação das dependências.
2. Análise estática com ESLint.
3. Testes unitários.
4. Testes de integração.
5. Testes de cobertura.
6. Armazenamento do relatório de cobertura como artefato.

Também existe um fluxo de execução dos testes E2E com Playwright.

As execuções registradas do pipeline foram aprovadas.

## 10. Uso de inteligência artificial

Ferramentas de inteligência artificial foram utilizadas como apoio durante o desenvolvimento do HelpDesk Pro.

As atividades apoiadas incluíram:

- Auxílio na elaboração e revisão de requisitos.
- Apoio à organização da arquitetura e estrutura do projeto.
- Sugestões de implementação e correção de código.
- Apoio à elaboração e revisão de testes automatizados.
- Análise de erros encontrados durante o desenvolvimento.
- Apoio à organização da documentação técnica.

A utilização da IA ocorreu como ferramenta de apoio. As decisões sobre implementação, alterações no código e validação dos resultados permaneceram sob responsabilidade dos integrantes da equipe.

Os resultados apresentados neste documento correspondem às evidências de execução e aos arquivos existentes no projeto, não a resultados presumidos pela ferramenta.

## 11. Estrutura principal do projeto

```text
helpdesk-pro/
├── .github/
│   └── workflows/
├── docs/
│   ├── coverage-badge.svg
│   ├── historias-de-usuario.md
│   └── marco-1-requisitos.md
├── features/
├── scripts/
├── src/
│   ├── backend/
│   ├── frontend/
│   └── shared/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── non-functional/
├── README.md
├── package.json
└── package-lock.json
```

## 12. Repositório

O código-fonte, os arquivos de teste, a documentação e os fluxos de integração contínua estão disponíveis no GitHub:

https://github.com/samuelfranklin0111-bit/helpdesk-pro

**Documento do Marco 1 — HelpDesk Pro**
