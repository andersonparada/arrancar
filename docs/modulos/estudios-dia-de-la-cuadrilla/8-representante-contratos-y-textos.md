# Tres preguntas del agrónomo sobre CU-CT-c, CU-5de y CU-9d

Solo leí código y diseños; no ejecuté pruebas. Nada se escala al dueño.

| Pregunta | Decisión | Cuándo |
|---|---|---|
| 1. Aumentar el saldo inicial con cosechas | **b)**, si `contador-guatemala` lo valida. Hasta entonces queda como hoy | Después de la demo; antes del primer cliente que use Cultivos |
| 2. El contrato cubre las divisiones | **a)** Sí, salvo contrato propio | **Antes de la demo** (PA-DIV, ya en la lista cerrada) |
| 3. «Corte» y «devengar» | En todas las pantallas del administrador | Después de la demo; los textos de renta van con CU-5dec |

**Tres avisos para usted, coordinador**

1. **CU-5dec cumple el criterio de la lista cerrada, porque pierde datos.** Su diseño (rama de CU-5de, «CU-5de hecho», Pendiente) dice que, mientras falte, editar en pantalla un contrato importado con artículo o unidad se los quita. Ya se había decidido como obligatorio antes del primer cliente con Parcelas o Cultivos, pero `docs/DONDE-QUEDAMOS.md` solo lo nombra en «Después» (línea 171). Recomiendo unirlo antes de la demo, o al menos la parte del formulario del contrato. Si lo adelanta, sume un paso al estimado.
2. **Cambiar los títulos del Excel sin aceptar los viejos hace perder el saldo inicial sin aviso.** Esas columnas son opcionales y el motor ignora las que no reconoce (`servidor/src/modulos/core/intercambio/aplicacion/lectura-de-filas.ts:23-33`). Una plantilla ya descargada crearía la siembra sin su saldo.
3. **CU-9c está en dos listas de `DONDE-QUEDAMOS.md`:** «Después» (línea 142) y «Obligatorio antes del primer cliente» (línea 176). Hay que dejarlo en una.

---

## Texto para `docs/modulos/diseno-cultivos.md` (el punto 2, también en `diseno-parcelas.md` §3.5)

### Respuesta del representante del usuario (2026-12-23): saldo inicial con cosechas, contratos sobre divisiones y palabras de finca

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale del dictamen de `agronomo-guatemala` del 2026-12-23 y de leer el diseño y el código; el representante no ejecutó pruebas.

| Asunto | Decisión | Configurable por empresa | Paso | ¿Antes de la demo? |
|---|---|---|---|---|
| 1. Aumentar el saldo inicial cuando ya hubo cosechas | **b) Sí, solo aumentarlo**, con motivo; la diferencia se ajusta al cerrar. Condición: que `contador-guatemala` lo valide | Nada: lo controlan el permiso, el motivo y la carga abierta | CU-9e (nuevo) | No. Sí antes del primer cliente que use Cultivos |
| 2. El contrato de una parcela cubre sus divisiones | **a) Sí, salvo que la división tenga contrato propio** | Nada: la excepción se registra con el contrato de la división | PA-DIV | **Sí**, y antes de crear cables y pantes |
| 3. «Corte» y «devengar» | **Se cambian en todas las pantallas de Cultivos que usa el administrador** | Nada | CU-5dec (renta) y CU-TXT, nuevo (lo demás) | No |

**1. Aumentar el saldo inicial con cosechas ya registradas**

*Por qué*
- El dueño ya aceptó que cada cosecha entre con un costo estimado y que el cierre ajuste la diferencia (CU-P6 = a, 2026-12-02). Un gasto de antes que aparece tarde es el mismo caso.
- Anular una cosecha ya vendida no es viable en papaya, plátano u hortaliza.
- Las cosechas ya registradas no se tocan, como él prefiere.
- No entra en la lista de la demo: hoy el sistema rechaza el cambio y dice qué hacer. No da cifras malas ni pierde datos.

*Regla* (precisa la decisión del representante del 2026-12-22, «si todavía no ha salido costo del ciclo»)
- Si lo único que sacó costo son cosechas, el saldo se puede aumentar. No se puede bajar, quitar ni disminuir uno de sus rubros.
- Siguen iguales las demás condiciones: carga inicial abierta, ciclo abierto, permisos `cultivos.ciclos.cargar-saldo-inicial` y `cultivos.costos.ver`, motivo y auditoría con lo anterior y lo nuevo.
- Con división, cierre o inicio de producción se rechaza como hoy. Con pérdida también, hasta que el contador lo resuelva.
- Las cosechas hechas no se recalculan. El aumento entra en el costo de las siguientes, y el cierre reparte la diferencia entre lo que queda en bodega y lo vendido.
- El aumento es para gastos de antes del inicio que no se contaron. Una factura que no estaba en el sistema anterior se asigna en «Asignar costos» (CU-5f), para no contarla dos veces.

