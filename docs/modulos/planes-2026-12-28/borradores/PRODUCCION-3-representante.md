# Producción: decisiones del representante del dueño (2026-12-28)

**Resultado:** el diseño se aprueba con cambios. Quedan las dos formas, por lote y al vender. Nada espera al dueño para empezar PRO-0 y PRO-1a. A él le va una pregunta, que no frena, y un aviso.

Revisé las respuestas del dueño, `diseno-ventas-y-caja.md` (§8, §10, §20 a §23 y lo de VCJ-4i/4j) y el formulario de Productos. No comprobé las demás citas de código del diseño ni busqué en internet.

## 1. Lo que ya está decidido y no se reabre
- **VJ-P9 = a:** por lote y al vender (2026-11-23, repetido el 2026-12-28).
- **VJ-P4 = a:** sin existencia se vende y queda «por descargar»; se puede cambiar a bloquear. Vale también para los ingredientes.
- **Módulo aparte que depende de Inventarios** (§24). Ventas sigue funcionando sin él.
- **REC-2 ya está hecho** (Inventarios, migración `0024`). PRO-0 solo lo completa. PRO-1 a PRO-6 reemplazan a REC-1 y a REC-3 a REC-6.
- **VCJ-17, §16, §25.20 y ARC-X no cambian.**

## 2. Decisiones

| # | Tema | Decisión | Por qué | Estado |
|---|---|---|---|---|
| 1 | Al vender, ¿se anota «la suma del nuevo producto»? | **Solo salen los ingredientes.** Pero lo preparado tiene que verse: la ficha del producto y los reportes dicen «Preparados y vendidos: 12» con su costo | La existencia y el costo quedan iguales, sin dos movimientos que se anulan. Como cambia la letra de lo que dijo el dueño, se le avisa | Decidida, con aviso |
| 2 | Sustituto | **Siempre lo elige una persona.** Cambia §8.2 y §8.6 | Descontar algo que no se usó daña dos existencias. Era texto del arquitecto, no una respuesta del dueño. No se crea ahora una variable para hacerlo automático; si un cliente lo pide, nace apagada | Decidida |
| 3 | ¿Dónde se cambia el ingrediente al vender? | En «Por descargar», con «Usar otro ingrediente», y solo entre los que la receta permite. En el mostrador se pregunta solo si la receta lo marca | Al diseño le faltaba este camino: al faltar el principal, el sustituto no se podía usar. No se detiene la fila | Decidida |
| 4 | Motivo por diferencia | **10 %** por omisión, configurable; `0` = siempre, vacío = nunca. Se compara por ingrediente y en lo que salió. Se contesta con un toque: «Se perdió», «Se usó más», «Rindió menos», «Otro» | Es un aviso útil sin frenar a quien cocina | Decidida |
| 5 | Nombre en Productos | **«Se hace aquí (con receta)»**, y debajo «¿Cuándo lo hace?»: «Antes, y sale de bodega» o «Al momento de venderlo» | La mermelada también se hace aquí con receta. No se le puede decir al cliente que eso es solo para lo que se prepara al vender. El tipo actual ya admite ambos casos. La mermelada también puede quedar como «Artículo»; las dos opciones descargan igual | Decidida, corrige §8 |
| 6 | Extra con precio | **Otro producto** con su receta («Extra de queso», Q5) | Ya funciona con precio, factura y reportes, sin piezas nuevas | Decidida |
| 7 | Cambiar de «por lote» a «al vender» | Con usos no se edita, pero hay un botón **«Cambiar la forma de hacerlo»**, que inactiva la receta y crea otra copiada. El nombre es único solo entre las activas. Si queda existencia, avisa. El producto de Ventas cambia en el mismo paso o se avisa que falta | Un negocio cambia de costumbre y no debe quedar atrapado. Lo ya hecho no se toca | Decidida, corrige §5.1 |
| 8 | Pantalla «Hice un lote» | Dos preguntas: **«¿Para cuántos preparó?»** (ya llena con la receta) y **«¿Cuántos salieron?»** | Con una sola pregunta no se sabe que se perdieron 2 frascos de 100, y el caso A no cuadra | Decidida, corrige §8 |
| 9 | Mano de obra y gastos indirectos | Apagado por omisión, por empresa, con motivo al cambiarlo. Con Contabilidad activa, **aviso** que recomienda encenderlo. Rige desde ese día; no recalcula lotes hechos | §8.3 ya lo dejaba opcional. No se cambian registros hechos | Decidida; el contador confirma el aviso |
| 10 | Costos que cambian después | Reparto sin umbral, con un botón, y fechado en un mes abierto. Al cerrar el mes, **avisa, no bloquea** | No toca meses cerrados. Reemplaza §8.5 solo si el contador lo aprueba (era P-3) | Decidida, sujeta al contador |
| 11 | Anular una venta por receta | «¿Ya se había preparado?», **sin respuesta marcada**. El dinero y la segunda persona siguen las reglas de hoy (VJ-P12) | Igual que «¿volvió la mercadería?» | Decidida |
| 12 | Devolver parte | Solo vuelve el dinero. La pantalla lo dice: «Los ingredientes no regresan a bodega. Si no se llegó a preparar, regístrelo en un ajuste» | Evita creer que la existencia volvió sola | Decidida |
| 13 | Producto que nunca tiene existencia (banana split) | No debe salir en alertas de mínimo, conteos ni «sin existencia». En PRO-0 se revisa cómo lo tratan hoy | Llenaría la bodega de avisos falsos | Decidida, agregar |
| 14 | Apagar Producción | Se impide con productos por receta activos o ventas de receta por descargar. En lo demás, avisa | Nunca se vende sin descontar en silencio | Decidida |
| 15 | Un insumo que da varios productos | **Paso siguiente, no en la primera versión** | Repartir el costo pide su propio diseño, y los dos primeros clientes conocidos siembran | Decidida como predeterminado; se pregunta (§5) |

