# Instruções para o agente: montar o sistema completo para um novo cliente

> **Agente:** este arquivo descreve um sistema de gestão para restaurantes/delivery que já está em uso por outro cliente. A tarefa é montar **o mesmo sistema, com todas as funções**, para um cliente novo. Os dados, a planilha, o script do Google e os logins são **novos**: nada do cliente anterior pode aparecer (nomes, preços, salários, lojas, links, IDs de planilha).
>
> Converse em **português e em linguagem simples**. O usuário não é programador. Faça um commit por etapa e publique (`git push`) ao final de cada uma.

---

## 1. Visão geral do sistema

| Peça | Onde fica | Quem usa | O que faz |
| --- | --- | --- | --- |
| **App de contagem** | GitHub Pages, ramo `main`: `index.html`, `css/`, `js/`, `img/` | Gerentes, no celular, sem login | Contagem de estoque por categoria. Gera PDF para o WhatsApp. |
| **Script da planilha** | Apps Script dentro da planilha (`apps-script/Codigo.gs`) | O app de contagem | Recebe as contagens e grava nas abas **Resumo** e **Contagens**. Entrega ao app os **Produtos novos**. |
| **Painel DRE/CMV** | Projeto Apps Script **separado** (ramo `painel-dre`, pasta `painel-dre/`). A tela também fica publicada no GitHub como `painel.html`. | Dono, sócio e funcionária de compras, com login e senha | Resultado/CMV, Compras (nota fiscal lida por IA), Despesas, Contas a pagar (boleto lido por IA e aviso no Telegram), Custos, Contagens, Configurações e usuários. |
| **Cardápio / precificação** | `cardapio.html` no `main` (GitHub Pages) | Só administradores (mesmo login do painel) | Margem por produto e cenário do iFood, fichas técnicas, insumos com preço editável, embalagem, desconto da loja, fotos e histórico. |
| **Organograma** | Repositório separado (`organograma-NOMEDOCLIENTE`, `index.html`) | Só administradores (mesmo login) | Árvore de cargos, setores, turnos, pessoas, carga horária, intervalo e salário. Exporta PDF. |

```
Celular do gerente ─▶ Script da planilha ─▶ Planilha Google (privada) ◀─ Painel (Apps Script, "Eu" / "Qualquer pessoa")
                                                   ▲                         ▲   (login próprio: usuário + senha)
                      Foto da nota/boleto ─▶ IA ───┘     painel.html, cardapio.html e organograma (GitHub Pages)
                                                           falam com o painel por doPost + token
```

**Regra de ouro: o repositório é público.** Preço, custo, salário, faturamento, nome de funcionário, chave de API e token **nunca** vão para o código. Tudo isso fica na planilha privada, atrás do login. O código só tem a URL `/exec` do painel, e ela não dá acesso a nada sem login.

---

## 2. O que pedir ao usuário (Passo 0, tudo de uma vez)

1. **Nome do cliente** e **segmento** (restaurante, hamburgueria, pizzaria, marmitas, sorveteria…).
2. **Logo** (imagem ou PDF). A identidade visual sai dela.
3. **Lojas/unidades.** Também os **nomes das lojas no iFood**, como aparecem nos relatórios, para o fechamento.
4. **Produtos da contagem de estoque**, por categoria, com a unidade de contagem (un, pacote, caixa, fardo, kg…). Diga se cada loja tem lista própria. Corrija a ortografia e mostre as correções.
5. **Usuários do painel:** nome, usuário e papel. Os papéis são `admin` (tudo) e `compras` (só Compras, Despesas e Contas a pagar). **Senhas não vêm pela conversa:** o próprio usuário cria cada uma na tela de Configurações.
6. **Taxas do iFood:** comissão %, taxa de cartão %, antecipação %, comissão variável (se houver), entrega grátis (valor fixo por pedido), pedido mínimo e embalagem padrão por produto (R$).
7. **Cardápio:** exportação do cardápio do iFood (JSON/CSV com nome, preço, "preço de", categoria, foto) **e/ou** fichas técnicas (xlsx/docx/pdf) com insumos e quantidades.
8. **Estrutura da equipe** para o organograma: setores, cargos, turnos e cargas horárias.

> **Nunca adivinhe custo.** Se faltar o custo de um produto ou insumo, pergunte ao usuário. Deixe o campo vazio e liste o que está pendente.

---

## 3. Passo a passo

