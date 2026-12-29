# Módulo «Factura electrónica» (`facturacion-fel`): diseño, 2026-12-28

## 0. En corto

- **Qué es:** un módulo aparte que recibe «emita este documento», lo certifica con el certificador de esa empresa y devuelve el resultado. Ventas y cobros no sabe de Infile, COFIDI ni G4S.
- **Cómo no se duplica una factura:** la solicitud se guarda en la misma transacción que la venta. Un trabajador la envía después, siempre con la misma referencia. Si se cortó, primero pregunta; si no puede preguntar, decide una persona. La base impide dos solicitudes vivas para el mismo documento.
- **Quien usa el portal no nota nada:** el módulo nace apagado, «Venta con factura» y las formas `transcrito` no cambian, y ninguna migración toca sus filas.
- **Se puede empezar ya:** los pasos 1 a 13 terminan Ventas completa con el certificador simulado. Solo los adaptadores reales esperan los documentos de la SAT y los manuales.

### Qué cambia de lo ya escrito

| Dónde | Decía | Queda |
|---|---|---|
| §16.1 | `emitir`, `consultar` y `anular` por `ventaId` | `solicitar_emision` y `solicitar_anulacion` con un **documento neutral**; el resultado llega con el aviso `facturacion-fel.solicitud_resuelta` |
| §16.2, paso 2 | Se llama al certificador después de confirmar la venta | La solicitud queda guardada **dentro** de la transacción 1. Si el proceso muere entre la venta y la llamada, no se pierde |
| §16.2 | «Solo `aceptado` registra en el Libro» | Registra `certificado` (NC-P10 a), con seguimiento de la aceptación de la SAT |
| §25.17.7 | El XML es un archivo de `cuentas-por-cobrar.certificaciones-fel` | Es de `facturacion-fel.solicitudes`, porque se guarda **antes** de avisar a Ventas. La certificación apunta al mismo archivo, sin copia |
| §25.17.9 | Anular espera la respuesta dentro de la petición | La anulación queda **en trámite** y termina al confirmarse |
| `certificaciones_fel` | Las notas solo pueden ser transcritas (`certificaciones_fel_devolucion_solo_transcrita`) | También del certificador |
| `solo-formas-del-usuario.ts` | El mostrador solo ofrece formas sin FEL | También las de modo `certificador` |
| Contabilidad, `ventas-de-control.ts` | Toda venta formal sale `sin_partida` | La formal pendiente lleva partida puente (§7) |
| VCJ-17 | Un paso | Se reparte en FEL-7 a FEL-13 |
| ARC-X | Requisito de la importación | Su parte `xml` pasa a ser FEL-2. El `.zip` y el `.xlsx` siguen donde estaban |

## 1. Alcance

**Primera versión**
- Facturas de todos los tipos que ya admite la forma de venta (`FACT`, `FCAM`, `FPEQ`, `FCAP`, `FARP`, `FCRP`, `FPEC`, `FCPC`, `RECI`).
- Notas de crédito, débito y abono.
- Anulación, reintentos, casos inciertos, cambio de certificador y simulador.
- Primer adaptador real; luego el segundo y el tercero.
- Receptor con NIT, CUI o consumidor final. Solo quetzales.

**Se deja**

| Qué | Por qué |
|---|---|
| Documento de contingencia (número de acceso) | No hay plazo oficial (P-1). Mientras tanto, la venta queda pendiente y se reintenta |
| FESP y FEPE desde compras; exportación; RDON, RANT y NEV | El motor ya los admitirá: el documento neutral no depende de Ventas |
| Pasar ventas de control a factura | Ese paso no existe todavía en Ventas; cuando exista, usará la misma orden |
| Dibujar el PDF en Arrancar, enviarlo por correo, guardar consultas de NIT | Se usa el PDF del certificador y «Compartir» del celular |
| Guardar el archivo de firma del contribuyente | Lo custodia el certificador; es un riesgo innecesario |

## 2. Módulo y dependencias

