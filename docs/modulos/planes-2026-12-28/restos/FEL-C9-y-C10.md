# Restos de Factura electrónica C9 y C10 (2026-12-29)

## Entrega

Dos commits en la rama, más la unión de `union-c`, sin push ni coautoría.

1. `112cb7f4` (lo hecho al momento vendido con certificador, y los mensajes y pruebas pendientes de C3 a C5). Ya estaba hecho cuando empecé esta sesión; sus pruebas pasan en la corrida final.
2. `5308badc` (C9: trámites y anulación, servidor). Estaba a medias sin guardar; lo completé y lo probé.

Qué hace ahora el servidor:
- Anular una venta certificada pide la anulación al certificador y no mueve nada hasta que la SAT confirma. Entonces ejecuta lo autorizado.
- Si la rechaza, no cambia nada y se puede volver a pedir.
- Si al confirmar ya no se puede cumplir lo autorizado, la factura queda anulada y el trámite `por_completar`, a terminar con otra autorización.
- Si queda sin respuesta, otra persona la confirma con la constancia en `POST /api/facturacion-fel/solicitudes/:id/confirmar-anulacion`.

Archivos principales, bajo `/home/aparada/proyectos/arrancar/.claude/worktrees/wf_728429d2-5ac-1/`:
- `servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/tramites/`
- `servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/anulacion/ejecucion-de-la-anulacion.ts`
- `servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/ventas/confirmar-anulacion-certificada.ts`
- `servidor/src/modulos/facturacion-fel/aplicacion/casos-uso/bandeja/confirmar-anulacion.ts`
- Migraciones `cuentas-por-cobrar` 0065 y 0066
- `servidor/src/pruebas-api/cuentas-por-cobrar-anular-certificada.api.prueba.ts`
- `d

- Pendiente: C10 (pantallas): el botón en la ficha de una venta certificada (`acciones.anular` sigue en falso), terminar lo `por_completar`, subir la constancia desde la bandeja y una ruta para descargarla, que hoy no existe
- Pendiente: Falta la revisión de `seguridad` de C9
- Pendiente: Contador: confirmar los días para anular a consumidor final (1 por omisión) y la fecha contable cuando la SAT confirma otro día distinto del pedido
- Pendiente: No hay prueba de API del plazo vencido (solo de dominio) ni de punta a punta con Contabilidad activa al anular una venta certificada
- Pendiente: Con la anulación pedida se bloquean las altas de cobros, aplicaciones, retenciones y devoluciones, pero no la anulación de un cobro ya aplicado al cargo
- Pendiente: Con Factura electrónica apagada no se puede anular una venta certificada (C14 debe impedir apagarla)
- Pendiente: Coordinador: correr la suite completa al integrar, revisar que las migraciones `cuentas-por-cobrar` 0065 y 0066 no choquen con otras ramas y borrar las bases del prefijo `t_fel9`

## Revisión

- Mes declarado entre el pedido y la confirmación, con el control de períodos encendido: `ConfirmarAnulacionCertificada` no usa `motivoDelMesDeclarado`, y `libro-de-ventas.anular_documento` no admite motivo. La entrega falla con `periodo_declarado`. La bandeja ofrece «Registrar en su mes», pero para una anulación ese botón solo deja auditoría y vuelve a fallar. Mientras tanto la SAT tiene la factura anulada y la venta sigue vigente. Se destraba reabriendo el mes, y al declarar ya se avisa y se pide motivo; por eso queda en bajo. Corrección para C10: pasar el motivo al libro, o no ofrecer el botón cuando `operacion = 'anular'`. Archivos: servidor/src/modulos/facturacion-fel/dominio/solicitud/bandeja.ts y servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/ventas/confirmar-anulacion-certificada.ts.
- El disparador `sin_anulacion_pedida` (migración 0066) no cubre castigos ni ajustes sueltos de saldo. Si alguien castiga el cargo con la anulación en trámite, `anularSoloLaFactura` solo suelta cobros y notas, y `AnularPorAviso` responde `CargoConMovimientos`. La confirmación se reintenta sin terminar hasta que se anule el castigo. Corrección: añadir el disparador a `castigos` y `ajustes_de_saldo`.
- Auditoría incompleta del trámite: queda rastro al pedir, al rechazar y al terminar lo pendiente, pero no cuando `resolver` lo pasa a `hecho` o `por_completar`, ni cuando `soltarElAbandonado` lo pasa a `rechazado`. Lo importante sí queda (anulación de la venta, de la certificación y del documento del libro, y cancelación de la solicitud). El motivo de `por_que_falta` se pierde del trámite al terminarlo, aunque esa entrada de auditoría sí lo guarda. Conviene registrar todos los cambios de estado.
- «Otra persona» se compara solo con quien pidió la anulación (`solicitadaPor`). Quien la autorizó, o quien hizo la venta, sí puede confirmarla con la constancia. Cumple §8.4-7 tal como está escrito. Si se quiere una tercera persona cuando exista, es decisión de producto.
- La constancia no se compara con la factura: es un PDF o una foto que el sistema no lee. El control es la persona distinta, la auditoría y el archivo guardado, y hoy no hay ruta para descargarlo (anotado para C10). Hasta entonces nadie puede revisar después lo que se subió.
- `ConfirmarAnulacionConConstancia` revisa el archivo (qpdf o sharp, hasta 5 MB) antes de comprobar que la solicitud exista, esté en revisión y la persona pueda resolverla. Alguien con el permiso de resolver puede gastar procesador con solicitudes inexistentes. Corrección: una comprobación previa corta y barata, repetida después dentro de la transacción.
- La prueba de «otra persona» de la constancia cubre a quien pidió y a una persona distinta. No vi en esta entrega pruebas de soporte rechazado en `confirmar-anulacion`, de autoaprobada con motivo ni de un usuario sin el permiso. El código lo hace con las mismas funciones que `reenviar` y `subir-xml`.
- Anular un recibo de la venta con la anulación ya pedida no se bloquea (el documento ya lo anota). Si cambia los pagos de la venta, la huella ya no coincide y el trámite queda `por_completar`, con otra autorización.
- Revisado por lectura, sin correr pruebas. Lo pedido se cumple: 1) una venta `certificado` siempre pasa por el trámite, y el dinero, la mercadería y el libro solo se mueven con el aviso `certificada` del motor o con la constancia; 2) lo incierto queda `en_tramite` sin tocar nada; 3) `error_de_captura` y la fecha escrita se rechazan, y la base impide descartar la certificación; 4) la autorización se gasta al pedir y una distinta no sirve; 5) soporte no puede pedir ni confirmar, salvo en la empresa de práctica; 6) `tramites_fel` tiene RLS por empresa y por caja, y la aplicación no puede borrar ni cambiar lo autorizado.

## Entrega

Commit 14b042be, sin push. Los dos hallazgos eran el mismo y quedan corregidos en su causa: el motivo dado en «Registrar en su mes» no llegaba al Libro de ventas al anular.

Ahora `motivoDelMesDeclarado` pasa desde el aviso (`confirmar-anulacion-certificada.ts`) por `PedidoDeEjecucion`, `AnulacionDeLaFacturaDeVenta` y la orden `libro-de-ventas.anular_documento` hasta `revisarElPeriodo`. Sirve en la ejecución completa y en `anularSoloLaFactura`.

El Libro de ventas deja, además de la entrada `anular`, una `confirmar` con «mes_declarado: …», como al registrar una factura.

Decisiones:
- El motivo va en las opciones de `AnularDocumentoDeVenta`, no en su petición. Así la anulación manual desde el libro no puede saltarse el bloqueo del mes.
- Lo común de las pruebas pasó a `servidor/src/pruebas-api/ventas-anular-certificada.soporte.ts`, porque el archivo original excedía el máximo de líneas. Las pruebas nuevas están en `servidor/src/pruebas-api/cuentas-por-cobrar-anular-certificada-mes-declarado.api.prueba.ts`.
- No toqué el cliente.

- Pendiente: Texto de la pantalla (opcional): la ventana «Registrar en su mes» (cliente/src/modulos/facturacion-fel/componentes/VentanaDeRegistroEnSuMes.vue) dice «La factura está certificada... Se anota en ese mes» también para una anulación. El aviso de rectificar sí aparece, pero convendría un texto propio para la anulación.
- Pendiente: Las bases de prueba con prefijo t_fel9 quedan para que las borre el coordinador.

## Revisión

- Alcance: los dos hallazgos eran el mismo defecto y quedó corregido en su causa (commit 14b042be). Lo revisé leyendo el código, sin correr pruebas. `motivoDelMesDeclarado` va desde el aviso por `ConfirmarAnulacionCertificada`, `PedidoDeEjecucion`, `AnulacionDeLaFacturaDeVenta`, la orden `libro-de-ventas.anular_documento` y `AnularFacturaDeUnaVenta` hasta `revisarElPeriodo`. Sirve en la ejecución completa y en `anularSoloLaFactura`. Ninguna ruta HTTP de anular recibe ese campo: solo sale de la solicitud guardada por «Registrar en su mes».
- Pruebas del arreglo: `cuentas-por-cobrar-anular-certificada-mes-declarado.api.prueba.ts` cubre los dos caminos (trámite `hecho`, y `por_completar` con el turno cerrado). Primero comprueba que sin motivo todo sigue vigente y en trámite; después registra en su mes y exige el documento anulado y la constancia `mes_declarado` en la auditoría. Sin el arreglo, las dos fallarían, porque el libro volvería a rechazar con `periodo_declarado`.
- Resto de lo pedido, conforme al §8.4. Pedir exige `ventas.anular` y la autorización de otra persona, que se gasta al pedir. «Sí se anuló» exige el permiso de resolver, la constancia y una persona distinta de quien pidió; la misma solo si no hay nadie más, con motivo y marcada como autoaprobada. Soporte no puede. Una venta certificada no llega a la anulación directa: sin respuesta certificada no se mueve dinero, mercadería ni libro.
- `confirmar-anulacion-certificada.ts`: al quedar `por_completar` (o `hecho`), el trámite no deja entrada propia en `cuentas-por-cobrar.tramites-fel`; solo la dejan pedir, rechazar y terminar. El rastro sí existe en la auditoría del libro, de la certificación y de la solicitud. Convendría anotar también el paso a `por_completar` con su porqué.
- `confirmar-anulacion-certificada.ts`: los avisos que devuelve el libro al anular (mes por rectificar, retención con constancia) se descartan, porque la ejecución corre en segundo plano. El de rectificar no llega a quien usó «Registrar en su mes»; puede mostrarse en la pantalla en C10.
- `anular-documento-de-venta.ts`: la constancia `mes_declarado` se escribe siempre que venga el motivo, aunque el mes se haya reabierto antes del reintento. Además queda a nombre de quien pidió la anulación, no de quien mandó registrar en su mes. Este último sí consta en la solicitud (`mesDeclaradoPor`) y en su auditoría.

## Revisión

- Los dos hallazgos de la ronda son el mismo y quedó corregido en su causa. `ConfirmarAnulacionCertificada` pasa `aviso.motivoDelMesDeclarado` por `PedidoDeEjecucion`, `AnulacionDeLaFacturaDeVenta`, la orden `libro-de-ventas.anular_documento` y `AnularDocumentoDeVenta` hasta `revisarElPeriodo`. Sirve en la ejecución completa y en `anularSoloLaFactura`, y deja en la auditoría del libro la entrada `mes_declarado: …`. Las dos pruebas de `servidor/src/pruebas-api/cuentas-por-cobrar-anular-certificada-mes-declarado.api.prueba.ts` (trámite `hecho` y `por_completar` con el turno cerrado) fallarían sin el arreglo, porque el trámite seguiría `en_tramite`. Es una conclusión de lectura: no corrí pruebas.
- `confirmar-anulacion-certificada.ts` descarta los avisos que devuelve la ejecución, entre ellos el de rectificar la declaración y el de la constancia de retención. Al registrar en su mes, el aviso de rectificar no llega a nadie por esta vía; conviene que la pantalla de C10 lo diga junto al botón.
- `anularSoloLaFactura` bloquea el cargo y después cada recibo (`liberador.liberar`), porque `bloquearCobros` solo toma los de cargos ingresados desde «sin auxiliar». Es el orden contrario al de aplicar o quitar un cobro. En el peor caso hay un bloqueo en cruz: se deshace la entrega y el motor la repite, sin dejar datos a medias.
- La decisión de registrar la anulación en un mes ya declarado, con su motivo, no se anotó en la sección «FEL-C9» de `docs/modulos/planes-2026-12-28/FACTURA-ELECTRONICA.md`: el último commit no toca documentos.
- Pendientes que el propio diseño ya anota: anular un cobro ya aplicado mientras la anulación está pedida no se bloquea (si cambia lo autorizado, el trámite termina `por_completar`), y faltan la prueba de API del plazo vencido y la de punta a punta con Contabilidad activa.

## Revisión

- Los dos hallazgos son el mismo defecto y quedó corregido en su causa. Lo comprobé leyendo el código, sin correr pruebas. El motivo viaja de `aviso.motivoDelMesDeclarado` a `PedidoDeEjecucion`, `AnulacionDeLaFacturaDeVenta`, la orden `libro-de-ventas.anular_documento` y `AnularDocumentoDeVenta`, hasta `revisarElPeriodo`. Sirve en la ejecución completa y en `anularSoloLaFactura`, y el libro deja en la auditoría «mes_declarado: <motivo>». Sin motivo se sigue rechazando.
- La prueba nueva `/home/aparada/proyectos/arrancar/.claude/worktrees/wf_728429d2-5ac-1/servidor/src/pruebas-api/cuentas-por-cobrar-anular-certificada-mes-declarado.api.prueba.ts` fallaría sin el arreglo: tras «Registrar en su mes» el trámite seguiría `en_tramite` y el documento, vigente. Cubre los dos caminos: `hecho` y, con el turno cerrado, `por_completar`.
- Cifras del caso A rehechas a mano. Factura de Q1,120.00: base 1,120 / 1.12 = Q1,000.00 e IVA Q120.00. Partida de la anulación: Debe Ventas 1,000.00 e IVA débito 120.00; Haber Clientes 1,120.00 (cuadra). Si se cobraron Q400.00 y quedaban Q720.00 al crédito, el cargo queda en cero y los Q400.00, a favor del cliente hasta devolverlos. El débito baja en el mes de la factura; si ya se declaró, hay que rectificar.
- Contado a consumidor final sin ficha, con Contabilidad activa y trámite `por_completar`: la partida de la factura cargó Caja directamente (`cobradoEnLaVenta`, `ventas-del-libro.ts`). Al anular solo la factura, la partida contraria abona Caja Q1,120.00 aunque el dinero siga en la caja, y no queda ningún pasivo por devolver. Se corrige al terminar el trámite, pero si pasa el fin de mes el saldo contable de Caja sale corto. Conviene abonar una cuenta por devolver hasta que salga el dinero. Lo vi leyendo las reglas, sin correrlo.
- Al confirmar la anulación se pierden los avisos del libro (rectificar el mes, retenciones del cliente), porque nadie los recibe. El aviso de rectificar sí aparece en la pantalla de «Registrar en su mes», aunque lo muestra al guardar el motivo, antes de que el motor registre la anulación. El de retención ya se dio al pedir.
- Con el control de períodos apagado, un mes declarado mientras la anulación estaba en trámite se modifica al confirmar sin que nadie vea que debe rectificar. Solo queda el aviso `anulaciones_en_tramite`, dado al declarar.
- La fecha de anulación en el libro y en Contabilidad es el día en que se registra, no el día en que la SAT la aceptó. Con «Registrar en su mes» la diferencia puede ser de días o cambiar de mes. Ya está anotado como pendiente del contador en el plan.
- Las pruebas nuevas revisan estados y auditoría, no montos: falta comprobar que el IVA del mes baja Q120.00 y que el saldo del cliente queda bien. La prueba con Contabilidad activa ya figura como pendiente en el plan.
- `ReflejarAnulacionDeLaSat` y el comentario de `AnularFacturaDeUnaVenta` («las reglas son las de anular en el libro: mes declarado…») no mencionan la excepción con motivo. Es solo documentación.

## Entrega

FEL C10 quedó hecho. Antes traje la base de worktree-wf_728429d2-5ac-1.

Commits, sin coautoría y sin push:
- 39fdd759 "Factura electrónica C10: pantallas para pedir, terminar y confirmar con constancia la anulación de una venta certificada"
- 97956ee6 "Factura electrónica C10: la serie de la factura se lee como es; el paso queda anotado en el diseño y la bitácora"

Pantallas:
- Ficha de la venta: "Anular" abre "Anular la factura y la venta" con el botón "Pedir la anulación". La ficha dice en qué va (pedida, no se hizo, anulada en la SAT por terminar, anulada) y permite "Terminar la anulación".
- Facturas por certificar: la anulación sin respuesta se confirma con la constancia ("Sí se anuló") o se vuelve a pedir, y la constancia se puede bajar.
- Componente nuevo: ResumenDeLaAnulacion.vue. La lógica está en anulacion-certificada.ts (con pruebas), usar-espera-de-la-anulacion.ts y respuestas-de-solicitud.ts.

Servidor, lo mínimo para que la pantalla no adivine reglas:
- acciones.anular vale también para la venta certificada y para la que quedó por completar.
- Los datos previos de anular dicen la razón para no anular (plazo, notas, devoluciones) y los avisos.
- La bandeja informa confirmarAnulacion y verConstancia.
- Ruta nueva GET /api/facturacion-fel/solicitudes/:id/constancia, con el permiso de resolver y cerrada a soporte salvo en la empresa de práctica.
No hubo migraciones.

Decisiones de interfaz:
- Al pedir se avisa "Anulación pedida", no "Venta anulada".
- No se pregunt

- Pendiente: Lo que queda «por completar» solo se ve al abrir la venta: ni la lista de ventas ni la bandeja lo juntan.
- Pendiente: Si la solicitud de anulación se cancela sin salir, la ficha no vuelve a ofrecer «Anular», aunque el servidor sí la admitiría.
- Pendiente: No vi en el navegador el plazo vencido ni la anulación que la SAT no acepta; tienen prueba de lógica o de API la SAT que no acepta, y el plazo vencido solo de dominio. Falta repasar a 360 px y en un teléfono real.
- Pendiente: Falta la revisión de seguridad de la ruta nueva de la constancia y la del paso C9.
- Pendiente: Coordinador: correr la suite completa al integrar y borrar las bases de prueba t_fel10 (t_fel10_2, t_fel10_3 y t_fel10_plantilla). La base t_fel10_1, que usé para el navegador, ya la borré.
- Pendiente: Los archivos temporales del navegador (capturas y bibliotecas de Chromium) quedaron en el scratchpad de la sesión, fuera del repositorio.

## Entrega

Los dos hallazgos quedan corregidos en el commit 9ed4f1c3 ("Factura electrónica C10: la anulación por completar de la caja directa se termina y la ficha dice por qué no avanza una pedida"), sin push.

1) Terminar la anulación en caja directa: en `tramite-de-anulacion.ts` (`terminar`), la huella de la autorización se revisa ahora con `solicitud.motivo`, el mismo con que se pidió la autorización. El motivo que queda guardado en la venta sigue siendo el del trámite. La pantalla no cambió en esta parte.

2) Anulación atascada: mientras el trámite espera a la SAT, el lector consulta la solicitud de anulación. El DTO lleva `anulacion.atasco` (`explicacion`, `anuladaEnLaSat`), calculado en `dominio/atasco-de-la-anulacion.ts`, para tres casos: en revisión, conexión detenida, y SAT ya anuló pero no se pudo registrar (con el error de entrega). `facturacion-fel.estado_del_documento` acepta ahora `operacion: 'anular'` (por omisión, emitir). No hubo migraciones, permisos ni rutas nuevas.

Decisiones de interfaz: la ficha muestra la explicación en lugar de "Nada cambia hasta que la SAT confirme". La insignia dice "Anulada en la SAT" (rojo) si la SAT ya anuló, y "Anulación detenida" (rojo) en los otros dos casos. Quien no tiene permiso de ver la bandeja también lee la explicación, porque viene del servidor.

- Pendiente: Visto al leer el código, fuera de los dos hallazgos y sin probar: si la solicitud de anulación quedara 'cancelada' sin salir, la ficha seguiría diciendo que se espera a la SAT y no ofrecería volver a pedirla. No encontré una ruta de usuario que cancele una anulación (solo órdenes entre módulos).
- Pendiente: No revisé las pantallas en el navegador (no se levantó npm run dev).

## Revisión

- Alcance: revisé leyendo el código, sin correr pruebas. Los dos hallazgos quedaron corregidos en su causa. (1) TramiteDeAnulacion.terminar revisa la huella con solicitud.motivo y sigue guardando tramite.motivo. cuentas-por-cobrar-anular-certificada-directa.api.prueba.ts pide con «Error de registro» y termina con el motivo de la pantalla en caja directa; sin el arreglo daría autorizacion_invalida. (2) El lector consulta la solicitud de anulación y devuelve «atasco». Lo cubren la prueba de dominio, la del cliente y las aserciones de API en «en revisión» y «mes declarado», que fallarían sin el cambio.
- servidor/src/modulos/cuentas-por-cobrar/dominio/atasco-de-la-anulacion.ts: si la solicitud de anulación está «cancelada» y el trámite sigue en_tramite, no hay atasco y acciones.anular es false. La ficha diría que se espera a la SAT y no ofrecería el botón, aunque el servidor sí admite volver a pedirla (soltarElAbandonado). Hoy no se llega ahí: solo una prueba envía 'facturacion-fel.cancelar', y cerrar_del_documento solo toca las de emisión. Está anotado como pendiente en el diseño; hay que resolverlo antes de ofrecer cancelar.
- La conexión detenida con una anulación pedida solo tiene prueba de dominio; ninguna prueba de API la recorre de punta a punta.
- cliente/.../factura-electronica/BloqueDeFactura.vue: con la anulación atascada la ficha sigue preguntando cada 3 segundos, 10 veces, y el enlace dice «¿Tarda?», aunque ya se sabe que no avanza sola. Es inofensivo, pero el enlace podría decir «Resuélvala en Facturas por certificar».
- usar-espera-de-la-anulacion.ts: setInterval no espera a que termine la lectura anterior. Con una conexión lenta, una respuesta vieja podría pisar por un momento a una más nueva en la ficha.
- Pendiente anotado en el diseño: las ventas por_completar no aparecen juntas en la lista de ventas ni en la bandeja; solo se ven al abrir cada venta. También falta repasar a 360 px y en un teléfono real.
