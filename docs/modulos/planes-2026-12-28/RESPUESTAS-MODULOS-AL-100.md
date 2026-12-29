# Respuestas del dueño para dejar cada módulo al 100 (2026-12-28, noche)

Pidió: «me gustaría ir dejando cada modulo al 100, me das las preguntas que necesitas para tener al 100 cada modulo».

1. **Factura electrónica:** «debes de crear un modulo de factura electronica, donde se configure las cosas en comun de cada certificador, así un cliente puede estar con infile, otro con cofidi, o con g4s, etc.»
2. **Producción:** «creo que valdría la pena hacer un modulo de producción, y allí se puedan configurar la comida, una receta para concreto, etc etc. entonces cuando se vaya vender se revisa la receta y se hace el descuento de inventario y la suma del nuevo producto, hay algunos clientes que primero hacen el producto (deben hacerlo todo en el modulo de producción) por ejemplo una empresa de mermeladas hacen grandes lotes y luego lo venden. entonces deberiamos de soportar los dos. imaginate vender un helado banana split, no convendria terminarlo en producción si no hacerlo al instante al momento de venderlo». Responde VJ-P9 = a (por lote y al vender).
3. **Séptimo sobre la comisión con sueldo mensual:** «Sí, y se puede apagar (Recomendado)». `planilla.septimo.comision_con_sueldo` = `true`, por cuenta y empresa, auditada, con motivo y aviso al apagarla. Destraba PL-COM-b, con el dictamen conjunto previo.
4. **Reabrir el cierre del año con meses posteriores cerrados:** «para mi si se podría pero deben ir abriendo mes a mes, hasta llegar al mes que deben corregir.» Se mantiene la regla actual: **CA-9b no se programa.**
5. **Orden de los módulos nuevos:** primero **Factura electrónica**; después Presupuestos con Órdenes de compra y Producción.
6. **Certificadores:** «programa las frases y codigos, te puedo conseguir un manual, pero basicamente es lo mismo para cada uno (xml) solo cambian unas pocas cosas pero la configuración debería de ser la misma para todos, por eso haremos una clase por cada certificador.» Se programa lo común (XML de la SAT, frases, códigos y una sola configuración) y una clase por certificador; el dueño consigue un manual.
7. **Intereses a clientes atrasados:** «Sí, apagado de fábrica (Recomendado)». Responde VJ-P5 y destraba VCJ-15; antes, contador y abogado definen la factura y los límites.
8. **Mapa de Parcelas:** «Dibujo caminando (Recomendado)»: recorrer el lindero con el celular, calcular el área y recibir archivos de topógrafo; sin foto de satélite ni costo mensual (PA-6 v2).
9. **Presupuestos y Órdenes de compra:** «Sí, los dos módulos (Recomendado)». Alcance aprobado: `PRESUPUESTOS-Y-ORDENES.md`. No llega a `main` antes del 15 de febrero de 2027.
10. **Después de Factura electrónica:** «Presupuestos (Recomendado)».
11. **¿Le dan la factura el mismo día al papá cuando saca insumos al crédito?** «Después». Por eso «Me llegó» (bloque B: recibir antes de la factura) se adelanta a Presupuestos.
