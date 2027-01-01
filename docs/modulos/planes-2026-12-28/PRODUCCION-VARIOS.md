# Producción: un lote que da varios productos (PRO-8, 2026-12-31)

Mandan, en este orden: la respuesta del representante, la crítica y el diseño. Los dictámenes van al final.

## PRO-8: decisiones del representante del dueño (31-12-2026)

**Resultado:** se aprueba PRO-8 con las correcciones de la crítica y una primera versión recortada. **Nada se escala al dueño.** La pérdida de quien trabaja solo se resuelve antes, en un paso pequeño aparte.

### 0. Qué leí y qué no

| Leído | No leído |
|---|---|
| El diseño y la crítica, como venían en el encargo | Las citas de código de la crítica (puntos 1 a 7 y conteos): las doy por buenas, el programador las confirma |
| `PRO-QA.md`, `RESPUESTAS-MODULOS-AL-100.md` y las decisiones anteriores de Producción | Los dictámenes del contador y las leyes |
| La respuesta del dueño sobre autorizarse solo, su diseño y la extensión que ya se hizo en factura electrónica | Precios y rendimientos reales de carnicerías y queserías |
| En el código: aprobación de ajustes, sus variables, registro de dueños, bloqueo del cierre y cuentas de ejemplo | No corrí pruebas ni busqué en internet |

### 1. Negocio de una sola persona

**DECIDIDA: el dueño nombrado puede aprobar su propia pérdida. Un empleado no, aunque sea el único usuario.**

La crítica acierta solo en parte. `inventarios.ajustes.aprobar_lo_propio` ya existe, pero al encenderla puede aprobar lo suyo **cualquiera** con permiso de aprobar, también un empleado. El dueño puso como condición quién es la persona: «si es el dueño puede hacerlo sin problema». Lo dijo de una devolución de dinero. Lo extiendo a este caso, que tiene menos riesgo porque no sale dinero.

**Cómo queda (paso nuevo INV-DUENO, antes de PRO-8a):**
- Con `aprobar_lo_propio` en «no», que sigue de fábrica, también pasa el dueño vigente nombrado por soporte. Se reutiliza `duenosDeEmpresas.elUsuarioPuedeActuarSolo`; no hay tabla ni variable nueva.
- Necesita además `inventarios.ajustes.aprobar`. No se le vuelve a pedir la contraseña.
- Vale para toda pérdida, ajuste o conteo propio: aprobar, anular, corregir su soporte e indicar «No se factura». Los motivos y respaldos de hoy se siguen pidiendo.
- La ficha y la auditoría dicen: «Aprobado por el dueño, sin otra persona».
- **No se aprueba sola:** al guardar el lote sale «Falta aprobar esta pérdida» con el botón «Aprobar ahora». Si no puede, dice quién puede hacerlo.
- El cierre sigue bloqueado mientras haya pérdidas sin aprobar.
- No cambian Bancos, la caja ni la anulación de ventas, que ya tienen su regla.
- `aprobar_lo_propio` queda para la empresa que quiera permitirlo a otros, con motivo. Cada empresa controla la excepción con el nombramiento y el permiso.
- Corregir el texto del alta: «Déjelo en "No". El dueño nombrado ya puede aprobar lo suyo».
- **Pruebas:** dueño solo, empleado solo, dueño retirado y dueño de otra empresa. Revisa `seguridad`.

### 2. Dudas del diseño

| # | Duda | Decisión | Por qué |
|---|---|---|---|
| 1 | ¿Animal y leche propios antes de vender? | **No.** PRO-8h y 8i pasan a otro documento | El dueño quiere vender pronto. Se ofrece a quien **compra** la canal o la leche. Con Ganadería encendida no se ofrece el destace de animales propios |
| 2 | ¿Qué reparto de costo? | **Solo por valor de venta** | Es lo recomendado. Peso o porcentaje se agregan como opción si un contador los pide |
| 3 | ¿Un porcentaje normal por receta o por corte? | **Uno por receta**, y puede quedar vacío | Menos que llenar |
| 4 | ¿A quién primero? | **Quesería y después carnicería** | La quesería no necesita la merma de vitrina. El dueño dijo «pronto» a las dos; esto solo ordena el trabajo |
| 5 | Exención de Q100 en mercado municipal | **Fuera.** No se ofrece a puestos de mercado municipal hasta tener el dictamen | Conservador con impuestos |

### 3. Errores de la crítica

**DECIDIDA: los 7 graves se corrigen dentro de PRO-8a a 8d.** Descuadran dinero o impiden guardar. Los medianos 9 a 15 también se aceptan. Dejo fijado:
- **La suma de los costos siempre es el costo total.** Si no cuadra, el lote no se guarda. No es configurable.
- **Costo que sube después:** primero completa los sobrantes hasta su valor; el resto va a los principales. **Si baja,** primero los principales y luego los sobrantes.
- **IVA:** en régimen general el precio de la receta se toma con IVA, salvo que se marque «No lleva IVA».
- **La materia prima usada la calcula el servidor.** Lo derramado va aparte como pérdida.
- **Lo dañado cuenta como salido.** Lo dañado y lo perdido se aprueban como en el punto 1.
- **Quien no ve costos** puede guardar la receta y se conserva el precio anterior. Si falta uno: «Falta el precio de Lomo. Lo pone quien puede ver costos».

### 4. Recortes propuestos

| Propuesta | Decisión |
|---|---|
| Quitar «desecho» y «Se botó» | **Sí.** Lo no anotado es merma. El pie dice «Merma y lo que se botó» |
| Quitar «gasto para vender» | **Sí, si el contador lo confirma antes de PRO-8a.** La ayuda dirá: «Si le falta terminarlo, ponga el precio ya rebajado» |
| Quitar el precio al guardar el lote | **Sí.** Vale el de Ventas o el de la receta |
| Dejar fijos los 3 puntos de aprovechamiento | **No.** Queda `produccion.lotes.puntos_de_aprovechamiento`, 3 de fábrica; 0 = siempre, vacío = nunca. El dueño pidió que lo que se avisa sea configurable |
| Quitar plantillas, promedios y los últimos 5 lotes | **Sí, por ahora** |
| Quitar el Excel de recetas de varios | **Sí.** La exportación no falla y avisa cuáles no incluyó |
| Número de lote opcional | **Sí, por artículo.** El mostrador no lo pide si el artículo no lo lleva. Si se anota vencimiento, se conserva |

**Pantallas:** se aceptan los textos de la crítica. Además:
- El botón dice «Se acabó: usar las 480». Lo que perdió peso en el cuarto frío sale como merma.
- Si escriben 470 de 480, avisa sin bloquear: «Quedarían 10 libras en bodega. ¿Todavía las tiene?».
- Si el lote ya no se puede anular, el error dice qué falta y lleva al ajuste, con un ejemplo.

**Vender por monto:** entra en la primera versión. Al juntar el mismo producto se recalcula sobre la suma en quetzales (Q5 + Q10 = Q15.00).

### 5. Merma de vitrina

**DECIDIDA: obligatoria antes de vender a una carnicería; no frena a la quesería.** Empieza después de que el contador confirme cuenta y respaldo.
- El porcentaje es por artículo y viene **vacío**: todo es faltante, como hoy.
- El tope es por artículo y se reparte entre sus lotes.
- Se calcula sobre lo vendido desde el último conteo aprobado que **incluyó ese artículo**, sin ventas anuladas ni devueltas.
- Sin conteo anterior, todo es faltante. Un ajuste rechazado no cuenta como conteo.
- Nadie la elige a mano. Quien aprueba puede pasarla a faltante, nunca al revés.
- **Por qué:** es lo conservador con impuestos. Nada se vuelve merma normal sin que la empresa lo haya decidido.

### 6. Primera versión y orden

| Orden | Paso | Al terminar |
|---|---|---|
| 1 | INV-DUENO (**hecho**, 2026-12-31) | Quien trabaja solo puede cerrar el mes |
| 2 | Contador: producción conjunta y «gasto para vender» | Se puede programar |
| 3 | PRO-8a a 8d, unidos juntos, con los dos reportes actuales corregidos | |
| 4 | PRO-8e: pantallas | |
| 5 | VENTA-MONTO (**hecho**, 2026-12-31) | |
| 6 | Ejemplo de quesería y PRO-8g | **Se puede ofrecer a queserías** |
| 7 | Ejemplo de carnicería y su recorrido, con el faltante como hoy; «Lo que faltó en los conteos». después **INV-MERMA, con dictamen de experto** (decidido por el dueño; ver «INV-MERMA» más abajo) | **Se puede ofrecer a carnicerías** |
| 8 | PRO-8f: reporte de rendimiento | Después de vender |

**INV-DUENO, cómo quedó (2026-12-31).**
- Se quitó el permiso `inventarios.ajustes.aprobar-perdidas-propias` de PRO-7. La excepción es del dueño vigente
  nombrado por soporte (`duenosDeEmpresas.elUsuarioPuedeActuarSolo`, que pide que haya cambiado él su contraseña
  después del nombramiento) y que además tenga `inventarios.ajustes.aprobar`, también al anular.
- Vale para todo ajuste que él registró (a mano, de conteo, de venta anulada o pérdida): aprobar, anular, corregir el
  soporte e indicar «No se factura». Al aprobar escribe el motivo, como ya se pedía.
- Se marca en `inventarios.ajustes.aprobado_por_el_dueno` (migración `0045`). La ficha dice «Aprobado por el dueño, sin
  otra persona», el reporte de ajustes «(dueño, sin otra persona)» y la auditoría antepone al motivo «Aprobado por el
  dueño, sin otra persona» o «Hecho por el dueño, sin otra persona».
- Con `aprobar_lo_propio` encendida no hay excepción: no se pide motivo ni se marca.
- Al guardar el lote sale «Falta aprobar esta pérdida». «Aprobar ahora» abre la ficha del ajuste, donde se aprueba; no
  se aprueba sola. A quien no puede se le dice que la aprueba otra persona con permiso o el dueño nombrado.
- La sesión lleva `inventarios.ajustes.puede_aprobar_lo_propio` para ofrecer el botón.

**Pendiente de INV-DUENO.** La revisión de `seguridad`; verlo en el navegador a 390 px; y un permiso retirado que se
hubiera asignado a mano en una base de desarrollo queda en `core.rol_permisos` o `core.usuario_permisos` sin efecto.

Un paso y un agente a la vez, como pidió el dueño. PRO-8g incluye Contabilidad encendida y apagada. La prueba con lotes reales se hace con el primer cliente y no frena.

### 7. Empresa de ejemplo

**DECIDIDA: una cuenta nueva con dos empresas.** No se tocan Finca, Ferretería ni Contaduría. A cada visitante se le enseña solo la suya.

**Cuenta:** «Lácteos y Carnes El Potrerito (ejemplo)».

| | **Quesería El Potrerito (ejemplo)** | **Carnicería El Potrerito (ejemplo)** |
|---|---|---|
| Cuándo | Primero | Con INV-MERMA |
| Régimen | Pequeño contribuyente | IVA general |
| Personas | Solo la dueña, nombrada como tal | El dueño, nombrado aparte en esta empresa; quien corta, sin ver costos; y la cajera |
| Compra | Leche por litro | Canal de res y de cerdo |
| Produce | Queso, crema y suero | Cortes, hueso y sebo; tocino en chicharrón y manteca; molida |
| Historia | 4 semanas de lotes, ventas y compras | 4 semanas, 3 canales y 2 conteos |

- **Módulos:** Terceros, Inventarios, Producción, Libro de compras, Libro de ventas, Ventas y cobros, Cuentas por pagar y Bancos. Sin Contabilidad ni Ganadería.
- **Factura electrónica:** igual que la Ferretería, sin certificar nada.
- **Artículos:** no más de 12 por empresa. Unidades: litros y libras.
- **Permisos:** todo se carga por el camino normal, sin atajos.
- **Cierre:** el mes anterior queda cerrado y el actual abierto, sin errores que haya que explicar.

**Lo que se enseña, 10 minutos cada una:**
1. **Quesería (caso F):** 100 litros que costaron Q380.00 dan 28.5 lb de queso, 6.5 de crema y 83 litros de suero. Se ven 3.51 litros por libra y el queso a Q10.56 la libra. A los precios del ejemplo (22.00, 20.00 y 0.20) se venderían Q773.60; menos la leche (Q380.00) y el 5 % del pequeño contribuyente sobre lo vendido (Q38.68) quedan **Q354.92 antes de otros gastos** (contador, E5 de `restos/PRO-8.md`).
2. Se daña 1 libra de queso y la dueña sola la aprueba.
3. Se vende «deme Q25» de queso.
4. Sube el flete de la leche y se pone al día el costo.
5. **Carnicería (caso A):** quien corta anota los pesos en el celular sin ver dinero. El dueño ve 94.8 % aprovechado y el costo de cada corte.
6. El tocino pasa a chicharrón y manteca, se vende por monto y se hace el conteo con merma de vitrina.

**Condiciones:**
- Los precios son inventados y redondos **con IVA** en la carnicería; las cifras del caso A se recalculan con ellos.
- La hoja dice «precios y rendimientos de ejemplo». Los rendimientos se revisan con alguien del oficio antes de enseñarla, sin frenar la programación.
- La carga comprueba existencias, costos, cuentas por cobrar y banco, como las demás.
- El módulo sigue apagado para los clientes hasta su recorrido completo.

### 8. Para el dueño, solo aviso

> El dueño nombrado podrá aprobar sus propias pérdidas de inventario; un empleado solo, no. Primero quedará lista la quesería y luego la carnicería. Al inicio será para negocios que compran la leche o la canal; el animal y la leche de la propia finca van después.

El precio del módulo es decisión suya y no hace falta ahora.

### 9. Texto para pegar en el diseño