### Passo 1 — Repositórios (o usuário faz, o agente orienta)
- O agente **não consegue criar repositórios nem ativar o GitHub Pages**. Peça ao usuário para:
  1. Criar `controle-de-estoque-NOMEDOCLIENTE` a partir deste repositório (Template → **Include all branches**, para levar o ramo `painel-dre`).
  2. Criar `organograma-NOMEDOCLIENTE`, vazio e público.
  3. Dar acesso ao app do Claude nos dois: https://github.com/apps/claude/installations/select_target
  4. Ativar o Pages: Settings → Pages → Branch `main` / `(root)` em cada um.

### Passo 2 — Limpeza e identidade visual
- Troque o nome do cliente anterior em todos os arquivos. Confira com
  `git grep -i "<nome do cliente anterior>\|<usuário do GitHub anterior>"`: não pode sobrar nada.
- Gere `img/logo.png` (fundo transparente, ~600 px) e os ícones `icon-180/192/512.png`. Comprima os PNGs.
- Tire as cores da marca da logo e troque as cores em:
  - `css/estilo.css` (`:root`)
  - `index.html` (`theme-color`) e `manifest.webmanifest`
  - `js/pdf.js`
  - `apps-script/Codigo.gs` (cabeçalho das abas)
  - `painel-dre/Painel.fonte.html` (`:root` e `CORES_LOJA`)
  - `painel-dre/Codigo.gs`
  - `cardapio.html`
  - o organograma

  As cores das lojas nos gráficos precisam passar no validador da skill **dataviz**.
- **Chaves de `localStorage` com prefixo do cliente novo**, para dois clientes no mesmo celular não se misturarem:
  - `js/app.js`
  - login compartilhado `NOMEDOCLIENTE-painel-login-v1`, **igual** em `Painel.fonte.html`, `cardapio.html` e no organograma
  - preferências do cardápio
- `js/config.js`: zere o `URL_PLANILHA` (`''`) e preencha `UNIDADES`. `js/produtos.js`: lista do cliente.
- Em `Painel.fonte.html`, `cardapio.html` e no organograma: zere `URL_API` (`''`) e troque os `data-link` do menu (Cardápio ↗ e Organograma ↗) pelos endereços GitHub Pages novos.
- `painel-dre/Codigo.gs`: troque `URL_TELA`, `PASTA_FOTOS`, o título do `doGet` e o **nome e segmento do cliente nos prompts da IA** (`lerNota_`, `lerDespesa_` e `lerBoleto_`).
- Depois de editar `Painel.fonte.html`, rode `python3 painel-dre/montar.py`, que gera o `Painel.html`. Copie o resultado para `painel.html` no ramo `main`.
- Aumente `?v=N` nos arquivos JS/CSS a cada mudança, por causa do cache do celular.

### Passo 3 — Planilha e script da contagem (o usuário faz)
1. sheets.new → Extensões → Apps Script → colar `apps-script/Codigo.gs` → executar **configurar** uma vez.
2. Implantar como **App da Web**, com Executar como: **Eu** e Quem pode acessar: **Qualquer pessoa**.
3. O usuário envia o link `/exec`. Coloque-o em `js/config.js` e publique.
4. Fazer uma contagem de teste, conferir que ela chegou e apagar as linhas de teste.

### Passo 4 — Painel (o usuário faz, o agente orienta)
1. script.google.com → **Projeto novo e separado** (nunca dentro da planilha). Colar `painel-dre/Codigo.gs` e criar o arquivo HTML **`Painel`** com `painel-dre/Painel.html`.
2. Implantar como App da Web, com Executar como: **Eu** e Quem pode acessar: **Qualquer pessoa**.
   - É "Qualquer pessoa" porque o login é próprio (usuário + senha). Isso evita o erro do Google com várias contas logadas.
   - Sem login, nenhuma função responde.
3. O usuário envia a URL `/exec`. Coloque-a em `URL_API` no `Painel.fonte.html`, no `cardapio.html` e no organograma, depois publique.
4. Primeira entrada: abrir o link do Apps Script com a conta Google dona. Ela entra como admin automaticamente.
5. Em **Configurações**:
   - Colar o link da planilha.
   - Colar a **chave da API da Anthropic** (console.anthropic.com → API Keys). **Peça para o usuário colar direto na tela, nunca na conversa.**
   - Criar os usuários (usuário, nome, papel e senha com no mínimo 8 caracteres).
