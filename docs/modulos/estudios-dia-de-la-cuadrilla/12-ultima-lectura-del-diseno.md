# Última lectura: «El día de la cuadrilla» y centros de costo (2026-12-23)

## Veredicto: FALTA POCO
Faltan cuatro correcciones obligatorias (A) y varias de texto (B). Ninguna cambia la arquitectura.

- **Ya se puede programar:** CC-1. También CC-3, cuando el agrónomo revise las listas de tabaco, milpa y papaya. PL-DIA-1 y luego PL-DIA-3 solo esperan que se una PL-CU.
- **Esperan una corrección:** PL-DIA-2a (A1), PL-DIA-5a y 5b (A4), PL-DIA-8a (A2 y B2) y PL-DIA-8b (A3 y B1).
- **Hallazgos altos y medios:** todos tienen respuesta en los documentos. Tres quedan mal cerrados: el tiempo perdido por la empresa (A1), el estimado escrito igual en ambos (A3) y «De Planilla» solo para la demo (A2). El complemento para quien va solo por jornal queda en `destajo_y_horas` hasta que responda el dueño; no frena.
- **Dependencias:** no hay ciclos entre módulos ni entre pasos. Cultivos → Planilla es posible: Planilla solo usa `terceros` y `bancos`, y Parcelas (con CU-5de) usa `inventarios`.

`D` = `/home/aparada/proyectos/arrancar/.claude/worktrees/diseno-dia/docs/modulos/diseno-dia-de-la-cuadrilla.md`
`C` = `/home/aparada/proyectos/arrancar/.claude/worktrees/diseno-dia/docs/modulos/diseno-centros-de-costo.md`

## A. Obligatorio, con el cambio exacto

**A1. La fórmula del tiempo perdido da negativo y paga de menos (D §4.4). Antes de PL-DIA-2a.**
Caso: 2027, jornal de Q130, medio día cortado por la empresa, Q50 a destajo. Para el jornal da 3.64 − 15.00 = **−Q11.36**. Con `piso_del_jornal` apagado y el complemento encendido paga Q115.00; se deben Q128.18.
- Reemplazar «la parte del tiempo perdido es `falta − máx(0, base × trabajada − ganado)`» por:
```
perdidoMínimo = mín(faltaAlMínimo, mínimo × (cuenta − trabajada))
perdidoJornal = mín(faltaAlJornal, máx(0, jornal × (cuenta − trabajada) − perdidoMínimo))
```
- Los casos 11 y 26 no cambian (Q63.18 y Q13.18).
- Agregar a §17 el caso 35: «Jornal de Q130, medio día por lluvia, Q50 a destajo. Con todo encendido, Q130.00 (tiempo perdido Q63.18 + Q1.82); con el piso apagado, Q128.18; con los dos apagados, Q115.00».

**A2. La demo no puede encender «De Planilla» como dice el diseño (D §10.3; C §11, §12 y CC-3). Antes de PL-DIA-8a.**
CU-JOR ya está en `integracion-b` y dejó `cultivos.jornales.origen` con `niveles: []`. Un «planilla» guardado en la base **se ignora**; hay una prueba que lo fija (`cultivos/configuracion.prueba.ts`). Escribirlo «con la conexión del dueño de la base» no hace nada.
- D §10.3, primer punto: «PL-DIA-8a cambia `cultivos.jornales.origen` a `niveles: ['instalacion']` y crea `cultivos.jornales.origen_desde` con el mismo nivel. Ninguna empresa lo ve ni lo puede fijar; solo lo pone la instalación de la demo. Rige solo con Planilla activa. PL-11c lo pasa a `empresa`». Ajustar la prueba de CU-JOR.
- **Falta el rechazo del servidor:** hoy solo la pantalla deja de ofrecer siembras. Agregar en §10.1 y §9.2 `siembra_se_anota_en_cultivos`: «Las labores de esta siembra se anotan en Cultivos. Déjela como trabajo general o avise a la oficina». Lo responde `cultivos.registrar_labores_del_dia` si el origen no es `planilla` o la fecha es anterior a `origen_desde`. Sin esto, una petición directa crea labores sin costo en una empresa real.
- C §11 y §17: quitar de CC-3 «ocultar `cultivos.jornales.origen`» y escribir «ya lo hizo CU-JOR». Lo mismo en D §2 (hecho 13), §10.3 y §15.2.