> **Respuesta del representante del usuario (2026-12-31), sujeta a revisión del dueño.** Se aprueba PRO-8 con los 7 errores graves de la crítica corregidos dentro de PRO-8a a 8d.
>
> 1. **Una sola persona (INV-DUENO, antes de PRO-8a):** el dueño vigente nombrado por soporte, con `inventarios.ajustes.aprobar`, puede aprobar, anular, corregir el soporte e indicar «No se factura» en lo que él registró. Queda marcado y auditado. Un empleado solo, no. `aprobar_lo_propio` sigue en «no» de fábrica. Se basa en «si es el dueño puede hacerlo sin problema» (2026-12-23), extendido a este caso.
> 2. Reparto solo por valor de venta y un porcentaje normal por receta, que puede quedar vacío.
> 3. Salen de la primera versión: desecho, precio al guardar el lote, plantillas, promedios, Excel de recetas de varios, y animal y leche propios. «Gasto para vender» sale si el contador lo confirma antes de PRO-8a.
> 4. `produccion.lotes.puntos_de_aprovechamiento` se queda configurable: 3 de fábrica, 0 = siempre, vacío = nunca.
> 5. El número de lote es opcional por artículo.
> 6. Vender por monto entra en la primera versión y recalcula sobre la suma en quetzales.
> 7. La merma de vitrina es obligatoria antes de vender a carnicerías, con dictamen previo. Viene vacía; sin conteo anterior del artículo, todo es faltante.
> 8. Orden: INV-DUENO, contador, PRO-8a a 8d, PRO-8e, VENTA-MONTO, ejemplo y recorrido de quesería (se ofrece a queserías), INV-MERMA, ejemplo y recorrido de carnicería (se ofrece a carnicerías), PRO-8f.
> 9. No se ofrece a puestos de mercado municipal ni a quien destaza animales propios con Ganadería encendida hasta tener esos diseños.
> 10. Ejemplo: cuenta nueva «Lácteos y Carnes El Potrerito (ejemplo)», con una quesería (pequeño contribuyente, solo la dueña) y una carnicería (IVA general, tres personas), 4 semanas de historia y precios marcados como ejemplo.

---

## INV-MERMA: respuesta del representante y decisión del dueño (2026-12-31)

> **Respuesta del dueño (2026-12-31): «Separar con estudio (Recomendado)».** Cambia P-3 solo para la merma con dictamen vigente de un experto independiente. Sin dictamen, todo sigue como antes: lo que falta es faltante.

**Respuesta del representante del usuario (2026-12-31).** Corrige los puntos 5 y 7 del texto de PRO-8 y la frase «Nada se escala al dueño».

1. **Carnicería pequeño contribuyente:** se puede ofrecer sin INV-MERMA, después de VENTA-MONTO y de su recorrido: no tiene débito de IVA ni deduce costos.
2. **Carnicería en régimen general del IVA:** se ofrece cuando INV-MERMA esté hecha.
3. **Quesería:** no cambia nada.
4. **Se programa además** un reporte pequeño, «Lo que faltó en los conteos»: por artículo, lo vendido entre dos conteos, lo que faltó y su porcentaje. Solo informa: sin causa nueva, sin partida y sin cambiar la marca de factura. Los montos, solo a quien ve costos. Sirve a cualquier rubro y da datos al experto.

**Ajustes del contador para INV-MERMA** (reemplazan lo que diga distinto el §9; dictamen completo en `restos/PRO-8.md`):

- El porcentaje es por artículo, sobre lo vendido, y viene vacío. Vacío = como hoy.
- En régimen general solo funciona con un dictamen vigente adjunto; sin él, o vencido, todo es faltante. El pequeño contribuyente puede usarlo sin dictamen, solo para control.
- Dentro del porcentaje va a costo de ventas, en «Merma normal». El exceso es faltante.
- Perecedero: «IVA por confirmar con su contador», con total mensual. No perecedero: sigue «Requiere factura».
- Nadie la elige a mano. Quien aprueba puede pasarla a faltante, nunca al revés.
- El texto dice «Guarde el dictamen de un experto independiente y el conteo firmado. Consulte a su contador». Nunca «deducible» ni «sin IVA».
- No toca conteos ya aprobados ni meses cerrados.
- **Antes de programar:** el contador coteja en la publicación oficial el art. 14 del reglamento del ISR y el art. 5 del reglamento del IVA. **Antes de vender a cada carnicería de régimen general:** su propio contador confirma el dictamen y el IVA.

---

## Revisión de PRO-8 contra el código (31-12-2026)

**Veredicto:** la idea central sirve: sin módulo nuevo, reparto por valor de venta, un solo documento de entrada. No está listo para programar. Hay 7 errores que lo hacen fallar o descuadran dinero, y se puede quitar cerca de un tercio. El «riesgo abierto» de la persona sola ya está resuelto en el código.

### Qué leí y qué no

| Leído | No leído |
|---|---|
| `PRODUCCION.md`, `PRO-QA.md` y su informe | Dictámenes del contador y leyes. No juzgo lo marcado [K] |
| Producción, servidor: lotes, costos, recetas, reportes y migraciones 0000, 0001, 0003 y 0006 | Pantallas de Producción por dentro, salvo la página de «Hice un lote» |
| Inventarios: ajuste de costo de origen, pérdidas, conteos, ajustes, IVA y candados | Motor de costeo completo |
| Reglas contables de Producción y de ajustes | Factura electrónica: cómo valida cantidad × precio |
| Tabla de productos de Ventas y carrito del mostrador | Ganadería, salvo tipos de baja y tabla de ordeños |

No corrí pruebas ni cambié archivos.

### A. Errores graves: corregir antes de programar

**1. Ningún lote de varios productos se podría guardar.**
- La ficha y la lista de lotes, y la lista de recetas, unen con `innerJoin` por `recetas.articuloId`. Con nulo, la fila desaparece.
- `RegistrarOrden.ficha` recibe `null`, lanza `ClaveDeCapturaRepetida` y deshace todo el lote.
- §3.5 solo prevé los `not in`.
- **Arreglo:** PRO-8a cambia también `ficha-de-orden.drizzle.ts`, `consultas-de-ordenes.drizzle.ts`, `consultas-de-recetas.drizzle.ts` y `reportes-de-lotes.consulta.ts`. Prueba: guardar, repetir la clave, listar y abrir la ficha.

**2. El costo puede desaparecer.**
- `repartirEnProporcion` devuelve ceros si los pesos suman 0. Pasa si el gasto para vender iguala al precio, o si la cantidad es mínima. Si lo supera, el peso sale negativo.
- Las entradas sumarían menos que las salidas y la partida no cuadraría.
- **Arreglo:** exigir gasto menor que precio y rechazar el lote si los principales pesan 0. Comprobar siempre que la suma de entradas sea el costo total.

**3. El caso H se rompe al poner al día.** El diseño dice que habría como mucho un centavo de distancia. Es falso si los sobrantes quedaron topados.

| Costo 10.00 más flete 500.00 | Diseño | Correcto |
|---|---|---|
| Hueso | 8.50 | 340.00 |
| Sebo | 1.50 | 60.00 |
| Principales | 500.00 | 110.00 |

- **Arreglo, si sube:** primero completar los sobrantes hasta su valor guardado; el resto, a los principales.
- **Arreglo, si baja:** primero los principales hasta 0; después, los sobrantes.
- La parte vigente de cada producto se lee del kardex, porque se puede deshacer una puesta al día que no sea la última. Agregar este caso a PRO-8d.

**4. Candados cruzados.**
- §6 dice que los candados van en una sola llamada. En `anular-orden.ts`, `deshacerCostos` corre **antes** de `tomarCandados`.
- «Poner al día todo» toma los artículos lote por lote en una sola transacción.
- Con muchos cortes por lote es mucho más fácil chocar con una venta.
- **Arreglo al anular:** bloquear la orden, tomar los ajustes y todos los artículos, y solo entonces deshacer costos.
- **Arreglo al poner al día:** una transacción por lote, repitiendo rondas. Probarlo con una venta simultánea.

**5. Falta de dónde sacar el IVA.**
- El precio de la receta no dice si es gravado o exento. Con Ventas apagado nadie lo sabe.
- Producción tampoco tiene cómo preguntar el régimen por fecha. Hoy lo lee Inventarios de los datos fiscales.
- **Arreglo:** una pregunta nueva a Inventarios, «régimen de IVA en la fecha». El precio de la receta se toma como gravado en régimen general, salvo que se marque «No lleva IVA».

**6. `materia_prima_no_cuadra` rechazaría lotes buenos.**
- La cantidad preparada va en la unidad de la receta y el consumo en la unidad base. Con kilos o galones, el redondeo a 4 decimales no coincide.
- Al sumar lo perdido también habría preguntas falsas. Si se derraman 20 de 100 litros, se usaron 80, pero el sistema espera leche, sal y cuajo para 100.
- **Arreglo:** el servidor calcula la cantidad preparada con el consumo del renglón base; la pantalla no la manda. Es solo lo **usado**. En «Se perdió todo», es lo perdido.
- La receta exige que la cantidad base sea igual a la tanda, con merma 0.

**7. El reporte «Costo y margen» perdería lo pendiente.**
- Hoy suma el costo del lote más **todas** sus diferencias, también las que faltan por poner al día. El kardex solo tiene lo ya puesto.
- **Arreglo:** repartir lo pendiente con la misma función del punto 3. Para un solo producto, la cifra debe quedar igual que hoy.

### B. Errores medianos

| # | Error | Arreglo |
|---|---|---|
| 8 | «Nadie puede aprobar su propia pérdida» ya no es un hueco: existen `inventarios.ajustes.aprobar_lo_propio` y `requiere_aprobacion`, por empresa y auditadas | No programar nada. Para un negocio de una persona, soporte la enciende al instalar, con motivo. Quitar la pregunta de §14 |
| 9 | Una pérdida por aprobar impide además **abrir o cerrar un conteo** en esa bodega. El diseño no lo dice | Aprobar el mismo día. El aviso del lote debe decir quién aprueba |
| 10 | La receta exige precio para publicar, pero quien no ve costos no lo ve. No se dice qué pasa al guardar | Igual que sueldos y gas: se conserva el anterior. Si falta uno: «Falta el precio de Lomo. Lo pone quien puede ver costos» |
| 11 | «Ya se vendieron 20 de las 45 libras»: el error solo dice que faltaría existencia. Pudo ser traslado, molida o merma | «Ya no están completas las 45 libras de Lomo: faltan 20» |
| 12 | Con varios productos, «Cambiar la forma de hacerlo» copiaría una receta sin artículo a «al vender» | Rechazarlo con mensaje y ocultar el botón |
| 13 | No se define si lo dañado cuenta como aprovechado, ni si lo perdido cuenta como entrada | Lo dañado **sí** cuenta como salido. La entrada es solo lo usado |
| 14 | El promedio de los últimos lotes sale en pantallas, pero no está en contratos ni pasos | Quitarlo de la primera entrega |
| 15 | PRO-8e permite crear estos lotes antes de que PRO-8f arregle los reportes | Pasar a 8a y 8d los dos reportes actuales. En 8f queda solo el nuevo |

**Vender por monto.** «Sale exacto» es cierto solo la primera vez. El carrito junta el mismo producto en una línea:
- A Q85.00, Q5 más Q10 dan 0.0588 + 0.1176 = 0.1764 libras: **Q14.99**.
- **Arreglo:** al agregar otro monto, recalcular la cantidad sobre la suma en quetzales (15 ÷ 85 = 0.1765, Q15.00).

**Merma de vitrina (INV-MERMA).** El paso está más incompleto de lo que parece:
- El conteo va por artículo **y lote**. El tope debe ser por artículo y repartirse entre lotes.
- Falta decir qué pasa sin conteo anterior, con un conteo parcial que no incluyó el artículo, con ventas anuladas y si el ajuste se rechaza.
- `reglaDeIva` marcaría la causa nueva como «Requiere factura».
- Si entra en `CAUSAS_DE_FALTANTE`, cualquiera podría elegirla a mano o al anotar una pérdida. Necesita lista propia. Quien aprueba puede pasarla a faltante, nunca al revés.
- Contabilidad necesita dos cambios: la partida del ajuste y `cuentaDelDestino`, para los costos que cambian después. Si no, un flete tardío iría a faltantes.

**Meses cerrados.** No hallé error. Poner al día ya usa el primer día abierto y anular exige mes abierto. Que diciembre bloquee está bien.

**Módulos apagados.** El único hueco es el IVA (punto 5). Con Contabilidad apagada no hay problema.

### C. Ejemplos rehechos

| Caso | Resultado |
|---|---|
| A | Cuadra: 8,640.00; aprovechado 94.8 %; sobrantes 3.67 %; venta de 20 lb, 706.62 |
| B | **Cuadra al centavo.** Quite la nota «por comprobar» |
| C | Cuadra: 211.99 y 2,331.85 |
| D | Cuadra: 23.15 + 44.71 + 37.05 + 15.09 = 120.00; de lomos, 10.29 y 12.86 |
| E | Cuadra: 9,676.80 |
| F | Cuadra solo con queso a 22.00, crema a 20.00 y suero a 0.20. **Faltan esos precios en el texto** |
| G | Cuadra: 1,786.25 + 315.75 + 208.00 = 2,310.00; y 229.64 + 86.11 = 315.75 |
| H | Cuadra al guardar. Falla después (punto 3) |
| I | Cuadra: 50.03 + 2.97 = 53.00 |
| J | Cuadra solo si la empresa suma gastos al costo. Si no: 4,000.00 − 450.00 = 3,550.00, u 8.88 por libra. Hay que decirlo |

### D. Pantallas: lo que un carnicero no entendería

| Dice | Poner |
|---|---|
| «Sobrante que se vende». Inventarios ya llama «sobrante» a lo que sobra en un conteo | «Hueso, sebo y otros de poco valor» |
| «Lo que busca sacar» | «Cortes o productos buenos» |
| «¿Cuánta canal usó?» falla con otros nombres y géneros | «¿Cuánto usó de Canal de res?» |
| «¿Cuánto aprovecha normalmente?» también para la leche | En leche: «¿Cuántos litros usa por libra de queso?» |
| «¿Cuánto gasta en terminarlo o venderlo?» | Quitar |
| «Usar todo», sin explicar | «Se acabó la canal: usar las 480». Si perdió peso en el cuarto frío y escriben 470, quedan 10 libras que no existen |

Falta decir qué hacer si el lote se anotó mal y ya se vendió algo, que será lo normal. El error debe llevar al ajuste, con un ejemplo.

### E. Qué quitar para vender antes

1. **La clase «desecho» y el botón «Se botó».** Lo que no se anota ya es merma. El caso B da lo mismo.
2. **«Gasto para vender»**, columna y pregunta. Para el tocino se escribe el precio ya rebajado. El contador lo confirma.
3. **Corregir el precio al guardar el lote.** Basta el de Ventas o el de la receta.
4. **La variable `puntos_de_aprovechamiento`.** Dejar 3 puntos fijos.
5. **Las seis plantillas.** Con el primer cliente, la receta se arma en la instalación.
6. **Excel de recetas de varios productos.** Basta que la exportación actual no falle.
7. **Promedios y comparación con los últimos 5 lotes.**
8. **Rastrear por número de lote.** Que sea opcional: en una carnicería pequeña estorba al vender.
9. **PRO-8h y PRO-8i:** sacarlos a otro documento. Son otro proyecto.

