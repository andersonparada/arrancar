# CT-ORI-r

## Decisión del representante

**CT-ORI-r: respuesta del representante del usuario (2026-12-26)**

Revisado en `integracion-b`, solo lectura y sin correr pruebas. E = inicio de la empresa; F = inicio de la contabilidad.

**Comprobado en el código**
- Inventarios solo arma la recepción de compra (`esRecepcion`). La estimación por deterioro sigue en `DE_UN_PASO_PENDIENTE`, aunque Inventarios ya la informa.
- `deterioro_anulado` trae la fecha del deterioro, pero falta en `FECHAN_EL_REGISTRO` y en `RETROACTIVOS`.
- Multimoneda no publica el cierre cambiario.
- En Cuentas por pagar, eliminar un saldo inicial exige la carga abierta y no publica evento. Era lo que el arquitecto no había leído.
- **Hallazgo nuevo en «renta del trabajo»:** `por-revertir-a-mano.ts` ya avisa cuando se anula algo resuelto a mano, pero no incluye los anticipos. Además, `LLAVES_DEL_DOCUMENTO` no tiene `anticipoId`. Si solo se permite «Marcar como resuelto», al reabrir el anticipo la partida del contador quedaría vigente sin ningún aviso.

**Decisiones**

1. **Plazo: sí. Decidida.** Cada parte va antes de la primera empresa que use ese módulo y cuya contabilidad empiece después que ella, incluida la que ya usa Arrancar y enciende Contabilidad más tarde. Es el criterio de CT-ORI-q. **No frena a la primera finca**, donde E = F.

2. **Cuentas por pagar se cierra con su prueba, y Multimoneda pasa a MM-E: sí. Decidida.** No hay nada que programar en ninguno. MM-E no se da por terminado sin la regla del cierre cambiario anulado: la cuenta ajustada a la suya y el diferencial a la transitoria.

3. **«Marcar como resuelto» en «renta del trabajo»: sí, pero en r1 y con aviso al reabrir. Decidida.** También ocurre con E = F, y hoy el pendiente no se puede quitar. Lleva cuatro cambios:
   - Sumar `destino_de_lo_no_liquidado_sin_regla` en `resolver-hecho.ts` y en `resolucion-de-hecho.ts`.
   - Darle su propio resumen en pantalla; si no, diría «La apertura ya incluía…», que es falso.
   - Al reabrir ese anticipo, dejar el pendiente «Si hizo una partida a mano, revérsela». El alta se busca con `conDato` por `anticipoId`, sin tocar la lista general de llaves.
   - Probar tres casos: resolver; resolver y reabrir; reabrir sin haber resuelto. Ninguno queda en silencio ni sin salida.

4. **Textos de la transitoria: se usan los tres que propone el arquitecto.** `contador-guatemala` los confirma al revisar r1. No frenan la programación, pero sí la unión. Sin artículos de ley en pantalla.

**Primera entrega: r1 completa**
- Las reglas de Inventarios: salidas, entradas, ajustes, devoluciones, flete o rebaja de costo, y deterioro.
- El material de obra queda «por revisar» y se puede marcar como resuelto.
- La prueba de Cuentas por pagar y el punto 3.
- Pruebas: los casos r1 del contador; del arquitecto, los casos 4, 5, 6 y 8; y anular con F = E sin cambios. Dos rearmes seguidos se prueban una sola vez.
- Sin migraciones, permisos ni configuración nuevos. **Las cuentas ya se configuran en Enlaces contables.** La regla de partida queda fija: cambiarla descuadraría el mayor contra la bodega o llevaría al resultado del año algo de otro período.
- Antes de unir, revisar que la demo no tenga partidas manuales de estos casos sin marcar como resueltas, para no duplicarlas.

**Después:** r2a (fondos, reposiciones, arqueos y anticipo anulado) y luego r2b (anticipo reabierto, con clase por línea), con el plazo del punto 1. Mientras tanto quedan `con_error`, visibles y con salida manual. r2b no se une sin la revisión del contador.

**Con salida manual, solo anotado**
- Material de obra.
- Ingreso, IVA y cliente de una venta recogida y anulada. r1 corrige solo el costo, y la pantalla no debe dar a entender que quedó completa.
- Insumos de Cultivos (caso `posterior` de CT-ORI-q).
- **Pendiente aparte:** `salida_sin_regla_del_modulo` también pide una partida manual y no se puede marcar como resuelto. Comprobar si ocurre en el uso normal; si ocurre, darle el mismo arreglo del punto 3.

**Escalar al dueño: nada.** No hay gasto, nada irreversible, riesgo legal serio ni cambio de una decisión suya.

**Texto para pegar en `diseno-contabilidad.md`**

