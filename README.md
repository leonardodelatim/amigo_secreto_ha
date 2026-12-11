# 🎁 Amigo Secreto para Home Assistant

[![Add-on do Home Assistant](https://img.shields.io/badge/Home%20Assistant-add--on-41BDF5?logo=home-assistant&logoColor=white)](https://www.home-assistant.io/addons/)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)](LICENSE)

Add-on do Home Assistant que faz o **sorteio do amigo secreto** e manda para cada participante, **no WhatsApp dele**, só o nome de quem ele tirou. Ninguém tira a si mesmo, e o resultado **nunca aparece no painel**.

*[English below](#english)*

## Recursos

- 📱 Conecta um WhatsApp como **aparelho conectado** (QR Code no painel), sem API paga.
- 👥 **Importa os participantes de um grupo do WhatsApp** ou cadastra à mão.
- 🙋 O **organizador também pode participar**: recebe o próprio resultado na conversa consigo mesmo, e os resultados dos outros são apagados do WhatsApp dele logo depois de enviados.
- ✏️ Mensagem personalizável, com prévia: nome do evento, valor, data da troca e instruções (por exemplo, tamanhos e sugestão de presente).
- 🧪 **Envio de teste** para um número, sem sortear nada.
- 🔁 Envio um por vez, com pausas aleatórias, e **reenvio** para quem falhou ou para uma pessoa, sem revelar o resultado.
- 🔄 **Descartar e avisar** ou **descartar e sortear de novo**: quem recebeu o resultado antigo é avisado (e, se quiser, o grupo também).
- 🔐 Resultado guardado **criptografado**, com a chave fora dos backups do Home Assistant.
- 🛡️ Limite de participantes configurável e tempo estimado de envio, para não parecer envio em massa.

## Instalação

[![Adicionar o repositório ao Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fleonardodelatim%2Famigo_secreto_ha)

Ou manualmente:

1. **Configurações ▸ Apps (Add-ons) ▸ Loja ▸ ⋮ ▸ Repositórios**.
2. Adicione `https://github.com/leonardodelatim/amigo_secreto_ha`.
3. Instale **Amigo Secreto**, inicie e abra o painel **Amigo Secreto** no menu lateral.

Funciona em amd64, aarch64 (Raspberry Pi 4/5) e armv7.

## Uso em 5 passos

1. Leia o QR Code com o WhatsApp do organizador.
2. Importe os participantes de um grupo (ou cadastre) e confira os nomes.
3. Ajuste a mensagem e veja a prévia.
4. Envie um teste para o seu número.
5. Clique em **🎲 Sortear e enviar**.

📖 Documentação completa, incluindo limites e privacidade: [DOCS.md](amigo_secreto/DOCS.md)

## Quantos participantes?

O sorteio não tem limite prático; o limite é o WhatsApp, que pode bloquear números que mandam muitas mensagens seguidas. Até 30 pessoas o risco é muito baixo; o padrão bloqueia acima de 100 e avisa a partir de 50. Detalhes em [Quantos participantes?](amigo_secreto/DOCS.md#quantos-participantes).

## Privacidade

O painel nunca mostra quem tirou quem, e o resultado guardado no add-on fica criptografado, com a chave fora dos backups. Como as mensagens saem do número do organizador, ele pode ver uma mensagem no instante do envio se estiver com a conversa aberta; para sigilo total, conecte o add-on a outro número. Veja [Privacidade](amigo_secreto/DOCS.md#privacidade-o-que-fica-secreto-e-o-que-não-fica).

## Contribuindo

Ideias, problemas e pull requests são bem-vindos. Veja [CONTRIBUTING.md](CONTRIBUTING.md).

---

## English

Home Assistant add-on for **Secret Santa** draws. Each participant receives, **on their own WhatsApp**, only the name of the person they drew. Nobody draws themselves and the result is **never shown in the panel**.

**Features:** WhatsApp linked as a device via QR code (no paid API) · import participants from a WhatsApp group · the organizer can take part too (their own result goes to their "message yourself" chat; everyone else's is deleted from the organizer's WhatsApp right after sending) · customizable message with preview · test message · one-by-one sending with random pauses, retries and per-person resend · cancel a draw notifying everyone who received it, or redraw with a single "this replaces the previous draw" message · configurable participant limit.

**Install:** add `https://github.com/leonardodelatim/amigo_secreto_ha` as a repository in the add-on store and install **Amigo Secreto**.

**Limits:** the draw itself has no practical limit; WhatsApp does. Up to ~30 people is very low risk; by default draws above 100 are blocked and a warning is shown from 50.

**Privacy:** the panel never shows who drew whom, and the stored result is encrypted (AES-256-GCM) with the key excluded from Home Assistant backups. Because messages are sent from the organizer's number, an organizer staring at an open chat could glimpse a message as it is sent; for full secrecy, link the add-on to a separate number.

The panel and documentation are in Portuguese (Brazil); contributions with translations are welcome.

> This project is not affiliated with WhatsApp or Meta. It uses [Baileys](https://github.com/WhiskeySockets/Baileys), an unofficial WhatsApp Web library. Use it responsibly, for small groups of people you know.

## Licença / License

[MIT](LICENSE)