**La merma de vitrina no debe frenar la venta a una quesería.** Para una carnicería en régimen general sí hace falta: sin ella, cada libra que se seca queda marcada «Requiere factura».

**Orden que recomiendo:**
1. PRO-8a a 8d juntos, con los reportes actuales corregidos.
2. PRO-8e.
3. VENTA-MONTO.
4. PRO-8g con quesería: **ya se puede vender a queserías**.
5. INV-MERMA y recorrido de carnicería: **ya se puede vender a carnicerías**.
6. PRO-8f, reporte de rendimiento, después de vender. La ficha del lote ya muestra la merma.

### F. Preguntas que quedan

| Para | Pregunta | Recomiendo |
|---|---|---|
| Contador | ¿Se puede quitar «gasto para vender» y escribir el precio ya rebajado? | Sí |
| Contador | Cotejar la norma de producción conjunta | Antes de PRO-8c, como dice el diseño |
| Contador | ¿La merma de vitrina va a costo de ventas y sin factura? Confirmar cuenta y respaldo | Antes de INV-MERMA |
| Representante | ¿Vender primero a queserías y después a carnicerías? | Sí |

Las demás preguntas de §14 pueden seguir con la recomendación del diseño, salvo la de la persona sola, que ya está resuelta.

---

## PRO-8. Un insumo que da varios productos: diseño definitivo (31-12-2026)

**Marcas:** [C] comprobado hoy en el código; [K] contador; [P] práctica; [M] decisión mía, por revisar. En lo contable manda [K]. Rutas relativas a `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c`; `srv/` es `servidor/src/modulos/`.

### 0. Qué leí y qué no

| Leído | No leído |
|---|---|
| `PRODUCCION.md` completo y `PRO-QA.md` | La base de desarrollo; no corrí pruebas |
| Recetas, lotes, costos, reportes, migraciones 0000, 0001, 0003 y 0006, y pantallas de lote de Producción | El motor de costeo de Inventarios y las consultas de Ventas, línea por línea |
| Contratos y órdenes de Inventarios que usa Producción, ajustes y conteo | `docs/PLAN.md` y `docs/ARQUITECTURA.md` completos: seguí `CLAUDE.md` |
| Reglas contables de Producción y de ajustes; ordeño y bajas de Ganadería; precios y productos de Ventas | Leyes y normas: tomo lo que dicen los dictámenes |

### 1. Resumen

- **No hay módulo nuevo.** Una receta por lote podrá rendir «un producto» (como hoy) o «varios». Los insumos no cambian: ya admite varios.
- **Dos tablas nuevas:** qué suele salir (en la receta) y qué salió (en el lote).
- **Lo que ya sirve sin cambios [C]:**
  - Inventarios recibe varios renglones con su costo y ajusta el costo por partes.
  - Contabilidad asienta varias entradas en un mismo lote.
  - `produccion.registrar_diferencias_de_costo` trabaja por insumo y no mira cuántos productos salieron.
- **El costo** se reparte por valor de venta y cierra al centavo. Los sobrantes entran a su valor y bajan el costo de lo principal. Lo que se bota no lleva costo.
- **Antes de vender a una carnicería** hacen falta además dos pasos: cobrar por monto y la merma de vitrina.
- **Animal y leche propios** quedan diseñados, pero no van en la primera entrega.

### 2. Alcance

| Entra | Queda fuera | Mientras tanto |
|---|---|---|
| Uno o varios insumos, varios productos | Reparto por peso o porcentaje fijo | Solo por valor de venta, hasta que un contador pida otro |
| Principal y sobrante que se vende (lo que no se anota es merma) | Rastrear el corte hasta el animal | El número de lote dice de qué canal salió |
| Merma calculada, vencimiento por producto y resultado por canal o tina | Etiquetas de balanza, temperatura, vencimiento de congelado | Se escribe a mano |
| Vender por monto («deme Q25») | Exención de Q100 en mercado municipal | La carne va gravada; ver §14 |
| Merma normal de vitrina al contar | Agua inyectada en el despiece | Receta de un producto, que no compara pesos |
| | Animal y leche propios automáticos | Ver §10 |

**«Pasar 12 libras de posta a molida» ya se puede.** Es una receta de un producto, «Molida», con posta, recorte y cadera como sustitutos. Solo se ofrece como plantilla.

### 3. Datos

#### 3.1 Cambios en tablas de `produccion`

| Tabla | Cambio |
|---|---|
| `recetas` | `rinde` text no nulo, `default 'un_producto'`, `in ('un_producto','varios')`. `articulo_id` pasa a admitir nulo |
| `recetas`, checks | `(rinde = 'un_producto') = (articulo_id is not null)`; `rinde = 'un_producto' or se_hace = 'por_lote'` |
| `versiones` | `rendimiento_normal` numeric(14,4) nulo, `> 0`. En peso es el % aprovechado; si no, cuánta materia prima lleva una unidad del primer principal (3.5 litros por libra) |
| `renglones` | `es_base` boolean no nulo, `default false`; único parcial `(version_id) where es_base` |
| `ordenes` | `rinde` text no nulo, `default 'un_producto'`; el check de terminada se amplía |

**En «varios», las columnas que ya existen se leen así:**
- `versiones.rendimiento` y `unidad_id` son el tamaño de la tanda **de la materia prima**: «esta receta es para 100 litros». La fórmula de sal, cuajo y bolsas sigue igual.
- `ordenes.cantidad_preparada` es solo la materia prima **usada** (en «Se perdió todo», la perdida). La calcula el servidor con el consumo del renglón base; la pantalla no la manda.
- `cantidad_producida`, `lote_id`, `vence_el` y `versiones.dias_de_vida` van nulos, y `cantidad_danada` en 0: esos datos viven por producto.
- **Check de terminada con «varios»:** costos presentes, y salida y entrada las dos o ninguna. Sin ellas es «Se perdió todo»: gastos y costo total en 0.

El único de recetas por artículo no choca, porque los nulos no se comparan: la molida puede salir de una canal y también tener su propia receta.

#### 3.2 `produccion.productos_de_version`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `version_id`, `orden` | uuid, smallint | no | Únicos juntos; cascada con la versión |
| `articulo_id` | uuid | no | A `inventarios.articulos`; único con `version_id` |
| `unidad_id` | uuid | no | A `inventarios.unidades` |
| `clase` | text | no | `in ('principal','subproducto')` |
| `precio_de_referencia` | numeric(14,4) | sí | `> 0`, por unidad base, como se cobra (con IVA en régimen general). Nulo hasta que lo escriba quien ve costos; publicar lo exige |
| `sin_iva` | boolean | no | `default false`. «No lleva IVA» |
| `usar_siempre_precio` | boolean | no | `default false`. «Usar siempre este precio»: el de Ventas no se toma (contador, E1) |
| `dias_de_vida` | smallint | sí | `> 0` |

Solo existe para «varios». Lleva política por empresa, admite `delete` y tiene un disparador propio que protege lo publicado, igual que `renglones`.

#### 3.3 `produccion.productos_de_orden`, para **todos** los lotes

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `orden_id`, `orden` | uuid, smallint | no | Únicos juntos |
| `articulo_id`, `unidad_id` | uuid | no | Artículo único por lote |
| `clase` | text | no | `in ('principal','subproducto')` |
| `cantidad_buena`, `cantidad_danada` | numeric(14,4) | no | `>= 0`, suma `> 0` |
| `precio_usado` | numeric(14,6) | sí | Por unidad base, **sin IVA** en régimen general |
| `origen_del_precio` | text | sí | `in ('ventas','receta')` |
| `valor_de_reparto` | numeric(14,2) | sí | El peso guardado; obligatorio en «varios» (lo exige la aplicación) |
| `costo` | numeric(14,2) | no | `>= 0` |
| `lote_id`, `vence_el` | uuid, date | sí | |
| `movimiento_id` | uuid | no | La entrada. Sin llave, como en `consumos_de_orden` |

- **RLS:** `politicaPorEmpresa()` y `politicaPorPadreConAlcance` sobre `produccion.ordenes`, así que exige ver las dos bodegas.
- **Privilegios:** sin `update` ni `delete`. Ambas tablas se clasifican en `core/base-datos/restricciones-de-produccion.ts`.
- **Índices:** `articulo_id`, `unidad_id`, `movimiento_id` y `lote_id` (parcial).
- Los lotes de un producto también escriben su fila. Costos y reportes tendrán así **un solo camino**.

#### 3.4 Migraciones

| Módulo | Migración | Contenido |
|---|---|---|
| `produccion` | `0008_pro8_varios_productos` | Tablas, columnas y checks |
| `produccion` | `0009_pro8_datos_y_disparador` | Una fila por cada lote con entrada ya hecho, incluidos los anulados, y el disparador |
| `inventarios` | `0046_pro8_merma_normal` | §9 (la `0045` la tomó INV-DUENO) |

Si otro trabajo toma antes esos números, se usa el que siga. Las recetas y lotes actuales quedan en `un_producto`. La fila de los lotes viejos toma su movimiento de la entrada y no lleva precio ni peso.

#### 3.5 Trampa que hay que evitar

Hoy los reportes usan `articulo_id not in (select articulo_id from recetas …)` [C]. Con un solo nulo, esa condición no devuelve **nada** y el estado de costo saldría vacío sin error. PRO-8a corrige esas consultas en el mismo commit que admite el nulo. «Lo que se hace aquí» pasa a ser la unión de `recetas.articulo_id` (no nulo) y `productos_de_version`.

### 4. Guardar el lote: transacción y candados

1. Candado de la clave de captura; si es un reintento, devuelve lo ya guardado.
2. Leer la receta y pedir los precios a Ventas. No toma candados.
3. **Una sola llamada** a `tomar_candados_de_produccion` con todos los artículos: insumos y productos.
4. Revisar el mes abierto, medir, comparar pesos y preguntar «¿Qué pasó?».
5. `registrar_salida_a_produccion` por lo usado.
6. Calcular el costo y repartirlo (§5).
7. **Una** `registrar_entrada_de_produccion` con un renglón por producto: buena más dañada, su costo, lote y vencimiento. El código `L-n` es el mismo para todos: ya es único por artículo, no por empresa [C].
8. `registrar_perdida_de_produccion`: insumos perdidos y productos dañados, un ajuste por bodega como hoy.
9. Guardar, publicar `produccion.orden_terminada` y anotar lo que ya cambió de costo.

**Se rechaza si:**
- Sale más peso del que entró (`sale_mas_de_lo_que_entro`). Solo se revisa si la materia prima y **todos** los productos son masa. Suman todos los insumos que pesan; lo dañado cuenta como salido.
- No hay ningún producto principal.
- Un producto es también insumo del mismo lote, o la receta cierra un círculo. El grafo une cada producto con cada insumo.
- Un producto tiene receta activa «al vender», y al revés.
- Hay más de 50 productos.

**«¿Qué pasó?» nunca pregunta corte por corte:**

| Caso | Se compara | Pregunta desde |
|---|---|---|
| Todo es peso | % aprovechado: principales y sobrantes ÷ lo que entró | 3 puntos, `produccion.lotes.puntos_de_aprovechamiento` (empresa e instalación) |
| La materia prima es líquida | Litros por unidad del primer principal | El 10 % que ya existe |
| `rendimiento_normal` vacío | Nada | No pregunta |

Se conservan los tres botones de hoy. Sal, cuajo y bolsas se revisan como siempre.

### 5. Costo

#### 5.1 Reparto

1. **Costo conjunto** = insumos usados + sueldos y gas, si la empresa los incluye.
2. **Precio:** el de Ventas, si hay **un solo** producto activo para ese artículo y su precio no se pacta, salvo que la receta diga «Usar siempre este precio». Con varios o ninguno, el de la receta. No se corrige al guardar el lote. Publicar exige precio, así que nunca se toma cero en silencio.
3. En régimen general se le quita el IVA si es gravado, según el régimen de la fecha del lote.
4. **Peso** = cantidad buena y dañada × precio, en centavos. Si todavía falta terminarlo o gastar para venderlo, se escribe el precio ya rebajado.
5. **Sobrante:** su costo es ese valor. Si juntos pasan del costo conjunto, se reparten el costo conjunto, lo principal queda en 0 y se avisa.
6. **Principales:** se reparten el resto según su peso. Los centavos van a los mayores residuos; si empatan, al de mayor peso y luego por el id del artículo.
7. Un solo principal se lleva todo el resto.

**Una sola regla en el sistema.** `srv/cultivos/dominio/reparto-proporcional.ts` se muda a `core/compartido/dominio/` y la usan los dos módulos. Es un cambio mecánico, con sus pruebas intactas.

**Avisos, solo a quien ve costos:** los sobrantes pasan del 10 % del valor obtenido («conviene tratarlos como producto principal»), o un producto cuesta más de lo que se vende.

#### 5.2 Cuando cambia el costo de un insumo

- «Poner al día» reparte **cada diferencia** entre los principales con el peso guardado y la manda como `partes` a `ajustar_costo_de_origen`. Una parte de 0 no se envía: Inventarios la rechaza [C].
- `RepositorioDeCostos.bloquear` hoy toma una sola entrada; pasará a devolver todas.
- Los sobrantes no se tocan, salvo que lo principal quedara por debajo de cero; lo que falte se rebaja de ellos.
- Puede haber un centavo de distancia por producto contra recalcular todo desde cero. El total del lote siempre es exacto.
- **Si cambia el precio de venta, no se recalcula nada.** Vale para lotes nuevos.
- Lo ya vendido va a la cuenta de su salida, como hoy. No hace falta tabla nueva: la parte de cada producto se lee del kardex.

### 6. Anular y cierre de mes

- **Anular** sigue el orden de hoy: puestas al día, pérdidas, entrada, salida. La entrada es un solo documento: se anulan todos los productos o ninguno.
- Los candados cubren insumos y productos en una llamada.
- El error nombra el producto: «Ya se vendieron 20 de las 45 libras de Lomo».
- **Cierre:** no hay bloqueos nuevos. Siguen los actuales: pérdidas por aprobar cada mes y costos por poner al día en diciembre. Si el precio cae debajo del costo, se usa el deterioro que Inventarios ya tiene.

**Riesgo abierto [C, `PRO-QA.md`]:** en un negocio de una sola persona nadie puede aprobar su propia pérdida, y eso frena el cierre. En una carnicería pasará cada mes. Debe resolverse antes de vender.

### 7. Contratos y contabilidad

