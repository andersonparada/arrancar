# Dictamen de campo: CU-CT-c, CU-5de y CU-9d

**Ningún hallazgo obliga a frenar la unión de los tres pasos.** Hay uno que sí da cifras malas (R-1, renta de tierra arrendada). Ya estaba antes de CU-5de y el paso no lo empeora, pero debe quedar resuelto antes del primer cliente que siembre tierra arrendada con renta en especie.

| Paso | Veredicto | Antes de unir | Después |
|---|---|---|---|
| CU-9d, saldos iniciales | Correcto con ajustes | Nada | S-1 a S-6 y textos |
| CU-5de, renta y cierre | Correcto con ajustes | Nada de campo | R-1 (antes de clientes con tierra arrendada), R-2 a R-5 y textos |
| CU-CT-c, salidas a Contabilidad | Correcto con ajustes menores | Nada de campo | C-1 a C-3 |

**Alcance**
- Solo leí: no corrí pruebas ni comandos y no cambié nada. Los efectos en cifras los deduzco del código y ninguno está ejecutado.
- **[Leído]** es lo que vi en el código o el diseño. **[Práctica]** es criterio de campo mío, sin fuente externa: no busqué en la web en esta revisión.
- CU-CT-c y CU-5de ya tenían dictamen de agrónomo (`docs/modulos/diseno-cultivos.md`: worktree -23, líneas 7244-7247; worktree -21, líneas 6782 y 6946). El único sin revisión de campo era CU-9d. En los otros dos revisé sobre todo el choque con lo que respondió hoy el dueño. De CU-CT-c leí el diseño y los textos, no el cálculo completo.

**Rutas.** `CU/` es `servidor/src/modulos/cultivos/` dentro de cada worktree:
- CU-9d: `/home/aparada/proyectos/arrancar/.claude/worktrees/wf_b1f4f159-003-84/`
- CU-5de: `/home/aparada/proyectos/arrancar/.claude/worktrees/wf_91a848cf-77d-21/`
- CU-CT-c: `/home/aparada/proyectos/arrancar/.claude/worktrees/wf_91a848cf-77d-23/`

---

## 1. CU-9d: saldos iniciales de siembras en marcha

**Bien:**
- Deja cargar o corregir el saldo con labores y compras ya anotadas. En la finca ese dato aparece semanas después de empezar. [Práctica]
- Avisa de las compras anteriores para no sumarlas dos veces.
- Pide restar lo que ya salió en cosechas y pérdidas.

| N.º | Hallazgo | Evidencia | Clasificación y corrección |
|---|---|---|---|
| S-1 | **Empezar a media cosecha.** El 1 de enero el café va a medio corte y la papaya se cosecha cada semana. El costo estimado divide entre «producción esperada − cosechado», y el sistema solo conoce lo cosechado dentro de él. Si anotan la producción de toda la temporada, el costo por quintal sale bajo hasta el cierre. | [Leído] `CU/dominio/costo-provisional.ts:25-32`. [Práctica] el caso. | Después, antes del primer cliente (CU-9c). Es anterior al paso y se ajusta al cerrar. Ayuda en Producción esperada: «Anote solo lo que falta por cosechar desde el 01/01/2027». |
| S-2 | **Sin presupuesto o sin producción esperada, la primera cosecha se lleva todo el saldo.** Con Q40,000 de saldo y 50 qq en el primer corte salen Q800 por quintal, y los siguientes casi en cero. | [Leído] mismo archivo, 34-37 y 43-47. | Después, junto con S-1. También se ajusta al cerrar. Aviso al cargar el saldo: «Anote cuánto falta por cosechar; si no, la primera cosecha se lleva todo este costo». |
| S-3 | **El saldo queda bloqueado con la primera cosecha.** En papaya, plátano, banano y hortaliza la fruta ya se vendió cuando aparece el dato, y anular esa cosecha no es viable. | [Leído] `CU/dominio/costo-salido-del-ciclo.ts:71`. [Práctica] | Después. No da cifra mala: rechaza y manda al contador. Avisar **al registrar la primera cosecha** de una siembra anterior al inicio y sin saldo. Ver pregunta 1. |
| S-4 | **Mover la fecha de inicio pide anular todo.** Con 30 personas por 26 días son unas 780 labores al mes. | [Leído] `CU/dominio/costos-antes-del-inicio.ts:92-98`. [Práctica] el volumen. | Después. El texto debe empujar primero a dejar la fecha (ver textos). |
| S-5 | **El aviso de «sin saldo inicial» saldrá en banano y plátano en producción**, que casi no llevan costo pendiente. | [Práctica] | Después. Agregar: «Si no llevaba nada gastado, siga». |
| S-6 | **El saldo entra sin parcela.** Por pante o cable siempre será un estimado por superficie. | [Leído] `CU/aplicacion/casos-uso/carga-inicial/filas-del-saldo-inicial.ts:137, 149` | Después, con las dos divisiones. Marcarlo como «estimado». |