**Configuración:** las variables de §4 se aprueban con esos predeterminados. El umbral de materialidad se elimina solo si el contador aprueba la decisión 10.

**Quedan fijos, sin opción:**
- No hay existencia negativa ni recetas circulares.
- No se edita una versión publicada.
- Un doble toque no hace dos lotes.

No son elecciones de negocio: sin ellos, el costo o la existencia salen falsos.

## 3. Recortes de la primera versión

| Sale | Mientras tanto | Cuándo |
|---|---|---|
| Lotes planeados: botón «Dejar para después» y lista «Por hacer» | Se anota el lote cuando ya se hizo. Se conserva el estado `abierta` en la base | PRO-7 |
| Receta «al vender» dentro de otra «al vender» | Se ponen sus ingredientes directamente. Una receta **por lote** sí puede ser ingrediente desde el inicio. Al publicar se explica con un mensaje claro | PRO-7 |
| Importar recetas desde Excel | Exportar sí queda. Importar entra al final y no frena la salida | PRO-1d |
| Reporte de uso por ventas contra conteo | El conteo de Inventarios ya muestra la diferencia, y la pantalla de recetas al vender recuerda contar seguido | PRO-7 |

- **Se queda:** «elija 3 bolas» y «sin cereza». Es el ejemplo del dueño, pero va en su propio paso, después de que la receta fija ya venda.
- **Reportes de la primera versión:** costo y margen, y esperado contra real (incluye rendimiento).

## 4. Orden de pasos

1. **PRO-0 y PRO-1a**, a la par.
2. **PRO-1b y PRO-1c.**
3. **PRO-2 y PRO-2c:** por lote completo.
4. **PRO-3:** partida del lote. **Una empresa con Contabilidad no puede encender Producción antes de este paso**; quedarían lotes sin partida.
5. **PRO-4a y PRO-4b se unen juntos:** no se puede vender por receta sin poder anular. Luego **PRO-4c**, con receta fija.
6. **PRO-4d (nuevo):** opciones, quitar ingredientes y «Usar otro ingrediente».
7. **PRO-5 y PRO-5c**, **PRO-6** recortado y **PRO-QA**. Después, **PRO-1d**.

