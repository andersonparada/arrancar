# CT-ORI-v (2026-12-31): diseño corto y validación del contador

Lo que manda, cuando no coinciden, es la validación del contador.

## Diseño corto

Leí el diseño y el código de `union-c`. No corrí pruebas ni cambié archivos. Las cifras están calculadas a mano.

Rutas relativas a `servidor/src/modulos/contabilidad/`. «Hechos» es `aplicacion/casos-uso/hechos/`. D = Debe, H = Haber, «Aj.» = `ajustes_de_ejercicios_anteriores`.

**Resumen**
- **Sin migración**, y sin tablas, índices, RLS, permisos, configuración, Excel ni auditoría nuevos.
- No cambia la versión de ningún evento: la 3 ya trae `salida`, `clasificacionId`, `contrapartida` y `fechaDelCosto`.
- Son cinco commits pequeños, casi todo servidor.
- Falta que `contador-guatemala` conteste tres preguntas (sección 8). Solo la 1 y la 2 podrían cambiar código. No hay nada para el dueño.

#### 1. Anular con la cuenta original (activo del balance)

**Hoy:** `costo-manual-de-otro-anio.ts` busca el *evento* del costo raíz, pero solo para saber su año. La cuenta sale del enlace de hoy.

**Cambio:** con ese mismo evento se halla también su *partida*. Aplica a las líneas que ya traen `costoConFecha.raiz`: anulaciones versión 3, sin `esReclasificacion`.

1. **Hallar la partida raíz.** `origenes.vigentesDe(origen)` y quedarse con la de `hechoEventoId === registro.evento.id`, como hace `InversorDeSalida.buscarSalida`. El origen sale del evento:
   - Mejora: `activos-fijos.mejoras` / `mejoraId`.
   - Capitalización: `activos-fijos.costos` / el `costoId` del **primer** costo contabilizable del evento, no el del costo anulado. Un alta con varios costos tiene una sola partida.
   - Conviene una función `origenDelRegistro(evento)` en `dominio/hechos/reglas/activos-fijos-costos.ts` que usen también las dos reglas.
2. **Poner la cuenta.** `CuentasSegunElOrigen.completar([linea], [partida], { conLaCuentaOriginal: true, soloLaMismaFuncion: true })`.
   - Ya busca por rol y llave, y por la alternativa (donación en «otros ingresos»).
   - Hay que agregar `soloLaMismaFuncion` al tipo de `opciones`. Sin esa opción, el «punto 5» podría tomar la cuenta de **otra** procedencia del mismo alta.
   - El monto es el del costo anulado, no el de la línea original, que puede sumar varios costos.
3. **Si la partida raíz no tiene línea de esa procedencia y sí una de Aj.** (costo de 2026 registrado en 2027), usar la cuenta de esa línea de Aj., con aviso. Hoy, si el enlace pasó a una cuenta de balance, la anulación iría a esa cuenta y quedaría mal.
4. **Después, la regla de CT-ORI-l sin cambios**, pero mirando el tipo de la cuenta original: de resultados y de un año anterior, va a Aj. `esDeResultados` ya respeta `cuentaId`.
5. **Sin partida raíz** (anterior al inicio, reversada a mano o todavía con error): enlace de hoy, como ahora.

El año sigue siendo el que ya calcula `ejercicioDelCosto`. El registro y el paso de obra no cambian: sus dos eventos salen juntos y suman cero con cualquier enlace.

Ojo: la función actual devuelve el plan sin tocar si nada va a Aj. Ahora debe devolverlo con las cuentas originales.

##### Líneas: costo de Q1,000.00 del 10/11/2026, `planilla_de_obra` en Sueldos
«MO» es `mano_de_obra_por_asignar`, de balance. El enlace pasa de Sueldos a MO después del registro, salvo que se diga otra cosa.

| Caso | Hoy | Con CT-ORI-v |
|---|---|---|
| Anulado en 2026 | D MO / H Activo: MO +1,000 y Sueldos −1,000 falsos | **D Sueldos / H Activo**: todo en 0 |
| Anulado en 2027 | D MO / H Activo: MO +1,000 falso y faltan en Aj. | **D Aj. / H Activo**. Res. 2027 = 0; Aj. 1,000 |
| Al revés: original MO, hoy Sueldos; anulado en 2026 o 2027 | D Sueldos (2026) o D Aj. (2027) / H Activo | **D MO / H Activo**: MO 0, Aj. 0 |
| Pasado a la obra B en 2027 y luego anulado | D MO / H obra B | Paso: D MO / H obra A; D obra B / H MO. Anulación: **D Aj. / H obra B** |
| Lo mismo, todo en 2026 | D MO / H obra B | Anulación: **D Sueldos / H obra B** |
| De 2026, registrado en 2027 (H Aj.) y anulado en 2027 o 2028 | D MO / H Activo: Aj. −1,000 y MO +1,000 falsos | **D Aj. / H Activo**: Aj. 0 |
| Alta de 2027: planilla de 2026 por 1,000 y de 2027 por 500; se anula la de 500 | D MO 500 / H Activo 500 | **D Sueldos 500 / H Activo 500** |
| La misma alta; se anula la de 1,000 | D MO 1,000 / H Activo 1,000 | **D Aj. 1,000 / H Activo 1,000** |
| Donación que fue a «otros ingresos» y hoy tiene enlace propio, anulada en 2026 | D enlace nuevo / H Activo | **D Otros ingresos / H Activo** |
| El enlace se quitó; anulado en 2026 | `falta_enlace` | **D Sueldos / H Activo** |
| Anterior al inicio | Enlace de hoy (D Aj. si es de resultados y de otro año) | Igual |
| Sin cambio de enlace | Las partidas de hoy | Las mismas |
| Registro versión 1 | Contra la puente | Igual |