| Contrato | Cambio |
|---|---|
| `inventarios.medir_renglones` | Agrega `masaEnLibras`: texto, o nulo si la unidad base no es masa |
| `cuentas-por-cobrar.precios_de_articulos` (pregunta nueva) | Por artículo: `precio` y `claseFiscal`, o nulo si hay varios, ninguno o es pactado |
| `POST /api/produccion/ordenes` | Suma `productos[]`: artículo, unidad, buena, dañada, causa, «se botó», precio, vencimiento |
| `GET …/ordenes/propuesta` | Suma los productos de la receta y lo que hay en bodega de la materia prima |
| `produccion.orden_terminada` y `produccion.costos_actualizados` | **Misma forma**; llevan varias entradas |

**Partidas, sin reglas nuevas:**

| Hecho | Debe | Haber |
|---|---|---|
| Lote | Inventario, una línea por producto y sobrante | Insumos; costos pasados a producción |
| Producto dañado aprobado | Faltantes | Inventario de ese producto, a su costo |
| Poner al día | Cuenta de cada salida e inventario de lo que queda | Variación de producción |

Transformar no genera IVA [K]. El sobrante es ingreso cuando se vende, no al producirlo.

### 8. Permisos, auditoría, Excel y reportes

- **Sin permisos nuevos.** Quien corta usa `produccion.ordenes.crear`. No recibe precios ni costos; si los manda, 403.
- **Auditoría:** las entradas de receta y lote incluyen sus productos. Siguen siendo recursos permanentes y sensibles. La variable nueva no necesita motivo.
- **Excel de recetas:** se agrega la columna «Va o sale» y una fila por producto, sin costos. Los lotes no se exportan.
- **Reporte nuevo, «Rendimiento del despiece»:** por lote, lo que entró, lo aprovechado, la merma o los litros por libra; con costos, además costo y venta esperada. Abajo, el promedio de cada corte.
- **Reportes actuales:** costo y margen, y estado de costo leen `productos_de_orden`. «Esperado contra real» deja fuera los de varios productos y enlaza al nuevo.

### 9. Venta por peso y merma de vitrina

**Vender por monto** (lo construido cambió: ver §13.4). Cambio solo de pantalla: se escribe Q25 y se calcula la cantidad con 4 decimales. El servidor recibe cantidad y cobra como hoy. Sale exacto con precios menores de Q100 por libra. Con precios mayores se muestra el total real antes de agregar y puede variar un centavo.

**Merma de vitrina** (Inventarios; sirve a cualquier rubro):
- `articulos.merma_normal_porcentaje` numeric(5,2) nulo, de 0.01 a 99.99. Vacío = todo es faltante, como hoy. Cambiarlo queda auditado.
- Causa nueva `merma_normal`, que solo pone el conteo.
- Al cerrar el conteo, el tope es ese porcentaje de lo vendido en esa bodega desde el conteo cerrado anterior. El exceso sigue como faltante, en otra línea.
- Se aprueba como cualquier conteo. Quien aprueba puede pasarla a faltante.
- Contabilidad la lleva a **costo de ventas**. No se marca «Requiere factura».
- Texto: «Guarde el conteo firmado y su estudio de merma, y consulte a su contador». Nunca dice «deducible» ni «sin IVA».

### 10. Animal y leche propios

**Mientras tanto.** La entrada manual ya tiene la causa `produccion_propia`, con costo escrito y cuenta propia por enlazar [C]. El contador puede enlazarla a «Costos de ganado pasados a inventario».

Eso sirve **solo si Ganadería está apagada**. Encendida, no hay baja correcta para el animal ni control de retiro, y no se debe usar.

**PRO-8h. Animal propio**
- Baja nueva `para_destazar`, incluida en `TIPOS_CON_RETIRO_DE_CARNE`: respeta el retiro y se fuerza solo con el permiso y motivo de hoy.
- Mete a bodega el artículo «Animal para destazar», en libras en pie, a su valor en libros escrito por quien ve costos.
- El destace es entonces **un lote de varios productos**: canal principal, vísceras y cuero como sobrantes. Sirve igual para la res comprada en pie.
- El pago del destace va como gasto del lote. Si la empresa no suma gastos al costo, queda en gasto.
- Anular la baja exige que el animal no se haya destazado.

**PRO-8i. Leche propia**
- `ordenos.litros_a_bodega` numeric(10,2) `default 0`; entra en la suma de destinos.
- Tabla `ganaderia.leche_a_bodega`: ordeño, artículo, bodega, litros, `costo_por_litro` numeric(14,4), documento y vigente. RLS por empresa y por el ordeño.
- El costo por litro lo fija la empresa, con motivo y auditoría. Nunca es el precio de venta.
- La leche en retiro no entra. Hoy el ordeño solo avisa cuántas hembras están en retiro [C]; el `experto-ganadero` define cómo se separan sus litros.
- Corregir el ordeño anula la entrada y hace otra; si la leche ya se usó, se rechaza.

Los dos usan `registrar_entrada_de_produccion` con origen `ganaderia`, piden un evento y una regla contable nuevos, y con el módulo apagado no se nombran. El contador define antes las cuentas.

### 11. Pantallas a 390 px

**Nueva receta**, primera pregunta: «¿Qué sale de esta receta?»
- «Un solo producto»: *Mermelada, chorizo, molida.*
- «Varios productos»: *Una res en cortes; la leche en queso, crema y suero.*

Con «Varios» hay cuatro pasos: **De qué sale, Qué sale, Qué más lleva y Revisar.**

| Campo | Texto y ayuda |
|---|---|
| Producto principal | «Lo que busca sacar» · *Cortes, queso, crema.* |
| Sobrante | «Sobrante que se vende» · *Hueso, sebo, suero. Vale poco y baja el costo de lo demás.* |
| Precio | «¿A cómo lo vende? (por libra)» · *Con IVA si lo cobra. Sirve para repartir el costo.* |
| Gasto | «¿Cuánto gasta en terminarlo o venderlo?» · *Opcional.* |
| Normal | «¿Cuánto aprovecha normalmente?» · *Si no sabe, déjelo vacío. Después de unos lotes le mostramos su promedio.* |

**«Hice un lote»**, de arriba abajo:
1. «¿Qué preparó?»
2. «¿Cuánta canal usó? (libras)». Debajo: «Hay 480 en bodega · Usar todo».
3. **«¿Qué salió?»**: una fila por producto con el nombre, una casilla numérica grande y la unidad. Al avanzar, el teclado pasa a la siguiente. Vacío = no salió.
4. Al tocar el nombre: «Se dañó una parte», «Se botó», «Vence el» y, con permiso, «Precio».
5. «Agregar otro corte».
6. Pie fijo: **«Entró 480 · Salió 455 · Merma 25 (5.2 %)»**. En leche: «3.5 litros por libra de queso».
7. «Guardar lote».

**Mensajes**
- «Salieron 492 libras y solo entraron 480. Revise los pesos.» Se admite hasta 0.01 libras de más, que es redondeo al convertir unidades (kilos a libras).
- «Aprovechó 88 %; lo normal es 95 %. ¿Qué pasó?»
- «Anote al menos un producto principal.»

**Ficha del lote:** arriba lo aprovechado contra los últimos 5 lotes. Luego cada producto con cantidad y vencimiento. Con permiso, costo, costo por libra y venta esperada.

**Mostrador:** en lo que se vende por peso o volumen, botones «Cantidad» y «Monto». Con Q25: «0.9259 libras · Q25.00».

**Plantillas:** res en canal, media canal, cerdo en canal, leche a queso y crema, tocino a chicharrón y manteca, y molida. Traen nombres y clase, **sin porcentajes ni precios**. Se une cada nombre a un artículo existente; el que falte se crea ahí mismo si la persona tiene permiso en Inventarios.

### 12. Casos con cifras

Precios inventados, sin IVA. En **A, B, C, E, F, G y H** no había existencia anterior.

**A. Canal de 480 lb a Q18.00 = 8,640.00.** Sobrantes 400.00; se reparten 8,240.00 sobre 10,495.00.

| Sale | Libras | Precio | Costo |
|---|---|---|---|
| Lomos | 45 | 45.00 | 1,589.90 |
| Primera | 115 | 34.00 | 3,069.88 |
| Segunda y molida | 120 | 27.00 | 2,543.84 |
| Costilla | 60 | 22.00 | 1,036.38 |
| Hueso (sobrante) | 85 | 4.00 | 340.00 |
| Sebo (sobrante) | 30 | 2.00 | 60.00 |
| Merma | 25 | | 0.00 |
| **Total** | **480** | | **8,640.00** |

- Aprovechado: 455 ÷ 480 = 94.8 %. Sobrantes: 3.67 % del valor, sin aviso.
- Venta de 20 lb de lomo: costo 706.62; quedan 883.28.

**B. El sebo se bota.** Sobrantes 340.00. Costo: lomos 1,601.48; primera 3,092.23; segunda 2,562.36; costilla 1,043.93; hueso 340.00. Suma 8,640.00. *(Cifras por comprobar en la prueba; las de A y C a H las verifiqué por cálculo.)*

**C. Se dañan 10 lb de segunda.** Entran las 120 y salen 10 por ajuste: 211.99 a faltantes; quedan 2,331.85.

**D. Flete tardío de 120.00 sobre A, con 20 lb de lomo vendidas.** Lomos 23.15, primera 44.71, segunda 37.05, costilla 15.09. De lomos, 10.29 a costo de ventas y 12.86 a inventario. Hueso y sebo, sin cambio. Variación final: 0.00.

**E. Pequeño contribuyente.** Costo 9,676.80 y precios al público. Lomos 1,780.69; primera 3,438.27; segunda 2,849.10; costilla 1,160.74; hueso 380.80; sebo 67.20. Suma 9,676.80.

**F. 100 litros de leche, total 380.00.** Queso 28.5 lb = 300.99; crema 6.5 lb = 62.41; suero 83 litros = 16.60. Son 3.51 litros por libra. Si el suero se bota: 314.74 y 65.26. Si la leche sube 30.00: 24.85 y 5.15.

**G. Cerdo, canal de 165 lb a 14.00 = 2,310.00.**
- Carne y costilla, 99 lb a 26.00: **1,786.25**.
- Tocino, 35 lb a 14.00 menos 1.00 por terminarlo: **315.75**.
- Cabeza, patas y hueso, 26 lb a 8.00 (sobrante): **208.00**. Merma: 5 lb.
- Segundo lote, tocino de 315.75: chicharrón 12 lb a 40.00 = **229.64**; manteca 18 lb a 10.00 = **86.11**.

**H. Sobrantes que valen más que el lote.** Costo 10.00; hueso 340.00 y sebo 60.00: quedan en 8.50 y 1.50, lo principal en 0.00, con aviso.

**I. Merma de vitrina.** Molida a 21.1987, merma normal 2 %. Vendió 118 lb y faltan 2.5: 2.36 lb (50.03) a costo de ventas y 0.14 lb (2.97) a faltantes.

**J. Animal propio.** 4,000.00 en libros + 250.00 de destace − 450.00 de vísceras y cuero = canal **3,800.00**; en 400 lb, 9.50 cada una.

### 13. Pasos, un commit cada uno

| Paso | Qué | Quién | Pruebas principales |
|---|---|---|---|
| **PRO-8a** (**hecho**) | Mudar el reparto a `core`; tablas, migraciones, RLS; los lotes de un producto escriben su fila; corregir los `not in` | backend | Reportes y costos iguales a hoy; otra empresa y sin una bodega no la ven |
| **PRO-8b** (**hecho**) | Recetas de varios: guardar, publicar, círculos, «al vender», exportar | backend | Molida en canal y con receta propia; suero que vuelve a dar suero, rechazado |
| **PRO-8c** (**hecho**) | Guardar y anular lotes; precios, merma, «¿Qué pasó?»; partida | backend | A, B, C, E, F, G, H; doble toque; dos lotes a la vez; anular con lomo vendido |
| **PRO-8d** (**hecho**) | Poner al día y deshacer con varios productos | backend | D y F; rebaja que toca sobrantes; cadena tocino a chicharrón |
| **PRO-8e** (**hecho**) | Pantallas de receta y «Hice un lote» y ficha (las plantillas salieron por el recorte del representante) | frontend | 390 px y modo oscuro; sin ver costos no hay precios |
| **PRO-8F-A** (**hecho**) | Reporte de rendimiento y «Esperado contra real» con varios (costo y margen y estado de costo quedaron en 8a) | backend | Cuadra con el kardex; vista parcial de bodegas |
| **PRO-8F-B** (**hecho**) | Pantalla del rendimiento: qué lote rindió menos, filtros, impresión, Excel y enlaces (§13.7) | frontend | 390 px, oscuro e impreso |
| **PRO-8F-C** (**hecho**) | Criterio del experto sobre qué es normal, menos y más; restos del reporte (§13.8) | backend y frontend | Tolerancia vacía, en 0, menor que el piso y de fábrica; 390 px, oscuro e impreso |
| **VENTA-MONTO** (**hecho**) | Cobrar por monto en el mostrador | frontend y backend | Q25 a 27.00 = 25.00; precio mayor de 100 |
| **INV-MERMA** (**hecho**) | Merma normal al contar y su partida | backend y frontend | I; sin porcentaje, igual que hoy |
| **PRO-8g** | Recorrido completo con cada módulo apagado | pruebas-qa | Un día de carnicería y uno de quesería |
| **PRO-8G-C** (**hecho**) | Correcciones de pantalla de Recetas y producción tras el recorrido de quesería | frontend | Unidades como se habla; 390 px |
| **CARN-C** (**hecho**) | Correcciones del recorrido de carnicería y restos de INV-MERMA (§13.8) | backend y frontend | 390 px; la ficha dice por qué no hubo merma |
| **PRO-8h, PRO-8i** | Animal y leche propios | backend y frontend | J; retiro; anular |

- Van en este orden y **PRO-8a a 8d se unen juntos**: un lote no puede existir sin poder anularse ni ponerse al día.
- **Revisión estricta de Opus** en 8a, 8c, 8d e INV-MERMA; **seguridad** en 8a y 8c.
- **Se puede ofrecer a carnicería y quesería que compran** su canal o leche al terminar PRO-8g, y probar antes con tres canales y una semana de tinas reales.

### 13.1 PRO-8AB: cómo quedó (2026-12-31; PRO-8a y PRO-8b **hechos**)

