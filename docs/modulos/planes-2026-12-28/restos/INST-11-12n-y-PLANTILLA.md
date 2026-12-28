# Restos de INST-11, INST-12n y PLANTILLA-FINCA-2 (28-12-2026)

## INST-11

- Hallazgo anterior resuelto en su causa: `ConsultarServidorParaLaEmpresa` arma una respuesta nueva con solo `{ tipo: 'atencion' }` y el aviso del reloj, con `version: null`; el detalle queda en `/plataforma/avisos-del-servidor`, solo para superacceso. La descripción de `respaldos.ver` ya dice que incluye si el servidor necesita atención. La prueba «la empresa solo sabe que hay que atender el servidor» compara la respuesta completa con `toEqual`, así que fallaría con el código anterior. Revisado leyendo el código; no se corrieron pruebas.
- cliente/src/modulos/core/componentes/vigilancia/AvisosDelServidor.vue: si el único aviso es el del reloj, el título sigue diciendo «El servidor necesita atención» y al final «Avise a soporte», aunque lo más probable es que el aparato tenga mal la hora. Convendría otro título para ese caso.
- servidor/src/configuracion.ts: `CERTIFICADO_VIGILADO_EN` acepta puertos de cinco dígitos mayores que 65535. Con uno así, `tls.connect` lanza dentro de la promesa, `leer()` se rechaza y la ruta responde 500, contra lo que promete el puerto («nunca falla»). El cliente lo calla, así que se perderían todos los avisos. Solo pasa si se cambia a mano el valor fijo `caddy:443`. Basta validar el puerto o envolver la conexión en un try/catch.
- servidor/src/modulos/core/vigilancia/infraestructura/certificado-por-tls.ts: cada consulta abre una conexión TLS nueva (hasta unos 3 s si Caddy no contesta) y se repite cada vez que alguien vuelve al inicio, sin guardar el resultado ni compartirlo entre consultas simultáneas. No demora la pantalla, porque el cliente no espera, pero guardar la lectura unos minutos lo evitaría.
- Una instalación con el certificado interno de Caddy (`localhost`, que dura horas) avisa siempre; ahora también a la empresa, como «Soporte tiene que revisarlo». Está anotado como pendiente en INSTALACION-LOCAL-Y-NUBE.md y el plan prevé dominio con certificado público. Si alguna finca queda con certificado interno, habrá que dejar vacía `CERTIFICADO_VIGILADO_EN`, que hoy está fija en docker-compose.yml.
- docs/INSTALACION.md, tabla de la sección Respaldos (línea 187): todavía cita el nombre anterior del permiso, «Ver si los respaldos del servidor están al día».

Pendientes de quien programó:

- No se mide un disco de respaldos aparte; si se llena, lo dice el aviso de respaldos.
- No avisa con el servidor caído ni por correo, y una hora mala solo se nota cuando alguien entra.
- Una instalación de prueba con DOMINIO=localhost siempre avisa del certificado, porque el de Caddy dura horas.
- El permiso conserva su nombre «Ver si los respaldos del servidor están al día», aunque ahora también da estos avisos (no lo cambié para no chocar con la guía que toca INST-12n).
- Falta la revisión de `seguridad` y verlo en el servidor real.
- El coordinador borra las bases de pruebas con el prefijo t_inst11.
- El aviso de atención sigue sin poder cerrarse: un cliente de la nube con el disco sobre el 80 % lo ve al entrar hasta que soporte lo resuelva, ya sin cifras ni instrucciones que no pueda cumplir.
- En servidor propio el responsable del cliente tampoco ve el detalle. Si se quiere mostrar, haría falta una variable de instalación apagada por omisión, que habría que acordar.

## INST-12n