- **Clave** `facturacion-fel`, **esquema** `facturacion_fel`, **nombre** «Factura electrónica».
- `dependeDe: []` (`empresas` siempre está). En `indice.ts` va antes de `cuentas-por-cobrar`.
- `cuentas-por-cobrar` lo suma a `usaTablasDe`, para la llave de `formas_de_venta.conexion_fel_id`.
- Factura electrónica no lee tablas de Ventas. El régimen, el agente de retención y las clases fiscales viajan en el documento neutral.

**Partes**

| Común (no cambia al agregar un certificador) | Del adaptador (`infraestructura/certificadores/<clave>/`) |
|---|---|
| Documento neutral, validación, frases, XML de la SAT, solicitudes, reintentos, credenciales, permisos, pantallas | Protocolo, formato, firma, token, traducción de errores, PDF |

El adaptador declara sus **capacidades** y la pantalla y el motor se acomodan solos:
- `credenciales`: lista de `{ campo, etiqueta, ayuda, secreto }`. La pantalla se dibuja con ella.
- `consultaPorReferencia`: sí o no.
- `alRepetirReferencia`: `devuelve_el_original`, `error` o `desconocido`.
- `informaAceptacion`, `consultaReceptor`, `pdf`, `tiposDte`.

Sus operaciones son `emitir`, `consultar`, `anular`, `descargarPdf`, `consultarReceptor` y `probarConexion`. Toda respuesta es una de cinco: `certificado`, `rechazado`, `no_llego` (es seguro que no se procesó), `incierto` o `credenciales_invalidas`.

**Agregar un certificador:** una carpeta, una línea en `certificadores/indice.ts` y pasar la prueba de contrato común. Sin migración, porque `certificador` es texto con formato, no una lista en la base.

**Con otros módulos apagados**

| Situación | Qué pasa |
|---|---|
| Factura electrónica apagada | Todo como hoy: portal y «Venta con factura». No se ofrece la opción de certificar |
| Ventas y cobros apagado | Se configura y se prueba la conexión; no hay quién emita. El menú lo dice |
| Libro de ventas apagado | No se puede activar una forma con certificador (`forma_formal_sin_libro`, regla actual) |
| Inventarios, Bancos o Contabilidad apagados | Igual que en cualquier venta |
| Apagar Factura electrónica | Se impide con solicitudes sin resolver o formas activas con conexión |
| Apagar Ventas o Libro de ventas | Se impide con solicitudes sin resolver |

## 3. Certificador simulado y empresa de práctica

El estudio pide que un documento de prueba no toque libro, cartera ni inventario. Pero para **enseñar** hace falta verlo completo. Se separan dos cosas:

| | «Enviar factura de prueba» | Empresa de práctica |
|---|---|---|
| Para | Comprobar la conexión real en el ambiente de pruebas | Enseñar y mostrar el sistema |
| Efectos | Ninguno: solo la solicitud | Todos, en esa empresa ficticia |
| Certificador | El real, uso `pruebas` | Solo el simulado |
| Marca | «PRUEBA» | «PRÁCTICA: SIN VALIDEZ FISCAL» en pantallas, PDF y nombre del archivo |

- La marca de práctica la pone soporte y **no se quita** después de la primera solicitud. La base impide usar el simulador fuera de una empresa de práctica, y el certificador real dentro de ella (§6).
- El simulador permite elegir la próxima respuesta: certifica, rechaza, tarda, se corta después de certificar, se corta antes, credencial mala, o «la SAT lo rechazó después».
- En los datos firma como «SIMULADOR», para que se note aun mirando la base.

## 4. Estados

**Solicitud**

| Estado | Se lee | Sigue |
|---|---|---|
| `pendiente` | «Pendiente de certificar» | `enviando`, `cancelada` |
| `enviando` | «Certificando…» | `certificada`, `rechazada`, `pendiente` (solo con `no_llego`), `incierta` |
| `incierta` | «Se cortó la conexión: estamos revisando» | `certificada`, `enviando` con la **misma referencia**, `en_revision` |
| `en_revision` | «Necesita que alguien la revise» | `certificada`, `enviando` |
| `certificada` | «Certificada» | Final |
| `rechazada` | «No se pudo certificar: *motivo*» | Final; al corregir nace **otra** solicitud |
| `cancelada` | «Cancelada» | Final |