*Textos*
- Al aumentar: «Este ciclo ya tiene 3 cosechas. No cambian: lo que agregue entra en las próximas y se ajusta al cerrar el ciclo. Si es una factura que no estaba en su sistema anterior, no la sume aquí: asígnela en Asignar costos.»
- Al registrar la primera cosecha de un ciclo anterior al inicio y sin saldo, con la carga abierta: «Este ciclo empezó antes del 01/01/2027 y no tiene saldo inicial. Si ya llevaba gastos, anótelos antes de cosechar. Si no llevaba nada gastado, siga.» Avisa y no bloquea.

*Qué debe validar `contador-guatemala`*
1. Que la diferencia vaya a existencia y a costo de ventas al cerrar, también si parte de la cosecha se vendió en un ejercicio anterior al del cierre.
2. Qué pasa si la apertura contable ya está armada.
3. Si se admite también cuando hubo una pérdida parcial.
4. El caso del ciclo que casi nunca se cierra (banano, plátano): el aumento solo se ajusta por completo al cerrar (C-2 del agrónomo).

Si no lo valida, queda la opción a) con el mensaje de hoy, y CU-9e se reduce al aviso de la primera cosecha.

*Fila nueva para §16:* **CU-9e. Pendiente, antes del primer cliente que use Cultivos.** Aumentar el saldo inicial de un ciclo con cosechas y avisar en la primera cosecha. Diseño de `arquitecto-de-datos`, validación de `contador-guatemala` y textos con `agronomo-guatemala`. Depende de CU-9d y CU-9c. Prueba base: ciclo de Q25,000.00 con una cosecha ya registrada, aumentado en Q5,000.00: la cosecha no cambia, la siguiente lleva su parte y el cierre reparte el resto. Rechazos: bajar el total, bajar un rubro, con división, con la carga cerrada y sin motivo.

**2. El contrato de una parcela cubre sus divisiones**

*Por qué*
- El dueño ya decidió que la renta en especie es costo del ciclo (CU-P14 = a, 2026-12-02). Hoy desaparece si se arrienda el terreno entero y se siembra por lotes: el costo sale bajo y la ganancia, alta.
- Dijo hoy que los cables y los pantes son divisiones aparte. Con ellas, este caso sería el normal.
- Da cifras malas, así que cumple su criterio para la lista cerrada.
- La opción b) obligaría a marcar decenas de pantes a mano y a volver a hacerlo con cada división nueva.

*Regla*
- Cubre todos los niveles y las dos formas de dividir la tierra (cable y pante), también las divisiones creadas después de firmar.
- **Manda el contrato más cercano que rija ese día.** Si la división tiene uno propio, ese reemplaza al del terreno para ella, sea en dinero, en especie o sin renta. Cuando el propio termina, vuelve a regir el del terreno. Si ninguno rige, sigue la regla de hoy (el último vencido).
- Solo cuentan los contratos en que la empresa **recibe** la tierra. La aparcería sigue sin devengarse.
- La misma tierra cuenta **una sola vez**, aunque el contrato liste el terreno y también sus lotes, o el área esté dividida en cables y en pantes.
- Para dejar una división fuera, se marcan en el contrato las divisiones que sí entran, en lugar del terreno.
- Una renta de cantidad fija (12 quintales por cosecha) sigue siendo **una** para todo el contrato, con el tope de hoy. No se repite por cada lote sembrado.
- Los cierres ya hechos no cambian. En los ciclos abiertos, la renta que falta se avisa desde que se une el paso.

*Cuándo no se adivina: se avisa*
- **El contrato cubre solo una parte del terreno** (tiene superficie anotada) y el terreno tiene divisiones: no las cubre solo. «El contrato 12 cubre solo una parte de El Rosario: marque qué lotes entran.»
- **Se siembra el terreno entero y solo una división es arrendada:** «Parte de esta siembra está en Lote 3, que tiene el contrato 12. Revise si falta anotar esa renta.»