- **Se une junto con PRO-8c y 8d.** Con solo 8a y 8b se puede crear y publicar una receta de varios, pero no anotar su lote: `lote_de_varios_no_disponible`, y no se ofrece en «Hice un lote». PRO-8c quita ese freno.
- **Migraciones:** Producción `0008_pro8_varios_productos` y `0009_pro8_datos_y_disparador`. La de Inventarios (merma normal) queda para INV-MERMA, con el número que siga.
- **Reparto:** `repartirEnProporcion` vive en `core/compartido/dominio`. El de un cambio de costo (crítica, punto 3) está en `produccion/dominio/reparto-de-diferencia.ts`; hoy lo usa «Costo y margen» para lo pendiente, y PRO-8d debe usarlo al poner al día, con `valor_de_reparto` y lo que cada producto tiene en el kardex.
- **Reportes:** un lote de un producto da las mismas cifras que antes (su costo sale de `costo_total` más todas sus diferencias). «Esperado contra real» deja fuera los de varios.
- **Lo que se hace aquí** (estado de costo): recetas con artículo, productos de versiones y **lo que dieron los lotes**, para que un corte que no estaba en la receta también cuente.
- **Recetas:** `rinde` no cambia después de publicar. La materia prima (`es_base`) va con la cantidad y unidad de la tanda, sin merma. Sin `produccion.costos.ver` no se reciben ni se mandan precios, y «Usar siempre» y «No lleva IVA» se conservan como estaban. La lista filtrada por artículo sigue trayendo solo la receta propia de ese artículo.
- **Excel:** las recetas de varios no salen; queda una fila que dice cuál no se incluyó.

**Pendiente:**
- PRO-8c: `receta.articuloId` y las consultas de un solo artículo en guardar, proponer y «¿Qué pasó?»; `ordenes.rinde`; precios, peso y origen en `productos_de_orden`; la ficha del lote y su auditoría con los productos; el costo por unidad de la ficha en un lote de varios (hoy sale vacío).
- PRO-8d: `RepositorioDeCostos.bloquear` toma una sola entrada.
- PRO-8e: el cliente no conoce todavía `rinde`, `productos` ni `articuloId` nulo; una receta de varios creada por API no se puede editar en pantalla.
- PRO-8f: enlazar «Esperado contra real» con el reporte nuevo.

### 13.2 PRO-8CD: cómo quedó (2026-12-31; PRO-8c y PRO-8d **hechos**)

- **Guardar:** el lote de varios escribe una fila por producto con su peso, precio usado y origen; `cantidad_producida` queda vacía. La respuesta y la ficha traen `rinde`, `productos` (con lo que hoy cuesta cada uno) y `sobrantesValenMasQueElLote`. «Hice un lote» ya ofrece estas recetas.
- **Precio:** el de Ventas solo si el artículo tiene un único producto activo y no es «precio al vender»; «Usar siempre este precio» y lo demás, el de la receta. Un producto que no está en la receta se cuesta solo con el precio de Ventas. En régimen general se quita el IVA. Los precios se preguntan después de tomar los candados.
- **Aviso de lo de poco valor (contador, E3):** se escribió sin nombrar hueso ni sebo, porque sirve a cualquier rubro: «… lo de poco valor vale más que lo que costó el lote. Revise el costo o páselo a productos buenos».
- **Anular:** toma todos los candados antes de deshacer las puestas al día. Si algo ya se usó, dice qué falta, cuánto, y que se anota con un ajuste (el mensaje cambió también para los lotes de un producto).
- **Poner al día:** cada lote va en su propia transacción; si uno falla, los anteriores quedan hechos. La parte de cada producto se lee del kardex y la reparte `reparto-de-diferencia.ts`; lo que queda en cero no lleva renglón.
- **Fallo que ya existía, corregido:** la ficha de un lote cuyo costo puesto al día bajaba respondía `numero_invalido`.
- **Configuración nueva:** `produccion.lotes.puntos_de_aprovechamiento` (3; 0 pregunta siempre; vacía, nunca), niveles empresa e instalación.
- **Sin migraciones, permisos ni rutas nuevas.**

**Pendientes:**

- PRO-8e: el cliente no conoce todavía `rinde`, `productos` ni `articuloId` nulo, y «Hice un lote» ya recibe las recetas de varios: **no publicar sin PRO-8e**. Le tocan los textos de E2 («Se perdió») y de E3 en la ficha.
- PRO-8f: el reporte de rendimiento y enlazarlo con «Esperado contra real».

### 13.3 PRO-8E: cómo quedó (2026-12-31; PRO-8e **hecho**)

- **Receta:** la primera pregunta es «¿Qué sale de esta receta?». Con varios, los pasos son «De qué sale, Qué sale, Qué más lleva y Revisar». Los precios solo se ven y se escriben con `produccion.costos.ver`; con Ventas apagado no se nombra.
- **«Hice un lote»:** la lista viene puesta y solo se escriben los pesos; Enter o «siguiente» pasa a la casilla de abajo. La materia prima y los pesos vienen vacíos; «Se acabó: usar las N» la llena de un toque. «Quedarían N en bodega» sale solo si lo que queda es el 10 % o menos. Al tocar el nombre salen «Se dañó una parte» y «Vence el». El pie dice lo que entró, lo que salió y la merma.
- **Agregar otro producto** (y no «otro corte», porque sirve a cualquier rubro): solo ofrece artículos con precio en Ventas, porque lo que no está en la receta no se puede costear de otro modo (PRO-8c). Si no hay ninguno, dice que se agregue a la receta con su precio.
- **Ficha:** lo aprovechado (en libras o, si no todo se pesa, materia prima por unidad del primer principal), cada producto con lo que salió, vencimiento y, con permiso, costo, costo por unidad y venta esperada. E2: «Se perdió: no salió nada.». E3: «Lo de poco valor vale más que lo que costó el lote. Revise el costo o páselo a productos buenos.»
- **Servidor (lo que las pantallas necesitaban):** la propuesta trae cuánto pesa una unidad, la existencia en la unidad de la receta y `otrosArticulos`; la ficha trae `pesos`, y cada consumo, `unidadId` y `esBase`. Sin migraciones, permisos ni rutas nuevas.
- **Un solo producto:** el mismo envío y las mismas cifras; las pruebas de lotes y anulación siguen igual.
- **Visto en el navegador** a 390 px, en computadora y en oscuro, con una carnicería y una quesería.

**Pendientes:**

- La ficha de la receta dice «Rendimiento normal anotado: 95» sin «%» ni unidad: la versión no trae en qué forma está.
- «Se acabó: usar las 300» es el texto aprobado, pensado para libras; con litros el género no concuerda.
- No se probaron en el navegador «Se perdió todo», agregar un producto con precio de Ventas ni anular con algo ya usado (hay pruebas del servidor de lo segundo y lo tercero).
- PRO-8g: recorrido completo con cada módulo apagado.

### 13.4 INV-MERMA: cómo quedó (2026-12-31; **hecho**)

Cotejo del contador, plan de datos y decisiones: `restos/INV-MERMA.md`.

- **Marca «Perecedero»** en el artículo (formulario y Excel). Sin marcar, no es perecedero.
- **Merma normal** (Inventario): el dictamen de un experto (con su PDF) o un porcentaje de control, por artículo y bodega, siempre sobre lo vendido. No se edita: se anula. Sin fecha de fin se pone a un año y la pantalla lo dice. El de control solo sirve sin débito de IVA ni ISR sobre utilidades.
- **Al cerrar el conteo** el faltante se separa hasta el porcentaje de lo vendido desde el conteo anterior; el exceso queda como siempre. No hay merma sin conteo anterior, sin ventas, con el dictamen fuera de fecha ni con otro faltante por aprobar del artículo. Al aprobar se revisa; si lo permitido bajó, «Volver a calcular la merma». Nadie la elige a mano; sí se puede pasar a faltante.
- **IVA:** perecedero, «IVA por confirmar con su contador» hasta completar el acta (aun con el mes cerrado); no perecedero, «Requiere factura». Columna en «Ajustes y faltantes» (con `costos.ver`) y aviso sin bloqueo en la revisión del cierre. Nunca se dice «deducible» ni «sin IVA».
- **Partida:** cuenta «Merma normal de inventario» del costo de ventas (5.1.24), también para la parte del flete que llega tarde.
- **Reporte** «Lo que faltó en los conteos».
- **Sin porcentaje escrito** todo queda como antes (probado).
- **Migraciones:** Inventarios `0046` a `0049`; Contabilidad `0050`. **Permisos:** `inventarios.mermas.ver`, `.crear` y `.anular`. Quien une una segunda rama con esos números vuelve a generar.
- **Visto en el navegador** a 390 px, con quien ve costos y con quien no.

**Pendientes:**

- Antes de venderlo al primer carnicero del régimen general: comparar el art. 14 del AG 213-2013 en la SAT y que el representante acepte haber programado con una copia privada.
- El contador de cada carnicería confirma el IVA de la merma; conviene la consulta escrita a la SAT.
- Contador: ¿la cuenta 5.1.24 lleva «Deducible»?
- Sin verificar, ya existía: posible abrazo mortal entre cerrar un conteo, anular un movimiento y cerrar el mes.
- No se probaron en el navegador registrar un dictamen hasta el final, anular un porcentaje, «Volver a calcular» ni completar el acta (hay pruebas del servidor de lo último y del recálculo).

### 13.6 PRO-8F-A: cómo quedó (2026-12-31; **hecho**)

- **Reporte «Rendimiento de los lotes»** (`/produccion/reportes/rendimiento` y su Excel). No dice «despiece» porque también sirve a una quesería. Sin permisos ni migraciones nuevas: `produccion.reportes.ver` y `.exportar`.
- **Cuatro partes:** por lote (lo que entró, salió, merma y lo que rindió contra lo normal); lo que salió de cada lote, producto por producto; por receta; y el promedio de cada producto.
- **Cómo se mide, como la ficha del lote:** si toda la materia prima usada y todos los productos se pesan, en libras y en «% aprovechado». Si no, en la unidad de la receta y en «litro por libra de Queso» (el primer principal de la versión). Lo de distinta medida no se junta ni se suma.
- **Lo normal** es el de la versión con que se hizo cada lote. En un grupo se pesa cada lote por lo que le entró y solo cuentan los que lo tienen. No se compara si el lote se midió de otra forma que la receta (por ejemplo, se agregó algo que no se pesa).
- **Cifras:** las cantidades de los productos son las de la entrada del kardex, en la unidad de la bodega; el costo es el que hoy tiene la ficha (con lo puesto al día). Lo pendiente de poner al día no se reparte aquí: se avisa.
- **«Venta esperada»** es el valor con que se repartió el costo. Sin `produccion.costos.ver` no viaja ningún monto.
- **«Se perdió todo»** sale en la lista de lotes y no entra en los promedios. Lo dañado cuenta como salido. Los anulados no salen.
- **«Esperado contra real»** incluye los lotes de varios: la fila lleva el nombre de la receta, la materia prima usada y el dinero (lo esperado sin prorratear), sin cantidad buena ni dañada; sus ingredientes se suman con los demás.
- **Cliente:** solo la tarjeta del reporte; lo arma la pantalla de reportes que ya había.

**Pendiente:** verlo en el navegador a 390 px, en oscuro e impreso; la merma de lo derramado antes de entrar al lote no tiene columna propia (sale como «Perdido aparte» en «Esperado contra real»); no hay filtro por receta.

### 13.7 PRO-8F-B: cómo quedó (2026-12-31; **hecho**)

- **Vistazo.** Arriba del reporte: «1 de 12 lotes rindió menos de lo normal», con cada lote enlazado a su ficha. Después, lote por lote (tarjetas en el celular, tabla en pantalla ancha y en papel); «Lo que salió de cada lote», «Por receta» y «Promedio de cada producto» se abren al pedirlos y en papel salen siempre.
- **El juicio lo da el servidor** (columna «Resultado», también en Excel): «Menos de lo normal» si se pasa de lo que la empresa acepta sin preguntar (`produccion.lotes.puntos_de_aprovechamiento` o `diferencia_que_pide_explicacion`; vacío, cualquier diferencia cuenta); «Un poco menos»; «Lo normal» si difiere menos del 1 % de lo normal; «Más de lo normal»; «Se perdió todo» cuenta como alerta. En litros por libra, usar más es rendir menos.
- **Filtros:** período y receta (`recetaId`); van en la dirección. La receta solo se ofrece si hay más de una.
- **Enlaces:** del reporte a la ficha del lote, de la ficha al reporte de su receta en ese año, y entre «Rendimiento» y «Esperado contra real» con las mismas fechas.
- La medida se dice en plural («litros por libra de queso fresco»).
- **De los restos:** «faltan 20.5 litros»; «vendido por monto» en el comprobante y la ficha de la venta; «Recibirla en la bodega» solo si queda algo por recibir; el reporte vacío ya no repite «Pruebe con otras fechas». Sin migraciones, permisos ni rutas.
- **Visto en el navegador** (quesería de ejemplo, puertos 3197 y 5197, base `arrancar_nav_pro8f`, borrada): reporte a 390 px en claro y oscuro, a 1280 px y en PDF; ficha y enlaces; lote nuevo (incluido el faltante), documento de compra, ajuste, costo adicional, enlaces contables y una venta por monto.

**Pendiente:** el Excel de recetas sigue sin las de varios; la merma de lo derramado antes de entrar al lote no tiene columna propia; en el ajuste y en la lista de entradas del costo adicional la unidad sale en singular («14.00 Libra», «100.00 Litro»).

### 13.8 PRO-8F-C: cómo quedó (2026-12-31; **hecho**)

Con el criterio del experto ganadero (`restos/PRO-8F.md`). Reemplaza, de §13.7, el 1 % y «vacío, cualquier diferencia cuenta».

- **«Lo normal»:** hasta 1 punto en «% aprovechado» y hasta 3 % en materia por unidad (1 % si la empresa acepta menos de 3 %). Los valores de fábrica (3 puntos y 10 %) no cambian.
- **Decisión que el dueño puede cambiar (se tomó con la recomendación del experto):** la tolerancia **vacía** quiere decir «no me pregunte al anotar», no «todo está mal». El reporte juzga con la de fábrica y lo dice en una nota. En **0** se es estricto, después del piso.
- **Cifras exactas**, como al anotar el lote: 92.04 contra 95 es «un poco menos» aunque se lea «3.0 puntos menos».
- **Etiquetas:** «Rindió menos de lo normal», «Rindió un poco menos», «Lo normal», «Rindió más de lo normal» y «Se perdió todo». La diferencia va con palabras, también en «% aprovechado» y en Excel («usó 0.58 litros más por libra», «6.0 puntos menos»).
- **Más de lo normal** fuera de la tolerancia: color de aviso y «Revise que lo que entró y lo que salió esté bien medido y anotado.»
- **Notas** con los nombres reales de los productos (los sobrantes en «% aprovechado»; el principal y los demás en lo que se mide por unidad).
- **Tarjeta del lote:** «de eso, 20 libras dañadas». **Titular:** «1 de 4 lotes que se pueden comparar».
- **De los restos:** sin veredicto dice por qué (la receta no lo dice, falta una conversión, se midió de otra forma o no salió el principal); la receta elegida sigue en el filtro sin lotes; totales de costo en el celular; la respuesta vieja de «Recibirla en la bodega» ya no gana.
- **Visto en el navegador** (quesería de ejemplo, base `arrancar_nav_pro8fc`, borrada): 390 px en claro y oscuro, 1280 px y PDF.