**Reglas para no certificar dos veces**
1. `enviando` se guarda **antes** de llamar. Si el proceso muere, al vencer el plazo pasa a `incierta`, nunca a `pendiente`.
2. Desde `incierta` se consulta por referencia. Si no existe, se espera un margen y se reenvía con la misma referencia.
3. Si el adaptador no consulta pero devuelve el original al repetir, se reenvía. Si no hace ninguna de las dos, pasa a `en_revision`.
4. En revisión, la persona elige «Sí salió» (sube el XML) o «No salió: enviarla de nuevo» (con motivo, auditado).
5. Tras un rechazo seguro se usa una referencia **nueva**, porque algunos certificadores devolverían el rechazo guardado.
6. La respuesta se guarda en su propia transacción y **después** se avisa a Ventas. Si Ventas falla (por ejemplo, mes declarado), la factura no se pierde: queda «Certificada, falta registrarla» y se reintenta.

**Aceptación de la SAT,** aparte: `sin_confirmar`, `aceptada`, `rechazada`. Solo la mueve un adaptador que la informe o el cruce con la bandeja de documentos emitidos.

**Conexión:** `borrador` → `activa` → `solo_consulta` → `cerrada`. Aparte, `con_problema` detiene los envíos cuando la credencial falla, sin gastar intentos.

**Venta:** sigue con `estado_fiscal`. El camino es `por_certificar` → `certificado` → `aceptado`, o `rechazado`. `en_contingencia` sigue reservado.

## 5. Configuración

| Clave | Nivel | Por omisión |
|---|---|---|
| `facturacion-fel.certificadores.habilitados` | instalación | Los programados |
| `facturacion-fel.certificadores.direcciones` (por certificador y ambiente) | instalación | Las del adaptador |
| `facturacion-fel.envio.segundos_de_espera` | instalación | 30 |
| `facturacion-fel.envio.minutos_entre_intentos` | instalación | 1, 2, 5, 15, 30 y luego cada 60, sin tope de intentos |
| `facturacion-fel.aceptacion.dias_para_revisar` | instalación | 6 |
| `facturacion-fel.avisos.minutos_pendiente` | instalación, empresa | 30 |

Las direcciones **nunca** las escribe el cliente: solo HTTPS, sin seguir redirecciones y con tope de tamaño de respuesta. Conexión, credenciales y datos del emisor son datos de la empresa, no variables.

## 6. Datos

Todas las tablas llevan `empresa_id uuid not null` hacia `core.empresas`, `politicaPorEmpresa()`, `...marcasDeTiempo` y `...autoria`, salvo donde se dice.

### `datos_del_emisor` (una fila por empresa)

| Columna | Tipo | Nulo |
|---|---|---|
| `empresa_id` | uuid, llave primaria | no |
| `es_de_practica` | boolean, `false` | no |
| `correo_de_copia` | text, hasta 254 | sí |
| `resolucion_isr_numero`, `resolucion_isr_fecha` | text, date | sí; las dos o ninguna |

Único `(empresa_id, es_de_practica)`. Un disparador impide cambiar `es_de_practica` si hay solicitudes. NIT, razón social, régimen y establecimientos **no se repiten**: ya existen.

### `conexiones`

| Columna | Tipo | Nulo |
|---|---|---|
| `id` | uuid | no |
| `nombre` | text, 1 a 80 | no |
| `certificador` | text, `^[a-z][a-z0-9-]{1,30}$` | no |
| `uso` | text: `operacion`, `pruebas` | no |
| `es_de_practica` | boolean | no |
| `estado` | text (§4) | no |
| `con_problema_desde`, `ultima_prueba_en` | timestamptz | sí |
| `codigo_del_problema`, `resultado_de_la_prueba` | text | sí |
| `fecha_del_contrato` | date | sí |