**Cuenta del activo:** sigue el enlace de hoy, hasta que conteste el contador (pregunta 1).

#### 2. Aviso al anular un bien de control de otro año

- **Dónde:** `InversorDeSalida.alReves`.
- **Regla:** si es un costo manual (`inversa.compra === null`) y alguna línea resultante es de Aj., agregar `aviso: 'costo_de_activo_de_ejercicio_anterior'`. El código ya existe en el `check`.
- **Cuidado:** en las líneas puestas al revés, el rol verdadero está en `funcion.rol`. El campo `rol` siempre dice `puente_compras_de_activos`.
- **Los montos no cambian.**

| Costo de Q1,000 de 2026, anulado en 2027 | Partida (ya es así) | Aviso |
|---|---|---|
| Concepto de balance, Sueldos | D Aj. / H concepto | **Sí** |
| Concepto de resultados, Sueldos | D Aj. / H Aj. | **Sí** |
| Concepto de resultados, deuda | D Deuda / H Otros ingresos | No |
| Concepto de balance, deuda | D Deuda / H concepto | No |
| Registrado en 2027 contra Aj. y anulado en 2027 | La original al revés, con Aj. | **Sí**, igual que en el activo del balance |
| Anulado en el mismo año, con Sueldos | La original al revés | No |

Vale también para anulaciones versión 2, porque solo es un aviso.

#### 3. Aviso al reabrir un año

**Hoy:** `reversasEnAjustes` lista lo de un año posterior cuyo `fecha_del_hecho` es del año reabierto, o que reversa una partida suya. Un costo de 2026 anotado en 2027 tiene fecha de 2027 y no sale.

**Cambio, en `infraestructura/persistencia/consultas-del-ejercicio.drizzle.ts`:** sumar una condición `or` a la que ya existe:
- Partida contabilizada, de un ejercicio mayor y con línea de Aj. (ya se exige).
- Su hecho lleva el aviso `costo_de_activo_de_ejercicio_anterior`.
- En `core.registro_de_eventos.datos`, el año de `fechaDelCosto` es el reabierto. En una anulación está en la raíz; en un registro, en algún elemento de `costos[]` con `contrapartida`.

El hecho y el evento se unen por sus llaves primarias. `registradas-tarde.sql.ts` ya lee ese `jsonb` igual, y las tablas tienen RLS por empresa. El DTO y los permisos (`veCifras`, `vePartidas`) no cambian.

**Ejemplo, al reabrir 2026:** salen «Costo de un activo fijo anulado · 25/03/2027 · 1,000.00» y, si se registró otra vez con fecha de 2026, también «Capitalización de costos…».

**Cliente, `ReversasDelAnio.vue`:** el texto deja de ser cierto, porque habla solo de anulaciones y de «mientras estuvo cerrado». Propuesta:
- «Estas anulaciones y costos de {{año}} se anotaron en un año posterior, contra ajustes de ejercicios anteriores. Si corrige {{año}} sin quitarlos, contarán dos veces. Muéstreselos a su contador.»
- Sin glosa, mostrar «Partida» en vez de «Anulación».

#### 4. Ayuda (AY-14)

En `cliente/src/modulos/contabilidad/composables/ayudas-de-enlaces.ts`, pasar `costos_manuales_de_activos` de texto a lista. `AYUDA_DE_ROL` ya admite las dos formas. Se conserva el texto actual y se agrega:

> **Costo de diciembre registrado en enero, con diciembre abierto:** la partida queda en enero contra «Ajustes de ejercicios anteriores». Si los estados del año anterior aún no se autorizan, su contador puede hacer dos partidas: el 31 de diciembre, Debe Construcciones en curso y Haber la cuenta de donde salió el costo; el 1 de enero, Debe Ajustes de ejercicios anteriores y Haber Construcciones en curso. A diciembre, la contabilidad y el registro de activos diferirán en ese monto.

Sin artículos de ley. De paso, corregir la nota de `ajustes_de_ejercicios_anteriores` en `dominio/uso-de-roles.ts`: también falta cuando «se anota o anula un costo de un activo de un año anterior».

#### 5. Caso vecino de CT-ORI-p

**Causa:** `registradoTarde` solo mira cuándo se anuló la partida del alta. Una planilla registrada con la carga reabierta nunca tuvo partida, la fecha es nula y responde «no».

