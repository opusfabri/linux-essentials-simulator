# Simulador Linux Essentials

Um app gratuito para treinar para a prova **LPI Linux Essentials (exame 010, objetivos v2.0)**.
Roda inteiro no navegador: não precisa instalar nada, criar conta, usar IA nem ter servidor.

> A interface e o conteúdo estão em inglês, o mesmo idioma da prova.

## O que tem no app
- **Simulados**: 40 questões distribuídas pelos pesos oficiais dos objetivos, em 60 minutos.
- **Modos de treino**: por objetivo, revisão de erros, questões inéditas e testes rápidos.
- **Exercícios de terminal**: você digita comandos e saídas exatas num console simulado, e o app gera exercícios novos a cada rodada (chmod, cd, globs, cut, head/tail, links, códigos de saída).
- **Notas de estudo** e um **manual do terminal**, organizados por objetivo.
- **Painel** com critérios de prontidão, acerto por tópico e pontos fracos.

---

## Jeito mais fácil: abrir online (qualquer aparelho)
Abra no navegador:

**https://opusfabri.github.io/linux-essentials-simulator/**

Funciona no Windows, no Linux, no Android, no iPhone e no Mac, sem baixar nada.

---

## Windows

### Usar online
Abra o link acima no Edge, no Chrome ou no Firefox.