- Llave `(empresa_id, es_de_practica)` → `datos_del_emisor`, y check `(certificador = 'simulador') = es_de_practica`.
- Únicos: `(id, empresa_id, uso)`, `(id, empresa_id)` y `(empresa_id, nombre normalizado)`.
- Índice parcial de las `activa`.
- Inmutables: `certificador`, `uso`, `es_de_practica`. Sin `delete`.

### `credenciales`

| Columna | Tipo | Nulo |
|---|---|---|
| `conexion_id`, `campo` | uuid, text; llave primaria | no |
| `cifrado`, `iv` | bytea | no |
| `version_de_clave` | smallint | no |

- AES-256-GCM con `CLAVE_SECRETOS`. El contexto autenticado incluye empresa, conexión y campo: copiada a otra fila, no abre.
- La API responde solo `{ campo, guardada, cambiadaEn, cambiadaPor }`; ni siquiera los últimos dígitos.
- Se puede borrar al cerrar la conexión; se audita **sin** el valor.
- El cifrador hoy vive en `core/correo`; se mueve a `core/secretos` sin cambiar su comportamiento.
- Sin `CLAVE_SECRETOS`, o si se pierde, solo se vuelven a escribir las credenciales. En un servidor propio, la llave va fuera del respaldo.

### `solicitudes`

| Columna | Tipo | Nulo |
|---|---|---|
| `id` | uuid; **es la referencia** que se envía | no |
| `conexion_id` | uuid, llave con `empresa_id` | no |
| `operacion` | text: `emitir`, `anular` | no |
| `clase` | text: `documento`, `prueba` | no |
| `modulo_dueno`, `documento_dueno_id` | text, uuid; sin llave | nulos solo en `prueba` |
| `tipo_dte` | text, `^[A-Z]{4}$` | no |
| `documento` | jsonb, hasta 512 KB | no |
| `huella_del_documento` | text (sha256) | no |
| `estado` | text | no |
| `intentos` | integer, 0 | no |
| `proximo_intento_en` | timestamptz | no |
| `tomada_hasta`, `enviada_en`, `entregada_al_dueno_en` | timestamptz | sí |
| `motivo_de_rechazo` | text, hasta 1000 | sí |
| `autorizacion`, `serie`, `numero` | uuid, text, text | sí |
| `emitido_en`, `certificado_en`, `anulado_en` | timestamptz | sí |
| `nit_del_certificador`, `nombre_del_certificador` | text | sí |
| `xml_archivo_id`, `pdf_archivo_id`, `constancia_archivo_id` | uuid, llave con `empresa_id` a `core.archivos` | sí |
| `aceptacion`, `aceptacion_en`, `motivo_de_la_sat` | text, timestamptz, text | sí |
| `solicitud_anulada_id`, `reemplaza_a_id` | uuid, a la misma tabla | sí |
| `solicitada_por` | uuid → `core.usuarios` | no |

- **Única viva:** único `(empresa_id, modulo_dueno, documento_dueno_id, operacion)` donde `estado not in ('rechazada','cancelada')` y `clase = 'documento'`. Es la garantía contra el doble envío.
- Único `(empresa_id, autorizacion)` donde `operacion = 'emitir'` y `autorizacion` no es nula.
- Checks: `certificada` de `emitir` exige autorización, serie, número, fechas, certificador y XML; `anular` exige `solicitud_anulada_id`.
- Índices: `(proximo_intento_en)` donde sigue por enviar o por entregar; `(empresa_id, estado, creado_en)`; `(conexion_id)`; y cada llave.
- Un disparador permite solo las transiciones de §4 y deja inmutables documento, huella, conexión y dueño. Excepción: la conexión puede cambiar en `pendiente` con `intentos = 0`.
- Sin `delete`.

### `intentos` (solo agregar)

`id`, `empresa_id`, `solicitud_id`, `numero`, `accion` (`emitir`, `consultar`, `anular`), `empezo_en`, `duracion_ms`, `resultado`, `codigo` y `mensaje` depurado (hasta 1000). Sin credenciales, XML ni datos del cliente. Único `(solicitud_id, numero)`.