**Para después, solo anotado:** el % de los productos principales; avisar cuando lo normal de la receta ya no es ese; «24 de 30 lotes rindieron menos» junto al promedio.

**Pendiente:** en papel la marca del resultado se parte en varias líneas.

### 14. Lo que falta responder

| Para | Pregunta | Recomiendo |
|---|---|---|
| Representante | ¿Animal y leche propios antes de vender? | No, si el primer cliente compra. Sí, si es una finca que ya usa Ganadería |
| Representante | ¿Quién aprueba la pérdida en un negocio de una sola persona? | Permitirlo al dueño con una opción de la empresa, auditada. **Es previo a vender** |
| Representante | ¿Solo reparto por valor de venta al inicio? | Sí. El contador admite peso y porcentaje como opciones; se agregan si alguien las pide |
| Representante | ¿Un solo porcentaje normal por receta, en vez de uno por corte? | Sí: menos que llenar, y el promedio por corte sale del historial |
| Contador | Cotejar la norma para PYMES sobre producción conjunta y las cuentas de PRO-8h y PRO-8i | Lo primero, antes de PRO-8c; lo segundo, antes de esos pasos |
| Contador | Exención de Q100 en mercado municipal | Diseño aparte, antes de vender a un puesto de mercado |

**Cambios frente a los dictámenes [M]:** un solo método de reparto, un solo dato de rendimiento normal y ningún porcentaje de fábrica en las plantillas. Lo demás sigue al contador.

**Al aprobar,** este texto entra en `docs/modulos/planes-2026-12-28/` y se actualizan `PRODUCCION.md` (§3, §15 y §16, punto 18), `docs/PLAN.md` y `docs/HOJA-DE-RUTA.md`.

### 13.4 VENTA-MONTO: cómo quedó (2026-12-31; **hecho**)

- **Dónde se ofrece:** en el Mostrador, en los productos que salen de bodega (`descarga` existencia) y cuyo artículo tiene
  unidad de peso o de volumen. En lo que se cuenta por unidades, combos, lo que se prepara al momento, precios pactados
  y lo que no se puede sumar (sin existencia con bloqueo, vencido) no aparece.
- **Cómo se usa:** «Por monto (Q)» bajo el producto, o «Vender por monto» en la línea de la venta. Se escribe el dinero,
  se ve «0.9259 lb · Q 25.00» y Enter agrega. Otro monto del mismo producto se suma en quetzales (Q5 + Q10 = Q15.00) y
  se recalcula la cantidad; «Por monto: Q 25.00 · Cambiar» reemplaza. Descuento, precio escrito y cambio del menú
  recalculan la cantidad sin mover lo cobrado (el descuento da más producto). Tocar +, − o el producto, o escribir la
  cantidad, vuelve a vender por cantidad.
- **Existencia:** si no alcanza y la empresa bloquea, no deja agregar y propone el mayor monto que sí cabe; si no
  bloquea, avisa que quedará por descargar.
- **Servidor (cambio mínimo, no era posible solo en pantalla):** con precio mayor de Q100 ninguna cantidad de 4
  decimales da el monto (Q25 a Q150.00: 0.1667 libras son Q25.01). La línea manda además `monto`; el servidor comprueba
  que la cantidad sea la de ese monto al precio que rige, cobra el monto y, solo si cantidad por precio no lo da,
  guarda `lineas_de_venta.importe_por_monto` (migración `0085_venta_por_monto` de Ventas, con las restricciones de total
  y descuento ajustadas y otra que no deja apartarse más de media diezmilésima de la unidad). El monto entra en la
  huella de la venta. La factura electrónica ya saca el precio unitario de lo cobrado cuando no cuadra. La existencia
  del mostrador trae `porPesoOVolumen`. Sin permisos ni rutas nuevas.
- **Visto en el navegador** a 390 px, claro y oscuro, hasta el comprobante.

**Pendientes:**

- Solo el Mostrador: «Venta con factura» (copia una factura ya emitida) y quien vende sin control de existencias no lo
  tienen; sin artículo de bodega no se sabe si el producto se vende por peso o volumen.
- Balanza y lectura de etiquetas de peso: no se programaron.
- La ficha y el comprobante muestran «0.1667 x Q 150.00 = Q 25.00», que a mano da un centavo más.

---

## Dictamen contable: un lote que da varios productos

**Veredicto: correcto con ajustes.** Producción sirve para muchos insumos y un producto. Falta un lote con **uno o varios insumos y varios productos**. Buena parte de la base ya existe:
- La entrada de Inventarios acepta varios renglones, cada uno con su costo.
- El ajuste de costo acepta partes por entrada.
- Cultivos ya reparte por valor de referencia y ya trata subproductos.

**Hay que usar las mismas reglas de Cultivos, no inventar otras.**

**Marcas:** [L] ley, en transcripción privada. [N] norma contable. [P] práctica. [O] opinión mía. [C] visto hoy en el repositorio.

### 0. Qué pude leer y qué no

| Leído | No pude leer |
|---|---|
| Ley del IVA, arts. 3, 7 (nums. 11 y 16) y 16, en Vesco | Texto oficial de la SAT o del Diario de Centro América |
| LAT (Decreto 10-2012), art. 41, en Jurista | Reglamento del IVA: solo un artículo de prensa sobre su art. 5 |
| NIC 2, párrs. 6, 9, 14, 16, 20 y 25 a 34, y NIC 41, en ifrs.org | NIIF para las PYMES, secciones 13 y 34: los PDF no se dejaron leer. Sus párrafos salen de dictámenes del proyecto y siguen **por cotejar con la edición 2025** |
| Guía privada del régimen pecuario (Decreto 31-2024, AG 54-2026) | Decreto 31-2024 y su reglamento |

### 1. Cómo repartir el costo

La NIC 2, párr. 14, pide un reparto **racional y consistente**. Da como ejemplo el valor relativo de venta, medido cuando los productos se separan o al terminar la producción [N].

| Método | Dictamen | Cuándo |
|---|---|---|
| **Valor de venta** | **De fábrica** | Canal, cerdo, leche: productos de valor muy distinto |
| **Peso** | Opcional | Solo si todos usan la misma unidad y valen casi lo mismo por libra |
| **Porcentaje fijo** | Opcional, con motivo | Si el contador tiene un estudio propio. Suma 100 % y se revisa cada año. Un producto que no salió no recibe nada: su parte se reparte entre los demás |

**Fórmula**
1. Costo conjunto = insumos usados + mano de obra e indirectos, si la empresa los incluye.
2. Se resta el valor de los subproductos.
3. El resto se reparte según **cantidad real pesada × precio**.
4. Los centavos sobrantes van a los mayores residuos. El lote cierra exacto: el «Q1 de redondeo» del dictamen de práctica no se acepta.

**Precio que se usa**
- El de lista del día del lote, copiado en el lote. En régimen general va **sin IVA**.
- Si Ventas está apagado o no hay precio, se usa un precio de referencia escrito en la receta. Nunca se toma cero en silencio.
- Si falta terminar el producto (tocino que será chicharrón), se restan los costos que faltan.
- Una oferta de un día no debe mover el costo: el precio se puede corregir antes de guardar, con permiso de costos.

**Cambio de método:** solo hacia adelante, auditado y con motivo, de preferencia al empezar el año. La LAT, art. 41, prohíbe cambiar el método de **valuación** sin autorización de la SAT [L]. No dice nada expreso del reparto, así que conviene que el contador lo documente [O].

### 2. Producto principal, subproducto y desecho

| Clase | Qué es | Costo |
|---|---|---|
| **Principal** (uno o varios) | Se trabaja para obtenerlo: cortes, queso, crema | Su parte del costo conjunto |
| **Subproducto** | Sale sin buscarlo y vale poco: hueso, sebo, suero | Precio neto menos lo que cuesta venderlo. Ese valor **baja el costo de los principales** [N] |
| **Desecho** | Se bota o se regala sin valor | Cero, y no entra a bodega |

- **Tope:** el subproducto nunca vale más que el costo del lote.
- **Aviso al 10 %:** si los subproductos pasan del 10 % del valor de lo obtenido, se propone tratarlos como principales. Es convención, no ley. Cultivos ya usa ese 10 % [C].
- **No es «otros ingresos» al producir.** El ingreso nace al venderlo, con su costo.
- **La clase va por producto dentro de la receta**, no en el artículo. El cuero puede ser subproducto en un negocio y principal en otro.
- **Suero para cerdos propios:** entra a su valor y sale como alimento. No es venta ni retiro personal, así que no genera IVA [O sobre el art. 3 num. 6].

### 3. Merma

| Caso | Tratamiento |
|---|---|
| **Normal del proceso** (frío, corte, tina) | Sin renglón de costo: encarece lo bueno. No es faltante |
| **Anormal** (se cortó el frío, se derramó, decomiso) | Gasto (NIC 2, párr. 16) [N]. Sale por ajuste con causa, como hoy |
| **Dañado ya cortado** | Sale al costo de **ese corte**, no al promedio de la canal |
| **De vitrina, secado normal** | Costo de ventas, **no** «faltante». Se acepta hasta un porcentaje que la empresa mide y fija; el exceso es faltante |

**Reglas**
- La merma se calcula solo si todo está en unidades de peso. En leche se vigilan los litros por libra de queso.
- No se guarda si sale más peso del que entró, salvo que haya otros insumos que pesen (sal, adobo): esos también suman a la entrada.
- «¿Qué pasó?» compara **el total aprovechado**, nunca corte por corte. Propongo preguntar desde 3 puntos por debajo de lo normal, configurable [O]. El 10 % actual es muy flojo: son 48 libras en una canal de 480.
- La merma de vitrina no trae porcentaje de fábrica. Vacío significa que todo va a faltantes, como hoy.

**Soporte e IVA de la vitrina**
- El art. 3 num. 7 exceptúa los perecederos, pero no nombra la merma normal [L].
- Según el artículo de prensa, el art. 5 del reglamento pide acta de un auditor de la SAT o acta notarial para los perecederos.
- Un acta diaria no es realista. Recomiendo conteo semanal firmado y estudio de merma del negocio.
- **Es defendible, no seguro.** La pantalla no debe decir «deducible» ni «sin IVA». Conviene una consulta escrita a la SAT.

### 4. Partidas

| Hecho | Debe | Haber |
|---|---|---|
| Compra de la canal | Materia prima; IVA crédito (solo régimen general) | Proveedores |
| Entra leche propia | Materia prima, leche | Costos de ganado pasados a inventario |
| Animal propio a destazar | Canal, vísceras y cuero | Activo biológico; destace |
| Lote terminado | Producto terminado, **un renglón por producto y subproducto** | Insumos; costos pasados a producción |
| Pérdida anormal | Faltantes | Inventario del insumo o del producto |
| Merma normal de vitrina | Costo de ventas | Producto terminado |
| Venta | Caja o clientes / Costo de ventas | Ventas e IVA débito / Producto terminado |
| Cambia el costo del insumo | Como hoy: a variación y, al ponerlo al día, a cada producto y a la cuenta de cada salida | |

**Cuenta nueva:** «Costos de ganado pasados a inventario». Es de costo, con saldo acreedor, y **nunca es ingreso**. Sin ella, la leche se contaría dos veces: en el gasto de crianza y en el costo del queso.

### 5. IVA

#### Ventas

| Venta | Régimen general |
|---|---|
| Carne en carnicería, tienda, supermercado o restaurante | **Afecta, 12 %** |
| Carne al menudeo, a consumidor final, **en mercado cantonal o municipal**, hasta Q100 por transacción | **Exenta**, art. 7 num. 11 [L]. Se cumplen **todas** las condiciones o no aplica |
| Chorizo, carne adobada, chicharrón | Afectos [O]: la ley dice «carnes», no preparados |
| Leche | **Afecta.** Los nums. 11 y 16 no la nombran, y otra lectura del art. 7 hecha en el proyecto tampoco halló exención |
| Queso, crema, requesón, suero | Afectos |
| Hueso, sebo, cuero | Afectos. Hueso y sebo no los trataría como «carnes» [O] |

- **No usar:** una calculadora comercial dice que la leche natural está exenta, pero no cita numeral y no concuerda con lo leído.
- **Un producto fijo como «exento» no basta.** El producto guarda una sola clase, gravada o exenta [C]. En la carne depende del lugar, del comprador y del monto: la misma libra es exenta en una venta de Q80 en el mercado y afecta en una de Q150. No hallé en el servidor ninguna revisión de esos Q100. De fábrica va **gravada**, y la exención se resuelve por venta en los puntos marcados «en mercado municipal o cantonal».
- **Pequeño contribuyente:** 5 % sobre ingresos brutos, sin crédito. El IVA de sus compras es costo.

#### Crédito

- Procede si la compra está vinculada con la actividad (art. 16) [L].
- Con ventas exentas y afectas a la vez, **no encontré la fórmula de prorrata**. El sistema debe avisar y dejar la decisión al contador, no calcularla.
- Las facturas del régimen pecuario **no dan crédito** al comprador, según la guía privada. En ese caso todo lo pagado es costo.
- **Compra a un vecino sin factura:** sin documento no hay costo deducible ni crédito. Para una persona individual puede proceder la factura especial (art. 52), con límites que debe ver su contador.

#### Transformar

No genera IVA: no hay venta ni retiro [O sobre el art. 3].

#### Animal y leche propios

| Tema | Regla |
|---|---|
| Animal que pasa a la carnicería propia | No es venta ni «consumo interno». Falta el destino **«para destazar y vender»**. No genera IVA si sigue dentro del **mismo NIT**. Si la carnicería es otra empresa, es venta con factura |
| Costo de la canal | Valor en libros del animal + destace − vísceras y cuero |
| Valor en libros | El método elegido. En lo pecuario la LAT, art. 41, admite también costo estimativo o precio fijo [L] |
| Bajo NIIF | Canal y leche son producto agrícola al obtenerse: valor razonable menos costos de venta (NIC 41; NIC 2, párr. 20). Si la finca lleva sus animales al costo, se sigue el costo [O, por cotejar en la sección 34] |
| Leche | Mientras Ganadería no calcule costos: **costo estimado por litro**, fijado por el contador, con fecha y motivo. **Nunca el precio de venta sin más:** adelantaría la ganancia |
| Carne o queso para la casa | Retiro afecto, base no menor al costo (art. 3 num. 6) [L] |

