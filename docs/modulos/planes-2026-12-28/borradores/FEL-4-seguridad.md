# Revisión de seguridad: diseño `facturacion-fel` (2026-12-28)

**Dictamen: conforme con cambios.** La base es buena: solicitud guardada en la transacción de la venta, `enviando` antes de llamar, única viva en la base, credenciales que solo se escriben y AES-GCM atado a la fila. Hay **8 hallazgos altos**. H1 a H7 se corrigen en el diseño antes de FEL-3 y FEL-6; H8, antes de FEL-10. Ninguno obliga a rehacerlo.

Revisé código y documentos, solo lectura. No corrí pruebas ni `npm audit`. No pude ver manuales de certificadores ni el texto oficial de la SAT.

## 1. Hallazgos altos

| # | Hallazgo y escenario | Comprobado en | Corrección |
|---|---|---|---|
| **H1** | **Una copia restaurada emite facturas reales.** `INSTALACION.md` pide ensayar la restauración cada tres meses «en otro equipo», con la copia del `.env`, que trae `CLAVE_SECRETOS`. Esa copia tendría las conexiones activas y las solicitudes `pendiente`: el trabajador las enviaría. En una recuperación real, lo que la copia dice `pendiente` puede estar ya certificado, y lo vendido después de la copia se vuelve a digitar con otra referencia | `docs/INSTALACION.md:417-528`: después de restaurar solo se borran sesiones y se revisa soporte | Interruptor de envío en el entorno, apagado por omisión y fuera de la base. `restaurar` pasa `pendiente` y `enviando` a `incierta` y detiene las conexiones. Una persona las reactiva después de cruzar con la SAT lo emitido tras la copia. Fuera de producción solo corre el simulador. Paso nuevo en `INSTALACION.md` y prueba de restauración |
| **H2** | **Cambiar una dirección roba las credenciales de todos.** `certificadores.direcciones` es una variable de instalación, editable en el panel. Con una sesión robada de soporte se apunta a otro servidor HTTPS y el trabajador le entrega las credenciales de cada empresa. Tampoco quedaría rastro: una variable `auditada` **no se puede cambiar** a nivel de instalación | `rastro-de-configuracion.ts` lanza `NivelNoPermitido` sin empresa; `resolucion.ts` da prioridad al valor del panel sobre el archivo. El correo ya evita algo parecido: al cambiar de servidor pide otra vez la contraseña (`PLAN.md:2675`) | Las direcciones van **en el código del adaptador**, con lista exacta de host, puerto y ruta. Si hace falta cambiarlas, solo por el entorno del servidor. Se quita la variable de §5 |
| **H3** | **«Sí salió (sube el XML)» permite fabricar una factura.** Quien tenga `.resolver` sube un XML inventado y la venta queda certificada. El disparador actual **exige** que toda certificación de medio `certificador` nazca `verificado`, así que la falsa nace verificada | `0001_vyc_e1_funciones_y_auditoria.sql`, `preparar_certificacion_fel` | Lo subido a mano solo vale con la firma comprobada (`VerificadorDeDteFirmado`, §25.20.9, VCJ-9x). Mientras no exista: entra con una marca de origen propia y `sin_verificar`, la resuelve alguien distinto de quien vendió y el cruce con la bandeja es obligatorio. Hay que ampliar el disparador y los `check` |
| **H4** | **`en_revision` mezcla dos casos opuestos.** Ahí cae lo que no se sabe si salió, y también `xml_no_coincide`, que **sí salió**. La pantalla ofrece «No salió: enviarla de nuevo» en los dos: factura doble | §4 regla 4 y §7 paso 3 del diseño | Dos motivos separados. Con una autorización recibida, la base prohíbe volver a `enviando`; solo se puede registrar o anular. Para «No salió»: volver a consultar, segunda persona y margen mínimo |
| **H5** | **La respuesta se puede perder.** `certificada` exige el archivo XML. Si falla el disco, el XML pasa del tope o no se puede leer, la autorización no queda en ningún lado | `archivos_clase_valida` solo admite `imagen` y `documento`; `GestorDeDocumentos` no guarda XML | Apenas llega la respuesta, guardar en una transacción mínima la autorización, la huella y los bytes tal como llegaron (con tope, `bytea`, sin interpretar). Después, leer, comparar y archivar. Prueba: matar el proceso entre recibir y archivar |
| **H6** | **Faltan reglas para que `no_llego` y `rechazado` sean seguros.** Si un adaptador clasifica mal un corte, un 502 o un 429, la solicitud se reenvía o nace otra con referencia nueva | §2 y §4 regla 5 | Lo define el motor, no cada adaptador. `no_llego`: solo falla de DNS, conexión rechazada o TLS **antes** de escribir la petición. `rechazado`: solo un rechazo de negocio con código conocido. **Todo lo demás es `incierto`.** Antes de crear una referencia nueva, consultar la anterior si se puede. La prueba de contrato incluye 5xx, 429, HTML con 200, cuerpo cortado y JSON o XML inválido |
| **H7** | **Prueba y operación se pueden cruzar.** La llave de `uso` protege la forma de venta, pero no la solicitud: nada impide una `prueba` por una conexión de `operacion` (factura real sin venta), ni un `documento` por una de `pruebas` (venta «certificada» sin valor). Además, si un certificador distingue el ambiente **solo por la credencial**, poner la real en «pruebas» emite de verdad | Tabla `solicitudes` y `formas_de_venta` del diseño | Columna generada `uso_requerido` en `solicitudes` y llave `(conexion_id, empresa_id, uso_requerido)`. Capacidad nueva `separaAmbientes`: `por_direccion`, `por_credencial` o `desconocido`. Si no es `por_direccion`, «Enviar factura de prueba» se bloquea hasta comprobarlo con el certificador |
| **H8** | **La anulación en trámite no cabe en la autorización actual.** La segunda persona autoriza por **120 segundos** y se gasta al anular. Un trámite dura minutos u horas: caducaría, o se saltaría | `acciones-autorizables.ts:122`; `consumir` en `autorizaciones-de-caja.drizzle.ts`; `anular-venta.ts` | Ver §3 |