### En Ventas y cobros

| Tabla | Cambio |
|---|---|
| `formas_de_venta` | Columna generada `uso_de_conexion` (`operacion` si hay conexión) y llave `(conexion_fel_id, empresa_id, uso_de_conexion)`: una forma nunca apunta a una conexión de pruebas |
| `ventas` | `clase_de_receptor` text nulo (`nit`, `cui`, `cf`) |
| `certificaciones_fel` | Notas con `medio = 'certificador'`; `NDEB`; origen `nota_de_venta`; el XML puede ser de `facturacion-fel.solicitudes` |
| `tramites_fel` (nueva) | `id`, `venta_id`, `clase` (`anular_venta`, `devolver`, `anular_devolucion`), `datos` jsonb, `solicitud_id`, `estado` (`en_tramite`, `hecho`, `rechazado`, `por_completar`), `motivo`. Único: un trámite vivo por venta. Alcance por caja, el de su venta |
| `notas_de_venta` (nueva) | Débito y crédito **sin** devolver mercadería: `venta_id`, `clase`, `concepto_de_ingreso_id`, `monto numeric(14,2) > 0`, `motivo`, `certificacion_id`, `cargo_id`, estado |

**Migración:** no hay datos que convertir. En el código, solo se crean formas `transcrito`, y la base de desarrollo no devolvió formas, ventas ni certificaciones. Las llaves y columnas nuevas nacen nulas.

**RLS y trabajador:** el trabajador corre sin usuario. Usa `facturacion_fel.tomar_solicitudes(limite, segundos)`, `security definer`, con `for update skip locked`. Solo devuelve solicitud, empresa, cuenta y solicitante. Se declara en `ejecucion-de-funciones*.ts`, sin `execute` para `public`. Todo lo demás corre en la unidad de trabajo de esa empresa, a nombre de quien pidió. Para que registre aunque esa persona ya no tenga acceso a la caja, usa alcance total solo en esa transacción interna (**lo revisa `seguridad`**).

### Permisos

| Permiso | Para |
|---|---|
| `facturacion-fel.conexiones.ver`, `.crear`, `.editar` | Ver, crear; cambiar credenciales, activar, retirar |
| `facturacion-fel.conexiones.probar` | Probar y enviar factura de prueba |
| `facturacion-fel.datos-del-emisor.editar` | Resolución y correo |
| `facturacion-fel.solicitudes.ver`, `.reintentar`, `.resolver` | Bandeja, reintentar, decidir las que están en revisión |

Ninguna migración los reparte. Vender, anular y devolver siguen con sus permisos actuales. Si la factura es de una caja que el usuario no ve, la bandeja dice «Documento de otra caja», sin cliente ni monto.

**Auditoría permanente:** `facturacion-fel.conexiones` (crear, activar, retirar, cerrar y **qué campo** de credencial cambió), `facturacion-fel.solicitudes` (certificar, rechazar, anular, cancelar, resolver con motivo) y `facturacion-fel.datos-del-emisor`.

**Excel:** conexiones no importa ni exporta, porque tiene secretos. La bandeja es operación: tampoco. El reporte «Certificaciones FEL» (FEL-P4) imprime y exporta.

## 7. Casos de uso y partidas

**Vender**
1. **Transacción 1:** valida lo mismo que hoy (régimen, tope de consumidor final, establecimiento, mes abierto, conexión activa). Guarda venta, salida de inventario y pagos en caja, y crea la solicitud. No crea cargo ni recibo.
2. El trabajador despierta enseguida, sin esperar un turno de reloj. La pantalla pregunta cada 2 segundos, hasta 20.
3. Se compara el XML con lo enviado: NIT, receptor, total y tipo. Si no coincide, pasa a `en_revision`; no se registra a ciegas.
4. **Transacción 2,** en este orden: certificación, documento del Libro, cargo, recibo de lo pagado. Cargo y recibo nacen juntos, para que el recibo no diga «Anticipo».

**Fecha de emisión:** la de la venta, aunque se certifique después. Si el certificador la rechaza por antigua, se ofrece «Emitir con la fecha de hoy», con aviso si cambia de mes. No se programa ningún plazo sin texto oficial.