**Ejemplo de animal propio:** novillo en libros Q4,000.00 + destace Q250.00 − vísceras y cuero Q450.00 = canal Q3,800.00. En 400 libras son Q9.50 cada una.

**Alerta para el dueño:** según la guía, la transformación industrial (pasteurizar, curar) puede **sacar al productor del régimen pecuario** de 1.5 %. No nombra el queso. Quien esté en ese régimen debe preguntar a su contador antes de empezar a vender queso.

### 6. Cambios después del lote

| Cambio | Qué se hace |
|---|---|
| **Sube o baja el precio de venta** | **Nada.** El reparto queda con los precios del día del lote; el nuevo vale para lotes nuevos |
| **El precio se escribió mal** | Anular y rehacer con el mes abierto. Si ya se vendió, lo corrige el contador |
| **Cambia el costo del insumo** (flete, rebaja) | La diferencia se reparte entre los **principales** con los pesos guardados. El subproducto no se toca, salvo que el costo baje por debajo de su valor |
| **De lo repartido, algo ya se vendió** | Esa parte va a la cuenta de su salida, como hoy. Sin umbral |
| **El precio cae por debajo del costo** | Rebaja del inventario al cierre (NIC 2, párrs. 9 y 28 a 33), por producto, con aviso. La LAT, art. 41, no admite reservas por fluctuación de precios: trátela como **no deducible** hasta que el contador diga otra cosa |

### 7. Ejemplos al centavo

Régimen general. Precios **sin IVA** y supuestos. Sin existencia anterior.

#### A. Canal comprada: 480 libras a Q18.00

**Compra:** Debe materia prima 8,640.00 e IVA crédito 1,036.80; Haber proveedores 9,676.80.

**Reparto:** 8,640.00 − 400.00 de subproductos = **8,240.00**, sobre un valor de 10,495.00.

| Sale | Libras | Precio | Valor | **Costo** | Por libra |
|---|---|---|---|---|---|
| Lomos | 45 | 45.00 | 2,025.00 | **1,589.90** | 35.3311 |
| Primera | 115 | 34.00 | 3,910.00 | **3,069.88** | 26.6946 |
| Segunda y molida | 120 | 27.00 | 3,240.00 | **2,543.84** | 21.1987 |
| Costilla | 60 | 22.00 | 1,320.00 | **1,036.38** | 17.2730 |
| Hueso (subproducto) | 85 | 4.00 | 340.00 | **340.00** | 4.0000 |
| Sebo (subproducto) | 30 | 2.00 | 60.00 | **60.00** | 2.0000 |
| Merma normal | 25 | | | 0.00 | |
| **Total** | **480** | | **10,895.00** | **8,640.00** | |

Los subproductos son el 3.67 % del valor: no pasan del 10 %.

| Hecho | Debe | Haber |
|---|---|---|
| Lote | Producto terminado 8,640.00 | Materia prima 8,640.00 |
| Venta de 20 lb de lomo | Caja 1,008.00 | Ventas 900.00; IVA débito 108.00 |
| Su costo | Costo de ventas 706.62 | Producto terminado 706.62 (quedan 883.28) |
| Se dañan 10 lb de segunda (anormal) | Faltantes 211.99 | Producto terminado 211.99 |

- **IVA de lo dañado:** 25.44 si no hay soporte.
- **Flete tardío de Q120.00:** lomos 23.15, primera 44.71, segunda 37.05, costilla 15.09. De los lomos, 10.29 va a costo de ventas y 12.86 a inventario.
- **Por qué no por peso:** todo costaría 18.9890 la libra. El hueso quedaría en 1,614.07 y vale 340.00: una pérdida falsa de 1,274.07.
- **Pequeño contribuyente:** el costo que se reparte es 9,676.80 y se usan los precios que cobra al público.

#### B. 100 litros de leche propia

Leche a costo estimado de Q3.20 = 320.00; cuajo, sal y bolsas 20.00; mano de obra 30.00; gas 10.00. **Total 380.00.** Este ejemplo supone que la empresa **sí** incluye mano de obra.

**Reparto:** 380.00 − 16.60 de suero = **363.40**, sobre un valor de 757.00.

| Sale | Cantidad | Precio | Valor | **Costo** | Por unidad |
|---|---|---|---|---|---|
| Queso fresco | 28.5 lb | 22.00 | 627.00 | **300.99** | 10.5611 |
| Crema | 6.5 lb | 20.00 | 130.00 | **62.41** | 9.6015 |
| Suero (subproducto) | 83 litros | 0.20 | 16.60 | **16.60** | 0.2000 |
| **Total** | | | **773.60** | **380.00** | |

| Hecho | Debe | Haber |
|---|---|---|
| Entra la leche | Materia prima 320.00 | Costos de ganado pasados a inventario 320.00 |
| Lote | Producto terminado 380.00 | Leche 320.00; insumos 20.00; costos pasados: mano de obra 30.00 e indirectos 10.00 |
| Venta de 10 lb de queso | Caja 246.40 | Ventas 220.00; IVA débito 26.40 |
| Su costo | Costo de ventas 105.61 | Producto terminado 105.61 |
| Suero a los cerdos | Alimento 16.60 | Producto terminado 16.60 |

- **Si el suero se bota:** costo cero. Queso 314.74 y crema 65.26 = 380.00.
- **Si la leche sube a Q3.50 (+30.00):** queso 24.85 (8.72 vendido, 16.13 en bodega) y crema 5.15. Suma 30.00 y la variación queda en cero.
- **Rendimiento:** 3.51 litros por libra de queso.

### 8. Para `arquitecto-de-datos`

1. Tabla de **productos del lote**: artículo, clase, cantidad buena y dañada, precio usado, costo, lote, vencimiento y movimiento de entrada. La orden guarda el método de reparto.
2. Tabla de **productos de la versión**: clase, porcentaje normal, precio de referencia, porcentaje fijo y días de vida. Hoy la receta es única por artículo; hay que permitir recetas sin un artículo único.
3. Diferencias de costo repartidas con `partes` por movimiento de entrada, con el peso guardado y sin los subproductos.
4. Merma normal de vitrina: causa propia que va a costo de ventas. No reutilizar las causas de faltante.
5. Entrada de leche propia y salida «para destazar y vender», que respeten el **retiro** de leche y carne.
6. Anular exige que **ninguno** de los productos se haya vendido; el mensaje dice cuál.
7. El estado de costo de producción y los reportes de margen deben sumar todos los productos del lote.

### 9. Correcciones al dictamen de práctica

| Dice | Corrección |
|---|---|
| Las tablas reparten costo a hueso, sebo y suero como a los demás | Su propia sección 8 dice lo correcto: su valor se resta. **Rigen las cifras de §7** |
| «Q1 de redondeo» | El lote cierra al centavo |
| No guardar si sale más de lo que entró | Correcto, sumando los demás insumos que pesan |
| Merma de vitrina al costo hasta un porcentaje | Correcto, si la empresa lo midió. No asegura el IVA |

### 10. Preguntas para `representante-del-usuario`

| # | Pregunta | Recomiendo |
|---|---|---|
| 1 | ¿Valor de venta de fábrica, con peso y porcentaje como opciones por receta? | Sí |
| 2 | ¿El 10 % de los subproductos avisa o cambia la clase solo? | Avisa |
| 3 | ¿Entra la merma de vitrina en la primera entrega? | Sí: sin ella el inventario de carne nunca cuadra |
| 4 | ¿Leche y animal propios van en la primera entrega? | Si el primer cliente tiene finca, sí, con costo escrito a mano. Si compra, después |
| 5 | ¿Se marca el punto de venta «en mercado municipal o cantonal» para la exención de Q100? | Sí, antes de vender a un puesto de mercado. No frena una carnicería de calle |

**Antes de vender a un cliente:** su contador confirma el régimen en el RTU, el método de reparto, el costo por litro o del animal y el porcentaje de merma. También se cotejan los textos oficiales de §0.

### Fuentes

