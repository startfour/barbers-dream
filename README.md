# Barbers Dream

Página de cliente para agendamento de corte de cabelo e barba da barbearia Barbers Dream.

## Como rodar

Abra o arquivo `index.html` em qualquer navegador moderno.

Se preferir rodar com servidor local, abra o terminal nesta pasta e use:

```bash
python -m http.server 8000
```

Depois acesse:

```text
http://localhost:8000
```

## Como ligar com Google Planilhas

1. Abra sua planilha do Google Sheets.
2. Na planilha, vá em `Extensões` > `Apps Script`.
3. Cole o conteúdo do arquivo `google-apps-script.js`.
4. Clique em `Implantar` > `Nova implantação`.
5. Escolha o tipo `App da Web`.
6. Em `Executar como`, escolha você mesmo.
7. Em `Quem pode acessar`, escolha `Qualquer pessoa`.
8. Copie a URL gerada.
9. No arquivo `google-sheets-client.js`, cole a URL aqui:

```js
const SHEET_WEB_APP_URL = "COLE_A_URL_AQUI";
```

Depois disso, cada agendamento confirmado irá para a aba `Agendamentos` da planilha.

Se você alterar o código do Apps Script depois da primeira implantação, clique em `Implantar` > `Gerenciar implantações`, edite a implantação e escolha `Nova versão`. Sem isso, o Google continua usando o código antigo.

Se aparecer `Função de script não encontrada: doGet`, o Apps Script publicado ainda está usando uma versão antiga. Cole novamente o código completo de `google-apps-script.js`, clique em salvar e publique uma `Nova versão` em `Gerenciar implantações`.

## Recursos

- Página de cliente responsiva com visual premium em preto, branco, cinza e dourado.
- Agendamento com nome, telefone, serviço, barbeiro, data, horário e observação.
- Horários de segunda a sábado, das 09:00 às 20:00, com atendimentos de 40 minutos.
- Domingo fechado.
- Envio do agendamento para uma planilha do Google.
- Proteção contra agendamento duplicado no Google Apps Script.
- Botão para enviar confirmação do agendamento pelo WhatsApp.