**Regla nueva, en `dominio/hechos/momento-de-la-apertura.ts`:**
- La referencia es la fecha en que se anuló la partida del alta. Si nunca tuvo, es el `ocurridoEn` del alta, **solo si ya había un armado anterior a ella**.
- Es tardía si entre la referencia y la anulación del documento no hubo ningún armado.
- La firma recibe el alta (`ocurridoEn`, `partidaAnuladaEn`). Cambian los dos que la llaman: `lo-recogido-por-la-apertura.ts` y `salida-de-la-apertura.ts`. El dato ya está en `inicios.armadas_en`.

Planilla de enero: neto 3,206.80, cuotas 700, ISR 50, retenciones 300, anticipo 500, provisiones 833.33.

| Secuencia | Al volver a armar |
|---|---|
| Armado 1, reabrir, **registrar y anular**, armar | Hoy: D Sueldos 3,206.80, Cuotas 700, ISR 50, Retenciones 300 y Cuentas por cobrar 500 / H Transitoria 4,756.80 neto, más las provisiones contra la Puente. Sueldos queda **deudora**. **Nuevo: ninguna partida**; `sin_partida` y todo en 0 |
| Igual, con un pago por banco con inverso posterior al inicio | D Banco 3,206.80 / H Transitoria 3,206.80, contra la Puente (regla A-2 que ya existe) |
| Igual, con un pago con cheque sin inverso | Ninguna |
| Registrada con la carga reabierta, **armada**, reabierta y anulada | Contraria completa: el contador ya la tenía |
| Primera carga, sin armado anterior | Contraria completa, como hoy |
| Registrada antes del armado 1 y anulada con la carga reabierta | Contraria completa, como hoy |
| Anulada después del armado vigente | Regla normal, como hoy |

La regla cubre también lo que quedó `con_error` o pendiente tras el armado 1, sin llegar a tener partida.

#### 6. Eventos ya emitidos, meses y ejercicios cerrados

- **No se reescribe ningún evento ni partida.** La base de desarrollo no tiene eventos de costos de activos ni partidas.
- **Anulaciones versión 2 de un activo del balance:** igual que hoy, para no mezclar reglas entre pares. La anulación versión 3 de un registro versión 2 sí usa la cuenta original.
- **Anulaciones versión 3 ya contabilizadas:** siguen como están. Solo cambian si se regenera su mes, y entonces quedan bien.
- **Avisos:** los de bienes de control ya procesados no se agregan hacia atrás.
- **Caso vecino ya asentado:** se corrige al volver a armar, porque las partidas de lo recogido se rehacen.
- **Mes cerrado:** la partida cae en el primer día abierto y el año de ese día decide. Anulado el 20/12/2026 con diciembre cerrado: 01/01/2027, D Aj. / H Activo. La partida original se lee aunque su mes o su año estén cerrados; no se reabre nada.
- **Sin cuenta de Aj.:** `con_error` / `falta_enlace`, y se reprocesa.
- **Cuenta original inactiva:** sale el error de CT-ORI-m (H5), que dice cuál es.

**Límites que solo se anotan**
- Regenerar el mes del registro después de anular lo pasa al enlace de hoy, y la anulación conserva la cuenta anterior. Hay que regenerar también el mes de la anulación.
- Registro `con_error`, anulación ya contabilizada y enlace cambiado antes de reprocesar: el contador pasa el saldo entre las dos cuentas.
- Al reabrir un año no salen las anulaciones versión 2 de bienes de control, que no traen la fecha del costo.
- Un registro con costos de varios años puede salir también en un año cuyo costo no fue a Aj. Sobra, no falta.
- `armadas_en` solo conoce los armados desde la migración `0051` y el que estaba vigente entonces.

#### 7. Commits y pruebas

| # | Commit | Archivos |
|---|---|---|
| 1 | Caso vecino | `momento-de-la-apertura.ts`, `lo-recogido-por-la-apertura.ts`, `salida-de-la-apertura.ts` |
| 2 | Cuenta original | `costo-manual-de-otro-anio.ts`, uno nuevo `cuenta-del-costo-manual.ts` (límites de ESLint), `cuentas-segun-el-origen.ts` (solo el tipo), `activos-fijos-costos.ts`, `activos-fijos-mejoras.ts` |
| 3 | Aviso en bienes de control | `inversor-de-salida.ts` |
| 4 | Reabrir el año | `consultas-del-ejercicio.drizzle.ts`, `ReversasDelAnio.vue` |
| 5 | Ayuda y documentos | `ayudas-de-enlaces.ts`, `uso-de-roles.ts`, `diseno-contabilidad.md`, `DONDE-QUEDAMOS.md` |

**Con dobles**, sobre `escenario-de-costos-manuales.soporte.ts`, que ya trae `usar()` para cambiar el enlace:

| # | Prueba | Esperado |
|---|---|---|
| 1 | Sueldos → MO, anulado en 2026 | D Sueldos / H Activo; las tres cuentas en 0; sin aviso |
| 2 | Lo mismo, anulado en 2027 | D Aj. / H Activo; Res. 0; MO 0; con aviso |
| 3 | MO → Sueldos, anulado en 2027 | D MO / H Activo; Aj. 0; sin aviso |
| 4 | Enlace cambiado, pasado a B y anulado: en 2026, en 2027 y volviendo a A | D Sueldos o D Aj. / H última obra; obras y MO en 0 |
| 5 | De 2026, registrado en 2027, enlace a MO, anulado | D Aj. / H Activo; Aj. 0; con aviso |
| 6 | Alta con 1,000 de 2026 y 500 de 2027; se anula cada uno | D Aj. 1,000; D Sueldos 500 |
| 7 | Alta con dos procedencias, una en Aj.; se anula esa | D Aj.; nunca la cuenta de la otra |
| 8 | Se anula el segundo costo de un alta | Halla la partida por el primero |
| 9 | Mejora con planilla y donación, enlaces cambiados, anulada en el mismo año | D Sueldos; D Otros ingresos |
| 10 | Enlace quitado después del registro | Se contabiliza, sin `falta_enlace` |
| 11 | Anterior al inicio, con el enlace cambiado | Enlace de hoy |
| 12 | Registro versión 2 con anulación 3; anulación 2; registro 1 | Cuenta original; como hoy; puente |
| 13 | Bien de control: las filas de la sección 2 | Aviso presente o ausente, mismos montos |
| 14 | `registradoTarde` sin partida: con armado anterior, sin él y con un armado en medio | Sí; no; no |

**Regresión:** las pruebas de CT-ORI-g, l, m y p pasan sin editar cifras. Eso cubre «sin cambio de enlace, las mismas partidas».

**API (PostgreSQL)**
- `contabilidad-costos-manuales-de-otro-anio.api.prueba.ts`: costo de este año, cambiar el enlace y anular: vuelve a la cuenta original. Regenerar el mes de la **anulación** repite la partida solo si el registro está en otro mes.
- Reabrir el año con un costo suyo registrado y anulado en el siguiente: salen las dos partidas. No sale un costo del año siguiente ni nada de otra empresa. Sin `partidas.ver` no hay glosa y sin reportes no hay monto.
- `contabilidad-planilla-registrada-tarde.api.prueba.ts`: reabrir, aprobar, anular, cerrar y reprocesar: saldos iguales, transitoria en 0 y nada sin asentar. Otro caso con un pago cuyo inverso es posterior al inicio, que tampoco tenía prueba de API.

**Cliente:** el texto de `ReversasDelAnio` con y sin glosa, y que la ayuda nueva se muestre como lista.

#### 8. Para `contador-guatemala`

1. **Cuenta del activo cuando cambió el enlace de su clase** (la dejó abierta el representante).
   - (a) **Recomendada: el enlace de hoy.** La depreciación, la baja y la puesta en uso ya lo usan. Al cambiarlo, el contador traslada el saldo de toda la clase, y el sistema avisa si la cuenta anterior quedó con saldo (CT-ORI-m, H6). Tomar la original fallaría además en una obra ya puesta en uso: su costo ya no está en «Construcciones en curso».
   - (b) La cuenta original. Evita el saldo falso solo si el contador **no** trasladó el saldo.
   - Ejemplo: clase de A1 a A2, costo de 1,000. Con el saldo ya trasladado, (a) deja A2 en 0 y (b) deja A1 en −1,000 y A2 en +1,000. Sin trasladar, es al revés.
2. **Contrapartida de balance a balance** (deuda C1 → C2).
   - Lo programado sería la cuenta **original**: es lo que dice el representante y lo que ya hace el bien de control.
   - CT-ORI-m sigue el enlace de hoy entre cuentas de balance. Si prefiere eso también aquí, basta quitar `conLaCuentaOriginal`. ¿Confirma la original?
3. **Texto de la ayuda.** ¿Sirve «Construcciones en curso» si el activo ya está en uso, o se dice «la cuenta del activo»?

Los commits 1, 3 y 4 no dependen de estas respuestas. El 2 puede empezar con las opciones recomendadas.

## Validación del contador

#### Veredicto: **correcto con ajustes**

La regla central es correcta. Rehíce las partidas en el mismo ejercicio y en otro, y todas cuadran. Hay cinco ajustes obligatorios (V-1 a V-5); ninguno obliga a rehacer el diseño ni a agregar migración.

- **Cuenta del activo:** la regla de la cuenta original **no** vale para ella. Sigue el enlace de hoy.
- **Contrapartida de balance a balance:** sí usa la cuenta original.
- **Ayuda AY-14:** no cita artículos, pero hay que corregir su texto (V-3).

Leí el diseño, el código y los dictámenes de CT-ORI-l, m y p. No corrí pruebas ni consulté la base. No comprobé que la base de desarrollo no tenga eventos ni partidas.

D = Debe, H = Haber, Aj. = ajustes de ejercicios anteriores. Los saldos son Debe menos Haber.

#### 1. Respuestas a la sección 8

##### 1.1 Cuenta del activo cuando cambió el enlace de su clase: **(a), el enlace de hoy**

Costo de Q1,000.00; la clase pasa de A1 a A2.