**El texto que más confunde es «corte».** En café, banano y caña, «corte» es la cosecha. «Fecha de corte del costo» se leerá como la fecha en que se cosechó. El aviso de fecha distinta (`avisos-de-saldo-inicial.ts:41-47`) atrapa parte del error.

| Dónde | Dice | Propuesto |
|---|---|---|
| `CU/http/ciclos.columnas.ts:77` | Fecha de corte del costo | Fecha hasta la que se cuenta lo gastado |
| Mismo archivo, 83 | Costo acumulado al corte | Lo gastado hasta esa fecha (menos lo que ya salió en cosechas) |
| Mismo archivo, 78 | Rubro del costo acumulado | Rubro de lo gastado |
| `CU/aplicacion/casos-uso/carga-inicial/hallazgos-de-carga-inicial.ts:45-47, 54, 81-90` | Cultivo en proceso al corte / Plantaciones en formación al corte | Siembras en marcha al 31/12/2026 / Plantaciones que aún no producen al 31/12/2026 |
| `CU/dominio/costos-antes-del-inicio.ts:96, 111` | …a lo que llevaba en proceso al… | …a lo que llevaba gastado y todavía no había salido en cosechas al… |
| Mismo archivo, 94 | Elija esa fecha o una anterior. | Lo más sencillo es dejar el {fecha del primer registro} o una fecha anterior; así no tiene que anular nada. |

Si se cambian los títulos del Excel, hay que revisar que las plantillas ya descargadas sigan entrando.

---

## 2. CU-5de: renta de la tierra y ajuste al cerrar

**Bien:**
- Si se cosechó el producto pactado, calcula con ese. Si fue otro (rotación de maíz y tabaco), pide confirmarlo.
- No mezcla unidades.
- Toma lo cosechado de las cosechas y no del catálogo.
- Reconoce varios cortes en la misma temporada.

### R-1. Arrendar el terreno entero y sembrar por lotes: la renta desaparece del costo

- **Práctica:** lo normal es arrendar «el terreno de don Julio» completo y sembrarlo dividido en lotes o pantes.
- **Leído:** el contrato se busca por la parcela exacta, sin subir a la parcela que la contiene.
  - Búsqueda: `servidor/src/modulos/parcelas/infraestructura/persistencia/consultas-contratos.drizzle.ts:28-35`, usada por `contratos-de-renta-para-cultivos.ts:64-68`.
  - Cierre: `CU/aplicacion/casos-uso/cierres/contratos-del-cierre.ts:49-51`.
  - Cálculo: `CU/dominio/cosechas-por-contrato.ts:65, 86`.
  - Registro a mano: `CU/dominio/reglas-de-renta-en-especie.ts:54`.
- **Efecto deducido** con el contrato en la parcela grande y la siembra en sus divisiones:
  - El cierre no calcula la renta ni avisa.
  - El aviso de «el costo no incluye la renta» tampoco sale, porque usa los contratos de las parcelas del ciclo.
  - Anotarla a mano en esa siembra se rechaza con «el ciclo no ocupa ninguna de las parcelas del contrato».
  - La siembra queda con costo de menos y ganancia de más.
- `parcelas-del-contrato.ts:26-34` (Parcelas) no impide ni avisa un contrato sobre una parcela con divisiones.
- La revisión de contratos que se traslapan (`consultas-contratos.drizzle.ts:78-101`) tiene el mismo hueco.
- **Clasificación:** da cifra mala, así que cumple su criterio para entrar a la lista cerrada. No lo pondría como freno de CU-5de, porque el paso no lo crea y detenerlo no lo arregla. Propongo un paso propio, antes del primer cliente con renta en especie y antes de crear pantes y cables.
- **Corrección:** el contrato de una parcela cubre también sus divisiones. Si una división tiene contrato propio, manda el suyo.
- **Mientras tanto:** en el contrato se marcan los lotes uno por uno. La ayuda debe decirlo: «Si siembra por lotes o pantes, márquelos aquí uno por uno».