*Dónde se aplica*
- Las cuatro lecturas de Cultivos y Parcelas que señaló el agrónomo en R-1, el aviso «el costo no incluye la renta», el registro de la renta a mano y las revisiones al cambiar las parcelas de un ciclo o de un contrato.
- El aviso de contratos que se traslapan: entre el terreno y su división sigue siendo aviso, y dice cuál manda: «Lote 3 tiene su propio contrato 15: para ese lote manda el 15.»
- El área sembrada: el terreno y sus divisiones comparten la misma superficie útil, con la regla de hoy (no se pasa, salvo el cultivo asociado). Los ciclos abiertos que ya se pasen no se tocan; se avisan. `agronomo-guatemala` confirma cómo se mide entre cables y pantes.
- La ficha del contrato muestra las divisiones que cubre.

*Queda fijo:* qué tierra cubre un contrato es un hecho, no una preferencia. Lo que varía se registra en el contrato.

*Quién revisa:* diseño de `arquitecto-de-datos`; `agronomo-guatemala` valida los casos antes de programar. `contador-guatemala` no hace falta, salvo que cambie la forma de calcular la renta: aquí solo cambia a qué parcelas llega.

*Si PA-DIV no está cuando se arme la demo de la finca:* los lotes se marcan uno por uno en el contrato, con la ayuda «Si siembra por lotes o pantes, márquelos aquí uno por uno». Se quita al unir el paso.

**3. «Corte», «devengar» y demás palabras contables**

*Por qué*
- Al dueño le importa que el sistema sirva en el trabajo diario del operador, el caporal y el administrador.
- En café, banano y caña, «corte» es la cosecha: «Fecha de corte del costo» se puede llenar con la fecha equivocada.
- Cambiarlo solo en las pantallas revisadas dejaría dos nombres para lo mismo.
- No da cifras malas por sí solo, así que no entra en la lista de la demo.

*Regla*
- Se usan los textos propuestos por el agrónomo en su dictamen del 2026-12-23, en pantallas, ayudas, avisos, mensajes de error y Excel de Cultivos. También en los hallazgos de Cultivos que se ven al cerrar la carga inicial y en la renta del contrato en Parcelas.
- Palabras: «devengar» pasa a «anotar la renta»; «revertir», a «quitar» o «anular», según lo que haga; «renta en especie», a «renta que se paga con cosecha»; «artículo», a «producto»; «al corte», a «al 31/12/2026».
- **«Corte» se queda cuando de verdad es la cosecha** («tres cortes de café»).
- **«Ciclo» no se cambia por partes.** La pantalla se llama «Ciclos», así que donde el agrónomo escribió «siembra» se pone «ciclo». Si él recomienda «siembra», se cambia en todo el módulo a la vez, en CU-TXT.
- **Se conservan los términos contables** en Contabilidad, en las variables que configura el contador y en los reportes hechos para él (por ejemplo, «Movimiento de activos biológicos»). La ayuda de la renta puede decir «su contador lo llama devengar».
- No cambian los códigos de error, la API, la base ni los nombres del código.
- **Excel:** si cambia un título, la importación acepta también el viejo. Con prueba: esas columnas son opcionales y una que no se reconoce se ignora, de modo que una plantilla ya descargada perdería el saldo inicial sin aviso.

*Reparto*
- **CU-5dec:** lo de la renta y el ajuste al cerrar.
- **CU-9c:** nace con las palabras nuevas; no se escribe dos veces.
- **CU-TXT (nuevo, después de la demo; antes del primer cliente que use Cultivos):** lo que quede en las demás pantallas, los mensajes del servidor y los títulos del Excel. `agronomo-guatemala` revisa la lista completa antes de programar y las pantallas al final. Su alcance se ajusta con MOD-VIS y PL-DIA, que tocan las mismas pantallas.
- Toda pantalla nueva de campo, empezando por PL-DIA, usa ya estas palabras.

**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo entre especialistas. Si `contador-guatemala` no valida el punto 1, basta con dejar la regla de hoy.

**Otros textos por corregir**
- `diseno-cultivos.md` §16: filas nuevas CU-9e y CU-TXT; en CU-9c y CU-5dec, los textos que les tocan.
- «Respuesta del representante del usuario (2026-12-22): CU-5f…», tabla y decisión sobre corregir el saldo inicial: remitir al punto 1.
- «CU-9d: diseño de datos (2026-12-23)», puntos 4, 5 y 9: remitir al punto 1.
- `diseno-parcelas.md`: §3.5 (qué cubre un contrato), §5.9 (traslape entre el terreno y su división) y la fila PA-DIV.
- `docs/PLAN.md`: bitácora. `docs/DONDE-QUEDAMOS.md`: PA-DIV sigue en la lista cerrada; CU-9e y CU-TXT, antes del primer cliente que use Cultivos; CU-5dec y CU-9c, en su lugar correcto.