- Hallazgo de la ronda, corregido en su causa (revisado leyendo el código; no corrí la suite). 1) `ClienteS3.bajar` usa `PlazoPorInactividad` (2 minutos sin recibir nada) en vez del límite total de 15 minutos. `descarga-larga.prueba.ts` lo cubre: manda 16 letras cada 100 ms (unos 1.6 s) con límite de petición de 1 s, así que fallaría con el código anterior; la segunda prueba corta a media descarga y retoma con `Range`. 2) En la guía, el `unset` va encadenado con `&&` y explica qué hacer si se cerró la terminal. 3) `listar` y `bajar` nombran `RESPALDO_NUBE_LECTURA_*` y dicen que no van en `.env`; `s3.prueba.ts` lo prueba.
- El encadenado `&&` de la guía no tiene prueba automática: `infra/pruebas/probar-copia-en-la-nube.sh` escribe sus propias órdenes y no las toma de `docs/INSTALACION.md`. Es documentación y se ve correcta a simple vista.
- `ComprobarCredencial.puede` toma cualquier error como «no puede». Si la red o el proveedor fallan justo después de agregar, `comprobar` diría «leer: no» y «borrar: no» sin haberlo comprobado. Convendría aceptar como «no» solo el motivo `credencial` y, en lo demás, decir «no se pudo comprobar».
- `nube` decide que un archivo está cifrado solo por su nombre (`arrancar_*.tar.age`) y no revisa que empiece con la cabecera de age. Hoy solo `respaldo.sh` escribe en esa carpeta y ya lo deja cifrado; revisar los primeros bytes sería una defensa adicional barata.
- Riesgo residual ya escrito en la guía: quien tome el servidor puede agregar copias falsas con firma válida o gastar espacio, porque tiene la credencial que sube y la llave de firma. Lo ya subido queda protegido por la credencial que solo agrega, las versiones y el bloqueo del bucket. Falta comprobarlo con el proveedor que se contrate.
- El hallazgo medio quedó resuelto en sus tres causas (por lectura; no corrí pruebas). 1) La descarga usa `ClienteS3.bajar` con `PlazoPorInactividad`: corta tras 2 minutos sin recibir nada, no por duración total. `descarga-larga.prueba.ts` prueba una descarga más larga que el límite de petición y otra que se calla y luego se retoma; ambas fallarían si `leer` volviera a usar `pedir`. 2) En la guía, el `unset` va encadenado con `&&` a `descargar bajar`. 3) `listar` y `bajar` nombran `RESPALDO_NUBE_LECTURA_*` y dicen que se escriben en la terminal, con prueba en `s3.prueba.ts`.
- servidor/src/modulos/core/respaldos/aplicacion/casos-uso/descargar-copia.ts: si la copia grande ya bajó completa y se corta al bajar su `.firma`, repetir la orden baja otra vez la copia entera, porque `bytesAMedias` solo mira el archivo `.a-medias`, que ya cambió de nombre. El resultado es correcto, pero puede costar horas. Bastaría saltar lo que ya está con su nombre y tamaño.
- servidor/src/modulos/core/respaldos/nube.ts: no hay candado entre el servicio `nube` y un `docker compose run --rm nube una-vez` simultáneo, y la guía hace correr los dos (`up -d` y luego `una-vez`). Si coinciden en la misma copia, comparten el avance; el segundo puede recibir `NoSuchUpload` y dejar un aviso falso de «vencida» hasta el siguiente intento, a los 10 minutos. No da por subida una copia que no lo está.
- servidor/src/modulos/core/respaldos/aplicacion/casos-uso/subir-copia.ts: si el proveedor rechaza `completar` con un 400 (por ejemplo, `InvalidPart`), el motivo es `rechazo` y el avance no se olvida, así que cada intento repite el mismo fallo. Queda avisado, pero no se recupera solo.
- docs/INSTALACION.md, «Encienda y compruebe»: la línea de `nube comprobar` no lleva `&&`. Si la credencial no puede agregar, el bloque sigue con el respaldo y la subida, aunque la guía dice que los bloques van encadenados. La subida falla igual y lo dice.

Pendientes de quien programó:

- Dueño: contratar el almacenamiento, en un proveedor distinto del que aloje el servidor.
- Con ese proveedor, comprobar que la credencial solo agregue (`docker compose run --rm nube comprobar`), el bloqueo de objetos, las reglas de ciclo de vida y que sus ETag sean MD5 (no usar SSE-KMS).
- Ensayar la recuperación en el servidor real; la base `t_inst12` la borra el coordinador.
- Revisión de seguridad del servicio `nube` y de la firma S3 antes del primer cliente.
- Al unir con INST-11 pueden chocar `infra/docker-compose.yml`, `infra/.env.ejemplo`, `docs/INSTALACION.md`, `docs/PLAN.md`, el diseño y el aviso del cliente; conviene volver a correr `probar-copia-en-la-nube.sh` después de unir.
- Para la prueba se usó `versity/versitygw` porque las imágenes de MinIO no se pudieron bajar; el guion también necesita `amazon/aws-cli`.
- No corrí la prueba de punta a punta `infra/pruebas/probar-copia-en-la-nube.sh` después del cambio.

## PLANTILLA-FINCA-2