## 2. Hallazgos medios y bajos

| # | Grav. | Hallazgo | Corrección |
|---|---|---|---|
| M1 | Media | **La tabla `solicitudes` se salta el permiso por caja.** Solo tiene RLS por empresa, y `documento` lleva cliente, NIT, productos y montos. §25.17.6 aceptó RLS solo por empresa en las certificaciones **porque no guardan montos ni clientes**. Ocultarlo en la bandeja no basta | Pasar `documento` y la respuesta original a una tabla hija que solo se lee desde el trabajador (política propia). La bandeja no la consulta. XML y PDF se bajan **solo** por la ruta de la venta, nunca por la de la solicitud. Prueba con dos cajas |
| M2 | Media | **Nada ata la credencial al NIT de la empresa.** Se puede poner la credencial de otro contribuyente, o cambiar el NIT con solicitudes vivas (`core.empresas.nit` es editable). El disparador de certificaciones rechazaría la fila: factura real, imposible de registrar | Guardar el NIT del emisor en la conexión al activarla. Compararlo con el de la empresa al activar, al encolar y al enviar. Impedir el cambio de NIT con conexión activa o solicitudes sin resolver |
| M3 | Media | **Comparación incompleta.** «NIT, receptor, total y tipo» deja pasar cambios de IVA, fecha o establecimiento | Comparar también NIT del emisor, establecimiento, fecha, moneda, IVA (con la tolerancia que fije el contador), líneas, referencia y, en notas, la autorización del documento de origen. Los datos se leen del XML, no de campos sueltos |
| M4 | Media | **Dos trabajadores tras vencer el turno.** `tomada_hasta` no evita que uno lento escriba después de que otro tomó la solicitud | Número de toma (`toma_id`) en cada actualización: si no coincide, no escribe. El turno dura más que la espera total. `tomar_solicitudes` pone `enviando` en la misma sentencia. Copiar los límites de `core.tomar_correos_pendientes`, **no** su retoma: esa reenvía lo vencido, aquí debe pasar a `incierta` |
| M5 | Media | **Un certificador lento detiene a todos.** El trabajador de correo corre un lote a la vez; con 30 segundos por llamada y reintentos sin tope, una empresa bloquea a las demás | Cupo por empresa y por certificador, reparto por turnos, corte automático por certificador, azar en las esperas y respeto de `Retry-After` |
| M6 | Media | **La rotación de `CLAVE_SECRETOS` solo cubre el correo.** Quien siga `PLAN.md` §3.10 y borre la llave anterior deja ilegibles las credenciales de todos los clientes | FEL-1 incluye recifrar todas las filas y un conteo de «faltan N por recifrar» antes de permitir quitarla. El aviso de llave equivocada al arrancar también revisa estas filas. Sin llave no se puede activar una conexión |
| M7 | Media | **Las credenciales pueden salir en los registros.** La ocultación cubre `clave`, `token`, `contrasena` y `auth`, hasta dos niveles; **no** `llave`, `cifrado`, `valor` ni las cabeceras de salida | Envolver el secreto en una clase que se imprime `[oculto]` (`toJSON` e `inspect`). El adaptador nunca lanza el error original de `fetch` ni la petición. Ampliar `registro-seguro.ts`. Depurar también el mensaje del certificador, que puede repetir la credencial, el NIT o el nombre |
| M8 | Media | **XML malicioso o mal leído.** ARC-X ya cubre DOCTYPE, entidades, UTF-8 y topes; falta aplicarlo a **las respuestas**. No sirve reutilizar el lector del Banguat: toma la **primera** etiqueta que encuentra, así que un elemento repetido engaña la comparación | Analizador real, validación contra los esquemas de la SAT y rechazo de elementos repetidos. El tope se aplica también después de decodificar base64 o descomprimir |
| M9 | Media | **Inyección en el XML que se genera.** Nombre, dirección y descripción los escribe el usuario (`<`, `&`, `]]>`, caracteres de control). Varios fallos de 2026 de `@xmldom/xmldom` son justo de escritura | Un solo escritor que escape todo y rechace lo que XML 1.0 no admite, sin concatenar texto. Si va dentro de SOAP, escapar en vez de usar CDATA. Releer lo generado y comparar antes de enviar |
| M10 | Media | **Salida a internet.** `app` está en la red de la base y sale sin restricción | Un cliente HTTP común, obligatorio para los adaptadores: HTTPS, `redirect: 'manual'`, TLS 1.2 o más, certificado siempre verificado, tiempo total y tope de bytes (como `lector-acotado.ts`). Si el PDF viene como **enlace**, solo se baja de los hosts del adaptador. Recomendado: limitar la salida por cortafuegos |
| M11 | Media | **El PDF puede fallar y no debe frenar la factura.** `qpdf` rechaza PDF con adjuntos, formularios XFA o acciones | El PDF es opcional y posterior; pasa por `revisar` fuera de la transacción. Si se rechaza: «El PDF no está disponible», y la factura sigue válida |
| M12 | Media | **Permisos incompletos.** Nadie tiene asignado: marcar la empresa de práctica, corregir una rechazada, emitir con la fecha de hoy, crear notas sin devolución, usar otro certificador, ni consultar un NIT. `.editar` junta el nombre con las credenciales | Agregar `conexiones.cambiar-credenciales`, `conexiones.activar`, `solicitudes.corregir` y `notas-de-venta.crear`. La marca de práctica, `soloSuperacceso`. Al cambiar credenciales: pedir la contraseña del usuario y avisar al dueño de la cuenta. Nadie resuelve en revisión lo que él mismo vendió, salvo negocio de una persona |
| M13 | Media | **Consulta de NIT y prueba de conexión sin límite.** Sirven para sacar nombres en masa, gastar el servicio pagado o bloquear la credencial | Límite por usuario **y** por cuenta; la consulta exige permiso de vender. No registrar el resultado |
| M14 | Media | **«Corregir una rechazada» puede cambiar de deudor** en una venta al crédito | Cambia solo el receptor fiscal, nunca el cliente de la cartera, y se audita antes y después. Si cambia el deudor: anular y vender de nuevo |
| B1 | Baja | El depurador de huérfanos solo reconoce `.webp` y `.pdf`: los `.xml` sin dueño nunca se borran | Sumar `.xml` en FEL-2; llave `no action` hacia `core.archivos`; bajar solo como `attachment` con `nosniff` |
| B2 | Baja | Una empresa con libros reales, pero sin solicitudes, se podría marcar como práctica | Exigir además que no tenga ventas, documentos en el Libro ni partidas |
| B3 | Baja | La auditoría diría que la persona hizo lo que hizo el trabajador | Anotar «sistema, a petición de X», con la solicitud |
| B4 | Baja | Privilegios de las tablas | Clasificar **todas** las del esquema en `RESTRICCIONES_DE_PRIVILEGIOS`: `intentos` sin `update` ni `delete`; `solicitudes` sin `delete` y con columnas contadas; `credenciales` con `delete` solo por el cierre |