### Baixar para usar sem internet
1. Baixe o ZIP: **[linux-essentials-simulator-main.zip](https://github.com/opusfabri/linux-essentials-simulator/archive/refs/heads/main.zip)**.
   (Ou, na página do repositório, clique no botão verde **Code** e depois em **Download ZIP**.)
2. Abra a pasta **Downloads**, clique com o botão direito no arquivo ZIP e escolha **Extrair tudo...** → **Extrair**.
3. Entre na pasta extraída `linux-essentials-simulator-main` e dê dois cliques em **`index.html`**. O app abre no navegador.

> ⚠️ **Extraia antes de abrir.** Se você abrir o `index.html` de dentro do ZIP, sem extrair, o app aparece vazio.

**Dica:** para abrir mais rápido nas próximas vezes, clique com o botão direito no `index.html` → **Enviar para** → **Área de trabalho (criar atalho)**.

---

## Debian, Ubuntu, Linux Mint, Pop!_OS e derivados

### Usar online
Abra o link acima no seu navegador.

### Baixar pelo terminal (sem git)
```bash
cd ~
wget https://github.com/opusfabri/linux-essentials-simulator/archive/refs/heads/main.zip
unzip main.zip                # se faltar o unzip: sudo apt install unzip
xdg-open linux-essentials-simulator-main/index.html
```

### Baixar com git (facilita atualizar)
```bash
sudo apt install git          # se ainda não tiver
cd ~
git clone https://github.com/opusfabri/linux-essentials-simulator.git
xdg-open linux-essentials-simulator/index.html
```
Para pegar a versão mais nova depois:
```bash
cd ~/linux-essentials-simulator && git pull
```

### Baixar pelo navegador
Baixe o [ZIP](https://github.com/opusfabri/linux-essentials-simulator/archive/refs/heads/main.zip), clique com o botão direito nele → **Extrair aqui** e dê dois cliques no `index.html`.

---

## Android

Use a **versão online**:

1. Abra **https://opusfabri.github.io/linux-essentials-simulator/** no Chrome.
2. Para deixar um ícone na tela inicial: toque no menu **⋮** → **Adicionar à tela inicial** → **Adicionar**.

A partir daí, o app abre pelo ícone como se fosse um aplicativo.

> No Android é preciso **internet** para abrir o app. O navegador do celular não carrega direito um site baixado em arquivos, então a versão para baixar não funciona lá.
> Dica: os exercícios de terminal pedem bastante digitação. Num celular, deitar a tela (modo paisagem) ajuda.

---

## Onde fica o meu progresso?
O progresso (simulados, acertos, histórico) fica guardado **no próprio navegador**, no aparelho onde você está estudando. Por isso:
- Ele **não passa** de um aparelho para outro, nem de um navegador para outro (por exemplo, do Chrome para o Firefox).
- **Limpar os dados de navegação** do navegador apaga o progresso.
- No Windows e no Linux, continue abrindo o app **sempre do mesmo jeito** (sempre online, ou sempre pela mesma pasta baixada). Online e baixado contam como lugares diferentes, então cada um guarda o seu próprio progresso.

---

## Conteúdo
O repositório traz o app com **um pequeno exemplo de cada tipo de conteúdo**, escrito do zero.
Mais conteúdo original vai ser adicionado, um tópico por vez.

Para o material oficial completo, use o
[LPI Learning Materials](https://learning.lpi.org/en/learning-materials/learning-materials/), que é gratuito.
Este projeto não é afiliado nem endossado pelo Linux Professional Institute.
Os objetivos e pesos da prova vêm dos
[objetivos oficiais](https://wiki.lpi.org/wiki/Linux_Essentials_Objectives_V2.0).

### Para adicionar o seu próprio conteúdo
Cada tipo de conteúdo é um arquivo JavaScript simples, listado no `index.html`. Copie o exemplo, mantenha o formato e inclua o arquivo novo no `index.html`:

| Tipo | Exemplo | Variável global |
|---|---|---|
| Questões de prova | `questions/example.js` | `window.QB` |
| Notas de estudo | `study/example.js` | `window.STUDY` |
| Manual do terminal | `terminal/handbook-example.js` | `window.TSTUDY` |
| Exercícios de terminal | `terminal/drills-example.js` | `window.TDRILL` |

Cada arquivo começa com um comentário que explica os campos.

---

## Aumentar o banco de questões com o Claude, a partir do material oficial (uso pessoal)

Dá para pedir ao [Claude Code](https://code.claude.com/docs/en/setup) que leia o PDF oficial da LPI e gere mais questões, notas e exercícios **só para você**, no seu computador.

> ⚖️ **Por que "só para você"?** O material da LPI é licenciado como
> [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/deed.pt-br): você pode usá-lo e adaptá-lo para estudar,
> mas **não pode compartilhar** o que criar a partir dele. Por isso, esse conteúdo vai para arquivos `local.js`, que o Git ignora
> e que o app carrega só na sua cópia. **Não publique esses arquivos** nem o PDF (em fork, site, grupo etc.).

### O que você precisa
- Um **computador com Windows, Linux ou macOS**. No Android não funciona, porque o Claude Code roda no terminal do computador.
- Uma **conta Claude com acesso ao Claude Code** (plano pago ou créditos de API).
- O app **baixado**, de preferência com `git clone`: veja as seções [Windows](#windows) e [Debian](#debian-ubuntu-linux-mint-pop_os-e-derivados) acima.
  O conteúdo local só aparece na **cópia baixada**. A versão online não enxerga os arquivos do seu computador.

### Passo 1: instalar o Claude Code
**Linux / macOS / WSL:**
```bash
curl -fsSL https://claude.ai/install.sh | bash
```
**Windows (PowerShell):**
```powershell
irm https://claude.ai/install.ps1 | iex
```
Depois rode `claude doctor` para conferir a instalação. Se algo der errado, veja a [documentação oficial de instalação](https://code.claude.com/docs/en/setup).

### Passo 2: baixar o material oficial
1. Entre em **[learning.lpi.org](https://learning.lpi.org/en/learning-materials/learning-materials/)** e abra o material do **Linux Essentials** na **versão 2.0** (exame 010).
2. Baixe o **PDF** e salve **dentro da pasta do app** (por exemplo, `linux-essentials-simulator/material.pdf`).
   O `.gitignore` já bloqueia qualquer `*.pdf`, então ele não vai parar no Git por engano.

### Passo 3: abrir o Claude na pasta do app
**Linux:**
```bash
cd ~/linux-essentials-simulator
claude
```
**Windows:** abra a pasta do app no Explorador, clique na barra de endereço, digite `powershell`, aperte Enter e rode `claude`.

Na primeira vez, ele pede para você fazer login na sua conta Claude.

### Passo 4: pedir as questões
Cole um pedido como este, trocando o **objetivo** e a **quantidade**:

```text
Leia o arquivo material.pdf (material oficial da LPI, Linux Essentials 2.0) na parte do
objetivo 013.2 e crie 15 questões novas para esse objetivo.

Regras:
- Grave em questions/local.js, no mesmo formato de questions/example.js
  (window.QB = window.QB || []; window.QB.push(...)). Se o arquivo já existir, acrescente
  sem apagar as questões que já estão lá.
- Questões em inglês, no estilo da prova LPI: maioria de escolha única, algumas de
  múltipla escolha ("Choose TWO") e algumas de completar (fill in the blank).
- Pelo menos 5 opções em cada questão, com distratores plausíveis, e uma explicação curta em "e".
- Não copie frases do PDF: escreva com suas palavras.
- Sempre que a questão envolver o comportamento de um comando, rode o comando no bash
  para confirmar a resposta antes de gravar.
- Não altere nenhum outro arquivo.
```

Para os outros tipos de conteúdo, o pedido é parecido. Basta trocar o destino:

| Quero... | Arquivo de destino | Formato de referência |
|---|---|---|
| Mais questões de prova | `questions/local.js` | `questions/example.js` |
| Notas de estudo de um objetivo | `study/local.js` | `study/example.js` |
| Um módulo novo do manual do terminal | `terminal/handbook-local.js` | `terminal/handbook-example.js` |
| Mais exercícios de terminal | `terminal/drills-local.js` | `terminal/drills-example.js` |

> Nos exercícios de terminal, peça também que os `id` comecem com `local-` e que o campo `m` seja o `id` de um módulo do manual que exista.

### Passo 5: usar
Recarregue o `index.html` no navegador (F5). As questões novas aparecem em **Question bank** e entram nos simulados e treinos.

### Dicas
- **Revise o que o Claude gerou.** Ele pode errar. Se uma questão estiver estranha, peça: *"revise as questões do objetivo 013.2 em questions/local.js e corrija as que estiverem erradas"*.
- **Vá por objetivo.** Pedidos menores (10 a 20 questões de um objetivo por vez) dão questões melhores que "crie 200 questões".
- **Use os pesos da prova:** os objetivos de peso 3 e 4 (013.2, 013.3, 012.1, 014.3) merecem mais questões. Veja a aba **About the exam**.
- **Ao atualizar o app** com `git pull`, os seus arquivos `local.js` continuam lá. Se você usa o ZIP, copie os arquivos `local.js` para a pasta nova antes de apagar a antiga.

## Licença
[MIT](LICENSE)