**A3. El complemento entra en el estimado en un documento y en el otro no. Antes de PL-DIA-8b.**
D §10.4 dice «Pago directo + complemento + séptimo». C lo excluye en §9 (punto 6), §13.1 y la leyenda. Manda D, dueño de la orden.
- C §9.6, `salarialCentavos`: «Pago directo pendiente + complementos (sin el tiempo que cortó la empresa) + séptimo (la suma ÷ el divisor de la empresa; sin él para quien tiene sueldo)».
- C §9.6, `bonificacionCentavos`: «Mensual ÷ 30 × parte del día × (1 + 1 ÷ divisor); con sueldo, sin el descanso».
- C §13.1, texto y leyenda: «No trae las horas extra por revisar ni el trabajo en asueto o descanso».

**A4. «Se pagó aparte» se puede marcar sin que exista el pago (D §6.3, §6.7 y §7.5). Antes de PL-DIA-5a, por la tabla.**
`novedad_id` es opcional. La oficina podría cerrar la revisión sin pagar, y ese renglón, que no tiene novedad, quedaría pendiente para siempre y no dejaría cerrar la siembra.
- §7.5: «Con `pagada_aparte`, `novedad_id` es obligatoria: una novedad de monto vigente, de la misma persona y sin usar en otra revisión». Ponerlo en `revisiones_del_dia_atencion_completa`, con único parcial por `novedad_id`.
- §8.3, `AtenderRevisionDelDia`: crea esa novedad en la misma transacción o recibe la que ya existe.
- §10.4: «Un renglón en asueto pagado aparte deja de estar pendiente cuando esa novedad está en una planilla aprobada».

## B. Correcciones menores

1. **Cantidad pendiente en el estimado (D §10.4; C §9.6 y §13.1).** Solo se cuenta lo que no tiene precio; cajas en blanco sumarían Q0 sin aviso.
   - Cambiar `renglonesSinPrecio` por `renglonesIncompletos` («sin precio o sin cantidad»), en los dos. Con alguno, no hay costo por caja.
   - En D §7.4: `importe_estimado` incluye la hora extra que §6.3 carga a esa tarjeta, y va nulo mientras la persona tenga `descanso_o_asueto`.
2. **Partes del día que se redondean (D §10.2).** `labores.jornales` y `trabajadores_de_labor.jornales` son `numeric(8,2)`: 5 de 8 horas (0.625) queda en 0.63. Agregar: «`jornales` guarda la parte redondeada; los reportes leen `coalesce(t.parte, t.jornales)` y redondean al final».
3. **PL-DIA-5a y 5b se unen juntas a `main` (D §19).** Con 5a sola, un asueto se pagaría como día común.
4. **Día por jornal que cortó la empresa (D §13, punto 2).** Agregar: «Si la `dias` paga más que la suma de partes de sus renglones, la diferencia es tiempo perdido y va al destino de la persona».
5. **`costos_de_recibo` (D §13).** Ya tiene `labor_id` y `jornales`. Decir que PL-11a quita `labor_id` (Planilla no puede apuntar a Cultivos) y usa `tarjeta_id`.
6. **Textos de C que contradicen a D:**

| Dónde en C | Debe decir |
|---|---|
| §2, «`lugares` nulo es pendiente» | «Solo en la pantalla y el borrador; al guardar se rechaza con `falta_el_lugar`» |
| §9.2, respuesta del bloque 1 | Sumar «y los tipos de labor enlazados» |
| §9.7, «Las tablas no cambian» | «La tarjeta suma `orden` compartido y `cada_uno_en_lo_suyo`» |
| §9.8, «La unidad se copia» y «Σ de las áreas» | «La forma guarda `m2_por_unidad`; cantidad = Σ de áreas en m² ÷ `m2_por_unidad`, a dos decimales» |
| §9.2, §15 y §17, «PL-DIA-8» | CC-7 depende de **PL-DIA-8a**; CC-10a, de **PL-DIA-8b** |
| §10.1, `cliente/eslint.config.js` | `eslint.config.js`, en la raíz |
| §13.2, conteo de personas | «solo renglones `vigente`» |

## C. Afirmaciones sobre el código
Comprobé leyendo unas 35, las que sostienen el diseño, y son ciertas en la base del diseño:
- **Planilla:** días, topes de horas, tarifas, promedio del mínimo, único de novedades, claves de envío, conceptos de ley y las tres consultas que repiten montos.
- **Cultivos y Parcelas:** privilegios y restricciones de labores, tope del costo provisional, «Jornales sin IGSS», superficie útil y bolsa de la finca.
- **Núcleo y Contabilidad:** migrador, correlativos y transitoria.
- **PL-CU, en su rama:** permisos, configuración, `encargado_obligatorio = true` y alta rápida.

