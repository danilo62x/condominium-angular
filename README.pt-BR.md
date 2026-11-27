# Condomínio / Angular

[Read in English](./README.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE) ![Free](https://img.shields.io/badge/price-free-brightgreen)

Gestão de condomínio em Angular 19 + Tailwind: página pública com áreas comuns, avisos e documentos abertos; administração com unidades e frações ideais, geração da cota do mês por rateio da fração — a soma das cotas fecha com a despesa e a tela mostra a conferência —, juros de atraso calculados com a memória à vista, reserva de área comum que recusa conflito dizendo com qual reserva bate, assembleia com voto ponderado pela fração em que unidade inadimplente não vota e a ata só sai com quórum, ocorrências com prazo por prioridade, e prestação de contas comparada com o previsto. i18n pt-BR/en/es, PWA, dark mode.

## Destaques

- Cota rateada pela fração ideal, com conferência
- Juros de atraso calculados, não gravados
- Assembleia com voto ponderado e quórum
- Reserva que recusa conflito de horário
- i18n pt-BR/en/es, PWA, dark mode

## Telas em destaque

- Cotas: Rateio e inadimplência
- Assembleia: Voto ponderado e quórum
- Reservas: Calendário e conflito
- Prestação: Receita × despesa

## Stack

- Angular 19
- TypeScript
- Tailwind CSS v4
- Transloco
- ApexCharts
- RxJS

## Requisitos

- Node.js 20 ou mais novo, com npm

## Como rodar

```bash
npm install
npm run dev
```

O servidor de desenvolvimento mostra a URL local para abrir.

Conta de demonstração:

- `sindico@portaria.com` / `demo123`

## Build de produção

```bash
npm run build
```

Gera o pacote de produção em `dist/`; para conferir localmente, `npm run preview`. Qualquer hospedagem estática serve; para as rotas no cliente, redirecione caminhos desconhecidos para `index.html`.

## Estrutura do projeto

```
src/app/
├── components/  app, cd, layout, ui
├── core/  data, guards, services
├── lib/
├── pages/  app, public
```

## Outras tecnologias

Este template também existe em outras 4 tecnologias, com as mesmas telas e a mesma identidade visual. Todas são gratuitas:

- React 19: https://github.com/danilo62x/condominium-react
- Vue 3: https://github.com/danilo62x/condominium-vue3
- Laravel 11: https://github.com/danilo62x/condominium-laravel
- HTML estático: https://github.com/danilo62x/condominium-html

Mais templates gratuitos (painéis admin, sistemas por segmento e apps Flutter): https://github.com/danilo62x?tab=repositories

## Licença

[MIT](./LICENSE), copyright 2026 Danilo Quinelato.