6. **Telegram (opcional, contas a pagar):** o usuário cria o bot com o @BotFather e cola o token **na tela de Configurações**, nunca na conversa. Depois manda uma mensagem ao bot, liga o aviso diário e escolhe a hora.
7. Toda mudança no `Codigo.gs` exige **Implantar → Gerenciar implantações → Editar → Nova versão**. Assim o URL continua o mesmo. Uma implantação nova muda o URL. Ao mudar o servidor de um jeito que a tela dependa, aumente `VERSAO_SERVIDOR`: a tela avisa quando o código colado está velho.

### Passo 5 — Carregar os dados do cliente
- **Cardápio:** importar a exportação do iFood para a aba `Cardápio` (loja, produto, categoria, ordem, preço, "preço de", status, foto). Itens que estão nos relatórios de venda mas não no cardápio: perguntar se excluem ou pausam.
- **Insumos:** aba `Insumos` (ID `i001…`, nome, unidade, preço por unidade).
  - "Preço cheio" é o preço do kg, da unidade ou do litro.
  - Quando a ficha só traz o custo total, o preço é **custo ÷ quantidade**.
- **Fichas técnicas:** aba `Fichas técnicas` (loja, produto, insumo ID, insumo, quantidade).
  - O CMV do produto = Σ quantidade × preço do insumo. O servidor recalcula sozinho quando uma ficha ou um preço muda (`recalcularCmvFichas_`).
  - **Se o custo é o mesmo em todas as lojas, copie a ficha para todas.** Assim uma mudança de preço vale em todo lugar.
  - Combos de N unidades do mesmo produto = a ficha do produto × N.
  - Escreva as quantidades com vírgula decimal, como a planilha em português espera.
- **Equipe/organograma:** aba `Equipe`, preenchida pelo próprio organograma.
- **Custos da contagem:** aba `Custos` no painel. Cada compra lançada também atualiza o custo.

### Passo 6 — Testar antes de entregar
- Playwright já vem no ambiente (`require('playwright')`). Não reinstale.
- Simule o servidor:
  - um Node local que responde `doPost` para as páginas do GitHub;
  - `google.script.run` falso para o `Painel.html`.
- Teste em tela de celular (390 × 844 e iPhone SE). Nada pode transbordar a largura.
- Roteiro mínimo:
  - **Contagem:** as três formas de contar, "Não contei esta categoria", "Não trabalho com este produto", envio e PDF.
  - **Login:** senha errada e bloqueio após 5 erros (15 min), além do papel `compras` vendo só as 3 abas dele.
  - **Painel:** CMV de um produto conferido à mão (estoque inicial + compras − estoque final).
  - **Compras e despesas:** nota lida, conferida e salva; despesa salva (não soma no CMV).
  - **Contas:** boleto lido, marcar como paga.
  - **Cardápio:**
    - editar preço, embalagem (no formulário e direto na linha da conta) e desconto da loja;
    - ficha com busca de insumo, "Copiar ficha de…" e "+ Cadastrar novo insumo";
    - histórico.
  - **Organograma:** adicionar uma pessoa, recarregar e conferir que ela continua lá.

---

## 4. Regras de negócio (não mude sem o usuário pedir)

### Contagem e CMV do painel
```
CMV   = estoque inicial + compras − estoque final      (valorizado pelo custo vigente na data)
CMV % = CMV ÷ faturamento        Lucro bruto = faturamento − CMV
```
- Compras entram no período se a data for **≥ dia da contagem inicial** e **< dia da contagem final**. Contagem feita **a partir das 14h** já inclui as compras do dia, então o corte passa para o dia seguinte.
- Categoria "não contada" em qualquer ponta fica fora do período, com aviso. "Não trabalho com este produto" conta zero.
- Item da nota inclui **IPI e ICMS-ST**. Frete ou imposto que sobrar → botão "Distribuir entre os itens".
- **Unid./emb.** = quantas unidades *contadas* vêm na embalagem (pacote com 6 = 6; galão de 7 kg = 1). Peso não entra nesse campo.
- Itens "Fora do estoque" (sacola, guardanapo, saco de lixo…) não entram no CMV. Confira sempre a quantidade da embalagem: já aconteceu um pacote de 100 sacos ser lançado como R$ 100 por unidade.
- **Despesas** (gás, material de construção, manutenção…) ficam numa aba própria e **não somam no CMV**.

