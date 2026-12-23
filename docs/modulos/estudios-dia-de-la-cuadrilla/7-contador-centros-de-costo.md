# Dictamen contable y de costos: cables, pantes y centros de costo (PL-DIA)

**Veredicto: correcto con ajustes.** La idea es buena y no hace falta tocar Contabilidad. Hay seis ajustes:
1. El **pante** es una parcela. El **cable** no: es otra forma de agrupar la misma tierra. Si se carga como parcela, la superficie se cuenta doble.
2. El costo se guarda **una vez** y se mira por pante **o** por cable. Las dos vistas dan el mismo total y nunca se suman entre sí.
3. El detalle vive en el auxiliar de Cultivos. La partida se queda en finca y cultivo.
4. El banano va como **plantación** (formación, activo fijo, campaña anual), no como un ciclo de cuatro años.
5. Dos defectos actuales falsean el costo: la superficie útil duplicada y la primera cosecha de un ciclo largo (§0).
6. Las cajas por cable estimadas por superficie no informan nada nuevo. Hay que decirlo en pantalla (§6).

**Marcas**
- **[L]** ley leída en la transcripción de ICNL.
- **[N]** NIIF para las Pymes, citada por párrafo. No pude abrir el texto oficial en esta sesión; son las mismas citas de los dictámenes anteriores.
- **[C]** comprobado en código. **[D]** deducido del código, sin ejecutarlo.
- **[P]** práctica, según el agrónomo. **[O]** criterio mío.

---

## 0. Dos defectos que hay que corregir antes

| Defecto | Efecto | Corrección |
|---|---|---|
| **Superficie útil de la finca duplicada.** Suma todas las parcelas activas con uso de cultivo, madres e hijas (`superficie-util-de-la-finca-en-mediador.ts:19-27`) [C] | Finca de 100 ha con sección y pantes medidos y con uso: el divisor da 200. De una bolsa de Q100,000, Q50,000 salen a gasto como «no absorbidos». Queda mal la partida y queda corto el costo de la cosecha [D] | Contar solo hojas. Sacar el cable del árbol no basta, porque sección y pante siguen siendo madre e hija |
| **La primera cosecha absorbe la formación.** Sin presupuesto o sin producción esperada, el costo cae al «acumulado» (`costo-provisional.ts:27,34-47`), y la falta de producción esperada puede quedar en simple aviso [C] | En un plátano con `ciclo_productivo`, el **primer corte semanal** carga los 9 o 10 meses de formación. Si esa fruta se vende, el margen de ese mes es falso. El ajuste llega al cierre, hasta 4 años después [D] | Para la clase `productivo`, exigir producción esperada y presupuesto de toda la vida antes de la primera cosecha. Pedir revisarlos cada año |

---

## 1. ¿Parcela, dimensión propia o ambos?

**Ambos, con papeles distintos.** [O]

| | División principal | Agrupaciones |
|---|---|---|
| Ejemplo | Finca → sección → **pante** | **Cables**, motores, válvulas |
| Qué es | Parcela del árbol actual | Catálogo aparte: «forma de dividir» y sus unidades |
| Superficie | **La única que cuenta** para siembra, uso, reparto y contratos | Informativa; nunca suma a la de la finca |
| Obligatoria | No | No. Si no se crea ninguna, no aparece en pantalla |

**Por qué no un segundo árbol de parcelas.** El cable entraría a la superficie útil, al control de área sembrada y a los usos. Habría que excluirlo en cada consulta.