| Situación al anular | (a) Enlace de hoy | (b) Cuenta original |
|---|---|---|
| Saldo ya trasladado a A2 | A1 0, A2 0 | A1 −1,000, A2 +1,000 |
| Saldo sin trasladar | A1 +1,000, A2 −1,000. Se arregla con el traslado que faltaba: D A2 / H A1 | A1 0, A2 0 |
| **Obra ya puesta en uso, sin cambiar ningún enlace** | Construcciones 0, clase 0 | **Construcciones −1,000, clase +1,000** |
| Pasado de la obra A a la B | Sale de la cuenta donde está hoy | La partida raíz es la de la obra A, no la de la B |

- **La tercera fila decide.** La opción (b) falla aunque nadie toque un enlace. La partida raíz dice dónde *nació* el costo, no dónde *está*.
- **Coincide con CT-ORI-m, H8, punto 4:** entre dos cuentas de balance con auxiliar se sigue el enlace de hoy, porque la cuadratura compara con esa cuenta.
- **No toca resultados en ningún año:** las dos cuentas son de balance.
- Es criterio contable. Ni la ley ni la NIIF dicen qué cuenta interna usar.

##### 1.2 Contrapartida de balance a balance (deuda C1 → C2): **la original**

| | Con la original | Con el enlace de hoy |
|---|---|---|
| Registro H C1 1,000, sin traslado | D C1: C1 0, C2 0 | C1 −1,000, C2 +1,000 |
| El contador ya trasladó (D C1 / H C2) | C1 +1,000, C2 −1,000; avisa H6 | C1 0, C2 0 |
| C1 ya pagada (D C1 / H Banco) | C1 +1,000: se pagó algo que ya no es costo | Lo mismo, pero en C2 |

- No contradice 1.1. Ninguna cuadratura compara esta cuenta con un auxiliar, y la ayuda ya pide no usar cuentas que cuadre otro módulo.
- CT-ORI-m ya lo dice: «las reversas, las vueltas… usan siempre la cuenta original, también en balance». Es además lo que decidió el representante.
- Deje `conLaCuentaOriginal`.

##### 1.3 Ayuda con el activo ya en uso

Diga **«la cuenta del activo»**. Con «Construcciones en curso» fijo, el balance de diciembre mostraría como obra un bien en uso. Ver V-3.

#### 2. Partidas rehechas

Costo de Q1,000.00 del 10/11/2026. «MO» es mano de obra por asignar, de balance. El enlace pasa de Sueldos a MO, salvo que se diga otra cosa.

| Caso | Partida | Saldos finales | Dictamen |
|---|---|---|---|
| Anulado en 2026 | D Sueldos / H Activo | Todo 0 | Correcto |
| Anulado en 2027 | D Aj. / H Activo | Resultado de 2027 en 0; Aj. 1,000; MO 0 | Correcto |
| Original MO, hoy Sueldos; en 2026 o 2027 | D MO / H Activo | Todo 0; Aj. 0 | Correcto |
| Pasado a la obra B y anulado en 2027 | D MO / H A; D B / H MO; D Aj. / H B | A, B y MO 0; Aj. 1,000 | Correcto |
| Lo mismo, todo en 2026 | La última, D Sueldos / H B | Todo 0 | Correcto |
| De 2026, registrado en 2027 y anulado en 2027 o 2028 | D Aj. / H Activo | Aj. 0 | Correcto |
| Alta mixta de 2027; se anula la de 500 (de 2027) | D Sueldos 500 / H Activo 500 | Resultado 0 | Correcto. En 2028 sería D Aj. 500 |
| La misma; se anula la de 1,000 (de 2026) | D Aj. 1,000 / H Activo 1,000 | Aj. 0 | Correcto, **con V-1** |
| Donación que fue a otros ingresos | 2026: D Otros ingresos. 2027: D Aj. | 0; o Aj. 1,000 | Correcto. Agregue la fila de 2027 |
| Enlace quitado | 2026: D Sueldos. 2027: D Aj. | 0; o Aj. 1,000 | Correcto. Agregue la fila de 2027 |
| Anterior al inicio | Enlace de hoy | – | Correcto, con el límite de V-5 |
| Mes cerrado: anulado el 20/12/2026 | 01/01/2027, D Aj. / H Activo | Resultado de 2027 en 0 | Correcto |

**Bien de control (sección 2):** las seis filas son correctas y el aviso está bien puesto.
- «Concepto de resultados con deuda» sigue en otros ingresos. Es una decisión anterior y este paso no la reabre.
- Agregue la fila «registrado en 2027 contra Aj. y anulado en 2028»: la original al revés, con aviso.

**Caso vecino de CT-ORI-p (sección 5):** correcto.
- 3,206.80 + 700 + 50 + 300 + 500 = 4,756.80.
- El contador nunca puso esa planilla en su partida, así que no hay nada que quitar.
- Concuerda con A-2: la partida de un alta tardía se anula al *reabrir*, y el armado siguiente ya cuenta como «el contador la agregó». La regla nueva hace lo mismo con la que no tuvo partida.
- Con pago e inverso, D Banco / H Transitoria 3,206.80 es correcto: la apertura de Bancos trae el pago y no su inverso.

#### 3. Ajustes obligatorios

##### V-1. Alta mixta: la cuenta de Aj. también sale de la partida raíz