> **Respuesta del representante del usuario (2026-12-26), CT-ORI-r.**
> 1. El plazo de cada parte es antes de la primera empresa que use ese módulo y cuya contabilidad empiece después que ella, incluida la que enciende Contabilidad más tarde. No frena a la primera finca.
> 2. Cuentas por pagar se cierra con su prueba. Multimoneda pasa a MM-E, que no termina sin la regla del cierre cambiario anulado.
> 3. Lo no liquidado como «renta del trabajo» se podrá marcar como resuelto, con su propio texto. Al reabrir ese anticipo, el sistema avisa que se reverse la partida manual. Va en r1 porque también ocurre cuando las dos fechas de inicio coinciden.
> 4. Primera entrega: r1 (Inventarios, prueba de Cuentas por pagar y punto 3). Siguen r2a y r2b; mientras tanto, esos casos quedan visibles y con salida manual.
> 5. La regla de la partida es fija; las cuentas se eligen en Enlaces contables. El contador confirma los textos antes de unir r1 y revisa r2b.
> El dueño puede cambiar cualquiera de estos puntos.

## Consulta posterior: contador (2026-12-26; manda sobre las reglas y el plan)

**Veredicto: CT-ORI-r1 y VCJ-14, correctos con ajustes.** No pude leer ningún texto oficial: el PDF del TSE no se dejó extraer y el portal de la SAT respondió 403. Lo legal sale de resúmenes de copias privadas de la ley. No corrí nada.

## 1. Textos de la transitoria (r1)
Criterio contable mío, contrastado con las reglas del código.

| Caso | Decisión | Texto |
|---|---|---|
| Retiro del dueño | **Ajustar.** Si el ejercicio ya cerró, el retiro pudo haberse trasladado a capital | «Se salda contra Retiros del propietario o, si es de otro ejercicio, contra la cuenta de capital donde se cerró» |
| Faltante cobrado al custodio y anticipo por cobrar | **Confirmado** | «Se salda contra Cuentas por cobrar a empleados, donde el contador dejó ese saldo» |
| Sobrante o donación recibida (`otros_ingresos`) | **Confirmado** | «Se salda contra Otros ingresos o la cuenta que lo recibió; si es de otro ejercicio, contra ajustes de ejercicios anteriores» |
| `entradas_sin_compra` | **Separarlo.** También cubre producción propia, aporte y «otra», que no son otros ingresos. Un aporte va a capital, nunca a ajustes de ejercicios anteriores | «Se salda contra la cuenta que recibió esa entrada; si era de resultados y es de otro ejercicio, contra ajustes de ejercicios anteriores» |

Con estos cambios, los textos no frenan la unión de r1.