## 3. Anulaciones: reglas que faltan

1. **La autorización se gasta al pedir el trámite,** en la misma transacción que crea `tramites_fel` y la solicitud. Se guarda quién autorizó y una huella de `datos`: causa, dinero, mercadería y monto.
2. **Al terminar se ejecuta exactamente lo autorizado.** Si cambió algo del dinero (turno cerrado, abono nuevo), queda `por_completar` y pide **otra** autorización. Nunca se elige solo otro turno o medio.
3. **La única puerta es `ventas.anular`** (o la devolución). `solicitudes.reintentar` y `.resolver` no pueden crear una anulación ni cambiarla de factura.
4. **Prohibir `error_de_captura` con certificador.** Hoy esa causa **descarta** la certificación (`anulacion-de-la-factura.ts`): la factura quedaría viva en la SAT y borrada aquí. Lo impiden el dominio y la base.
5. **`exigirAnulable` hoy solo admite `transcrito`.** Al abrirlo, que sea solo desde el caso de uso del trámite.
6. **Bloqueo real de la venta en trámite,** en la base y no solo en la pantalla: sin cobros, devoluciones, notas ni segundo trámite.
7. **Cancelar compite con enviar:** `update … where estado = 'pendiente'`. Si el trabajador ya la tomó, responde `solicitud_en_curso`.
8. **Anulación incierta:** se consulta igual que una emisión. «Sí se anuló» exige constancia y segunda persona. No se devuelve dinero hasta confirmarla.
9. **Fraude del cajero** (cobra, entrega la factura y la anula después):
   - reporte que no se apaga, por usuario, caja y tiempo desde la venta;
   - aviso al dueño de las anulaciones del pasado.
