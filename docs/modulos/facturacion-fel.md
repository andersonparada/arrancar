# Módulo `facturacion-fel` — se muestra como **Facturación electrónica**

Estado: **tandas A y B hechas en el servidor** (28/12/2026); falta la pantalla de la bandeja (B7). El diseño completo, los pasos y los pendientes están en
[planes-2026-12-28/FACTURA-ELECTRONICA.md](planes-2026-12-28/FACTURA-ELECTRONICA.md). Apagado de fábrica.

## Propósito

Certificar las facturas de la empresa con el certificador que ella contrató. Se conecta, se prueba y se envía (solo con
el simulado); todavía no se emite desde ningún módulo.

**Es de este módulo:** conexiones y credenciales, resoluciones de la SAT, catálogo de la SAT, documento neutral, XML y
certificadores.
**No es de este módulo:** la venta, el libro y la partida.

## Tablas (esquema `facturacion_fel`)

`datos_del_emisor`, `resoluciones_fiscales`, `conexiones`, `credenciales`, `solicitudes`, `contenidos_de_solicitud`,
`respuestas` e `intentos`.

## Envío

Otro módulo da la orden (`facturacion-fel.solicitar_emision`, `.solicitar_anulacion`, `.cancelar`, `.estado`) y recibe
el aviso `facturacion-fel.solicitud_resuelta`, que confirma con `acusarRecibo()`. Un trabajador dentro del servidor envía,
consulta antes de repetir y entrega. Sin `FEL_ENVIO_HABILITADO=true` en producción solo corre el simulador. Al restaurar
una copia, las conexiones quedan detenidas (ver `docs/INSTALACION.md`).

## Cómo agregar un certificador

Una carpeta en `infraestructura/certificadores/`, una clase que extienda `CertificadorBase`, una línea en `indice.ts` y
`probarContrato` en sus pruebas. Sin migración. No se programa ninguno sin su manual.

## Permisos

| Permiso | Permite |
|---|---|
| `facturacion-fel.conexiones.ver`, `.crear`, `.editar` | Ver, crear y cambiar nombre o contrato |
| `facturacion-fel.conexiones.cambiar-credenciales` | Escribir credenciales (pide la contraseña) |
| `facturacion-fel.conexiones.activar`, `.probar` | Activar, retirar, reanudar y cerrar; probar y factura de prueba |
| `facturacion-fel.solicitudes.ver`, `.reintentar`, `.resolver` | Bandeja (todavía sin pantalla) |
| `facturacion-fel.datos-del-emisor.ver`, `.editar` | Correo de copia y resoluciones |
| `facturacion-fel.practica.marcar` | Marcar una empresa de práctica (solo soporte) |

## Pantallas

«Mi certificador» (`/facturacion-fel/certificador`) y «Datos del emisor» (`/facturacion-fel/emisor`).