El punto 3 del diseño usa la cuenta original de Aj. solo si la partida raíz no tiene línea de esa procedencia. En el alta mixta sí la tiene (Sueldos 500), y entonces se usaría el enlace de Aj. de hoy.

- **Ejemplo:** Aj. pasa de J1 a J2 y se anula la de 1,000. Queda J1 −1,000 y J2 +1,000.
- **Regla:** si la línea termina en Aj., el costo es de un año anterior al de la partida raíz y esa partida tiene línea de Aj., se usa la cuenta de esa línea. En los demás casos, el enlace de hoy.
- **Cuidado:** no lo decida antes de mirar la procedencia. En un alta con planilla de 2026 en MO y donación de 2026 en Aj., anular la planilla es D MO, no D Aj.
- El aviso del punto 3 hay que ponerlo de forma expresa. Aj. es de balance, así que la regla de CT-ORI-l no lo pondría.

##### V-2. Texto al reabrir el año

«Sin quitarlos» no es posible: son partidas automáticas de otro año y lo que se hace es compensarlas. Texto:

> «Estas anulaciones y costos de {{año}} se anotaron en un año posterior, contra «Ajustes de ejercicios anteriores». Muéstreselos a su contador antes de corregir {{año}}: si lo corrige y no compensa estas partidas, contarán dos veces.»

El monto que se muestra es el total de la partida, no lo que fue a Aj. En una mejora de 7,000 con 1,600 en Aj. se verá 7,000. Anótelo como límite.

##### V-3. Ayuda AY-14

**Qué está bien:** las dos partidas son correctas y no cita artículos.

| | Sueldos 2026 | Activo | Aj. |
|---|---:|---:|---:|
| Sistema, enero: D Activo / H Aj. | | +1,000 | −1,000 |
| 31/12: D Activo / H Sueldos | −1,000 | +1,000 | |
| 01/01: D Aj. / H Activo | | −1,000 | +1,000 |
| **Final** | **−1,000** | **1,000** | **0** |

**Qué se corrige:**
- «Construcciones en curso» solo sirve si el bien no está en uso.
- Falta decir que solo aplica si el costo salió de una cuenta de gasto o de ingreso. Con una deuda, el sistema no usa Aj. y las dos partidas descuadrarían.
- Falta decir qué hacer si los estados ya se autorizaron.
- Falta el caso de la anulación en enero, que también quedó pendiente en CT-ORI-l.

**Texto para la lista (caso y explicación):**

> **Costo de diciembre registrado en enero, con diciembre abierto:** si salió de una cuenta de gasto o de ingreso, la partida queda en enero contra «Ajustes de ejercicios anteriores». Si los estados del año anterior ya se autorizaron, no haga otra partida. Si todavía no, su contador puede hacer dos por el mismo monto: el 31 de diciembre, Debe la cuenta del activo y Haber la cuenta de donde salió el costo; el 1 de enero, Debe «Ajustes de ejercicios anteriores» y Haber la cuenta del activo. La cuenta del activo es «Construcciones en curso» si el bien aún no está en uso. A diciembre, la contabilidad y el registro de activos diferirán en ese monto.
>
> **Costo del año anterior anulado en enero, con diciembre abierto:** las mismas dos partidas, al revés.
>
> **Declaración de impuestos:** estas partidas no la corrigen. Su contador revisa si hay que rectificarla.

La anulación también cierra: Sistema D Aj. / H Activo; 31/12 D Sueldos / H Activo; 01/01 D Activo / H Aj. Quedan Activo 0, Aj. 0 y el gasto de vuelta en 2026.

**Nota de `uso-de-roles.ts`:** «se cierra el año, se corrige uno ya cerrado o se registra o anula un costo de un activo de un año anterior.»

##### V-4. Pruebas que se agregan

| # | Prueba | Esperado |
|---|---|---|
| 15 | Alta mixta con Aj. de J1 a J2; se anula la de 1,000 | D J1; J1 y J2 en 0 |
| 16 | Alta con planilla de 2026 en MO y donación de 2026 en Aj.; se anula la planilla | D MO, sin aviso |
| 17 | Clase de A1 a A2, anulado | H A2 (fija la respuesta 1.1) |
| 18 | Obra puesta en uso y costo anulado después, si Activos fijos lo permite; si no, prueba de la regla sola | H cuenta de la clase; Construcciones 0 |
| 19 | Deuda de C1 a C2, anulada en 2026 y en 2027 | D C1; C1 y C2 en 0; sin aviso |
| 20 | Donación y enlace quitado, anulados en 2027 | D Aj., con aviso |
| 21 | Cuenta original **inactiva**: anulado en el mismo año y en otro | `cuenta_inactiva`; en otro año, D Aj. sin error |
| 22 | La ayuda no contiene «artículo», «art.», «párrafo» ni «sección» | – |

##### V-5. Límites que faltan anotar