| Rama | Estado |
|---|---|
| CU-5de, CU-9d, CU-JOR y R-6 | Ya en `integracion-b` |
| PL-CU, CU-CT-c y MOD-VIS-1 | Sin unir |
| PL-MIN27 | Programada en su rama; usa Planilla `0095`, que ya ocupó R-6: renumerar |

No corrí pruebas, `tsc` ni consultas a la base. De los estudios solo leí el 1; los demás, por lo que citan los diseños.

## D. Lista única de pasos
Los pasos de una misma ola van en paralelo sin compartir archivos, salvo lo anotado. Siempre se unen de uno en uno, porque chocan las migraciones y su índice, `modulo.ts` y `configuracion`.

### Demo, bloque 1 (finca, comercio y oficina)
| Ola | Pasos | Cuidado |
|---|---|---|
| 0. Unir | PL-CU (con `encargado_obligatorio` en `false` y los nombres de menú), PL-MIN27, CU-CT-c | CU-CT-c reescribe el cierre de siembra: va antes de 8a y 8b |
| 1 | **PL-DIA-1** · **CC-1** · **CC-3** | MOD-VIS-2 también toca menú y configuración de Cultivos: unir antes o después de CC-3, no a la vez |
| 2 | **PL-DIA-2a** · **PL-DIA-3** · **CC-2** | 1, 2a y 2b tocan el motor: nunca a la vez |
| 3 | **PL-DIA-2b** · **PL-DIA-4** · **PL-DIA-5a** · **PA-DIVa** | Unir 2b antes de 5b: las dos tocan aprobar la planilla |
| 4 | **PL-DIA-5b** (se une con 5a) · **PA-DIVb** | CU-5dec toca la misma ficha de contrato que PA-DIVb |
| 5 | **PL-DIA-6a** · **PL-DIA-6b** · **PL-DIA-7a** · **PL-DIA-11** (primera en recortarse) | 6a y 6b comparten rutas, controlador y repositorio del día: unir 6a primero |
| 6 | **PL-DIA-7b** · **PL-DIA-8a** | Cliente y servidor |
| 7 | **PL-DIA-8b** | Después de PA-DIVa: las dos tocan el cierre |
| 8 | **PL-DIA-9** | |
| 9 | **PL-DIA-10**: medir y revisar con el agrónomo | |

**Camino más largo:** PL-CU → 1 → 2a → 5a → 5b → 6a → 8a → 8b → 9 → 10.

### Demo, bloque 2 (bananera; puede ser segunda vuelta si el dueño acepta)
| Orden | Pasos | Cuidado |
|---|---|---|
| 1 | **CC-4** | Puede adelantarse desde la ola 1: solo Parcelas |
| 2 | **CC-5** · **CC-6** | CC-6 no a la vez que CC-3 ni PL-DIA-8a: misma tabla `tipos_de_labor` |
| 3 | **CC-7** y luego **CC-8**, unidas juntas | Después de PL-DIA-8b |
| 4 | **CC-8b** · **CC-10a** | |
| 5 | **CC-10b** · **PL-DIA-9b** | 9b, después de PL-DIA-10 |

### Obligatorio antes del primer cliente
| Para quién | Pasos |
|---|---|
| Todo cliente con Planilla | En serie, por el motor: PL-DIA-14 → PL-DIA-13 → PL-ASU → PL-DIA-20. PL-DIA-11, si se recortó. En paralelo: PL-DIA-12, 18 y 21. Uno tras otro, por la pantalla y los precios: PL-DIA-19 y 15 |
| Con jornaleros afiliados | PL-IGSS-MIN |
| Con Cultivos y Planilla | PL-JC. PL-11a → 11b → 11c (después de PL-DIA-11). CC-10c, tras la respuesta de `seguridad` |
| Con Cultivos | CC-1b, CC-18, y CU-TXT al final, porque toca todos los textos |
| Con cables o pantes | CC-4x · CC-14 · CC-9 → CC-11 (las dos tocan «Costo por centro») → CC-13; CC-12 antes del primer bananero |

### Después
PL-DIA-16, 17 y 22; CC-15 → CC-17; CC-16.

## E. Decisiones que no frenan el bloque 1
- **Dueño:** complemento para quien va solo por jornal; hoja real de un día y un caporal; si la primera demo espera a cables y pantes; plátano como plantación.
- **Abogado:** descanso que rota y recargo del destajo (PL-ASU); límite semanal (PL-DIA-13) y aviso de lluvia (PL-DIA-20).
- **Agrónomo:** listas de labores, antes de esa parte de CC-3.
- **`seguridad`:** grupos de menos de 3 personas (CC-10c).