| N.º | Hallazgo | Evidencia | Clasificación y corrección |
|---|---|---|---|
| R-2 | **La parte del dueño se aparta en el campo.** Si solo se anota lo que entró a la bodega propia, el porcentaje sale sobre menos. | [Práctica] | Después, antes del primer cliente con renta en porcentaje. Ayuda en Registrar cosecha: «Anote toda la cosecha, también la parte del dueño de la tierra». |
| R-3 | **«Al partir» y «al tercio» suelen ser aparcería**, y el sistema la separa de la renta. | [Leído] `CU/dominio/reglas-de-renta-en-especie.ts:22-23`. [Práctica] el nombre. | Después. Ayuda en el contrato que explique la diferencia. |
| R-4 | **La pantalla pide «confirme que eso es lo que se entrega» y no trae con qué confirmar.** Solo deja bajar la renta a cero, y se perdería una renta que sí se debe. | [Leído] `CU/dominio/avisos-de-renta-al-cerrar.ts:85`; `cliente/src/modulos/cultivos/componentes/cierres/AjustesDeRentaDelCierre.vue:57-106` | Después. No pasa con la opción de fábrica (`a_la_cosecha`, `CU/configuracion-de-renta.ts:29`). **CU-5dec debe entrar antes de que alguien use el estimado mensual.** |
| R-5 | **Quintal de maíz en mazorca, húmedo o seco** no es la misma deuda. | [Práctica] | Después. Que el contrato lo diga en su descripción. |

Varios productos, calidades de tabaco y reparto por parcela ya están previstos en CU-5dp, CU-5dpc y CU-7h.

El diseño (worktree -21, líneas 7067-7070) deja pendiente la revisión de `arquitecto-de-datos` **antes de unir**. No es de campo; confirme que ya se hizo.

**Textos.** «Devengar», «revertir», «renta en especie» y «artículo» no son palabras del administrador de una finca. Van con CU-5dec.

| Dónde | Dice | Propuesto |
|---|---|---|
| `VentanaDeRentaEnEspecie.vue:43` | Devengar la renta en especie | Anotar la renta que se paga con cosecha |
| Mismo archivo, 112 | Devengar | Anotar renta |
| Mismo archivo, 37 | Se devenga una vez por cosecha… | Se anota una vez por cosecha, sin pasar de lo pactado por temporada. |
| Mismo archivo, 55 | …se devenga en el ciclo que la produjo, no en la bolsa común | …se anota en la siembra que la produjo, no en los gastos comunes |
| Mismo archivo, 72 y 80 | Artículo con el que se paga / Confirmo que el artículo cambió | Producto con el que se paga / Confirmo que ahora se paga con otro producto |
| `AjustesDeRentaDelCierre.vue:49` | Renta en especie por porcentaje | Renta que se paga con parte de la cosecha |
| Mismo archivo, 59 | Falta devengar 12.5 quintales | Falta anotar 12.5 quintales de renta |
| Mismo archivo, 67 | Déjela vacía para devengar todo lo que falta; escriba 0 para no devengar nada. | Déjela vacía para anotar todo lo que falta; escriba 0 si no se va a pagar. |
| Mismo archivo, 73 y 76 | Valor de mercado / Déjelo vacío para usar el del último devengo. | Precio de venta hoy / Déjelo vacío para usar el último precio anotado. |
| `avisos-de-renta-al-cerrar.ts:73, 84, 107` | revise si falta devengar | revise si falta anotar esta renta |
| Mismo archivo, 143 | tiene renta devengada de… anule esa renta y devénguela de… | ya tiene renta anotada de… quite esa renta y anótela de… |
| Mismo archivo, 149 | si debe pagarse, devénguela antes de cerrar | si debe pagarse, anótela antes de cerrar |

---

## 3. CU-CT-c: salidas de la siembra a Contabilidad