| Caso | Queda | Partida del contador |
|---|---|---|
| Anterior al inicio, **mismo año**, con el enlace cambiado de Sueldos a MO | MO +1,000; Sueldos no baja | D Sueldos / H MO |
| Enlace quitado y el costo pasado de obra antes de anular: el paso queda `con_error` | Obra A +1,000, obra B −1,000 hasta enlazar y reprocesar | Ninguna; se ve en la bandeja |
| Raíz versión 2 con fecha de 2025, registrada en 2026 y anulada en 2027 | Sale al reabrir 2025, no 2026 | Solo falta el aviso |
| Registro reversado a mano y después anulado el costo | El activo baja dos veces (−1,000), como hoy | Reversar una de las dos |

El límite «regenerar el mes del registro» es correcto. Con cifras: Sueldos +1,000 y MO −1,000 hasta regenerar también el mes de la anulación.

**Lo demás del diseño está bien:** hallar la partida por el primer costo contabilizable, `soloLaMismaFuncion`, usar el monto del costo anulado, no tocar las anulaciones versión 2 y no reescribir nada emitido. Comprobé que solo se pasan costos entre activos en construcción. Por eso la raíz de un activo del balance nunca es un bien de control, y las dos procedencias de origen que lista el diseño bastan.

#### 4. Norma y ley

| Tema | Qué dice | Tipo |
|---|---|---|
| Error de un año anterior | Si es significativo, se corrige de forma retroactiva y no en el resultado del año. El abono o cargo a Aj. es coherente con eso. Reexpresar comparativos y redactar la nota le toca al contador: el sistema no lo hace | NIIF para las PYMES, sección 10 |
| Error hallado antes de autorizar los estados | Se ajusta el año que se informa. Es la base de las dos partidas de la ayuda | NIIF para las PYMES, sección 32 |
| Declaración ya presentada | La partida no la corrige; se evalúa rectificar | Código Tributario, art. 106 |
| Enlace de hoy en el activo y cuenta original en la contrapartida | – | Buena práctica y opinión mía |

**Sin cotejar:** no abrí los textos oficiales de la NIIF ni del Código. La numeración de la tercera edición, vigente desde el 01/01/2027, sigue sin verificar. Por eso ningún texto de pantalla cita artículos ni párrafos.

#### 5. Preguntas para `representante-del-usuario`

Ninguna frena la programación.

1. **Al cambiar el enlace de «Activo fijo», «Depreciación acumulada» o «Construcciones en curso», ¿se avisa que hay que trasladar el saldo?**
   - Hoy solo se dice que las correcciones «pueden seguir usando» la cuenta anterior, y en el activo no será así. H6 tampoco avisa si la cuenta vieja sigue enlazada a otra clase.
   - **Recomiendo sí**, en el commit 5 y solo como texto: «Si la cuenta anterior tiene saldo, trasládelo a la nueva con una partida.»
2. **¿El aviso de costos anotados en el año siguiente sale también al *cerrar* el año, y no solo al reabrirlo?**
   - Es cuando más sirve, porque los estados aún no se autorizan.
   - **Recomiendo anotarlo para después:** el cierre del mes en que se registró ya lo avisa.

Nada para el dueño.

#### 6. Para programar

- Commits 1, 3 y 4: pueden empezar; el 4, con el texto de V-2.
- Commit 2: con V-1 y las respuestas 1.1 y 1.2.
- Commit 5: con los textos de V-3, los límites de V-5 y, si se aprueba, la pregunta 1.

#### Fuentes

