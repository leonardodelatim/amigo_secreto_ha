# Changelog

## 1.0.4

- Descartar um sorteio agora tem três modos: **avisar** (quem recebeu ganha um aviso de cancelamento), **sortear de novo** (cada pessoa recebe uma só mensagem, com o novo nome e o aviso de substituição no topo) e **sem aviso**.
- Opção de também avisar no grupo de onde os participantes foram importados.
- Textos dos avisos editáveis no modelo avançado.
- Exclusão do WhatsApp do organizador mais confiável: o pedido de apagar vai para o número e para o identificador LID da conversa, e é repetido depois de 8 e de 25 segundos (o celular às vezes recebia o pedido antes da mensagem e o ignorava).
- O painel lembra o organizador de conferir o WhatsApp depois do envio.
- Confirmação de entrega: o painel mostra se cada mensagem foi enviada, entregue no celular ou lida, e avisa quando passaram 3 minutos sem a entrega ser confirmada.
- **Reenviar** e **Reenviar para quem falhou** renovam a sessão de criptografia antes de enviar (resolve mensagens que chegam como "Aguardando mensagem" ou não aparecem). A segunda tentativa automática de um envio também renova a sessão.
- O log registra quando um celular pede a mensagem de novo.

## 1.0.3

- O resultado do sorteio e as mensagens guardadas para reenvio passam a ficar criptografados (AES-256-GCM).
- A chave fica num arquivo separado, fora dos backups do Home Assistant, e é trocada sempre que um sorteio é descartado.

## 1.0.2

- Limite de participantes configurável (`max_participantes`, padrão 100) e aviso a partir de 50 pessoas.
- Tempo estimado de envio no painel e na confirmação do sorteio.
- O resultado é apagado do WhatsApp do organizador em menos de 1 segundo (antes, 2,5 a 5 segundos).
- Nova opção `esquecer_resultado_apos_envio`: depois que cada pessoa recebe, o add-on apaga quem ela tirou.
- Documentação completa: privacidade, limites, perguntas frequentes e problemas comuns.

## 1.0.1

- O organizador pode participar do sorteio: recebe o próprio resultado na conversa consigo mesmo, e só os resultados dos outros são apagados do WhatsApp dele. Botão "Incluir meu número" no painel.

## 1.0.0

- Primeira versão: conexão do WhatsApp por QR Code, importação de participantes de um grupo, mensagem personalizável com prévia, envio de teste, sorteio sem ninguém tirar a si mesmo, envio individual com reenvio e opção de apagar os resultados do WhatsApp de quem organiza.
