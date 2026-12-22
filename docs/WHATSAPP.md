# Registrar por WhatsApp

La app no habla con WhatsApp directamente: un intermediario recibe los mensajes y llama a My House (decisión 56 en
`CLAUDE.md`). Con lo que ya hay en el VPS, el intermediario es **n8n + Evolution API**. Si más adelante se usa la API
oficial de Meta, solo cambia el intermediario; la app no cambia.

```
WhatsApp ──► Evolution (webhook messages.upsert) ──► n8n ──► POST /api/mensajes ──► { respuesta }
                                                       └──► Evolution sendText (si respuesta no es null)

n8n (cada hora en punto) ──► GET /api/mensajes/recordatorios ──► [{ para, texto }] ──► Evolution sendText
```

## 1. Variables en Vercel

| Variable | Valor |
| --- | --- |
| `MENSAJES_SECRETO` | Una cadena larga al azar (`openssl rand -hex 32`). La misma va en n8n. |
| `NEXT_PUBLIC_WHATSAPP_NUMERO` | El número de My House en WhatsApp, solo dígitos con indicativo: `573001234567`. |

`NEXT_PUBLIC_WHATSAPP_NUMERO` se fija en el build: después de ponerla hay que volver a desplegar.
Y aplicar la migración `20261221000100_registro_whatsapp.sql` en Supabase.

## 2. Instancia de Evolution

Una instancia propia para My House (no la de las ventas de Mura): otro número, otro QR.
En su webhook:
- URL: la del webhook del flujo A de n8n.
- Eventos: solo `MESSAGES_UPSERT`.
- **Webhook base64: activado** (así llegan las fotos de las facturas).

## 3. Flujo A: mensajes entrantes

1. **Webhook** (POST) — recibe lo de Evolution.
2. **IF** — seguir solo si `{{$json.body.event}}` es `messages.upsert` y `{{$json.body.data.key.fromMe}}` es `false`.
3. **Code** — arma lo que espera My House:
   ```js
   const d = $json.body.data;
   const m = d.message ?? {};
   const imagen = m.imageMessage, doc = m.documentMessage;
   const texto = m.conversation ?? m.extendedTextMessage?.text ?? imagen?.caption ?? doc?.caption ?? "";
   const adjunto = imagen ?? (doc?.mimetype === "application/pdf" ? doc : null);
   return [{ json: {
     de: d.key.remoteJid,          // los grupos (@g.us) los ignora la app
     id: d.key.id,
     texto,
     ...(adjunto && m.base64 ? { archivo: { base64: m.base64, mime: adjunto.mimetype.split(";")[0], nombre: doc?.fileName } } : {}),
   } }];
   ```
4. **HTTP Request** — `POST https://<dominio de My House>/api/mensajes`, cuerpo JSON = el del paso anterior,
   cabecera `Authorization: Bearer <MENSAJES_SECRETO>`, tiempo límite 60 s.
5. **IF** — seguir solo si `{{$json.respuesta}}` no está vacío.
6. **HTTP Request** — `POST <EVOLUTION_URL>/message/sendText/<instancia>`, cabecera `apikey`, cuerpo
   `{ "number": "{{ $('Code').item.json.de.split('@')[0] }}", "text": "{{ $json.respuesta }}" }`.

## 4. Flujo B: recordatorio diario

1. **Schedule Trigger** — cada hora, en el minuto 0.
2. **HTTP Request** — `GET https://<dominio>/api/mensajes/recordatorios` con la misma cabecera `Authorization`.
3. **Split Out** — campo `mensajes`.
4. **HTTP Request** — `sendText` de Evolution con `number = {{$json.para}}` y `text = {{$json.texto}}`.

## 5. Probar

```bash
curl -X POST https://<dominio>/api/mensajes -H "Authorization: Bearer $MENSAJES_SECRETO" \
  -H 'content-type: application/json' -d '{"de":"573001234567","id":"prueba-1","texto":"ayuda"}'
curl "https://<dominio>/api/mensajes/recordatorios?hora=20" -H "Authorization: Bearer $MENSAJES_SECRETO"
```

El mismo `id` dos veces devuelve `{"respuesta":null,"duplicado":true}`: así, si Evolution o n8n reintentan, el gasto no
se registra dos veces.

## Qué puede escribir la persona

| Mensaje | Qué pasa |
| --- | --- |
| `vincular AB3K9Z` | Vincula ese número (el código sale en Registrar → «Por WhatsApp»; vence en 15 min). |
| `almuerzo 32 mil nequi`, `mercado 180.000 con la visa ayer` | Lo registra el asistente (sin fecha = hoy). |
| Foto o PDF de la factura | La lee el asistente y queda como soporte. |
| `recordar 8pm` / `baja` | Recordatorio diario si ese día no registró nada / quitarlo. |
| `ayuda` | Ejemplos y comandos. |