- NIIF para las PYMES, 10.21 y 10.22 (secundarias, Colombia): [Concepto 705 de 2018](https://accounter.co/normatividad/conceptos/correccion-de-errores-concepto-705-de-2018), [Concepto 0707 de 2022](https://cijuf.org.co/sites/cijuf.org.co/files/normatividad/2022/CONCEPTO%200707.pdf) y [Actualícese](https://actualicese.com/correccion-de-errores-de-periodos-anteriores-en-el-cierre-contable/).
- Sección 32 (secundaria): [Siempre al Día](https://siemprealdia.co/colombia/contabilidad/hechos-posteriores-al-cierre/).
- Texto oficial de 2015, localizado pero no abierto: [IFRS](https://www.ifrs.org/content/dam/ifrs/publications/ifrs-for-smes/spanish/2015/part-a-ifrs-for-smes-standard-es.pdf?bypass=on).
- Código Tributario, art. 106, citado según el dictamen de CT-ORI-l (copia no oficial): [Wikisource](https://es.wikisource.org/wiki/C%C3%B3digo_Tributario_de_la_Rep%C3%BAblica_de_Guatemala_(Decreto_Ley_6-91)).
- Del proyecto: `docs/modulos/diseno-contabilidad.md` (CT-ORI-l, m y p) y `docs/modulos/planes-2026-12-28/restos/CT-ORI-L.md` y `CT-ORI-P.md` de la misma carpeta.

**Veredicto: correcto con ajustes (V-1 a V-5).**

## Lo que quedó anotado al aprobar (2027-01-01)

- Pendiente: El representante debe confirmar las preguntas 1 y 2 del dictamen; se siguió la recomendación del contador.
- Pendiente: El texto de uso de «ajustes de ejercicios anteriores» es el del contador y dice «un activo» también con Activos fijos apagado; no nombra el módulo.
- Pendiente: Sin prueba de API: lo registrado tarde con un pago cuyo inverso es posterior al inicio; la lista al reabrir sin contabilidad.partidas.ver, sin reportes o con otra empresa (la limita RLS).
- Pendiente: Límites de V-5 anotados en «CT-ORI-v hecho»; la partida la hace el contador.
- Pendiente: Mejora anotada: fechar en diciembre la partida de un costo de un año todavía abierto.
- Pendiente: No actualicé docs/DONDE-QUEDAMOS.md, que el diseño citaba en el commit 5.
- Alcance: leí el código de la rama y rehíce las partidas a mano. No corrí pruebas ni pude ejecutar `git diff`; revisé los archivos en su estado final, no línea por línea contra `union-c`. Resultado: todas las filas del dictamen dan la partida esperada. Son estas: mismo año y otro año, de mano de obra por asignar a sueldos, paso de obra, alta mixta (500 y 1,000), donación, enlace quitado, anterior al inicio, mes cerrado, deuda C1 a C2, bien de control y caso vecino de CT-ORI-p. V-1, V-2, V-3 y V-5 están aplicados.
- Prueba 4 del diseño: no la encontré en los archivos de prueba que revisé. Es la del enlace cambiado, el costo pasado a la obra B (o de vuelta a A) y luego anulado en 2026 y en 2027. Las pruebas de paso de obra de `servidor/src/modulos/contabilidad/aplicacion/casos-uso/hechos/casos-uso-de-hechos-costos-manuales-de-otro-anio.prueba.ts` no cambian el enlace. A mano el código da lo correcto, porque la raíz es el registro original y se descartan las reclasificaciones: D Sueldos / H obra B en 2026 y D Ajustes / H obra B en 2027. Conviene agregarla.
- Prueba 20 (donación anulada en otro año con el enlace cambiado): solo está cubierta por partes. Hay una de donación en otro año sin cambio de enlace, y la de enlace quitado en 2027 comprueba la partida pero no el aviso. A mano, las dos dan D Ajustes con aviso.
- Prueba 18 (obra ya puesta en uso): registra en construcción y anula en la cuenta de la clase, pero no asienta la puesta en uso ni comprueba que «Construcciones en curso» quede en 0. La cuenta que usa es la correcta.
- Lista al reabrir un año: si un registro o una anulación de un costo se reversó después a mano, sale la partida original pero no su reversa. El contador podría compensar algo que ya está compensado. Basta anotarlo como límite en `docs/modulos/diseno-contabilidad.md`.
- Límite «Regenerar el mes del registro después de anular»: la tabla no trae las cifras del dictamen (Sueldos +1,000 y mano de obra por asignar −1,000 hasta regenerar también el mes de la anulación). Conviene agregarlas.
- Siguen sin confirmar por `representante-del-usuario` las preguntas 1 (texto para trasladar el saldo, ya programado) y 2 (no avisar al cerrar el año). El documento lo dice. Ninguna cambia partidas.
- En «CT-ORI-p hecho» de `diseno-contabilidad.md`, los pendientes todavía dicen «Falta el caso vecino», que este paso ya resolvió. Conviene tacharlo.
- Falta la prueba 4 del diseño: costo pasado a otra obra con el enlace cambiado y luego anulado (en el mismo año, en otro año y volviendo a la primera obra). Leyendo el código queda bien: la raíz apunta al registro de la primera obra y las dos partidas del traslado se compensan en la cuenta de hoy. Ninguna prueba nueva usa `raiz` ni `esReclasificacion` en casos-uso-de-hechos-costos-manuales-cuenta-original.prueba.ts.
- Falta una prueba con el enlace cambiado dos veces (S1, S2, S3) y otra que regenere el mes de la anulación con el registro en otro mes. Por lectura, las dos salen bien, porque la cuenta se toma de la partida vigente del registro.
- Si se regenera el mes del registro después de anular, el registro pasa al enlace de hoy y la anulación conserva la cuenta anterior hasta regenerar también su mes. Ya está anotado como límite en diseno-contabilidad.md, pero la pantalla no lo avisa.
- consultas-del-ejercicio.drizzle.ts (deCostosDelAnio): `jsonb_array_elements(datos -> 'costos')` fallaría si algún evento trajera `costos` sin ser lista, porque PostgreSQL no garantiza evaluar antes el filtro del aviso. Hoy no puede pasar: solo lo declaran activo_capitalizado y mejora_capitalizada, y siempre como lista. Convendría filtrar por nombre de evento o comprobar `jsonb_typeof`.
- Al reabrir un año, si la partida de un costo que fue a ajustes se reversó a mano en el año siguiente, sale la original y puede no salir su reversa, así que la lista mostraría algo ya compensado. Solo afecta al aviso informativo.
- La prueba de API de la reapertura no cubre otra empresa ni el usuario sin `partidas.ver` o sin reportes. La limitación viene de RLS y del código anterior, que no cambió; ya figura como pendiente en el diseño.
- contrapartidaDelCosto busca los eventos y las partidas una vez por cada línea con costo manual y crea un CuentasSegunElOrigen cada vez. En una anulación es una sola línea, así que el costo es despreciable.