- El módulo se ofrece a clientes cuando las dos formas estén completas, no antes.
- PRO-4 no va a la vez que factura electrónica: tocan las mismas piezas de Ventas.
- PRO-QA suma cuatro casos: cambiar la forma de hacer un producto, faltante con otro ingrediente, 98 frascos de 100, y un usuario que hace lotes sin ver costos.

**Antes de programar, `contador-guatemala` valida:**
- **Para PRO-3:** rubro y nombre de las dos cuentas, límite de gastos fijos con poca producción y aviso de mano de obra.
- **Para PRO-4b:** IVA de los ingredientes perdidos ya preparados.
- **Para PRO-5:** reparto sin umbral.

## 5. Para el dueño

**Una pregunta, que no frena nada:**

> PRODUCCIÓN. Hay negocios que sacan varios productos de uno solo: una res en cortes, o la leche en queso y suero. ¿Piensa venderle pronto a una carnicería o una lechería?
> - **No por ahora (Recomendado):** primero sale Producción para comidas, mezclas, concentrado y mermeladas. Los cortes y el queso con suero quedan como el paso siguiente.
> - **Sí:** se diseña de una vez cómo repartir el costo entre los productos, y Producción tarda más en salir.

Se le pregunta porque depende de a quién quiere vender. Si no contesta, se sigue con «No por ahora».

**Un aviso, no una pregunta:**

> En lo que se prepara al momento, como el banana split, Arrancar descuenta los ingredientes y anota cuántos se prepararon y cuánto costaron. No los suma a la bodega, porque salen vendidos en ese mismo instante. En lo que se hace por lote, como la mermelada, sí suma los frascos a la bodega y los descuenta al venderlos.

El precio del módulo es decisión suya, pero no hace falta ahora.

## 6. Texto para pegar en el diseño

> **Respuesta del representante del usuario (2026-12-28), sujeta a revisión del dueño.** Se aprueba el módulo Producción con las dos formas que pidió el dueño (VJ-P9 = a).
>
> 1. Al vender salen solo los ingredientes; la ficha y los reportes muestran lo preparado y su costo.
> 2. El sustituto lo elige siempre una persona (reemplaza §8.2 y §8.6): en «Por descargar», o en el mostrador si la receta lo marca.
> 3. El motivo por diferencia se pide desde el 10 %, por ingrediente y en lo que salió; configurable (0 = siempre, vacío = nunca), con motivos de un toque.
> 4. «Platillo» pasa a «Se hace aquí (con receta)», con «Antes, y sale de bodega» o «Al momento de venderlo». Lo hecho por lote también puede quedar como «Artículo».
> 5. Un extra con precio es otro producto con su receta.
> 6. Para cambiar la forma de hacer un producto se inactiva su receta y se crea otra copiada; el nombre es único solo entre las activas.
> 7. «Hice un lote» pregunta para cuántos se preparó y cuántos salieron.
> 8. Mano de obra e indirectos: apagados por omisión, auditados, con aviso si hay Contabilidad; no recalculan lotes hechos.
> 9. Los costos que cambian se reparten sin umbral, en un mes abierto, con aviso al cerrar; el contador lo valida antes de PRO-5.
> 10. Al anular se pregunta «¿Ya se había preparado?», sin respuesta marcada. La devolución parcial solo regresa dinero y la pantalla lo dice.
> 11. Lo que se hace al vender no genera alertas de mínimo ni entra en conteos.
> 12. Quedan para PRO-7: lotes planeados, recetas al vender dentro de otras al vender y el reporte de uso contra conteo. Importar desde Excel va en PRO-1d.
> 13. PRO-4a y PRO-4b se unen juntos; las opciones al vender van en PRO-4d. Una empresa con Contabilidad no enciende Producción antes de PRO-3.
> 14. Un insumo que da varios productos queda para el paso siguiente, salvo que el dueño diga lo contrario.
