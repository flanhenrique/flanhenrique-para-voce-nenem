# Para Você, Neném ♡

Uma pequena aventura romântica em pixel art, feita por Henrique.

Use os botões na tela, as setas ou WASD para encontrar cinco corações. Depois, encontre o outro personagem perto da lua. O botão de som controla a música e os efeitos. A melodia instrumental é original e sintetizada no navegador.

[Jogar Para Você, Neném ♡](https://flanhenrique.github.io/flanhenrique-para-voce-nenem/)

## Rodar localmente

Execute `python3 -m http.server 8000` na raiz e visite `http://localhost:8000/`.

## Publicação

O projeto usa HTML, CSS, JavaScript e Canvas. Os arquivos são locais, e o site é estático. No repositório público do GitHub, a origem do Pages é **Deploy from a branch**, com a branch **main** e o diretório **/(root)**, disponíveis no GitHub Free.


## Painel privado de atividade

O painel em `painel.html` mostra visitas, retornos no mesmo navegador, tempo com a página visível e eventos da partida. O horário exibido é o de Manaus. Os apelidos são autodeclarados, e jogadores que escolhem jogar sem compartilhar não aparecem.

O jogo e o painel são estáticos. O Supabase recebe os registros de quem optar por compartilhar. A chave em `game-data.js` é publicável. As permissões no banco permitem gravação pelo jogo e limitam a leitura à conta de administração com e-mail verificado. Senhas e chaves privadas não fazem parte do código.