**Precedente.** Odoo trabaja con varios **planes analíticos** a la vez: un mismo costo se clasifica en cada plan por separado ([documentación](https://www.odoo.com/documentation/18.0/applications/finance/accounting/reporting/analytic_accounting.html)). Aquí pasa lo mismo: plan «Pantes» y plan «Cables».

**Cruce opcional de cable con pante** («el pante 12 está 60 % en el cable 3 y 40 % en el 4»):
- Con cruce, el costo pasa de una vista a la otra.
- Sin cruce, sale en un renglón **«sin ubicar en esta vista»**. No se inventa.

**Ejemplo.** Un mes de Q100,000: Q55,000 directos a pantes, Q15,000 directos a cables y Q30,000 de toda la finca.

| | Directo | Traído por el cruce | Repartido | Total |
|---|---|---|---|---|
| Vista por pante | 55,000 | 15,000 | 30,000 | **100,000** |
| Vista por cable | 15,000 | 55,000 | 30,000 | **100,000** |

**Para `arquitecto-de-datos`:**
- Conservar `costos_del_ciclo` como está: una fila por origen y ciclo.
- Agregarle **renglones de ubicación**: costo, plan, unidad, monto, si es directo o repartido, y base usada.
- Regla: por cada plan, la suma de renglones no pasa del monto de la fila. Lo que falta es «sin ubicar».
- Así una labor puede ir a varios pantes sin romper el único `(origen, origen_id, ciclo_id, es_reversa)`, y Contabilidad no se entera.

**No use `departamentos`** para cables ni pantes. Es un área interna, no tierra.

---

## 2. Qué va directo y qué se reparte

**Regla** [N 13.8 a 13.10; O]: lo que se sabe dónde ocurrió va directo. Lo demás se reparte con una base que tenga relación con el gasto. Los indirectos fijos se reparten según la capacidad normal: la tierra ociosa va a gasto y no encarece la cosecha. No encontré una ley guatemalteca que fije bases de reparto.

| Costo | Destino natural | Base si no es directo | Cuándo |
|---|---|---|---|
| Deshije, deshoje, chapeo, resiembra | **Pante** | Hecho en cada pante; por día u hora, área neta trabajada | Al anotar |
| Fertilizante, herbicida | Pante, por la salida de bodega | Área aplicada | Al anotar |
| Embolse, cinta | Pante o cable | Racimos embolsados | Al anotar |
| Corte y acarreo | **Cable** | Racimos cortados; si no, jornales | Día o semana |
| Mantenimiento del cable vía | **Cable** | Superficie servida | Mes |
| Riego | Motor o válvula | Horas o área regada | Mes |
| Fumigación aérea | Sección o finca | Área **fumigada**, no toda la finca | Con la factura |
| Cartón, empaque, energía de empacadora | **Empacadora** | **Cajas**, nunca hectáreas | Día o semana |
| Renta de tierra | Parcelas del contrato | Su superficie | Mes |
| Depreciación de la plantación | Pantes de esa siembra | Su superficie | Mes |
| Caporales, drenaje primario, caminos | Finca | Superficie útil por días | Mes |
| Séptimo, prestaciones, cuotas, complemento al mínimo | Siguen a la labor | **Salario devengado** en cada labor | Al calcular la planilla |

**Correcciones y precisiones**
- **Administración general y ventas no se reparten** a pantes ni a cables: son gasto del período. El agrónomo las puso con los caporales; solo la supervisión de campo es costo.
- **El empaque es posterior a la cosecha.** Con valor razonable queda fuera de la medición agrícola y es costo de inventario [N 34.9 y sección 13]. Con el modelo del costo puede quedar en el ciclo, en un rubro aparte. Así se ven el costo en campo y el costo empacado.
- **El trabajo en la casa del dueño no es costo de la finca.** No es deducible lo que el propietario consume ([LAT art. 23, lit. j](https://www.icnl.org/resources/library/ley-de-actualizacion-tributaria)) [L]. Va a una cuenta del propietario, nunca a la bolsa.
- **Congelar la base al cerrar el mes.** Hoy el reparto por parcela usa el área actual del ciclo (`rentabilidad-por-parcela.sql.ts:19-22`) [C]. Corregir un área cambia meses ya vistos.
- **Mostrar siempre cuánto es directo y cuánto repartido.** Si lo repartido pasa del 40 % (umbral mío, configurable), avisar que el dato por pante es orientativo.

---

## 3. ¿La partida necesita ese detalle?

**No. Basta el auxiliar.**
- Los comerciantes llevan partida doble y principios de contabilidad generalmente aceptados ([Código de Comercio, art. 368](https://www.icnl.org/resources/library/codigo-de-comercio)), con veracidad y claridad (art. 373) [L]. No encontré norma que exija el centro de costo en el Diario.
- El ISR pide inventario al 31 de diciembre e informar existencias al 30 de junio y al 31 de diciembre (LAT art. 42, num. 3) [L]. Se cumple con el auxiliar por ciclo.
- Mantiene la decisión PA-10 a del dueño y evita miles de líneas por mes.

**Excepción importante.** Repartir entre pantes es gestión **solo si comparten ciclo**. Si un pante está en formación y otro en producción, el reparto decide qué se capitaliza y qué va a la cosecha. Ahí sí es contable.

**Los cuatro cuadres (al centavo)**

| # | Debe cumplirse |
|---|---|
| 1 | Auxiliar por cultivo = saldo de «cultivos en proceso» y de «plantaciones en formación»; bolsa por finca = su cuenta. Ya existe la respuesta `contabilidad.saldos_de_auxiliares` [C] |
| 2 | Por cada costo: renglones de ubicación + sin ubicar = monto |
| 3 | Total por pante = total por cable = total del ciclo |
| 4 | Suma de pantes = superficie de la finca, y el cruce de un pante no pasa del 100 % |

El reporte lleva la leyenda «Información de gestión; no sustituye los estados financieros».

---

## 4. Banano y plátano

### Qué dice cada norma

| Punto | Regla |
|---|---|
| **ISR** | «Árboles, arbustos, frutales y especies vegetales que produzcan frutos», incluidos «los gastos capitalizables para formar las plantaciones»: **máximo 15 % anual** (LAT art. 28, num. 2) [L] |
| Cuota no tomada | No se recupera en otro período (LAT art. 25) [L] |
| **NIIF, tercera edición** | La planta productora pasa a la sección 17 si se mide aparte sin esfuerzo desproporcionado; la fruta sigue en la 34. Rige desde el **1-ene-2027** ([IFRS, sept. 2026](https://www.ifrs.org/supporting-implementation/2015-ifrs-for-smes-supporting-materials/sme-updates/2026/september-2026-ifrs-for-smes-accounting-standard-update/), leído solo en extracto). **No encontré** su adopción formal en Guatemala |
| ¿El banano es planta productora? | La NIC 41 no lo nombra entre sus ejemplos. **Sí, a mi criterio**: el tallo da un racimo, pero la cepa sigue produciendo por hijos varios años [O] |

### Recomendación

| | Banano | Plátano |
|---|---|---|
| Tratamiento | **`plantacion`** | `plantacion` si dura más de 3 años; `ciclo_productivo` si se renueva antes |
| Por qué | Vida larga y cosecha semanal; es lo que la LAT describe | Un ciclo corto es práctico, pero se aparta de la letra del art. 28: política escrita y firmada por el contador |

**Contradicción actual.** La ayuda aprobada dice que el ciclo productivo es para «hasta unos 3 años», pero la semilla trae Plátano con 48 meses de vida (`catalogos-iniciales.ts:91-97`) [C]. Cambiarlo toca una respuesta del dueño (CU-P27).

### Cómo se lleva
1. **Formación.** Todo el costo desde la siembra se capitaliza. Termina cuando el lote puede producir en forma comercial, no con el primer racimo.
2. **Una plantación por siembra** (misma fecha, variedad y etapa), con todos sus pantes. Ni una por pante ni una para toda la finca.
3. **Campaña de enero a diciembre.** Coincide con el período del ISR (LAT art. 37) [L] y la liquidación cae en el mismo año que la venta.
4. **Cosecha semanal.** Durante el año entra a costo estimado: presupuesto anual ÷ cajas esperadas. Al cerrar diciembre se liquida la diferencia.
5. **Fruta colgada al 31 de diciembre.** Es costo en proceso. Dos caminos [O]:
   - pasar a la campaña nueva la parte de la fruta embolsada, contada por cintas;
   - si la finca está estable y el monto es poco importante, no diferir, con política escrita y uniforme.

   Hoy el cierre deja el ciclo en cero y no vi un traslado de campaña a campaña: es un **faltante**.
6. **Depreciación.** Al 15 %, en 4 años se deprecia el 60 %. Al arrancar la plantación queda un 40 % por dar de baja. Contablemente va a gasto [N 17.27]. Su deducción no está clara en la ley: conviene acta o dictamen que compruebe la destrucción (LAT art. 21, num. 17) [L]. Certeza baja.

### Resiembra

| Caso | Tratamiento [O] |
|---|---|
| Matas sueltas perdidas | Mantenimiento: costo de la campaña, directo al pante |
| **Pante completo** arrancado y vuelto a sembrar | Baja de la parte vieja (costo ÷ superficie × superficie del pante) y **plantación nueva en formación** solo con ese pante |
| Pante perdido por huracán o plaga | Pérdida con acta, y luego plantación nueva |

**Lo que lo impide hoy** [C]:
- Las parcelas de una plantación no cambian y el retiro es completo (`plantacion.ts:95-105,144-152`).
- Activos fijos divide por unidades enteras, no por superficie (`depreciacion/division.ts:60`).
- Un pante con labores no puede salir de la campaña.

**Solución:** `desde` y `hasta` en las parcelas de la siembra, y baja parcial por superficie.

---

## 5. Cambios de un pante a mitad de año

**Principio** [O, por analogía con N 10.15 a 10.21]: un cambio real vale desde su fecha; un error se corrige hacia atrás, solo en meses abiertos y con motivo.

| Cambio | Qué hacer | ¿Hay partida? |
|---|---|---|
| Se parte en dos | Cerrar el pante 3 y abrir 3A y 3B, ligados como sucesores. El costo viejo **se queda en el 3** | No, si sigue la misma siembra |
| Se unen dos | Igual, con dos antecesores | No |
| Área mal medida | Corregir con motivo; los meses cerrados no cambian | No, salvo que cambie el reparto entre ciclos de un mes abierto |
| Pierde tierra (camino, río, devolución) | Nueva superficie desde esa fecha | **Sí**: baja proporcional de la plantación |
| Se resiembra completo | Ver §4 | **Sí** |
| Cambia de cable | Nuevo cruce desde esa fecha | No |

- Con cambios en el año, el divisor es la **hectárea promedio** = Σ(hectáreas × días) ÷ días del período.
- El reporte ofrece «ver con sus sucesores» para comparar años.
- No proponga mover parcelas de madre: contradice PA-12 a y no hace falta.

---

## 6. Reportes mínimos

| Reporte | Fórmula |
|---|---|
| **Costo por centro** | Directo + traído por cruce + repartido. Por rubro y mes, también en siembras **sin cosecha** (hoy exige lotes cosechados [C]) |
| **Costo por hectárea** | Costo del período ÷ hectáreas netas promedio |
| **Costo por caja en campo** | (Labores + insumos + depreciación + comunes de campo + corte y acarreo − subproductos) ÷ cajas buenas |
| **Costo por caja empacada** | En campo + empaque ÷ cajas |
| **Cajas por cable, estimadas** | Racimos del cable × (cajas del día ÷ racimos procesados del día) |
| **Real contra presupuesto** | Real − presupuesto, en Q y % |
| — por actividad | Real − (presupuesto por ha × ha reales), o por caja × cajas reales |
| **Vuelta de labores** | Días desde la última labor en el pante; no es de costo, pero es la de uso diario [P] |

**Reglas de lectura**
- La formación **no** entra al costo por caja. Entra después, como depreciación.
- El costo del período ÷ cajas **no es** el costo de Inventarios hasta liquidar la campaña: debe decir «provisional».
- El factor de cajas por racimo del día es lo que usa el pacto de Frutera del Motagua (art. 37), según el agrónomo.
- **Si la finca solo conoce el total de la empacadora**, las cajas por cable se repartirían por superficie. Entonces el costo por caja de cada cable es solo el costo por hectárea con otro nombre: supone que todos rinden igual. Se admite, porque el dueño lo pidió, con la marca **«Estimado: supone el mismo rendimiento en toda la finca»**. No debe usarse para decidir qué cable renovar.
- El **presupuesto** hoy es por ciclo, rubro y mes, sin parcela [C]. Basta con repartirlo por superficie; pedirlo por pante sería trabajo inútil.
- **Privacidad:** un pante con un solo trabajador deja ver su salario. Los montos por pante exigen `cultivos.costos.ver`. Que lo revise `seguridad`.

---

## 7. Orden sugerido

| Antes de la demo | Después |
|---|---|
| Superficie útil solo con hojas | Baja parcial y plantación nueva de un pante |
| Exigir producción esperada y presupuesto en `productivo` | Traslado de fruta colgada entre campañas |
| Renglones de ubicación y labor en varios pantes | Racimos por cable y factor diario |
| Cables como agrupación, con cruce opcional | Bases por cajas y racimos |
| Costo por centro y por hectárea | Presupuesto por actividad |
| Banano en la semilla, como `plantacion` | Bases congeladas por mes, si no alcanza el tiempo |

---

## 8. Preguntas para `representante-del-usuario`

1. **¿Los cables se guardan como agrupación aparte y no como parcelas?** Recomiendo sí.
2. **Si no se conoce el cruce de cable con pante, ¿se muestra «sin ubicar» o se reparte por superficie?** Recomiendo «sin ubicar».
3. **¿El umbral para avisar «demasiado costo repartido» queda en 40 %, configurable?** Recomiendo sí.
4. **Escalar al dueño, cambia CU-P27:** ¿Plátano pasa a `plantacion` por omisión cuando dura más de 3 años? Recomiendo sí. La alternativa es bajar la vida sugerida a 36 meses.
5. **Fruta colgada en diciembre:** ¿se ofrecen las dos políticas, por empresa? Recomiendo sí.

**Para `agronomo-guatemala`:** ¿cuántos años dura de verdad un bananal y un platanal antes de renovarlo, y se renueva por pante o por sección? ¿Desde qué porcentaje de matas repuestas se considera pante resembrado?

## Límites
- No ejecuté nada; los efectos numéricos de §0 son deducidos.
- No encontré criterio de la SAT sobre plantaciones de banano ni sobre cuándo empieza su depreciación.
- Cualquier empresa real debe confirmar con su contador la vida útil, la política de fruta colgada y la edición de la NIIF que aplica.

**Archivos citados** (en `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/`):
- `cultivos/infraestructura/superficie-util-de-la-finca-en-mediador.ts`
- `cultivos/dominio/costo-provisional.ts`, `cultivos/dominio/plantacion.ts`, `cultivos/dominio/catalogos-iniciales.ts`
- `cultivos/infraestructura/persistencia/costos-del-ciclo.tablas.ts`, `rentabilidad-por-parcela.sql.ts` y `presupuesto.tablas.ts` (misma carpeta)
- `activos-fijos/dominio/depreciacion/division.ts`