## 2. Pequeño contribuyente (VCJ-14)
- **Nota: de abono (NABN), no de crédito.** Certeza media. Un [foro de contadores](https://preguntas.diamantecontador.com/t/nota-de-credito-peq-contribuyente/17163) cita las reglas FEL 1.7.1, pág. 25. La [tabla de un proveedor](https://docs.dtevia.com.gt/docs/referencia/tipos-dte) no le da NCRE ni NDEB, pero tampoco lista la NABN.
- **5 %: no darlo por rebajado.** El [art. 47](https://notarioguatemala.com/leyes/ley-del-iva/articulo-47/) grava los ingresos brutos mensuales y el [art. 49](https://notarioguatemala.com/leyes/ley-del-iva/articulo-49/) no menciona devoluciones. Que no rebaje es mi lectura prudente, y [otro hilo](https://preguntas.diamantecontador.com/t/nota-de-abono-de-pequeno-contribuyente/8084) opina igual. No es criterio confirmado de la SAT.
- **En el código:**
  - El libro ya deja la NABN en un anexo, sin restar ingresos. Mantenerlo.
  - Una NCRE sí resta ingresos en cualquier régimen. Si la empresa es pequeño contribuyente, avisar.
  - `AVISO_DE_NOTA_DE_ABONO` dice «use nota de crédito», mal consejo en este régimen. Texto propio: «Esta nota baja el saldo del cliente. No rebaja los ingresos del mes en el libro; consulte a su contador».

## 3. Ley del IVA, arts. 17 y 29
- **[Art. 17](https://notarioguatemala.com/leyes/ley-del-iva/articulo-17/)** (reformado por el Decreto 20-2006, art. 40): los dos meses desde la factura son para **registrar la nota en la contabilidad del vendedor**, no para emitirla. La nota lleva número y fecha de la factura. La pérdida del crédito solo se menciona para la nota de débito.
- **[Art. 29 d](https://notarioguatemala.com/leyes/ley-del-iva/articulo-29/)** (según la copia, texto del Decreto 10-2012, art. 155): nota de crédito por devoluciones, anulaciones o descuentos sobre operaciones ya facturadas. **La letra d es correcta**; versiones anteriores del reglamento citan la c.
- **Decisión:** se mantienen la nota obligatoria en régimen general y el aviso sin bloqueo, con el plazo como parámetro.
- **Corregir en `reglas-de-notas.ts`:** el plazo está fijo (`MESES_DE_PLAZO_DE_LA_NOTA_DE_CREDITO = 2`), el comentario dice «emitir» y dos avisos ya citan el art. 17, contra lo decidido. Texto: «Pasaron más de dos meses desde la factura: la SAT podría no aceptar la rebaja del IVA. Consulte a su contador».

## 4. Queda por cotejar
1. Texto oficial de los arts. 17, 29, 47 y 49. Hasta entonces, no citarlos en pantalla.
2. [Orientación Legal No. 27 de la SAT (2026)](https://portal.sat.gob.gt/portal/orientacion-legal/), «Tratamiento correcto de las Notas de Crédito y las Notas de Abono». Es la fuente decisiva para el punto 2; solo vi su título en el buscador.
3. Reglas y Validaciones FEL vigentes: qué notas admite el pequeño contribuyente.
4. Que la rebaja va en el mes en que se emite la nota: no lo vi en el art. 17.
5. Frase 9, escenario 22: según [un proveedor](https://llbsolutions.com/es/notas-credito-electronicas-guatemala-validacion-sat/), se exige desde el 10-11-2026 en notas de crédito emitidas a partir del tercer mes **calendario**. No coincide con nuestro cálculo por días.

**Para destrabar 1, 2 y 3:** que alguien abra esos documentos en un navegador y los pase en texto. Nada de esto frena la programación de VCJ-14 si se transcribe la nota sin prometer efecto fiscal.

Archivos (en `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/`):
- `contabilidad/dominio/hechos/recogida-de-lo-registrado.ts`
- `contabilidad/dominio/hechos/reglas/inventarios-entradas.ts`
- `libro-de-ventas/dominio/reglas-de-notas.ts`
- `libro-de-ventas/dominio/libro/fila-del-libro.ts`

## Reglas

**CT-ORI-r: reglas de la partida automática al anular lo que recogió la apertura**

Revisado en `integracion-b`, solo lectura, sin correr pruebas. E = inicio de la empresa. F = inicio de la contabilidad. Transitoria = `apertura_por_regularizar`.

## 1. Conclusión
- **Con F = E no hace falta en el uso normal.** Inventarios rechaza fechas anteriores a E. Los fondos y anticipos nacen de Bancos, que también las rechaza. Los saldos iniciales solo se tocan con la carga abierta. Solo importa con **F posterior a E**, por ejemplo una empresa que enciende Contabilidad más tarde.
- **Va primero Inventarios (r1)**, porque anular salidas y ajustes es lo más frecuente. Sigue **Caja chica y Cuentas por liquidar (r2)**.
- **Multimoneda y Cuentas por pagar no llevan código.**

| Módulo | Lo que hay en el código | Qué hacer |
|---|---|---|
| Inventarios | `contrarias-de-lo-recogido.ts` solo arma la recepción de compra; lo demás queda `con_error` | **r1** |
| Caja chica | Hecho solo `comprobante_quitado` | **r2** |
| Cuentas por liquidar | Hecho solo `gasto_quitado` | **r2** |
| Multimoneda | Contabilidad tiene la regla, pero el módulo no emite `cierre_cambiario_*` (el cierre es MM-E, sin programar) | Pasarlo a MM-E |
| Cuentas por pagar | Corregir o eliminar un saldo inicial exige la carga abierta y no publica evento. Los pagos ya están (h2) | Cerrar con una prueba |

**El diseño está mal en dos puntos:**
- «Saldos iniciales de Cuentas por pagar quedan `con_error`» no ocurre: reabrir la carga cancela la apertura, y al cerrarla se arma con el saldo corregido.
- El traslado no es hecho contable: anularlo no lleva partida.

## 2. Reglas comunes (fijas; el motor ya las tiene)
1. **Partida al revés**, con la fecha de la anulación (nunca antes de F) o el primer día abierto. No se toca la apertura.
2. Va a su cuenta lo que un módulo informó al armar. **Gasto, ingreso, pérdida y cuentas por cobrar a empleados van a la transitoria**, nunca al resultado del año. El contador la salda contra el gasto o, si es de otro ejercicio, contra ajustes de ejercicios anteriores.
3. **Anulado antes de armar:** sin partida si el módulo ya lo olvidó en todos los cortes (*retroactivo*). Si lo cuenta hasta el día de anularlo (*por fecha*) y se anuló de F en adelante, sí lleva partida.
4. Al rearmar, la partida se anula y se vuelve a evaluar.
5. **Configurable:** solo las cuentas, por su enlace. Sin claves, permisos ni migración nuevos.

## 3. r1: Inventarios
Todo es **retroactivo**: el kardex y el deterioro solo cuentan lo vigente.

| Se anula (recogido) | Debe | Haber |
|---|---|---|
| Salida por consumo, Q1,000 | Inventario 1,000 | Transitoria 1,000 |
| Salida especial (retiro, donación, muestra) o costo de una venta | Inventario | Transitoria |
| Entrada manual o devolución de venta, Q600 | Transitoria 600 | Inventario 600 |
| Ajuste: faltante de Q300 | Inventario 300 | Transitoria 300 |
| Ajuste: sobrante de Q200 | Transitoria 200 | Inventario 200 |
| Devolución a proveedor en la puente, Q500 | Inventario 500 | Puente de inventario 500 |
| Flete de Q400 en la puente (300 en bodega, 100 ya salido) | Puente 400 | Inventario 300; transitoria 100 |
| Rebaja de costo | Al revés del flete | |
| Deterioro de Q800 | Estimación 800 | Transitoria 800 |
| Reversión de deterioro de Q250 | Transitoria 250 | Estimación 250 |

**Cambios necesarios**
- Sumar esas altas a `ALTAS_DE_CADA_ANULACION` y quitar el filtro `esRecepcion`.
- `estimacion_de_deterioro_de_inventarios` pasa de `DE_UN_PASO_PENDIENTE` a informada por `inventarios`.
- `inventarios.deterioro_anulado` entra en `FECHAN_EL_REGISTRO` **y** en `RETROACTIVOS`: hoy trae la fecha del deterioro y está como «por fecha».
- **Obras:** una salida o devolución con `construcciones_en_curso` debe seguir en `anulacion_de_lo_recogido_por_revisar`. Si solo se suma el alta, falla con `rol_sin_clase_en_la_apertura`, que «Marcar como resuelto» no acepta.

**Recálculo.** Si anular una entrada cambia el costo de salidas anteriores a F, esa diferencia sigue la regla actual del recálculo. No cambiarla aquí, pero probar que el inventario cuadre.

## 4. r2: Caja chica y Cuentas por liquidar

| Se anula (recogido) | Debe | Haber |
|---|---|---|
| Apertura del fondo o aumento, Q5,000 | Banco 5,000 | Caja chica 5,000 |
| Reposición, Q1,800 | Banco 1,800 | Caja chica 1,800 |
| Arqueo con faltante de Q50 (pérdida o por cobrar) | Caja chica 50 | Transitoria 50 |
| Arqueo con sobrante de Q30 | Transitoria 30 | Caja chica 30 |
| Anticipo, Q3,000 | Banco 3,000 | Anticipos 3,000 |
| Liquidación reabierta, devolvió Q1,000 | Anticipos 1,000 | Banco 1,000 |
| Liquidación reabierta, se reembolsaron Q200 | Banco 200 | Anticipos 200 |
| Liquidación reabierta, Q500 sin liquidar | Anticipos 500 | Transitoria 500 |

- **Clase:** con inverso en Bancos, *por fecha*; sin inverso, *retroactiva*. El arqueo, por fecha. Ya lo resuelve `claseDeLaAnulacion`, **salvo al reabrir un anticipo**.
- **Reabrir un anticipo es mixto, y hoy está mal clasificado.** Cuentas por liquidar borra la liquidación en todos los cortes, pero Bancos cuenta el depósito hasta su inverso. La clase debe ir **por línea**: anticipos siempre retroactiva; banco, según el inverso. Ejemplo de Q1,000 con inverso, después de rearmar:
  - La apertura nueva trae Banco +1,000 **y** Anticipos +1,000.
  - Lo correcto es Debe transitoria 1,000 / Haber Banco 1,000, con la descripción «Se salda contra Puente de apertura».
  - Con la regla actual saldría Debe Anticipos 1,000 y quedarían en 2,000.
  - Sin inverso o sin movimiento en Bancos, al rearmar no lleva partida.
- **Registrado tarde, anulado y rearmado:** sumar a `ALTAS_QUE_SE_ANULAN` el fondo, el aumento, la reposición, el anticipo y la liquidación (solo con inverso), y el arqueo (siempre). El fondo pide dos condiciones (`tipo = apertura` y con inverso); hoy `soloSi` admite una.
- La disminución y el cierre del fondo no se anulan: sin regla.

## 5. Casos de prueba
E 01/01/2027, F 01/02/2027, armada el 05/02 y anulada el 10/03, salvo donde se diga. Cada una revisa todas las cuentas y la cuadratura de febrero y marzo.

**r1**
1. Salida de Q1,000 con inventario de Q9,000 en la apertura: marzo 10,000 en el mayor y en el kardex; transitoria −1,000. Febrero difiere en 1,000 y el cierre lo explica.
2. La misma, rearmada: apertura de Q10,000, sin partida y transitoria 0.
3. Anulada el 03/02, antes de armar: sin partida.
4. Una por cada fila de la tabla. En la devolución, la puente cuadra.
5. Deterioro de Q800: estimación 0. Anulado antes de armar: sin partida.
6. Entrada de 10 unidades a Q120 (había 10 a Q100) y salida de 5 en enero; se anula la entrada: kardex y mayor en Q500.
7. Salida a obra: `con_error` y se puede marcar como resuelta.
8. Traslado: sin partida y sin error.
9. Inventarios apagado al armar: `con_error` por revisar, sin partida.
10. Salida de febrero con partida propia: se deshace como hoy.

**r2**
1. Reposición de Q1,800 con inverso: Banco +1,800 y Caja −1,800; todos los meses cuadran; rearmada da igual.
2. La misma sin inverso: el cierre explica febrero; rearmada, sin partida.
3. Fondo de Q5,000 sin usar: saldo 0.
4. Arqueos: faltante, con sus dos destinos, y sobrante.
5. Anticipo de Q3,000, con inverso y sin él.
6. Reabrir con Q1,000 devueltos: antes de armar, después y rearmado; Anticipos siempre en 1,000. También el reembolso y lo no liquidado.
7. Liquidación sin nada devuelto ni pendiente: sin partida.
8. Reposición de enero registrada en marzo, anulada con inverso y rearmada: cuadra.
9. Una sola partida entre Bancos y el módulo, sin duplicar.

**Cuentas por pagar:** saldo inicial de Q11,200; se reabre la carga, se corrige a Q10,000 y se cierra: Proveedores 10,000, sin contraria ni error. Con la carga cerrada, se rechaza.

**F = E, por módulo:** anular se comporta como hoy.

## 6. Casos raros con salida manual (partida del contador y «Marcar como resuelto»)
- Material de obra.
- Anticipo no liquidado como «renta del trabajo»: hoy no tiene regla. Comprobar que quede visible.
- Venta recogida y anulada: r1 corrige **solo el costo**. Ingreso, IVA y cliente siguen por revisar: es otro paso.
- Insumos aplicados por Cultivos: Inventarios no los asienta. Es el caso `posterior` de CT-ORI-q.

## 7. Fuentes
- **Ley.** Código de Comercio, art. 373: los errores se salvan al advertirse, explicando en qué consisten y complementando el asiento; por eso se hace una partida nueva y no se edita la apertura ([Decreto 2-70](https://www.icnl.org/wp-content/uploads/codcomercio.pdf)). Lo leí en un extracto del buscador: el PDF no se dejó extraer. **Los textos de pantalla no deben citar artículos.**
- **Norma técnica.** NIIF para las PYMES, 10.21 (un error material de otro ejercicio se corrige de forma retroactiva, no en el resultado del año) y sección 27 (deterioro y su reversión) ([edición 2015](https://www.ifrs.org/content/dam/ifrs/publications/ifrs-for-smes/spanish/2015/part-a-ifrs-for-smes-standard-es.pdf?bypass=on)). Los párrafos vienen de fuentes secundarias.
- **Mi opinión.** Usar la transitoria es buena práctica, no exigencia legal. Si el gasto ya se dedujo en otro ejercicio, el contador decide si rectifica el ISR.

## 8. Preguntas para el representante
1. ¿Se cambia el plazo a «antes de la primera empresa cuya contabilidad empiece después que ella», como en CT-ORI-q? **Recomiendo sí.**
2. ¿Se cierra la parte de Cuentas por pagar con su prueba y la de Multimoneda pasa a MM-E? **Recomiendo sí.** Al hacer MM-E, el cierre cambiario anulado irá así: la cuenta ajustada a la suya y el diferencial a la transitoria.

**Veredicto: correcto con ajustes.** Se reutiliza el motor de CT-ORI-h. Ajustes obligatorios: clase por línea al reabrir anticipos, deterioro retroactivo y con su rol informado, obras por revisar, y las altas nuevas para el rearme.

## Plan técnico

# CT-ORI-r: plan técnico

Revisado en `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b` (`29f2ccaa`), solo lectura, sin pruebas ni base.
**E** = inicio de la empresa. **F** = inicio de la contabilidad. **Transitoria** = `apertura_por_regularizar`.
`C/` = `servidor/src/modulos/contabilidad/`. `H/` = `C/aplicacion/casos-uso/hechos/`. `D/` = `C/dominio/hechos/`.

## 1. Conclusión

- El dictamen se sostiene. El motor de CT-ORI-h sirve casi entero: solo cambia código de Contabilidad en el servidor.
- **Sin tablas, columnas, migraciones, RLS, permisos, rutas, configuración, Excel ni pantallas nuevas.**
- **Tres entregas:** r1 Inventarios (con el cierre de Cuentas por pagar), r2a Caja chica y anticipo anulado, r2b anticipo reabierto.
- Solo afecta a empresas con F posterior a E. Con F = E todo sigue igual.

### Lo que comprobé

| Afirmación | En el código |
|---|---|
| Inventarios solo arma la recepción | Cierto: `esRecepcion` en `H/contrarias-de-lo-recogido.ts` |
| El deterioro anulado trae la fecha del deterioro y el módulo lo olvida | Cierto: `anular-deterioro.ts`; `estimacionDeDeterioro` solo suma lo vigente |
| Caja chica cuenta por fecha; sin inverso, olvida | Cierto: sin inverso la anulación guarda la fecha original |
| Reabrir un anticipo borra su liquidación en todos los cortes | Cierto: `enCursoAlCorte` solo mira el estado actual |
| Multimoneda no emite el cierre cambiario | Cierto: solo existen el contrato y la regla |
| El saldo inicial de Cuentas por pagar exige la carga abierta y no publica evento | Cierto en `CorregirSaldoInicial`: exige la carga abierta y no publica. `EliminarSaldoInicial` no lo leí; lo cubre la prueba |
| Volver a liquidar un anticipo reabierto podría deshacer la partida contraria | No pasa: `CanceladorDePartidas` salta las `de_lo_recogido` |

### Lo que el dictamen no vio o hay que precisar

1. **Anular el fondo pide más que dos condiciones.** `suPrimeraSalida` descarta el par si hubo otro evento igual en medio. Un aumento anulado y la apertura anulada comparten nombre y `fondoId`: el primero taparía al segundo. El filtro `tipo = apertura` debe aplicarse también al evento intermedio.
2. **Reabrir sin movimiento en Bancos** (`anulacionEnBancos = null`, solo quedó lo no liquidado) hoy se clasifica «por fecha». Debe ser retroactiva. Si no, al rearmar cargaría Anticipos dos veces.
3. **La explicación del cierre también necesita la clase por línea.** `explicacionDeLoCorregido` clasifica por evento. Al reabrir con inverso, la diferencia de Anticipos en febrero saldría sin explicar.
4. **Al rearmar una liquidación reabierta con inverso, solo va la parte del banco.** Lo no liquidado (Q500) no debe aparecer. Mandar todo Anticipos a la transitoria dejaría líneas de más.
5. **Los textos de la transitoria quedarían mal.** Hoy todo dice «Se salda contra el gasto…», también en retiros del propietario, cuentas por cobrar a empleados y otros ingresos.
6. **Obras:** conviene arreglarlo en el motor, no con una excepción de Inventarios. Un rol en `DE_UN_PASO_PENDIENTE` pasa a «por revisar» en vez de lanzar error. Ningún otro caso empeora.

## 2. Modelo de datos y convivencia

- **Tablas:** ninguna. Se usan `contabilidad.hechos`, `partidas.de_lo_recogido`, `lineas_de_partida.rol` y `core.registro_de_eventos`, con su RLS por empresa.
- **Migraciones:** ninguna. La última de Contabilidad es `0038`; no choca con otras ramas.
- **Datos existentes:** un hecho que hoy esté `con_error` por este motivo se asienta solo en el siguiente reproceso. Lo marcado como resuelto no se toca.
  - **Riesgo:** una partida manual hecha sin marcar el hecho como resuelto se duplicaría. No hay clientes; basta revisar la demo antes de unir.
- **Permisos:** los actuales de anular en cada módulo y el de «Marcar como resuelto».
- **Rutas:** las actuales. La partida nace del evento.
- **Auditoría:** ya la dejan cada módulo al anular y `CancelarAperturas` al rearmar. La partida contraria queda ligada a su evento.
- **Configuración:** solo las cuentas, por su enlace. La regla es fija.
- **Rendimiento:** `ALTAS_QUE_SE_ANULAN` pasa de 7 a 13 pares: una consulta más por par, solo al cancelar la apertura.

## 3. Entrega r1: Inventarios

**Commit 1. Motor**
- `D/auxiliares-de-la-apertura.ts`: `estimacion_de_deterioro_de_inventarios` pasa a `DE_UN_MODULO: 'inventarios'`.
- `D/partida-contraria.ts`: si alguna línea con monto es de un paso pendiente, devuelve `por_revisar`. Un rol sin clase sigue lanzando error.
- `D/anulaciones-de-lo-recogido.ts`: `inventarios.deterioro_anulado` entra en `FECHAN_EL_REGISTRO` y en `RETROACTIVOS`.
- `D/recogida-de-lo-registrado.ts`: textos propios para `retiros_del_propietario`, `cuentas_por_cobrar_a_empleados`, `otros_ingresos` y `entradas_sin_compra`.
- Pruebas: `partida-contraria.prueba.ts` y `lo-corregido-despues.prueba.ts`.

**Commit 2. Reglas de Inventarios**
- `H/contrarias-de-lo-recogido.ts`: quitar `esRecepcion` y ampliar las altas.
  - `inventarios.documento_anulado`: `entrada_registrada`, `salida_registrada`, `salida_especial`, `salida_por_venta`, `devolucion_de_venta`, `devolucion_a_proveedor`, `ajuste_aprobado`, `costo_ajustado`, `devolucion_de_obra`.
  - `inventarios.deterioro_anulado`: `deterioro_registrado`, `deterioro_revertido`.
- Nueva `H/contrarias-de-inventarios.prueba.ts`, con una fila por cada fila de la tabla del contador y el material de obra por revisar.
- **No** agregar nada de Inventarios a `ALTAS_QUE_SE_ANULAN`: lo retroactivo no vuelve a la apertura nueva.
- No tocar el recálculo ni el saldo inicial.

**Commit 3. Pruebas de API**
- Nuevas `contabilidad-lo-recogido-de-salidas.api.prueba.ts` y `contabilidad-lo-recogido-de-deterioro.api.prueba.ts`, en `servidor/src/pruebas-api/`.
- Reutilizar `prepararHechosDeInventarios` con `antesDeIniciar`. Pasar a un soporte común `armarLaApertura` y `armarOtraVez`, que hoy están dentro de `contabilidad-lo-recogido-de-inventarios.api.prueba.ts`.

**Commit 4. Cuentas por pagar (solo prueba) y documentos**
- Nueva `contabilidad-saldo-inicial-de-proveedor-corregido.api.prueba.ts`: Q11,200 corregido a Q10,000 con la carga reabierta. Revisar también eliminar y el rechazo con la carga cerrada.

## 4. Entrega r2a: Caja chica y anticipo anulado

**Commit 1. Pares del rearme**
- `anulaciones-de-lo-recogido.ts` tiene 162 líneas y pasaría de 200. Mover `ALTAS_QUE_SE_ANULAN`, `AltaQueSeAnula` y `SE_VUELVEN_A_ASENTAR` a un archivo nuevo, `D/altas-que-se-anulan.ts`.
- Ajustar quienes los importan: `C/infraestructura/persistencia/registradas-tarde.sql.ts`, `C/aplicacion/casos-uso/apertura/cancelar-aperturas.ts` y `C/pruebas/dobles-de-apertura.ts`.
- Nuevo campo opcional `cuales: { dato, valor }`: dice qué anulaciones son de esa alta. `registradas-tarde.sql.ts` lo aplica a la anulación, a la intermedia y en `anulacionDelAlta`. `soloSi` sigue solo en la anulación.

| Alta | Anulación | Llave | Condición |
|---|---|---|---|
| `caja-chica.fondo_abierto` | `cambio_de_monto_anulado` | `fondoId` | `cuales`: `tipo = apertura`; `soloSi`: con inverso |
| `caja-chica.monto_del_fondo_cambiado` | `cambio_de_monto_anulado` | `cambioId` | con inverso |
| `caja-chica.reposicion_registrada` | `reposicion_anulada` | `reposicionId` | con inverso |
| `caja-chica.arqueo_registrado` | `arqueo_anulado` | `arqueoId` | siempre |
| `cuentas-por-liquidar.anticipo_entregado` | `anticipo_anulado` | `anticipoId` | con inverso |

**Commit 2. Contrarias**
- `H/contrarias-de-lo-recogido.ts`:
  - `cambio_de_monto_anulado` ← `fondo_abierto`, `monto_del_fondo_cambiado`.
  - `reposicion_anulada`, `arqueo_anulado` y `anticipo_anulado` ← su alta.
- La clase ya la da `claseDeLaAnulacion`.
- Nueva `H/contrarias-de-caja-y-anticipos.prueba.ts`.

**Commit 3. Pruebas de API**
- Nuevas `contabilidad-lo-recogido-de-fondos.api.prueba.ts` y `contabilidad-lo-recogido-de-anticipos-anulados.api.prueba.ts`.

## 5. Entrega r2b: anticipo reabierto

**Commit 1. Clase por línea**
- `D/anulaciones-de-lo-recogido.ts`:
  - `claseDeLaAnulacion` de `anticipo_reabierto`: por fecha solo con inverso; sin inverso o `null`, retroactiva.
  - Nueva `claseDeLaLinea(evento, rol)`: en ese evento, todo lo que no sea `cuenta_bancaria` es retroactivo. En los demás, igual que la del evento.
- `C/infraestructura/persistencia/corregido-despues.ts` lee `lineas_de_partida.rol`. `CorregidoDespues` gana `rolPorCuenta`, y `C/dominio/cierre/lo-corregido-despues.ts` usa `claseDeLaLinea`. Sin rol, vale la clase del evento. Ajustar `C/pruebas/dobles-de-consultas-del-cierre.ts`.

**Commit 2. Contraria al reabrir**
- `H/contrarias-de-lo-recogido.ts`: `anticipo_reabierto` ← `anticipo_liquidado`.
  - **Reabierto después de armar:** todas las líneas al revés, como el resto.
  - **Reabierto antes de armar, o rearmado:** por cada línea de banco, su inversa y la misma cantidad en la transitoria, con el texto «Se salda contra Puente de apertura». Nada de Anticipos ni de lo no liquidado. La función va en `D/recogida-de-lo-registrado.ts`; la decide `despuesDeArmar(evento, contexto)`.
- `D/altas-que-se-anulan.ts`: par `anticipo_liquidado` / `anticipo_reabierto`, llave `anticipoId`, con inverso.

| Q1,000 devueltos en enero, reabierto en marzo | Partida | Anticipos |
|---|---|---|
| Con inverso, después de armar | Debe Anticipos 1,000 / Haber Banco 1,000 | 1,000 |
| Con inverso, rearmado | Debe transitoria 1,000 / Haber Banco 1,000 | 1,000 (lo trae la apertura) |
| Sin inverso o sin banco, rearmado | Ninguna | 1,000 (lo trae la apertura) |

**Commit 3. Pruebas de API y documentos**
- Nueva `contabilidad-lo-recogido-de-liquidaciones.api.prueba.ts`.

**Documentos** (cada entrega anota lo suyo)
- En `docs/modulos/`: `diseno-contabilidad.md` (fila CT-ORI-r, tabla de la sección 6 de CT-ORI-h y «CT-ORI-r hecho»), `diseno-inventarios.md`, `diseno-caja-chica-y-cuentas-por-liquidar.md`, `diseno-datos-cuentas-por-pagar.md`, `diseno-multimoneda.md` (pasa a MM-E) y `lista-primer-cliente-finca.md`.
- Además, `docs/PLAN.md` (bitácora) y `docs/DONDE-QUEDAMOS.md`.

## 6. Pruebas

Valen los casos del contador, con estos cambios:

- **Fechas:** sus ejemplos son de 2027 y el sistema rechaza fechas futuras. Usar 2026: en Inventarios, E 01/01 y F 01/02; en Caja chica y anticipos, E 01/08 y F 01/09.
- **«Anulado antes de armar» y los arqueos** necesitan `enElInstante`: el arqueo toma la fecha del reloj.
- **En cada caso revisar:** cada cuenta tocada, `diferenciasDeCadaMes`, y el mes cerrado con «La explica lo anterior al inicio…» y sin «Falta explicar» cuando es retroactivo.

**Casos que agrego**
1. Fondo con aumento anulado y luego la apertura anulada, registrados tarde y rearmados.
2. Reabrir solo con Q500 sin liquidar (sin banco): después de armar y rearmado.
3. Reabrir, volver a liquidar y reabrir otra vez: la primera contraria no se duplica ni se deshace.
4. Ajuste con un renglón de obra y otro normal: todo por revisar y se puede marcar como resuelto.
5. Caso 6 de r1 y después anular también la salida: inventario en Q1,000.
6. Hecho `con_error` anterior al cambio: el reproceso lo asienta una vez; otro reproceso no repite.
7. Dos rearmes seguidos no cambian saldos.
8. Otra empresa de la misma cuenta, sin cambios (basta una vez, en r1).

Cada entrega corre además las pruebas `contabilidad-lo-recogido-*` y `contabilidad-tardias-anuladas`; r2b, también `contabilidad-hechos-anticipos`.

## 7. Orden y dependencias

1. **r1.** No depende de nada.
2. **r2a.** Después de r1: tocan los mismos archivos.
3. **r2b.** Después de r2a: usa el archivo nuevo de pares.

Cada una se une sola y completa. Lo que falte sigue `con_error`, visible, como hoy. Revisión contable de `contador-guatemala` en r1 (textos) y r2b (clase por línea).

## 8. Con salida manual (se anota, no se programa)

- **Material de obra:** partida del contador y «Marcar como resuelto».
- **Venta recogida y anulada:** r1 corrige el costo. Ingreso, IVA y cliente siguen por revisar.
- **Insumos de Cultivos:** Inventarios no los asienta; es el caso `posterior` de CT-ORI-q.
- **No liquidado como «renta del trabajo»:** la liquidación queda `con_error` y visible, pero reabrirla no deja aviso. Si también hubo devolución, la diferencia se ve en la cuadratura de Banco y Anticipos. Además, su mensaje pide una partida manual y «Marcar como resuelto» no acepta ese código (pregunta 3).

## 9. Preguntas abiertas

**Para el representante**
1. ¿El plazo pasa a «antes de la primera empresa cuya contabilidad empiece después que ella», como en CT-ORI-q? **Recomiendo sí.**
2. ¿Se cierra Cuentas por pagar con su prueba y Multimoneda pasa a MM-E? **Recomiendo sí:** no hay nada que programar en ninguno.
3. ¿Se permite «Marcar como resuelto» en lo no liquidado como «renta del trabajo»? **Recomiendo sí, en r2b:** es agregar un código en `H/resolver-hecho.ts` y en `cliente/src/modulos/contabilidad/composables/reportes/resolucion-de-hecho.ts`. Sin eso el pendiente no se quita nunca. Sería el único cambio de pantalla.

**Para `contador-guatemala`** (frena solo los textos de r1)

4. ¿Confirma contra qué se salda la transitoria en cada caso? Propongo:
   - Retiro del dueño: «Retiros del propietario».
   - Faltante cobrado al custodio y anticipo por cobrar: «Cuentas por cobrar a empleados, donde el contador dejó ese saldo».
   - Sobrante o entrada sin compra: «Otros ingresos o la cuenta que los recibió; si es de otro ejercicio, ajustes de ejercicios anteriores».

