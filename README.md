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

## Licença
[MIT](LICENSE)
