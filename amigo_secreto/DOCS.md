# Amigo Secreto: documentação

Add-on do Home Assistant que sorteia o amigo secreto e manda para cada participante, no WhatsApp dele, só o nome de quem ele tirou.

- [Como funciona](#como-funciona)
- [Passo a passo](#passo-a-passo)
- [Descartar um sorteio](#descartar-um-sorteio)
- [Opções](#opções)
- [Quantos participantes?](#quantos-participantes)
- [Privacidade: o que fica secreto e o que não fica](#privacidade-o-que-fica-secreto-e-o-que-não-fica)
- [Perguntas frequentes](#perguntas-frequentes)
- [Problemas comuns](#problemas-comuns)

## Como funciona

1. O add-on se conecta a um WhatsApp como **aparelho conectado**, igual ao WhatsApp Web. O QR Code aparece no painel.
2. Você cadastra os participantes, à mão ou importando de um grupo do WhatsApp.
3. No botão **Sortear e enviar**, o add-on sorteia (ninguém tira a si mesmo) e manda uma mensagem para cada pessoa, uma de cada vez, com pausas aleatórias.
4. O painel mostra quem já recebeu, **nunca quem tirou quem**.

O número conectado é o do **organizador**: é dele que as mensagens saem. O organizador pode participar ou não (basta estar ou não na lista).

## Passo a passo

### 1. Conectar o WhatsApp

Abra o painel **Amigo Secreto** no menu lateral, de preferência num computador. No celular do organizador: **WhatsApp ▸ ⋮ ▸ Aparelhos conectados ▸ Conectar um aparelho** e aponte a câmera para o QR Code.

O WhatsApp permite até 4 aparelhos conectados; este add-on ocupa um deles e não atrapalha os outros.

### 2. Participantes

- **Importar de um grupo**: em **Gerenciar participantes**, escolha o grupo e confirme. Entram só as pessoas que ainda não estão na lista, inclusive o organizador (remova-o se ele não for participar). O WhatsApp nem sempre informa o nome das pessoas: **confira e ajuste os nomes**, porque é esse nome que aparece na mensagem de quem tirou a pessoa.
- **Adicionar pessoa**: nome e número com DDD. Números sem o código do país são tratados como brasileiros (+55).
- **Incluir meu número**: aparece no painel quando o organizador ainda não está na lista.

São necessárias pelo menos 3 pessoas.

### 3. Mensagem

Defina o nome do amigo secreto, o valor, a data da troca (opcional) e as instruções (por exemplo, pedir tamanhos de roupa e sugestões de presente). A **prévia** mostra exatamente como a mensagem vai chegar.

No **modelo avançado**, estas variáveis são trocadas pelo valor de cada pessoa:

| Variável | Valor |
|---|---|
| `{nome}` | quem recebe a mensagem |
| `{amigo}` | quem essa pessoa tirou |
| `{evento}` | nome do amigo secreto |
| `{valor}` | valor do presente |
| `{data}` | data da troca |
| `{data_linha}` | a linha "📅 Data da troca: ..." (vazia se não houver data) |
| `{instrucoes}` | as instruções |

### 4. Teste

Informe um número e clique em **Enviar teste**. A mensagem chega marcada como TESTE, com um nome fictício no lugar do sorteado. Nenhum sorteio é feito.

### 5. Sortear e enviar

Clique em **Sortear e enviar** e confirme. O botão mostra o tempo estimado do envio. Durante o envio, o painel mostra o progresso.

Ao lado de cada nome aparece a situação da mensagem, com as confirmações do próprio WhatsApp:

| No painel | Significado |
|---|---|
| ✔ enviado | O servidor do WhatsApp aceitou a mensagem |
| ✔✔ entregue | A mensagem chegou no celular da pessoa |
| ✔✔ lido | A pessoa abriu a conversa (só aparece se ela não desligou as confirmações de leitura) |
| ✔ enviado, ainda não chegou | Passaram 3 minutos e o celular da pessoa não confirmou o recebimento |

**"Enviado" não é o mesmo que "entregue".** A mensagem é criptografada de ponta a ponta e só o celular da pessoa consegue abri-la. Se a sessão de criptografia guardada estiver desatualizada (a pessoa trocou de celular ou reinstalou o WhatsApp, por exemplo), a mensagem pode chegar como "Aguardando mensagem" ou nem aparecer. O add-on atende automaticamente quando o celular pede a mensagem de novo, e o **Reenviar** busca chaves novas antes de enviar.

- **Reenviar para quem falhou**: manda de novo para quem não recebeu (número errado, celular sem internet por muito tempo etc.).
- **Reenviar** ao lado de uma pessoa: manda de novo o mesmo resultado para ela, mesmo que o envio não tenha dado falha (por exemplo, se a pessoa apagou a mensagem).
- **Descartar este sorteio**: veja a próxima seção.

## Descartar um sorteio

Às vezes é preciso cancelar um sorteio já enviado: faltou alguém na lista, um número estava errado, alguém desistiu. Em **Descartar este sorteio** há três modos:

| | Descartar e avisar | Descartar e sortear de novo | Descartar sem avisar |
|---|---|---|---|
| O que acontece | Cancela o sorteio | Cancela e faz um novo sorteio com a lista atual | Cancela o sorteio |
| Quem recebeu o resultado antigo | Recebe o aviso de cancelamento | Recebe **uma só mensagem**: o novo nome, com o aviso de substituição no topo | Não recebe nada |
| Quem entrou agora na lista | — | Recebe a mensagem normal | — |
| Quando usar | Vai corrigir a lista com calma e sortear depois | Já corrigiu a lista e quer resolver de uma vez | Vai avisar as pessoas por conta própria |

Detalhes:

- **Só recebe aviso quem recebeu o resultado antigo.** Quem estava com falha de envio não recebe um aviso sem sentido.
- **Aviso no grupo (opcional):** se os participantes foram importados de um grupo do WhatsApp, você pode marcar **Também avisar no grupo**. Vai uma mensagem só, no grupo, além dos avisos individuais.
- **Por que "sortear de novo" manda uma mensagem só?** Para não encher o WhatsApp de ninguém com "cancelado" seguido de "novo nome". O aviso no topo da nova mensagem já deixa claro que o nome anterior não vale mais.
- Os avisos **não são apagados** do WhatsApp do organizador, porque não têm nada secreto.
- Ao descartar, a chave de criptografia é trocada: o resultado antigo fica ilegível, inclusive em backups.
- Os textos dos avisos podem ser editados em **Mensagem ▸ Modelo da mensagem (avançado)**, com as variáveis `{evento}` e `{data_sorteio}`.

**Exemplo:** depois do sorteio, alguém avisa que o primo não estava na lista. Adicione o primo em **Gerenciar participantes** e use **Descartar e sortear de novo**. Todos recebem o novo nome com o aviso de substituição, e o primo recebe a mensagem normal.

## Opções

Na aba **Configuração** do add-on:

| Opção | Padrão | O que faz |
|---|---|---|
| `intervalo_min_segundos` | 8 | Pausa mínima entre um envio e o próximo |
| `intervalo_max_segundos` | 20 | Pausa máxima entre um envio e o próximo |
| `apagar_do_meu_whatsapp` | ligado | Depois de enviar, apaga cada resultado **só** do WhatsApp do organizador. O resultado do próprio organizador não é apagado |
| `esquecer_resultado_apos_envio` | desligado | Depois que cada pessoa recebe, o add-on apaga quem ela tirou. Não dá mais para reenviar o resultado dela |
| `max_participantes` | 100 | Acima deste número o sorteio fica bloqueado |

## Quantos participantes?

O sorteio em si não tem limite prático. O limite vem do **WhatsApp**: todas as mensagens saem de um único número, uma por pessoa, e muitas mensagens seguidas, principalmente para quem não tem o número salvo, parecem envio em massa. O WhatsApp pode bloquear números que fazem isso.

Com as pausas padrão, cada envio leva uns 20 segundos.

| Participantes | Tempo de envio | Risco |
|---|---|---|
| até 30 | até ~10 min | muito baixo (família, equipe) |
| 30 a 60 | 10 a 20 min | baixo, se as pessoas conhecem o organizador ou estão num grupo com ele |
| 60 a 100 | 20 a 35 min | moderado: aumente as pausas |
| mais de 100 | mais de 35 min | alto: envio com cara de massa |

Por isso o padrão é bloquear acima de 100 e avisar a partir de 50. Se você aumentar o limite, aumente também as pausas, e prefira um número que as pessoas já conheçam.

## Privacidade: o que fica secreto e o que não fica

**Os participantes** só recebem o próprio resultado. Ninguém recebe o de outra pessoa.

**O painel** nunca mostra quem tirou quem, nem a API de status.

**O organizador** é o caso delicado, porque as mensagens saem do número dele:

- Com `apagar_do_meu_whatsapp` ligado, cada mensagem é apagada do WhatsApp dele **menos de 1 segundo depois** de enviada, e o pedido é repetido depois de 8 e de 25 segundos. Quem recebe continua com ela.
- O pedido é repetido porque o celular do organizador às vezes recebe o "apagar" antes da própria mensagem (a sincronização entre aparelhos não é instantânea) e o ignora. O add-on também manda o pedido para os dois endereços que a conversa pode ter no WhatsApp (o número e o identificador novo, chamado LID). Mesmo assim, **confira o seu WhatsApp depois do envio**: se alguma conversa ainda mostrar um resultado, apague a mensagem à mão, sem abri-la.
- O nome sorteado fica no meio da mensagem, não na primeira linha. A prévia da lista de conversas mostra só o começo ("🎁 Amigo Secreto..."), não quem foi tirado.
- Mesmo assim, um organizador que fique com a conversa de alguém **aberta** no momento exato do envio pode ver a mensagem nesse instante. Não dá para impedir isso enviando do número dele.
- O organizador também é o administrador do Home Assistant. O resultado fica guardado no add-on (para permitir reenvios) e as últimas mensagens ficam guardadas por 3 dias (para atender pedidos de reenvio do WhatsApp quando aparece "Aguardando mensagem"). Os dois ficam **criptografados (AES-256-GCM)**: quem abrir os arquivos do add-on vê só texto embaralhado.
- A chave fica num arquivo separado, **fora dos backups do Home Assistant**: um backup leva só o conteúdo criptografado. Ao **descartar um sorteio**, a chave é trocada e qualquer cópia antiga fica ilegível.
- A chave precisa ficar no add-on para os reenvios funcionarem mesmo depois de reiniciar o Home Assistant. Por isso, alguém com conhecimento técnico e acesso aos arquivos internos do add-on ainda conseguiria decifrar. A criptografia impede que o resultado seja visto **sem querer ou por curiosidade**, não um administrador decidido.

**Para sigilo total do organizador**, conecte o add-on a **outro número** (um chip reserva ou um WhatsApp Business num segundo número) e coloque o número pessoal do organizador na lista como um participante qualquer. Assim nada passa pelo celular dele. Ligar `esquecer_resultado_apos_envio` faz o add-on apagar o resultado de cada pessoa assim que ela recebe.

Em resumo: o add-on impede que o organizador veja o resultado **sem querer**. Contra um organizador decidido a espiar, só um número separado resolve.

## Perguntas frequentes

**Ninguém tira a si mesmo?** Nunca. O sorteio é refeito até isso valer para todos e o resultado é conferido antes do envio.

**O sorteio é justo?** Sim. Usa números aleatórios criptográficos e todas as combinações válidas têm a mesma chance.

**Dá para impedir que duas pessoas se tirem (por exemplo, um casal)?** Ainda não. Está nos planos.

**Alguém diz que não recebeu, mas o painel mostra "enviado".** Primeiro confira se a pessoa está na lista e com o número certo: o painel só lista quem participou. Se estiver e o painel não mostrar **✔✔ entregue**, peça para a pessoa abrir o WhatsApp com internet e, se não chegar, use **Reenviar** ao lado do nome (ele renova a sessão de criptografia). Se o painel mostrar **entregue** ou **lido**, a mensagem está no celular dela: peça para procurar a conversa com o organizador (pode estar arquivada ou silenciada). Se a pessoa não estava na lista, adicione-a e use **Descartar e sortear de novo**.

**O organizador recebe o próprio resultado?** Sim, se estiver na lista: chega na conversa dele consigo mesmo ("Você").

**Posso usar com números de outros países?** Sim, informe o número com o código do país.

**Preciso de uma API paga do WhatsApp?** Não. O add-on usa o WhatsApp como aparelho conectado, pela biblioteca [Baileys](https://github.com/WhiskeySockets/Baileys).

## Problemas comuns

**O QR Code não aparece ou expira**: aguarde alguns segundos; ele é renovado automaticamente.

**"o número ... não foi encontrado no WhatsApp"**: confira o número. O add-on já tenta com e sem o 9 extra dos celulares brasileiros.

**Alguém recebeu "Aguardando mensagem"** ou a mensagem não aparece: peça para a pessoa abrir o WhatsApp com internet; o add-on reenvia automaticamente quando o celular dela pede. Se continuar, use **Reenviar** no painel, que busca chaves de criptografia novas antes de enviar.

**O WhatsApp foi desconectado**: um novo QR Code aparece no painel. Se você tirou o aparelho pelo celular, conecte de novo.

## Aviso

Este projeto não tem relação com o WhatsApp ou a Meta. Ele usa uma biblioteca não oficial; use com bom senso, para grupos pequenos de pessoas que você conhece.