**Partidas** (las valida `contador-guatemala`)

| Momento | Debe | Haber |
|---|---|---|
| Venta pendiente, lo pagado | Caja o banco | **Ventas por certificar** (rol nuevo, pasivo transitorio) |
| Venta pendiente, el costo | Costo de ventas | Inventario |
| Certificada (la hace el Libro) | Clientes | Ventas e IVA débito |
| Certificada, recibo de lo ya pagado | Ventas por certificar | Clientes |
| Se anula sin haberse certificado | Ventas por certificar; Inventario | Caja; Costo de ventas |

Lo vendido al crédito no lleva partida hasta certificarse, pero **sí cuenta en el límite de crédito** y se ve como «pendiente de certificar». Al marcar el mes como declarado se avisa si hay pendientes; se sigue solo con confirmación y motivo, la misma regla de §25.21.

**Otros casos**

| Caso | Qué hace |
|---|---|
| Corregir una rechazada | Cambia solo receptor (NIT, CUI, nombre, dirección) y crea otra solicitud. Si está mal el producto o el monto, se anula y se vende de nuevo |
| Anular sin certificar | `pendiente` o `rechazada`: cancela la solicitud y anula la venta juntas. `enviando` o `incierta`: hay que esperar |
| Anular certificada | Primero la SAT, después dinero y mercadería. Mientras tanto dice «Anulación en trámite», sin cobros ni devoluciones |
| Anulación rechazada | La venta sigue igual y se ofrece la nota de crédito |
| Anulada en la SAT, pero no se pudo devolver el dinero (turno cerrado) | «Falta completar la anulación», en la bandeja |
| Devolver mercadería | Primero la nota; al certificarse se registra la devolución ya programada (VCJ-14) |
| Nota de débito o rebaja sin devolver | Desde la ficha de la venta, con motivo; sube o baja la deuda, sin tocar inventario |
| Rechazada por la SAT después de certificada | No se borra nada. Entra en una lista que no se apaga, bloquea el PDF y las notas, y guía: anular con causa «rechazada por la SAT» y «Repetir venta» con los datos puestos |
| Cambiar de certificador | «Usar otro certificador»: crea y prueba la conexión nueva, mueve **todas** las formas juntas y deja la vieja en `solo_consulta` para anular lo suyo. Las que nunca se enviaron pueden pasar a la nueva; las inciertas se resuelven en la vieja |
| Volver al portal | Las formas con certificador se inactivan y se sigue con «Venta con factura» |

**Errores:** `conexion_no_disponible`, `credencial_no_aceptada`, `llave_de_secretos_no_disponible`, `solicitud_en_curso`, `solicitud_no_cancelable`, `solicitud_ya_resuelta`, `receptor_no_valido`, `tipo_de_dte_no_admitido_por_el_certificador`, `certificador_no_responde`, `xml_no_coincide`, `anulacion_en_tramite`, `conexion_con_solicitudes_sin_resolver`, `empresa_de_practica`. Los mensajes dicen qué hacer; el texto técnico del certificador va en «Ver detalle».

## 8. Pantallas

1. **Conectar mi certificador** (tres pasos, a 360 px): ¿cuál es su certificador? → escriba los datos que le dieron (los campos los pone el adaptador) → «Probar». Resultado: «Funciona» o qué dato revisar. Los secretos muestran «Guardada el 28/12/2026 · Cambiar».
2. **Mostrador:** sin campos nuevos. Al cobrar dice «Certificando…» y luego «Factura lista», con **Ver**, **Imprimir** y **Compartir**. Si tarda: «La venta ya quedó guardada. La factura saldrá sola en cuanto haya conexión», y se puede seguir vendiendo.
3. **Ficha de la venta:** un bloque «Factura» con el estado en palabras, PDF, XML, notas y anulación.
4. **Facturas por certificar** (Operación): tres grupos: «Se resuelven solas», «Necesitan que usted haga algo» y «La SAT las rechazó». Cada fila lleva un solo botón. El menú muestra el contador.
5. **Aviso general** si la conexión tiene un problema: «Sus facturas no están saliendo desde las 9:10. Revise la clave de su certificador».
6. Quien usa el portal no ve ninguna de estas.

