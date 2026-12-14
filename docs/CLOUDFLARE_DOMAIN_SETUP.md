# Guia de Configuração de Domínio no Cloudflare (Cloudflare Tunnel)

Este guia mostra como publicar o **Previna / Tenant Finance Flow** (ERP + Vitrine Pública `/loja/:slug` + API + WebSockets) em um domínio próprio com HTTPS automático usando o **Cloudflare Tunnel** (`cloudflare-tunnel`) que já está rodando no seu servidor (`192.168.1.13`), **sem abrir portas no roteador** e **sem afetar o FarmFlow**.

---

## Arquitetura de Portas no Servidor (`192.168.1.13`)

| Serviço | Container | Porta Local | Função |
|---|---|---|---|
| **Frontend + Proxy API/WS/Uploads** | `previna-frontend` | `http://192.168.1.13:3001` | ERP, Vitrine `/loja/:slug`, Proxy `/api/`, `/ws` e `/uploads/` |
| **Backend API Direto (Opcional)** | `previna-backend` | `http://192.168.1.13:3334` | API REST + WebSockets direta (útil para subdomínio `api.seudominio.com.br` ou App Mobile) |
| **Banco de Dados** | `previna-postgres` | `192.168.1.13:5433` | Interno (NUNCA expor no Cloudflare) |

> **Dica de Ouro:** Como o `previna-frontend` (`Nginx`) já faz proxy de `/api/`, `/ws` e `/uploads/` para o `previna-backend:3334`, **1 único Public Hostname** apontando para `http://192.168.1.13:3001` já faz **tudo funcionar** (ERP, Vitrine Web, API, Uploads de fotos e WebSockets em tempo real) no mesmo domínio!

---

## Passo 1 — Adicionar o Domínio no Cloudflare (se ainda não estiver lá)

1. Acesse [https://dash.cloudflare.com](https://dash.cloudflare.com) e clique em **Add a Site / Adicionar um site**.
2. Digite seu domínio (ex: `previna.com.br` ou `minhaloja.com.br`) e escolha o plano **Free**.
3. Copie os **2 Nameservers** fornecidos pelo Cloudflare e configure-os no painel onde você comprou o domínio (Registro.br, Hostinger, GoDaddy, etc.).
4. Aguarde a propagação (normalmente 15–60 minutos) até o status ficar **Active** no Cloudflare.

---

## Passo 2 — Publicar no Cloudflare Tunnel (Zero Trust)

Como o container `cloudflare-tunnel` já está rodando no servidor (`192.168.1.13`):

1. No painel do Cloudflare, abra **Zero Trust** (menu lateral esquerdo) → **Networks** → **Tunnels**.
2. Clique no seu túnel ativo → **Configure** → aba **Public Hostname**.
3. Clique em **Add a public hostname** e preencha:

   **Rota Principal (ERP + Vitrine Pública + API + WebSockets):**
   - **Subdomain:** `previna` *(ou `app`, ou o subdomínio que preferir)*
   - **Domain:** selecione seu domínio (ex: `newfeel.com.br`)
   - **Path:** *(deixe em branco)*
   - **Service Type:** `HTTP`
   - **URL:** `localhost:3001` *(confirmado: o container `cloudflare-tunnel` roda em `network_mode: host`, então `localhost:3001` funciona direto e **nunca quebra** mesmo se o IP do servidor mudar no roteador!)*

4. *(Opcional, recomendado para o App Mobile)* Clique novamente em **Add a public hostname** para a API dedicada:
   - **Subdomain:** `api-previna` *(ou `api`)*
   - **Domain:** selecione seu domínio
   - **Service Type:** `HTTP`
   - **URL:** `localhost:3334`

5. Clique em **Save hostname**. O Cloudflare criará automaticamente o registro DNS `CNAME` com proxy (nuvem laranja) e certificado **HTTPS (SSL)** gratuito!

---

## Passo 3 — Conferir WebSockets e SSL no Cloudflare

No painel do domínio no Cloudflare:

1. **Network → WebSockets:** confirme que está **ON (Ativado)** — necessário para o Kanban de Pedidos Online em tempo real e o Leitor de Código de Barras.
2. **SSL/TLS → Overview:** use **Full** (ou **Flexible** se o túnel terminar em HTTP local — com Cloudflare Tunnel em HTTP, **Full** funciona normalmente).
3. **SSL/TLS → Edge Certificates:** ative **Always Use HTTPS**.

---

## Passo 4 — Testar o Domínio Publicado

Após salvar (leva ~1 minuto), teste no navegador:

- **ERP:** `https://app.seudominio.com.br`
- **Status da API via proxy:** `https://app.seudominio.com.br/api/status`
  - Deve retornar `{"service":"tenant-finance-backend","version":"1.0.0","ecommerceReady":true,...}`
- **Vitrine Pública:** `https://app.seudominio.com.br/loja/slug-da-sua-loja`
- **Webhook PIX (para gateways):** `https://app.seudominio.com.br/api/webhooks/store-pix`

---

## Passo 5 — Conectar o App Mobile ao Domínio em Produção

No repositório `C:\Projects\tenant-finance-app`, crie/edite o arquivo `.env`:

```env
# Use o domínio HTTPS publicado no Cloudflare (com ou sem subdomínio api.)
EXPO_PUBLIC_API_URL=https://app.seudominio.com.br

# Deixe vazio para Modo Hub Multi-Loja (estilo iFood)
# Ou defina o slug (ex: atelier-aura) para build White-Label exclusiva
EXPO_PUBLIC_STORE_SLUG=
```

---

## Observação Importante: IP Fixo do Servidor no Roteador

Durante o deploy, notamos que o servidor mudou de `192.168.1.24` para `192.168.1.13` via DHCP.
Para evitar que o Cloudflare Tunnel perca a rota se o roteador reiniciar:

1. Acesse o painel do seu roteador (`http://192.168.1.1`) → **DHCP → Reserva de Endereço (Address Reservation / IP Estático)**.
2. Fixe o MAC Address do HP Mini PC sempre no IP **`192.168.1.13`** (ou `192.168.1.24`).