- Alcance: revisión por lectura. No corrí pruebas ni `git diff` (no tengo consola): comparé los archivos de las dos ramas. No abrí los .xlsx; que coincidan con los datos lo comprueba `sugeridos/archivos.prueba.ts`, que debe quedar en verde al integrar. Las 11 cuentas nuevas coinciden con el dictamen en código, naturaleza, rubro, corriente, flujo y tratamiento (5.4.05 deudora aunque reciba abonos). La prueba de la renta espera Clientes 11,200 contra 4.2.08 por 10,000 y 2.1.13 por 1,200, con Clientes en cero al cobrar: es la partida correcta.
- docs/modulos/lista-primer-cliente-finca.md, paso 13 (prueba de salida): manda registrar una renta con «Venta con factura» y luego «Anular todo», sin decir de dónde sale la factura. Agregar: no emita en el portal de la SAT una factura solo para probar (causa IVA y habría que anularla allá); use datos inventados. Una factura real no se anula en Arrancar si sigue vigente en la SAT.
- docs/modulos/lista-primer-cliente-finca.md, rentas cobradas: el ejemplo «Q10,000 más IVA se escriben como Q11,200.00» solo vale en el régimen general del IVA. Conviene decirlo, porque el RTU aún no se conoce; en pequeño contribuyente la factura no separa IVA.
- docs/modulos/lista-primer-cliente-finca.md, renta que paga: falta el aviso, que sí está en EMPEZAR-DE-CERO.md (crítica, punto 12), de que si la finca lleva contabilidad completa debe retener el ISR de la renta que paga (LAT 86 y 94), a 2.1.11. Basta con «pregunte al contador si le toca retener».
- La hoja de firma del Excel (`servidor/src/modulos/contabilidad/sugeridos/archivos.ts:33`) pide enlazar «Renta de tierra sin factura» a 5.2.06 en los dos roles; la tabla de la hoja de alta, solo en «Gastos pagados con el dinero guardado». Además, la firma no nombra el concepto «Renta de tierra sin sembrar» a 5.2.04. Unificar: si el pago sin factura se anota como «recibo» en el Libro de compras, también necesita el enlace a 5.2.06; sin él cae en 5.1.02, deducible.
- Punto 5 de la hoja de firma (deducible y no deducible): agregar 5.2.06, 5.4.03 y 5.4.04. La deducción de 5.4.03 depende del soporte (acta notarial, denuncia ratificada) y ese soporte no se menciona en el Excel que firma el contador.
- docs/modulos/lista-primer-cliente-finca.md, paso 10: dice la cuenta de las cerdas (1.1.29 o 1.2.11) pero no la de las novillas. El dictamen propone 1.1.29 hasta que paren, o 1.2.11 desde el inicio si todas son para cría; el contador lo decide una sola vez, antes de la Apertura.
- La renta sin factura no llega al costo de la siembra (Cultivos solo asigna líneas de compra y movimientos de banco): el costo por quintal del maíz sale más bajo que el real. Está bien advertido en la hoja y anotado como pendiente; no frena.
- Sigue sin cotejar en texto oficial lo fiscal que cita la hoja (pago en los primeros 10 días del mes siguiente, LAT 95; renta de capital o del giro, LAT 84). La hoja no afirma de más: deja la clasificación al contador. Convendría repetir ahí que el contador coteja los artículos antes de firmar.
- servidor/src/pruebas-api/contabilidad-sugeridos.api.prueba.ts: el caso «una empresa sin Planilla ni Cultivos» no depende de las cuentas nuevas, porque las filas de enlaces no cambiaron; por lectura, pasaría igual sin este paso. Sirve como cobertura, no como prueba del cambio. Las que sí fallarían sin él son «trae las cuentas de ganado y de renta de tierra» y renta-de-tierra-cobrada.api.prueba.ts.
- servidor/src/modulos/contabilidad/sugeridos/archivos.ts (ENLACES_A_MANO): la hoja de firma manda enlazar «Renta de tierra sin factura» a 5.2.06 en los dos roles (libro y dinero guardado). La tabla de docs/modulos/lista-primer-cliente-finca.md solo lo pide en «Gastos pagados con el dinero guardado», y agrega «Renta de tierra sin sembrar» a 5.2.04, que la hoja solo menciona entre paréntesis, sin nombrar el concepto. Conviene igualarlas.
- Ninguna prueba enlaza de verdad los conceptos de ganado ni 5.2.06 a sus cuentas (1.1.29, 1.2.11, 4.1.02, 5.4.02). Leí las reglas de los roles y los admiten: «Gasto por concepto» no limita rubros, «Gastos pagados con el dinero guardado» solo excluye ingresos y 4.1.02 y 4.2.08 son acreedoras de resultados. Solo 4.2.08 queda probado de punta a punta.
- docs/modulos/planes-2026-12-28/EMPEZAR-DE-CERO.md, línea 147: todavía dice «125 cuentas»; es texto del informe anterior y ahora son 136.
- Alcance de la revisión: no corrí pruebas. Comparé los Excel publicados con union-c y con los datos fuente. Las 125 cuentas anteriores no cambiaron en ninguna columna, hay 11 nuevas y las filas de los tres archivos de enlaces son iguales. Los textos de la hoja de firma de los cuatro Excel están en archivos.ts, y archivos.prueba.ts compara los Excel con el generador. El paso no toca permisos, RLS, transacciones, candados, idempotencia, auditoría ni consultas: solo datos sugeridos, textos, documentos y pruebas.

Pendientes de quien programó:

- El «Gasto» del dinero guardado no se puede asignar a una siembra (Cultivos solo asigna líneas de compra y movimientos de banco, según las reglas de asignación). La renta sin factura queda en 5.2.06 y no llega al costo de la siembra, contra lo que dice la decisión; la hoja de alta lo advierte.
- ISR-RENTA antes de la primera declaración mensual, solo si el contador confirma ISR simplificado y renta de capital. Mientras tanto se resta a mano.
- El destete de cerdos a 28 días quedó como paso de configuración en el alta; el valor de fábrica sigue en 21 porque este paso no pedía cambiarlo.
- La renta cobrada se probó solo por la API: falta verla en pantalla («Venta con factura» con un servicio).
- La prueba de salida de la hoja nueva (anular la venta y su cobro) no está ensayada en la aplicación.
- Que el contador de la finca revise y firme la «Propuesta 2» de los Excel.
- Borrar las bases del prefijo t_plfin (coordinador).