## 9. Casos con cifras

**A. Contado.** 10 sacos a Q112.00 = **Q1,120.00**; costo Q700.00.
- Pendiente: Debe Caja 1,120.00; Haber Ventas por certificar 1,120.00. Debe Costo 700.00; Haber Inventario 700.00.
- Certificada: Debe Clientes 1,120.00; Haber Ventas 1,000.00 e IVA 120.00. Recibo: Debe Ventas por certificar 1,120.00; Haber Clientes 1,120.00.
- Queda: Caja 1,120.00, Ventas 1,000.00, IVA 120.00, Clientes 0.00, Ventas por certificar 0.00.

**B. Mixta.** La misma venta, con Q400.00 en efectivo y Q720.00 al crédito. Ventas por certificar 400.00; al certificar, Clientes 1,120.00 − 400.00 = **Q720.00**. Antes de certificar, esos Q720.00 ya ocupan el límite de crédito.

**C. Se corta la conexión.** Se envía a las 14:00:05, no hay respuesta a las 14:00:35 y queda `incierta`. A las 14:01:35 se consulta por la referencia y aparece la autorización. Resultado: **una** factura y dos intentos.

**D. Devolver 3 de 10 sacos.** Nota de crédito por Q336.00: base 300.00, IVA 36.00. Inventario sube 210.00 (3 × 70.00). La venta neta queda en Q784.00.

**E. Nota de débito** por flete de Q56.00: base 50.00, IVA 6.00. La deuda sube Q56.00; el inventario no cambia.

**F. Redondeo.** Tres líneas de Q5.00. IVA redondeado por línea: 0.54 × 3 = 1.62; sobre el total: 15.00 × 12 ÷ 112 = 1.61. **Manda el IVA del XML certificado:** el Libro ya acepta ese dato en las notas (`ivaDelDteCentavos`) y se agrega a las facturas.

**G. Consumidor final.** Q2,499.99 pasa como CF; Q2,500.00 pide NIT o CUI antes de guardar.

**H. Pequeño contribuyente.** FPEQ por Q500.00: Ventas 500.00, sin IVA desglosado.

**I. Cambio de certificador.** 200 facturas con el anterior, 3 sin enviar y 1 incierta. Las 3 pasan a la nueva y la incierta se consulta en la anterior. Anular una de las 200 usa la conexión anterior.

## 10. Pasos (un commit cada uno)

| Paso | Qué | Quién | Depende de |
|---|---|---|---|
| FEL-0 | Conseguir los documentos oficiales y los manuales | Dueño o cliente | — |
| FEL-1 | Mover el cifrador a `core/secretos`, sin cambio de comportamiento | backend | — |
| FEL-2 | Clase `xml` en `core.archivos` (parte de ARC-X) | backend, `seguridad` | — |
| FEL-3 | Módulo, `datos_del_emisor`, `conexiones`, `credenciales`, permisos, privilegios, auditoría | backend, `seguridad` | FEL-1 |
| FEL-4 | Puerto, capacidades, registro, **simulador** y prueba de contrato; probar conexión | backend | FEL-3 |
| FEL-5 | Pantallas de conexión y empresa de práctica | frontend | FEL-4 |
| FEL-6 | Documento neutral, validación, `solicitudes`, `intentos`, trabajador, incierto y revisión | backend, `seguridad` | FEL-2, FEL-4 |
| FEL-7 | Ventas: llave de la forma, venta pendiente y registro al certificar; límite de crédito; corregir y cancelar | backend | FEL-6 |
| FEL-8 | Contabilidad: rol `ventas_por_certificar` y su partida; pendientes al declarar el mes | backend, contador | FEL-7 |
| FEL-9 | Mostrador, ficha y «Facturas por certificar» | frontend | FEL-7 |
| FEL-10 | `tramites_fel`: anulación | backend + frontend | FEL-9 |
| FEL-11 | Devolución con nota del certificador | backend + frontend | FEL-10 |
| FEL-12 | `notas_de_venta`: débito y rebaja | backend + frontend, contador | FEL-11 |
| FEL-13 | Cambio de certificador, volver al portal, impedimentos al apagar | backend + frontend | FEL-10 |
| FEL-QA1 | Recorrido completo con el simulador, y la empresa del portal **sin ningún cambio** | pruebas-qa | FEL-13 |
| FEL-14 | XML de la SAT y frases, con la huella de los esquemas | backend, contador | **FEL-0** |
| FEL-15 | Primer adaptador real | backend, `seguridad` | FEL-14, credenciales de prueba |
| FEL-16 | Aceptación de la SAT y su lista | backend + frontend | FEL-15 |
| FEL-17, FEL-18 | Segundo y tercer adaptador | backend | Sus manuales |
| FEL-19 | Contingencia | todos | Plazo oficial (P-1) |

