# Contribuindo

Obrigado pelo interesse! Ideias, relatos de problemas e pull requests são bem-vindos.

## Relatando problemas

Abra uma *issue* com:

- versão do add-on e do Home Assistant;
- o que você fez e o que esperava;
- o log do add-on (**Configurações ▸ Apps ▸ Amigo Secreto ▸ Registro**). **Apague números de telefone e nomes antes de colar.**

## Estrutura

```
amigo_secreto/
├── config.yaml        opções e metadados do add-on
├── Dockerfile         imagem (Node.js 20+)
├── DOCS.md            documentação exibida no Home Assistant
├── CHANGELOG.md       histórico de versões
├── translations/      textos das opções (pt-BR, en)
└── src/
    ├── index.js       orquestra: participantes, sorteio e envio
    ├── sorteio.js     o sorteio (sem dependências)
    ├── whatsapp.js    conexão com o WhatsApp (Baileys)
    ├── web.js         painel (Ingress)
    └── util.js        opções, arquivos, números e mensagem
```

## Rodando fora do Home Assistant

```bash
cd amigo_secreto
npm install
DADOS_DIR=/tmp/amigo PORTA=8099 node src/index.js
```

O painel só aceita conexões locais (127.0.0.1) e da rede interna do Home Assistant. Abra `http://127.0.0.1:8099`.

## Regras do projeto

- **O resultado nunca pode aparecer no painel, na API nem no log.** Qualquer mudança precisa manter isso.
- Mensagens para o WhatsApp sempre uma de cada vez, com pausa aleatória.
- Textos do painel em português claro; mantenha as traduções das opções em `translations/`.
- Ao mudar o comportamento, atualize `DOCS.md`, `CHANGELOG.md` e a versão em `config.yaml`.

## Ideias para o futuro

- Pares proibidos (ex.: casais não se tirarem).
- Não repetir quem cada um tirou no ano anterior.
- Lista de desejos de cada participante.
- Tradução do painel para inglês e espanhol.