10. **Confirmación del receptor y plazo.** Una columna de prensa de 2022 dice que la SAT pregunta al receptor y espera 72 horas; otra dice que desde septiembre de 2023 se anula hasta el vencimiento del IVA mensual. **Debe validarse con el texto oficial.** Si sigue vigente, el trámite necesita el estado «Esperando confirmación».

## 4. Trabajador sin usuario y alcance interno

**Lo apruebo con estas condiciones:**
- El alcance no es general: en el código es una lista por recurso. Certificar usa solo `cuentas-por-cobrar.cajas`; se suma `inventarios.bodegas` solo en trámites que mueven mercadería. Nada de Planilla, Localidades ni Caja chica.
- `recursosParaAsignar` y `lecturasReservadas` vacíos; `esSuperacceso` falso.
- El contexto lo arma una sola función, a partir de la fila tomada, sin parámetros de fuera. Una prueba impide importarla desde `http/`.
- **No reutilizar `AnularVenta`:** comprueba permisos y autorización del operador, y fallaría si la persona ya no tiene acceso. Usar casos de uso internos que solo ejecuten lo ya autorizado.
- Si quien pidió la venta fue dado de baja, lo pendiente se termina, pero no acepta decisiones nuevas a su nombre.
- La llamada externa siempre fuera de la unidad de trabajo, comprobado con `hayUnidadDeTrabajoEnCurso()`.

## 5. Lo que está bien y se conserva

- El cifrador usa vector aleatorio de 12 bytes y contexto autenticado: moverlo a `core/secretos` es seguro. Contexto propuesto: `facturacion-fel.credenciales|empresa|conexión|campo`.
- No guardar el archivo de firma del contribuyente. Si un certificador lo exige, vuelve a revisión de `seguridad` antes de programar.
- Sin importar ni exportar conexiones, y sin mostrar siquiera los últimos dígitos.
- La venta no espera al certificador, y la factura no se pierde si Ventas falla.

## 6. Cambios a los pasos

| Paso | Agregar |
|---|---|
| FEL-1 | M6, M7 |
| FEL-2 | M8, B1 |
| FEL-3 | H2, M2, M12, B2, B4 |
| FEL-4 | H6 y H7 (capacidad `separaAmbientes`), M10 en el cliente común |
| FEL-6 | H1, H4, H5, H7 (llave), M1, M4, M5 y §4 |
| FEL-7 | M3, M14 |
| **FEL-10** | §3 completo. **Agregar a `seguridad` como revisor** |
| FEL-11, FEL-12 | Las mismas reglas de autorización; revisión de `seguridad` |
| FEL-14 | M9 |
| Antes de FEL-15 | H3, H1 probado con una restauración real, y `npm audit` en verde |

**Bibliotecas XML** (hoy no hay ninguna instalada):
- `@xmldom/xmldom`: 0.8.15 o 0.9.12 en adelante, con `requireWellFormed: true` al escribir. La versión 0.8.13 / 0.9.10 no cubre el aviso de septiembre de 2026.
- `xml-crypto`: 6.0.1 en adelante.
- `fast-xml-parser`, si se elige: 5.10.1 en adelante y `processEntities: false`. No valida firmas.
- Confirmar las versiones en los avisos de GitHub el día que se instalen.

