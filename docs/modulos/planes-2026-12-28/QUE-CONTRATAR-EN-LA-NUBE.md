# Qué contratar para la nube (precios vistos el 28-12-2026)

Tipo de cambio Q7.66216 por dólar (Banguat, 28-12-2026). Precios sin recargos del banco ni impuestos locales.

| Qué | Recomendado | Precio | Otra opción |
|---|---|---|---|
| Servidor (2 núcleos, 4 GB, 80 GB) | [Linode](https://www.akamai.com/cloud/pricing/cpu), Miami, con copias del proveedor | $24 + $5 al mes; de 8 GB, $48 + $10 | [Vultr](https://api.vultr.com/v2/plans?per_page=500), Miami o Ciudad de México: $20 + 20 % |
| Dominio | [.com en Porkbun](https://porkbun.com/tld/com) | $11.81 al año | [.com.gt](https://www.gt/sitio/fees.php): $20 al año |
| Copias fuera del servidor | [Backblaze B2](https://www.backblaze.com/cloud-storage/pricing), US East | $6.95 por TB al mes (200 GB: $1.32) | Cloudflare R2: su bloqueo contra borrado se puede quitar |

Total: unos **$31.30 al mes (Q240)**, **$376 al año (Q2,878)**.

- Todo a nombre del dueño, con doble verificación y alerta de gasto. En B2 se elige US East al crear la cuenta: no se cambia después.
- Probar el bloqueo contra borrado con pocos días: antes del plazo no se borra nada y se sigue pagando.
- Sin comprobar: que 4 GB alcancen (medir al instalar), la velocidad de Miami desde Guatemala, y que la subida de INST-12n funcione con una credencial de B2
  que solo sube. El IVA o la retención por servicios del exterior lo ve `contador-guatemala`.