### Cardápio (precificação iFood)
- t = comissão % + cartão % + antecipação %
- Pedido normal: `lucro = (preço − desconto da loja)·(1 − t) − entrega grátis − comissão variável − CMV − embalagem`
- `margem = lucro ÷ (preço − desconto)`
- Bebidas, Sobremesas e Adicionais não pagam a taxa por pedido.
- Produto marcado como **"Sem entrega grátis"** (ex.: vendido numa ação/plataforma que não dá taxa grátis) não paga a entrega.
- **Cores da margem:** verde ≥ 25%, amarelo de 10% a 25%, vermelho < 10%.
- **Embalagem:** padrão por produto definido nas taxas. Cada produto pode ter valor próprio, editável no formulário ou direto na linha "Embalagem" da conta.
- **Histórico:** toda mudança de preço, CMV, ficha, insumo ou taxa vai para `Cardápio histórico`. Essa aba só recebe linhas novas e tem proteção com aviso, para nunca perder dado.

### Login
- O token é `base64(dados).HMAC` e vale 30 dias.
- A senha é guardada como hash com sal (300 iterações). Depois de 5 erros, o usuário fica bloqueado por 15 min.
- Usuários e segredos ficam nas Propriedades do Script, **nunca** na planilha nem no código.
- O login é o mesmo para painel, cardápio e organograma: mesma chave de `localStorage`, mesma origem `usuario.github.io`.

---

## 5. Fechamento mensal do iFood (feito pelo agente, na conversa)

O usuário envia os relatórios de vendas do iFood (xlsx, um por loja) e pede "o fechamento do mês e o CMV".

1. **Venda** = "Valor Total" de cada item. O iFood já soma os complementos no item.
2. **Custo do item** = CMV da aba `Cardápio` da loja, casando pelo nome do produto. Em ordem de preferência:
   1. ficha técnica;
   2. valor informado pelo usuário;
   3. custo histórico.

   Produto sem custo → **perguntar**, nunca estimar.
3. **Complementos:** só soma custo nos complementos **pagos** (valor > R$ 0,05) que são acréscimo de verdade (hambúrguer extra, queijo, refrigerante, batata). Fica fora:
   - complemento de R$ 0 (escolhas do combo ou da marmita);
   - sabores e metades de pizza (já estão no custo da pizza);
   - massa.

   **Não duplique custo entre item principal e complemento.**
4. **Embalagem** = quantidade de produtos vendidos × embalagem do painel. Pergunte se bebidas em lata ou garrafa levam embalagem.
5. Entregue um xlsx com as abas Resumo (por loja e total, comparando com o mês anterior), Itens, Complementos com custo e Sem custo. Diga quais custos são de ficha e quais são estimativa do usuário.
6. Se o usuário informar o **repasse** (o que caiu na conta), monte:

   | | Valor | % do faturamento |
   |---|---|---|
   | Faturamento | soma das vendas | 100% |
   | CMV | | |
   | Embalagem | | |
   | Repasse | | |
   | **Lucro líquido** | repasse − CMV − embalagem | |

   Redija também uma mensagem curta (estilo WhatsApp) para o sócio com esses números. Avise que o valor ainda não desconta folha e despesas fixas.

---

## 6. Lições aprendidas (evite repetir)

- **Rede do ambiente:** o agente não acessa sites do Google nem o `github.io`. Teste com simulação e peça ao usuário para conferir o resultado real.
  - Para ler e gravar a planilha, use o conector Google Sheets, se estiver disponível.
  - Gravar dados pessoais (nomes, salários) exige pedido explícito do usuário.
- **Foto no Drive "Você precisa ter acesso":** a pasta de fotos precisa ser compartilhada com os editores da planilha.
- **Várias contas Google logadas** (`/u/1/` no endereço) quebram o link do Apps Script. Foi por isso que o login passou a ser por usuário e senha.
- **Link colado errado:** já colaram HTML no campo do link. Peça para copiar direto da barra de endereço.
- **Planilha com poucas colunas:** ao adicionar colunas novas numa aba existente, aumente a grade antes de gravar (appendDimension).
- **Celular:** `<datalist>` não aparece em muitos celulares. Use a lista de sugestões própria, com `position: fixed` calculado pelo campo, para não ser cortada por contêiner com rolagem.
- **Campos numéricos:** mostre sempre com vírgula e duas casas ("1,00", "0,80").
- **Consultas grandes à planilha:** leia a faixa toda de uma vez. Para gravar em linhas espalhadas, grave um bloco contínuo com `null` nas células que não mudam.
- **Segredos:** nunca peça nem aceite chave de API, senha ou token na conversa. O usuário cola direto na tela de Configurações.
