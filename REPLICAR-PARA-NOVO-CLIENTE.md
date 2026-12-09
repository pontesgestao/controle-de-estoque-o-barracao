# Replicar este sistema para um novo cliente

O roteiro completo e atualizado (contagem, painel DRE/CMV com login, compras, despesas, contas a pagar, cardápio com fichas técnicas, organograma e fechamento do iFood) está em **[INSTRUCOES-PARA-AGENTE.md](INSTRUCOES-PARA-AGENTE.md)**.

## Como começar

1. Crie o repositório novo a partir deste (Template → **Include all branches**) e um repositório vazio para o organograma.
2. Libere o acesso do Claude: https://github.com/apps/claude/installations/select_target
3. Em **claude.ai/code**, abra uma **sessão nova** só com o repositório novo e envie:

> Este repositório é uma cópia de um sistema que fiz para outro cliente. Agora ele é do cliente **[NOME DO CLIENTE]**. Leia o arquivo `INSTRUCOES-PARA-AGENTE.md` e siga o passo a passo. Comece me pedindo as informações do cliente.

Use uma sessão do Claude, uma planilha, um projeto do Apps Script e uma chave da API da Anthropic **por cliente**. Nunca reaproveite os de outro cliente.