- Ley del IVA (Decreto 27-92), en Vesco: [art. 3](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-3-hecho-generador/), [art. 7](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-7-de-las-exenciones-generales/) y [art. 16](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-16-procedencia-del-credito-fiscal/). El [art. 52](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-52-de-la-facturacion-por-cuenta-del-vendedor/) lo tomo de un dictamen anterior
- [LAT, Decreto 10-2012, art. 41](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-41)
- [NIC 2](https://www.ifrs.org/content/dam/ifrs/publications/html-standards/english/2026/issued/ias2.html) y [NIC 41](https://www.ifrs.org/content/dam/ifrs/publications/html-standards/english/2026/issued/ias41.html)
- [Soporte de bajas, reglamento art. 5 (La Hora)](https://lahora.gt/opinion/wpcomvip/2017/11/06/baja-inventario-bienes-impacto-fiscal-iva/)
- [Guía privada del régimen primario y pecuario](https://vescco.tax/blog/regimen-primario-y-pecuario-guatemala-guia-definitiva-del-decreto-31-2024-y-reglamento-54-2026/)
- Descartada: [calculadora comercial de IVA](https://ivacalculator.com/guatemala/exenciones-iva-productos-servicios/)
- Repositorio, en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/`:
  - `docs/modulos/planes-2026-12-28/PRODUCCION.md`
  - `docs/modulos/planes-2026-12-28/borradores/PRODUCCION-2-contador.md`
  - `docs/modulos/planes-2026-12-26/GAN-HC.md`
  - `docs/modulos/planes-2026-12-26/finca-ganado/contador.md`
  - `docs/modulos/diseno-cultivos.md` (líneas 2963 a 3020)
  - `docs/modulos/dictamen-activos-fijos-2026-11-18.md` (línea 92, prorrata)
  - `servidor/src/modulos/core/contratos/inventarios-produccion.contratos.ts`
  - `servidor/src/modulos/cuentas-por-cobrar/infraestructura/persistencia/productos.tablas.ts`

---

## Dictamen: carnicería y lechería o quesería pequeña

**Veredicto: correcto con ajustes.** Lo hecho sirve para moler, hacer chorizo o preparar adobos (varios insumos, un producto). No sirve para despiezar una canal ni para sacar queso, crema y suero. A estos negocios no se les puede vender sin ese paso.

**La forma correcta no es «un insumo, varios productos», sino «uno o varios insumos, varios productos».** El queso lleva leche, cuajo, sal y bolsa.

**Marcas:** [F] fuente que pude leer, o el resumen que dio el buscador. [P] práctica de campo, mi criterio. [C] comprobado hoy en el repositorio.

### 1. Lo que pude leer y lo que no

| Leído | No pude leer |
|---|---|
| `PRODUCCION.md` §1 a §8 y §15 a §17; partes de los diseños de Ganadería e Inventarios y de su código | Texto de los Acuerdos Gubernativos 411-2002 y 384-2010 y del Código de Salud: solo título, objeto y frases sueltas |
| Rendimiento de res: extensión de la Universidad de Wisconsin | Manual FAO de lácteos artesanales de Guatemala y tesis de Zamorano y UVG: el PDF no se dejó leer |
| Dos notas de AGN sobre licencias del MAGA | Página de cárnicos de VISAR (acceso negado) |

**No hallé cifras guatemaltecas de rendimiento.** Las de abajo combinan fuentes de otros países con mi experiencia. Los precios son inventados, para mostrar la cuenta.

### 2. La carnicería

| Tema | Cómo se trabaja [P] |
|---|---|
| **De dónde sale** | Lo común es comprar la canal o media canal al destazador o al rastro. También: res en pie que se manda a destazar, animal propio, o piezas en caja ya deshuesadas |
| **Si compra en pie** | Además de la canal quedan vísceras, cabeza, patas y cuero. El cuero y las vísceras a veces pagan el destace |
| **Unidades** | Todo en **libras**; el ganado en pie, por libra, quintal o «al ojo». Vende en libras, medias libras y onzas, y mucho **por dinero**: «deme Q25 de molida» |
| **Pesado o empacado** | Casi todo se pesa al vender. Lo empacado (bandejas, chorizo) es la parte menor |
| **Sobrantes** | Hueso para caldo o perro, sebo para jabonero o concentrado, recorte que pasa a molida o chorizo. Lo que no se vende se bota |
| **Segunda transformación** | Lo que no se vendió entero se muele o se adoba en 1 a 3 días. Pasa casi a diario |

**Ejemplo: canal de 480 lb a Q18.00 = Q8,640**

| Sale | Libras | % de la canal | Precio | Venta | Costo según su venta | Costo por libra |
|---|---|---|---|---|---|---|
| Lomos | 45 | 9.4 | Q45 | Q2,025 | Q1,606 | Q35.69 |
| Cortes de primera | 115 | 24.0 | Q34 | Q3,910 | Q3,101 | Q26.96 |
| Segunda y molida | 120 | 25.0 | Q27 | Q3,240 | Q2,569 | Q21.41 |
| Costilla con hueso | 60 | 12.5 | Q22 | Q1,320 | Q1,047 | Q17.45 |
| Hueso | 85 | 17.7 | Q4 | Q340 | Q270 | Q3.17 |
| Sebo | 30 | 6.3 | Q2 | Q60 | Q48 | Q1.59 |
| Merma de frío (12) y de corte (13) | 25 | 5.2 | n/a | n/a | n/a | n/a |
| **Total** | **480** | **100** | | **Q10,895** | **Q8,640** (Q1 de redondeo) | |

- **Repartir solo por libra engaña:** todo costaría Q18.99. El hueso «perdería» Q15 por libra y el lomo parecería un gran negocio.
- **Rangos de referencia [F]:**
  - Canal: 62 % del peso vivo en el ejemplo de Wisconsin. En ganado criollo o de descarte espero 48 a 55 % [P].
  - Merma de frío: 2 a 5 % en 24 horas.
  - Carne vendible: 71 % con hueso y 62 % sin hueso.
  - Hueso en vacas de descarte: 27.9 % (Zamorano, Honduras). Una vaca flaca rinde mucho menos.

**Cerdo [P]:** 220 lb en pie dan unas 165 lb de canal: carne y costilla 99, cabeza, patas y hueso 26, tocino, cuero y grasa 35, merma 5. Luego el tocino se fríe y da **chicharrón y manteca**: otra vez varios productos, a partir de uno que ya salió del despiece.

### 3. La lechería o quesería

| Tema | Cómo se trabaja [P] |
|---|---|
| **De dónde sale** | Leche propia, comprada a vecinos, o las dos mezcladas en la misma tina. A los vecinos se les anota a diario y se les paga por semana o quincena |
| **Unidades** | Entra en **litros o botellas** (unos 750 ml). Sale en **libras** (queso, crema, requesón), en vasos o bolsas (crema) y en litros o cubetas (suero) |
| **Pesado o empacado** | Queso fresco en bolsa de una libra o media, o pesado de un bloque. Crema por vaso, bolsa o libra |
| **Sobrantes** | Suero: para cerdos propios, vendido barato, regalado o botado. A veces se saca requesón primero |
| **Tiempos** | El fresco sale el mismo día. El seco o de capas pierde peso por días: ya lo cubren las dos recetas por lote (en proceso y terminado) |

**Ejemplo: 200 litros a Q4.50, más Q40 de cuajo, sal y bolsas = Q940**

| Sale | Cantidad | Precio | Venta | Costo según su venta | Costo por unidad |
|---|---|---|---|---|---|
| Queso fresco | 57 lb | Q22 | Q1,254 | Q762 | Q13.37/lb |
| Crema | 13 lb | Q20 | Q260 | Q158 | Q12.15/lb |
| Suero | unos 166 litros | Q0.20 | Q33 | Q20 | Q0.12/litro |
| Merma (tina, manta, derrame) | cerca del 2 % | n/a | n/a | n/a | n/a |

- Son 3.5 litros (4.7 botellas) por libra de queso. Las fuentes van de 5.5 a 12 litros por **kilo** según el queso [F]. Un comentario de foro da 5.5 litros para fresco y 28 litros de suero por kilo de requesón: es referencia débil.
- Cambia con la grasa, la época y el agua que le echen a la leche. **Litros por libra de queso es el dato que el quesero vigila a diario.**
- Si el suero va a los cerdos propios, no es venta. Si se bota, no debe cargar costo.

### 4. Qué se anota y quién [P]

| Momento | Carnicería | Quesería |
|---|---|---|
| Al entrar | Dueño o encargado: a quién compró, libras y precio | Quien recibe: proveedor, litros, turno |
| Al transformar | Carnicero: cuántas libras salieron de cada corte, **una vez por canal** | Quesero: litros a la tina, libras de queso, crema y suero |
| Al vender | Cajero, o el mismo carnicero | Quien despacha o reparte |
| Al cerrar | Conteo de lo fuerte (lomos, molida), no de todo; caja | Queso y crema que quedaron |

El carnicero tiene las manos sucias y no va a llenar 20 campos. Hace falta una pantalla con la lista de cortes ya puesta y solo las libras por escribir.

### 5. Vencimiento y frío (buena práctica, no norma citada)

| Producto | Duración orientativa | Temperatura |
|---|---|---|
| Carne fresca de res o cerdo | 3 a 5 días | 0 a 4 °C |
| Molida y vísceras | 1 a 2 días | 0 a 4 °C |
| Congelado | Meses | −18 °C |
| Queso fresco | 7 a 15 días si la leche se pasteurizó; menos si es cruda | 2 a 5 °C |
| Crema | 7 a 15 días | 2 a 5 °C |

- Cada producto vence distinto aunque salga del mismo lote: **los días de vida van por producto**, no por receta.
- Lo congelado cambia de vencimiento. Puede esperar.
- El registro de temperatura se lleva en papel. No es de primer día.

### 6. Documentos

| Documento | Respaldo | Certeza |
|---|---|---|
| Rastros | El **Acuerdo Gubernativo 411-2002** (bovinos, porcinos y aves) define la licencia sanitaria del rastro, que extiende el MAGA | Existe; no leí el articulado |
| Deshuese y almacenamiento de res | **Acuerdo Gubernativo 384-2010**: licencia y operación; el número oficial del rastro o sala va impreso en el empaque primario; deroga el art. 8 del 411-2002 | Fragmentos |
| Transporte de cárnicos | Licencia Sanitaria de Transporte del MAGA. Pide sistema de frío y licencia de funcionamiento del lugar de origen | Leído en AGN |
| Rastro municipal | Cada municipio tiene su reglamento y sus tasas (Ixcán, Purulhá, Malacatán) | Fragmentos; varía |
| Etiqueta de lácteos | **RTCA 67.04.65:12**, términos lecheros: un sustituto no puede llamarse «queso» o «crema». Se lee junto con el RTCA 67.01.07:10, etiquetado general | Fragmentos |
| Animal en pie | Carta de venta y guía; Ganadería ya las admite como documento [C] | Bien cubierto |

**No puedo asegurar:** si una carnicería de barrio saca su licencia con Salud, con el MAGA o con los dos; qué registro sanitario pide el queso artesanal; temperaturas exigidas; ni si estas normas siguen sin reformas. **El sistema no debe afirmarlo ni bloquear por eso.** Basta con adjuntar el documento.

### 7. Lo que no calza hoy

| N.º | Qué pasa | Cómo corregirlo |
|---|---|---|
| 1 | Una receta produce un solo artículo, y la orden guarda una sola cantidad producida, un lote y un vencimiento [C] | Tabla de **productos del lote**: artículo, cantidad, lote, vencimiento y costo de cada uno |
| 2 | La receta lleva cantidades fijas. Ninguna res sale igual | La receta es la **lista de lo que suele salir** con su porcentaje normal. Lo que manda es lo pesado |
| 3 | «¿Qué pasó?» compara cada renglón al 10 %. Aquí saltaría siempre: menos lomo es más molida | Comparar **el total aprovechado** (carnicería) o **litros por libra** (queso), nunca corte por corte |
| 4 | Litros que entran y libras que salen no se pueden sumar | El cuadre de pesos solo aplica si todo es masa. Si no, solo se compara el rendimiento |
| 5 | «Botella» no trae factor a litro [C] | Con el artículo en litros, configurar 1 botella = 0.75 litros desde el inicio, editable |
| 6 | La merma de vitrina ocurre **después** del lote. Las causas de faltante son vencimiento, caso fortuito, robo, error, sin causa o sobrante, con soporte y factura [C] | Falta «merma normal de peso». Exigir acta diaria por 2 libras secas no se va a cumplir. **Lo define el contador** |
| 7 | Las salidas del hato son venta, muerte, robo, extravío, consumo interno, donación y devolución [C]. Ninguna lleva el animal propio a la carnicería | Falta «para destazar y vender», que respete el **retiro de carne** y meta la canal a bodega |
| 8 | Según el diseño, el ordeño tiene como destinos venta, terneros, consumo, descarte y merma. No hay «para hacer queso» | Agregar ese destino, que meta litros a bodega y nunca acepte leche en retiro |
| 9 | La venta admite cantidades con 4 decimales [C]. No hallé venta por monto ni lectura de balanza en Ventas | Venta **por monto**: escribe Q25 y el sistema calcula las libras |

**Bien y se conserva:** libra, arroba y quintal ya se convierten solas; el lote que vence primero sale primero; las recetas en cadena; el queso madurado en dos pasos; separar lo normal de lo dañado.

### 8. Lo mínimo para servir desde el primer día

1. **Lote con varios productos:** uno o varios insumos y los productos que salieron, cada uno con su cantidad pesada.
2. **Plantillas editables:** res en canal, media canal, cerdo en canal, leche a queso y crema, tocino a chicharrón y manteca. Permiten agregar o quitar un corte en el momento.
3. **La merma sale sola** cuando todo se pesa en libras: entró 480, salió 455, merma 25. No se deja guardar si sale más de lo que entró.
4. **Tres clases de salida:** producto, sobrante que se vende barato y desecho sin costo.
5. **Reparto del costo por valor de venta**, con el precio de lista propuesto y editable. El sobrante de poco valor resta su venta estimada del costo. Va en línea con la NIIF para las PYMES, sección 13, sobre producción conjunta (**de memoria: que la coteje el contador**).
6. **Vencimiento por producto;** número de lote automático y opcional, sin estorbar a quien no lo usa.
7. **Pasar un corte a otro en dos toques:** «12 lb de posta a molida».
8. **Vender por peso y por monto.**
9. **Merma de vitrina** desde el conteo, sin acta por cada libra, según diga el contador.
10. **Un resultado por canal o por tina:** costo, venta esperada, porcentaje aprovechado o litros por libra, contra las últimas veces. Es lo que convence al dueño de usarlo.
11. **Anular completo:** si ya se vendió algo, decir qué falta, como hoy.

**Puede esperar:** lectura de etiquetas de balanza, pesos distintos por paquete, animal propio y leche propia automáticos, temperaturas, calidad de leche, rastreo del corte hasta el animal y congelado con vencimiento nuevo.

**Mientras tanto,** quien usa animal o leche propios necesita una entrada manual a bodega con su costo. **El contador debe decir a qué costo entra.** Si el primer cliente tiene finca, los puntos 7 y 8 de la tabla anterior suben a lo mínimo.

### 9. Preguntas

| Para | Pregunta | Mi recomendación |
|---|---|---|
| Representante | ¿El primer cliente compra la canal o la leche, o usa la propia? | Empezar con comprada, que cubre a más negocios |
| Representante | ¿Se pide el peso de cada corte o se propone por porcentaje? | Pedirlo. Proponer porcentajes inventa inventario; dejarlo solo como ayuda visible |
| Representante | ¿Venta por monto en la primera entrega? | Sí. Sin eso el mostrador no lo usa |
| Contador | Reparto por valor de venta, sobrantes, desecho a costo cero y cambio de precio después del lote | El costo queda fijo con los precios del día del lote |
| Contador | Merma normal de vitrina: ¿costo o faltante?, ¿qué soporte pide?, ¿lleva IVA? | Costo, hasta un porcentaje que fije la empresa |
| Contador | Costo del animal y de la leche propios al entrar a bodega; compras a vecinos sin factura | Definirlo antes de programar |

**Antes de vender:** probar con tres canales y una semana de tinas reales del primer cliente. Esos números reemplazan los míos como porcentajes de fábrica.

### Fuentes

- [Wisconsin: cuánta carne rinde una res](https://livestock.extension.wisc.edu/articles/how-much-meat-should-a-beef-animal-yield) y [su tabla de rendimientos](https://livestock.extension.wisc.edu/files/2020/09/Beef-animal-yield.pdf) (la tabla, por resumen del buscador)
- [Zamorano: canal y hueso en vacas de descarte](https://bdigital.zamorano.edu/bitstreams/f10a4d0e-b9c9-42d6-b2d5-e94e88517c94/download) (por resumen del buscador)
- [Engormix: rendimientos de queso](https://www.engormix.com/lecheria/derivados-lacteos/elaboracion-derivados-lacteos-como_f10222/?p=3) (comentario de foro)
- [Acuerdo Gubernativo 411-2002](https://apps.maga.gob.gt/normativas/Normativas/Download/461) y [384-2010](https://faolex.fao.org/docs/pdf/gua110292.pdf) (fragmentos)
- [AGN: licencia de transporte de cárnicos](https://agn.gt/supervisan-y-emiten-licencias-para-transporte-de-carnicos-procesados)
- [Reglamento de un rastro municipal](https://gt.vlex.com/vid/reglamento-administracion-funcionamiento-servicio-829405129) (fragmentos)
- [RTCA de términos lecheros](https://mineco.gob.gt/images/viceministerio_integracion_comercio/direccion_administracion_comercio_exterior/tratados_vigentes/int_economica_centroamericana/reglamentos_tecnicos_alimentos/rtca_terminos_lecheros.pdf) (fragmentos)
- Repositorio, en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/`: `docs/modulos/planes-2026-12-28/PRODUCCION.md`, `docs/modulos/diseno-inventarios.md`, `docs/modulos/diseno-ganaderia.md`, `servidor/src/modulos/ganaderia/dominio/tipos-de-salida.ts`, `servidor/src/modulos/inventarios/dominio/unidades-iniciales.ts` y `servidor/src/modulos/cuentas-por-cobrar/dominio/importes-de-venta.ts`

### 13.5 PRO-8G-C: cómo quedó (2026-12-31; **hecho**)

- **Recorrido y correcciones:** `restos/PRO-8G.md`. Unidades en plural y minúscula; lo normal preguntado y mostrado en
  «litros de leche por cada libra de queso» o en %; «usar los/las N» con su unidad; «Despiece de…» solo cuando todo se
  pesa; lo normal se vacía al cambiar de unidad; lo derramado o dañado anula lo contestado; «Anoté mal» lleva a los
  pesos; el precio se pide y se avisa; poner en uso propone una fecha posterior a la versión anterior. Resuelve los
  pendientes de §13.3 sobre el rendimiento en la ficha y «usar las N».
- **Servidor:** solo `sePesaTodo` en la versión de la receta. Sin migraciones, permisos ni rutas nuevas. La segunda tanda de correcciones sí trae una: `0086_cxc_usa_turnos` de Ventas, con la función `cuentas_por_cobrar.usa_turnos_de_caja()`.
- **Pendiente:** los hallazgos de otros módulos (§4 de `restos/PRO-8G.md`; el alto: sin ningún destino de Libro de compras no se
  registra la factura de la leche, depende de LC-DP y el perfil de quesería lleva Cuentas por pagar); probar «Se perdió todo» aprobado en el navegador (hay prueba de su texto); el recorrido de
  carnicería; y PRO-8f.

### 13.8 CARN-C: cómo quedó (2027-01-01; **hecho**)

- **Recorrido, correcciones y lo anotado:** `restos/CARNICERIA.md`.
- **Decisiones:** la ficha distingue dictamen vencido de porcentaje anulado (se guarda el cálculo aunque no separe);
  «Se permite hasta» solo con merma separada; avisos sin bloqueo por más de 10 % o dictamen fechado después de «vale
  desde»; cambiar «Es perecedero» se audita; la auditoría de mermas es permanente.
- **Migraciones:** Inventarios `0050` y `0051`. Sin permisos ni rutas nuevas.
- **CARN-D (2027-01-01):** con la respuesta del contador y del representante: aviso de factura de una venta ya
  anotada, guías corregidas, la cajera del ejemplo fía con límite y los restos de la hoja y las pantallas. La partida de
  la venta sin factura quedó hecha y confirmada; el orden del costeo no cambia. Detalle en `restos/CARNICERIA.md`, §5.
- **Pendiente:** ligar la factura con la venta (D1), la corrección de peso del lote (D2) y lo demás de esa tabla.