**Pruebas que faltan en la lista:**
- restaurar una copia y ver que nada sale;
- respuesta 200 con HTML;
- XML con elementos repetidos o con el NIT de otro emisor;
- cancelar y enviar a la vez;
- trabajador lento con el turno vencido;
- autorización de un trámite usada en otra venta;
- redirección del certificador hacia la red interna;
- credencial repetida dentro del mensaje de error.

## 7. Preguntas

**Para cada certificador** (junto con el manual):
1. ¿El ambiente de pruebas tiene otra dirección, o solo otra credencial?
2. ¿Qué responde al repetir la misma referencia, y por cuánto tiempo la recuerda?
3. ¿Se puede consultar por referencia?
4. ¿La credencial se puede limitar por NIT o por dirección IP, y cambiar sin parar el servicio?

**Para `representante-del-usuario`:**
1. ¿Soporte puede poner o cambiar credenciales de un cliente? Recomiendo que **no**: solo ver el estado y probar la conexión. Ya se decidió que soporte no vende (`exigirQuienVende`), pero `AnularVenta` no lo comprueba. Recomiendo que tampoco anule facturas certificadas.
2. ¿Quién resuelve las «en revisión» en un negocio de una sola persona? Recomiendo ella misma, con motivo y aviso.

**Para `contador-guatemala`:** plazo y confirmación del receptor al anular, y tolerancia del IVA al comparar.

**Para el dueño:** ninguna nueva.

## Fuentes
- [OWASP: prevención de SSRF](https://raw.githubusercontent.com/OWASP/CheatSheetSeries/master/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.md): lista exacta, sin redirecciones, límite de salida en la red.
- `@xmldom/xmldom`: [CVE-2026-41674](https://advisories.gitlab.com/npm/@xmldom/xmldom/CVE-2026-41674/) (leído), [CVE-2026-41672](https://advisories.gitlab.com/npm/xmldom/CVE-2026-41672/) y [CVE-2026-83610](https://advisories.gitlab.com/npm/xmldom/CVE-2026-83610/) (solo el resumen de búsqueda).
- `xml-crypto`: [CVE-2025-29774](https://advisories.gitlab.com/npm/xml-crypto/CVE-2025-29774/) y [CVE-2025-29775](https://advisories.gitlab.com/npm/xml-crypto/CVE-2025-29775/) (resumen).
- `fast-xml-parser`: [CVE-2026-26278](https://advisories.gitlab.com/npm/fast-xml-parser/CVE-2026-26278/) y [GHSA-8r6m-32jq-jx6q](https://advisories.gitlab.com/npm/fast-xml-parser/GHSA-8r6m-32jq-jx6q/) (resumen).
- Anulación: [Prensa Libre, 10 de marzo de 2022](https://www.prensalibre.com/?p=11437370) y [Prensa Libre, plazo desde septiembre de 2023](https://www.prensalibre.com/opinion/columnasdiarias/anulacion-de-documentos-tributarios-electronicos/). Son columnas de opinión, **no** norma oficial.

## Archivos comprobados
En `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/`:
- `servidor/src/modulos/core/correo/infraestructura/cifrador-aes-gcm.ts`
- `servidor/src/modulos/core/correo/aplicacion/recifrar-secreto.ts` y `procesar-bandeja.ts`
- `servidor/src/modulos/core/migraciones/0026_bandeja_de_correos.sql`
- `servidor/src/modulos/core/configuracion/aplicacion/rastro-de-configuracion.ts`
- `servidor/src/modulos/core/compartido/infraestructura/variables-de-seguridad.ts` y `unidad-de-trabajo-postgres.ts`
- `servidor/src/modulos/core/archivos/infraestructura/persistencia/archivos.tablas.ts`
- `servidor/src/modulos/core/archivos/dominio/rutas-de-archivo.ts`
- `servidor/src/modulos/core/monedas/infraestructura/banguat/lectura-de-xml.ts`
- `servidor/src/registro-seguro.ts`
- `servidor/src/modulos/cuentas-por-cobrar/migraciones/0001_vyc_e1_funciones_y_auditoria.sql`
- `servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/ventas/anular-venta.ts`
- `servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/con-factura/anulacion-de-la-factura.ts`
- `servidor/src/modulos/cuentas-por-cobrar/dominio/acciones-autorizables.ts` y `anulacion-de-venta-con-factura.ts`
- `docs/INSTALACION.md` e `infra/docker-compose.yml`