**Pruebas obligatorias**
- Matar el proceso en cada punto entre guardar, enviar, recibir y registrar: siempre una factura.
- Dos trabajadores a la vez.
- La credencial no aparece en API, registros, auditoría ni intentos.
- Empresa A sin acceso a lo de B.
- Una venta certificada produce un solo ingreso, un solo IVA y una sola entrada de caja.
- Las pruebas actuales de «Venta con factura» pasan sin tocarlas.

**Riesgos**
- **Certificador que no consulta ni responde al repetir:** cada corte pide una persona. Hay que preguntarlo antes de elegirlo.
- **Servidor propio con internet malo:** se vende igual, pero sin factura hasta que vuelva.
- **Fuentes de la SAT:** varias reglas vienen de terceros. FEL-14 no empieza sin el texto oficial.

## 11. Preguntas

**Del dueño**

| # | Pregunta | Recomendación |
|---|---|---|
| 1 | ¿Autoriza pedir manuales y claves de prueba a Infile, COFIDI y G4S? ¿A nombre de quién? | Sí, a nombre de quien vende el sistema. Si alguno exige contrato pagado, le avisamos antes |
| 2 | ¿Quién contrata y paga al certificador? | **Cada cliente.** Según el resumen consultado de la norma, el contrato es entre el certificador y quien factura |
| 3 | ¿Con qué certificador factura hoy la finca, si ya lo hace? | Empezar por ese; si usa el portal, por Infile |
| 4 | ¿Puede descargar del portal de la SAT, con su navegador, la resolución, «Reglas y Validaciones», los esquemas y el manual de contingencia? | Sí. El portal no nos deja bajarlos y sin ellos no hay factura real; lo demás avanza |

**Para `representante-del-usuario`** (mi recomendación ya está en el diseño)
- NC-P10 se mantiene: se registra al certificar, y se vigila la aceptación de la SAT.
- NC-P8 cambia: si ya pagó y la factura no ha salido, se puede dar una «Constancia de pago. **No es factura**».
- Varias conexiones por empresa, una por forma de venta.
- La empresa de práctica no se puede convertir en real.

**Para especialistas**
- `contador-guatemala`: la partida puente, el crédito pendiente sin partida, la fecha de emisión y la salida para una factura rechazada por la SAT.
- `seguridad`: credenciales, trabajador sin usuario y alcance interno.

## Archivos relevantes
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/diseno-ventas-y-caja.md` (§3, §16, §25.7, §25.17, §25.20, §25.21)
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/cuentas-por-cobrar/infraestructura/persistencia/certificaciones-fel.restricciones.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/cuentas-por-cobrar/infraestructura/persistencia/formas-de-venta.tablas.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/cuentas-por-cobrar/infraestructura/persistencia/solo-formas-del-usuario.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/con-factura/guardar-venta-con-factura.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/core/contratos/libro-de-ventas-facturas-de-venta.contratos.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/core/correo/infraestructura/cifrador-aes-gcm.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/contabilidad/dominio/hechos/reglas/ventas-de-control.ts`