**Bien:** lo que supone ocurre en la finca [Práctica]:
- el flete o la rebaja que llega cuando el abono ya se aplicó;
- la semilla propia y la siembra que consume su propia cosecha;
- el silo o el maíz que pasa al ganado;
- reabrir una siembra sin ver la bodega central.

El aviso al reabrir se entiende: dice si el costo subió o bajó, cuánto y por qué (`CU/aplicacion/casos-uso/variacion/aviso-de-lo-devuelto.ts:36-41`).

| N.º | Hallazgo | Evidencia | Clasificación y corrección |
|---|---|---|---|
| C-1 | **A la mano de obra le pasará lo mismo que a los insumos.** El destajo, el séptimo o una planilla pueden llegar con la siembra ya cerrada. | [Leído] el aviso solo contempla insumos y divisiones. [Práctica] el caso. | Después: requisito de PL-CU y PL-DIA. |
| C-2 | **Banano y plátano cosechan todo el año.** El ajuste solo sale al cerrar; si nunca cierran, el costo queda provisional. | [Práctica], opinión | Después. Recomendar cierre por año o temporada. |
| C-3 | **Dos notas del reporte por parcela se contradicen.** La primera explica el «margen realizado de cada parcela»; la segunda dice «no es margen del período». | [Leído] `CU/aplicacion/reportes/reporte-de-rentabilidad.ts:50-51` | Después. No afecta la cifra. Propuesta abajo. |

**Textos:**
- **`reporte-de-rentabilidad.ts:51`**, comienzo: «El costo por unidad cosechada compara lo gastado en la parcela con lo que se cosechó en ella hasta la fecha; por eso no coincide con el margen, que solo cuenta lo vendido en el período». El resto conviene partirlo en notas cortas.
- **Mismo archivo, 102**: quitar «cuando llegue VCJ-14», que es un código interno. Propuesto: «Las notas de crédito sin devolución todavía no se restan».
- **`servidor/src/modulos/contabilidad/configuracion.ts:52`**: la lee el contador y puede quedar. Convendría un ejemplo: «por ejemplo, el maíz que se dio al ganado».

Según el diseño queda pendiente la medición de volumen, que le toca a usted.

---

## 4. Choque con lo que respondió hoy el dueño

| Respuesta | CU-9d | CU-5de | CU-CT-c |
|---|---|---|---|
| **Cables y pantes son divisiones aparte** | No choca; el saldo será estimado (S-6) | **R-1 se agrava**: la tierra se arrienda entera y se trabaja por divisiones | No choca: reparte por salida de bodega |
| **Pago por hora, día o destajo** | No choca hoy | No le afecta | No choca; ver C-1 |

Dos cuidados para los pasos que vienen:
1. **No crear cables y pantes como parcelas hermanas o hijas.** El control de área mira solo la parcela exacta (`CU/aplicacion/validador-de-area-sembrada.ts:83-97`, worktree -21). La misma tierra podría sembrarse dos veces, una por cable y otra por pante, sin aviso. Hoy ya puede pasar entre una parcela y sus divisiones.
2. **Costo de labores que llegue desde Planilla.** La revisión de «costos antes del inicio» cuenta las labores que ya tienen costo (migración `0062_cu9d_saldo_inicial_y_fecha_de_inicio.sql`, línea 70). Si en PL-DIA el costo llega después o por otro origen, hay que revisar esa condición.

## 5. Contra lo que dijo el contador

No encontré contradicción de fondo. Dos remedios correctos en papel no son viables en el campo: anular una cosecha ya vendida (S-3) y anular un mes de labores para mover la fecha (S-4).

## 6. Preguntas para el `representante-del-usuario`

1. **¿Se puede aumentar el saldo inicial cuando ya hubo cosechas?**
   a) No, como hoy. b) Sí, solo aumentarlo, con motivo, y que el cierre ajuste la diferencia, como una factura que llega tarde.
   **Recomiendo b**, si `contador-guatemala` lo valida.
2. **¿El contrato de una parcela cubre sus divisiones?**
   a) Sí, salvo que la división tenga contrato propio. b) No, pero avisar y obligar a marcar los lotes.
   **Recomiendo a**; b sirve de salida rápida.
3. **¿Se cambian «corte» y «devengar» en todas las pantallas de Cultivos, o solo en estas?**
   **Recomiendo en todas las que usa el administrador**, y dejar los términos contables en Contabilidad.
