# HelpDesk Pro

![CI](https://github.com/samuelfranklin0111-bit/helpdesk-pro/actions/workflows/ci.yml/badge.svg)
![Playwright](https://github.com/samuelfranklin0111-bit/helpdesk-pro/actions/workflows/playwright.yml/badge.svg)
![Cobertura](docs/coverage-badge.svg)

Sistema web para registrar, acompanhar e resolver chamados de suporte técnico em pequenas empresas e equipes de TI.

O HelpDesk Pro possui gerenciamento de chamados, usuários, autenticação e dashboard, com três perfis de acesso: solicitante, técnico e administrador.

> Na interface, utilizamos a palavra **pedido**; no código e na documentação, utilizamos **chamado**. Os termos representam a mesma funcionalidade.

## Tecnologias

- JavaScript
- HTML5 e CSS3
- Node.js
- Express
- SQLite (`node:sqlite`)
- Vitest e Supertest
- Playwright
- K6
- ESLint
- GitHub Actions

## Requisitos

- Node.js 22.13 ou superior.
- npm.

O módulo SQLite utilizado pelo projeto já está integrado ao Node.js.

## Instalação e execução

Clone o repositório:

```bash
git clone https://github.com/samuelfranklin0111-bit/helpdesk-pro.git
cd helpdesk-pro
```

Instale as dependências:

```bash
npm ci
```

Opcionalmente, crie os usuários de demonstração:

```bash
npm run seed
```

Inicie a aplicação:

```bash
npm start
```

Acesse no navegador:

`http://localhost:3000`

### Usuários de demonstração

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | admin@helpdesk.local | Admin12345 |
| Técnico | tecnico@helpdesk.local | Tecnico12345 |
| Solicitante | solicitante@helpdesk.local | Solicit12345 |

Essas credenciais são destinadas ao ambiente local de demonstração.

## Testes automatizados

O projeto utiliza Vitest e Supertest para testes unitários e de integração.

Execute os testes unitários:

```bash
npm run test:unit
```

Execute os testes de integração:

```bash
npm run test:integration
```

Execute todos os testes com cobertura:

```bash
npm run test:coverage
```

### Cobertura de código

A cobertura é gerada a partir dos testes automatizados. O badge no início deste README apresenta a cobertura de linhas registrada no relatório.

Para atualizar o badge após executar a cobertura:

```bash
npm run coverage:badge
```

## Testes End-to-End

O projeto utiliza Playwright para validar fluxos da aplicação, incluindo autenticação e operações de chamados.

Para executar os testes localmente:

```bash
npx playwright test --workers=1
```

## Teste não funcional

Foi utilizado K6 para realizar um teste de carga com o seguinte cenário:

- 5 usuários virtuais.
- Duração de 30 segundos.
- 149 requisições realizadas.
- 0% de requisições com falha.
- 100% dos checks aprovados.

O teste representa o cenário específico executado, não uma estimativa de capacidade máxima do sistema.

## Qualidade e integração contínua

O GitHub Actions executa automaticamente:

- ESLint.
- Testes unitários.
- Testes de integração.
- Testes com cobertura.

Um workflow separado executa os testes End-to-End com Playwright.

Os resultados podem ser acompanhados na aba **Actions** do repositório.

## Estrutura do projeto

```text
src/
  backend/
  frontend/
  shared/

tests/
  unit/
  integration/
  non-functional/

features/
docs/
.github/
  workflows/
```

## Documentação

A pasta `docs/` contém documentos do projeto, incluindo:

- Histórias de usuário.
- Requisitos e documentação do produto.
- Badge de cobertura de código.

## Repositório

[GitHub - HelpDesk Pro](https://github.com/samuelfranklin0111-bit/helpdesk-pro)