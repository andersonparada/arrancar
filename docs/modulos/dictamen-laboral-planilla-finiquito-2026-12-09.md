# Dictamen laboral sobre §23 de diseno-planilla.md (PL-FT)

_Agente `abogado-laboral`, 2026-12-09. Lo incorpora `diseno-planilla.md` §23.7. Es distinto del dictamen anterior del
mismo día (`dictamen-laboral-planilla-2026-12-09.md`), que revisó §22._

Archivo revisado: `docs/modulos/diseno-planilla.md` (§23, rama `planilla-diseno-23-finiquito`).

**Sobre las fuentes.** No pude leer el texto literal de los artículos en línea: los PDF del Código de Trabajo (ICNL, USAC, defensores.org.gt) y del Decreto 42-92 llegaron en binario, y no hay `pdftoppm` para leerlos. Sí confirmé con fuentes secundarias que coinciden dos cosas del Decreto 42-92: el Bono 14 se calcula sobre el **promedio** de los salarios ordinarios del año que termina en junio, y se paga en la primera quincena de julio. Lo demás sale de mi conocimiento del Decreto 1441 y de los Decretos 76-78, 42-92 y 78-89. Por eso cada punto lleva su certeza. Antes de programar PL-FT hay que cotejar con el Diario de Centro América o con leyes.congreso.gob.gt los artículos marcados «a cotejar».

Etiquetas: L = ley, P = práctica o criterio de la autoridad, O = mi opinión. Certeza: A alta, M media, B baja.

## 1. A qué tiene derecho cada trabajador al terminar (referencia para PL-FT)

| Causa o tipo | Aguinaldo prop. | Bono 14 prop. | Vacaciones prop. y pendientes | Indemnización / otros | Fuente | Certeza |
|---|---|---|---|---|---|---|
| Fin del plazo o de la temporada (plazo fijo u obra) | Sí | Sí | Sí | No, salvo que el contrato se tenga por indefinido (art. 26) | L: Decreto 76-78 art. 1; Decreto 42-92 art. 2; CT arts. 130 y 133; CT art. 26 | A |
| El patrono termina un plazo fijo antes del plazo, sin justa causa | Sí | Sí | Sí | Daños y perjuicios (art. 84). **El diseño no lo avisa** | L: CT art. 84 | A |
| Indefinido: despido injustificado o despido indirecto | Sí | Sí | Sí | Indemnización (fase 2) | L: CT arts. 78, 79, 80 y 82; Constitución art. 102 o) | A |
| Renuncia o despido justificado | Sí | Sí | Sí | No | L | A |
| Muerte del trabajador | Sí (a los beneficiarios) | Sí | Sí | Prestación post mortem: un mes de salario por año, salvo que el riesgo lo cubra totalmente el IGSS. **El diseño no lo avisa** | L: Constitución art. 102 p); CT art. 85 | A |
| Todas las causas | Salarios, séptimo y bonificación incentivo pendientes (en la ordinaria, opción a) y **certificado del art. 87** | | | | L: CT art. 87 | A |

## 2. Lo que está correcto

| # | Punto de §23 | Por qué | Certeza |
|---|---|---|---|
| 1 | Período del aguinaldo (1 dic – 30 nov) y del Bono 14 (1 jul – 30 jun), proporcional por días | Decreto 76-78 art. 1; Decreto 42-92 arts. 1 y 2 | A |
| 2 | Base del aguinaldo y del Bono 14: salario ordinario, sin bonificación incentivo ni horas extra | Decreto 78-89; Decretos 76-78 y 42-92 («ordinario») | A |
| 3 | Fórmula Σ base ÷ 12 para jornal y destajo (caso 1: Q1,330.00) | Equivale a promedio mensual × días ÷ 365, la fórmula de la práctica del MINTRAB | A (aritmética), M (práctica) |
| 4 | Salario de vacaciones: promedio de lo ordinario **y** lo extraordinario; últimos 3 meses en empresa agrícola o ganadera y 12 meses en las demás | CT art. 134 | A |
| 5 | 15 días por año de servicio, contados desde el aniversario; compensación en dinero solo al terminar | CT arts. 130 y 133 | A |
| 6 | Tipos de contrato y modalidades: `modalidad_del_plazo` fecha o hecho; obra determinada solo con precio global; nunca obra determinada para una temporada | CT art. 25 b) y c) | A |
| 7 | Aviso `posible_contrato_indefinido` (labor permanente, condición nueva en puesto permanente, trabajo después del fin) | CT art. 26: los contratos a plazo son la excepción; es indefinido si subsiste la causa que les dio origen | A |
| 8 | Constancia del contrato verbal (`constancia_verbal_entregada_en`) | CT art. 27: tarjeta o constancia con fecha de inicio y salario; los días o tareas de cada período de pago los cubre el recibo | A |
| 9 | Quitar `tipo_de_contrato` del puesto y proponerlo según `naturaleza_de_la_labor` | Coherente con el art. 26 | A (O) |
| 10 | Medio asueto el 24 y el 31 de diciembre; asueto que cae en el día de descanso; asueto entre semana en la base del séptimo; 10 de mayo solo para madres y sin traslado | CT arts. 126, 127 y 129 | A |
| 11 | CORE-30J: el 30 de junio pasa al lunes anterior (si cae martes o miércoles) o al siguiente (de jueves a domingo); 1 de mayo y 20 de octubre no se trasladan | Decreto 19-2018 | M-A |
| 12 | Recargo de hora extra `max(ley, configuración)`: la empresa puede pagar más, nunca menos | CT art. 121 | A |
| 13 | Escala del art. 67 con borde estricto y meses de calendario | CT art. 67; LOJ art. 45 | M-A (igual que el dictamen anterior) |
| 14 | Embargos: alimentos primero; aguinaldo, Bono 14 e indemnización fuera de la base salvo que la orden lo diga (o, la indemnización, con alimentos); `monto_total` detiene el embargo | CT arts. 96 y 97; mismo criterio que el dictamen anterior | M-A |
| 15 | Bloquear el finiquito mientras haya salarios sin cerrar (opción a de §23.4.1) | Evita pagar dos veces; la constancia muestra lo pendiente con su planilla | A (O) |
| 16 | Disparador que impide cambiar la terminación de una relación con finiquito vigente | Protege la prueba del patrono | A (O) |

## 3. Lo que hay que corregir

| # | Punto | Qué está mal | Regla correcta y propuesta | Fuente | Certeza |
|---|---|---|---|---|---|
| C1 | §23.4.3 «Ya pagado» y casos de prueba | Solo mira el período en curso. **Se olvida el aguinaldo y el Bono 14 del período anterior que aún no se pagaron.** Ejemplo: la secretaria del caso 2 sale el 15 de enero; el 50 % del aguinaldo de mar–nov 2025 vence en la segunda quincena de enero (≈ Q1,582.19). Lo mismo pasa con el Bono 14 si alguien sale entre el 1 y el 15 de julio | Calcular por **cada período no prescrito**: calculado − pagado (por `periodo_de_prestacion`), con su propio cómputo. En `computos_de_finiquito`, agregar `periodo_de_prestacion` y cambiar el único a `(recibo_id, prestacion, periodo_de_prestacion)`. El caso 2 debe decir si se pagó el 100 % en diciembre o no, y sumar la prueba «sale el 15 de enero con el segundo 50 % pendiente» | Decreto 76-78 art. 2 (50 % en diciembre y 50 % en enero) y art. 1; Decreto 42-92 art. 3 | A |
| C2 | `planilla.finiquito.base_de_aguinaldo_y_bono14 = salario_vigente_para_sueldo_fijo` | La ley manda el **promedio** de los salarios ordinarios del período (Bono 14, confirmado; aguinaldo, a cotejar). Si el sueldo bajó durante el período (cambio de puesto o de jornada), el salario vigente paga menos de lo debido | Con sueldo fijo, usar `max(salario vigente, promedio)`. Así nunca se paga menos que la ley y se conserva lo que pide el contador. `promedio_para_todos` es legal tal cual | Decreto 42-92 art. 2; Decreto 76-78 (artículo a cotejar); regla (3) del propio §23 | A (Bono 14), M (aguinaldo) |
| C3 | Divisor 360 y «días de mes comercial» (caso 2, variante: Q525.00 contra Q529.32) | Contar días comerciales (45 en vez de 46) paga menos que la cuenta por días calendario | Si se conserva el 360, se cuentan días **calendario** ÷ 360 (siempre da igual o más). O, más simple: se paga `max(cálculo con 365, cálculo con 360)` | O, sobre el art. 1 de ambos decretos (proporción al tiempo laborado) y el art. 106 de la Constitución (in dubio pro operario) | M |
| C4 | Variante «promedio en meses de 30» del caso 1 (Q1,311.78) | Paga el 1.4 % menos que la cuenta correcta (Q1,330.00) | No programarla como opción | O | M |
| C5 | `vacaciones_con_minimo_de_dias` (P-31) | Con `true`, el jornalero del caso 1 recibe Q0. A mi juicio, el mínimo de 150 días del art. 131 rige el **derecho a gozar** vacaciones en un año de jornada irregular, no la **compensación proporcional al terminar**: la práctica del MINTRAB y su calculadora pagan proporcionales por cualquier tiempo. Dejarlo configurable va contra la regla (3) del propio §23 | **Quitar la configuración**: siempre proporcionales. Si el dueño insiste, que solo la habilite Soporte (instalación), con aviso y en la contingencia | CT arts. 131 y 133 (texto reformado por el Decreto 64-92, a cotejar); P: MINTRAB | M |
| C6 | Art. 134: «empresa agrícola o ganadera» decidida por la actividad de la **última condición** | La ley habla de la **empresa** donde se presta el servicio, no del puesto. Una secretaria de una finca entra en la regla de 3 meses | Configuración de empresa `planilla.vacaciones.empresa_agricola_art_134` (sí, no, o según la condición), con predeterminado sacado de la actividad de la empresa | CT art. 134 | M |
| C7 | `fecha_de_envio_a_dgt`: aviso «a los 15 días del **inicio**» | El plazo corre desde la **celebración** (la firma) y vuelve a correr con cada **modificación o novación** | Agregar `fecha_de_celebracion` (o tomar la fecha de firma). Avisar a los 15 días calendario (es lo prudente; no está claro si son hábiles). También avisar cuando una condición nueva cambie salario, puesto o jornada de un contrato escrito: es una modificación y hay que enviarla otra vez | CT art. 28 | A (regla), M (días hábiles o calendario) |
| C8 | Contrato verbal | Falta avisar cuando el contrato verbal **no está permitido** | Aviso `contrato_verbal_no_permitido` si el puesto no es agrícola, ganadero ni doméstico y la relación pasa de 60 días (o la obra pasa del monto del art. 27). Es multa en una inspección | CT art. 27 a)–d); CT art. 272 (faltas) | A |
| C9 | `indemnizacion_fuera_del_sistema` solo con despido injustificado e indefinido | Faltan casos: despido indirecto; plazo fijo terminado antes de tiempo por el patrono (art. 84); relación con `posible_contrato_indefinido` terminada por «fin de plazo» (el riesgo más grande de las fincas: demanda por despido injustificado); muerte del trabajador (post mortem) | Ampliar el aviso a esas causas y agregar `prestacion_post_mortem_fuera_del_sistema` | CT arts. 26, 79, 84 y 85; Constitución art. 102 o) y p) | A |
| C10 | `TerminarRelacionesEnLote` con causa por omisión `fin_de_plazo_u_obra` | Si entra una relación **indefinida**, se registra un «fin de plazo» que en realidad es un despido | Error `causa_no_corresponde_al_contrato` para indefinidos con esa causa (se quitan del lote o se les pone otra causa). Aviso cuando se termina antes de `fecha_de_fin_estimada` con modalidad `fecha` (art. 84) | CT arts. 25, 26 y 84 | A |
| C11 | Terminar a trabajadoras embarazadas o en lactancia, o a quien tiene inamovilidad | Ni el lote ni `TerminarRelacion` lo revisan. Terminar sin autorización judicial a una trabajadora embarazada o en lactancia da reinstalación, sobre todo si la labor es permanente | Al terminar, una casilla obligatoria de confirmación en el lote, o un dato de embarazo o lactancia si se registra, con el aviso `terminacion_con_posible_inamovilidad`. Lo mismo con un emplazamiento colectivo vigente | CT art. 151 c) y art. 380 | A (ley), O (forma) |
| C12 | Constancia de liquidación «no se guarda» | La constancia firmada es la prueba del patrono ante la inspección o en un juicio. Además falta el **certificado del art. 87**, que la ley exige al terminar por cualquier causa | (a) Guardar la evidencia firmada (archivo adjunto al recibo, o el registro de firma o huella de PL-9) y que el PDF se pueda volver a imprimir igual. (b) Agregar el reporte «Certificado de trabajo (art. 87)»: fecha de entrada y de salida, clase de trabajo, salario ordinario del último período; y solo si el trabajador lo pide, eficiencia, comportamiento y causa. (c) La constancia **no** lleva cláusulas de renuncia ni «nada se me adeuda»: son nulas de pleno derecho y no protegen | CT arts. 12 y 87; Constitución art. 106 | A |
| C13 | Plazo de pago | No hay aviso si el finiquito no se paga. La ley no fija un día exacto, pero lo debido vence al terminar; la demora termina en reclamo ante la Inspección y multa | Aviso `finiquito_sin_pagar` desde el día después del fin, según la configuración `planilla.finiquito.dias_para_pagar` (empresa, predeterminado 0), y en la contingencia | P: MINTRAB; CT art. 272 | M |
| C14 | «Lo excluido sale en la constancia como "no incluido"» | El trabajador puede leerlo como «no se pagó». Y ninguna configuración quita el derecho | Texto: «se liquida fuera de este documento». En la contingencia, listar a quienes tienen alguna prestación excluida | O | A |
| C15 | P-32: anticipos en el finiquito | El art. 99 distingue dos casos. Un **anticipo de salario** se puede liquidar completo al terminar. **Otras deudas** (préstamos, caseta, terceros) solo se descuentan en la proporción embargable | `anticipo`: hasta el neto, pero sin tocar aguinaldo, Bono 14 ni indemnización salvo autorización escrita del trabajador en ese momento. `prestamo_de_tercero` y `otro_voluntario`: solo hasta el límite del art. 96. `cuota_sindical`: no en el finiquito | CT arts. 96, 99 y 100; inembargabilidad del aguinaldo y del Bono 14 (artículos a cotejar) | M-A |
| C16 | Embargo vigente al terminar la relación | Falta avisar al juzgado | Aviso `embargo_activo_en_terminacion` («informe al juzgado la terminación y retenga solo lo que la orden alcanza») | P: los juzgados de familia lo exigen | M |

## 4. Por confirmar

| # | Punto | Cómo lo dejaría mientras tanto | Certeza |
|---|---|---|---|
| R1 | IGSS, IRTRA e INTECAP sobre **vacaciones compensadas** (§23.4.3 dice que no cotizan) | La práctica dominante dice que no cotizan. Hay que cotejarlo con el reglamento de recaudación del IGSS (Acuerdo 1118 de la Junta Directiva) junto con el contador. Dejarlo en la afectación del concepto (editable), no fijo en el motor | B-M |
| R2 | P-30: vacaciones compensadas como base embargable | Opción **a** (base embargable): es la remuneración del descanso (art. 134 «salario»). Editable | M |
| R3 | Vacaciones pendientes de años anteriores | Se reclaman hasta por los últimos 5 años (art. 136, a cotejar). Sin tope en el sistema (pagar de más es legal); avisar si son más de 5 períodos | M |
| R4 | Vacaciones proporcionales como 15 días × salario diario × días ÷ 365 | Es la práctica del MINTRAB; la discusión de días hábiles contra calendario no cambia el resultado en la práctica | M |
| R5 | Número de los artículos de inembargabilidad del aguinaldo y del Bono 14, y del cómputo de 1/12 para la indemnización (fase 2) | Cotejar con el DCA | M |
| R6 | Trabajo en descanso o asueto (art. 128): día ya pagado más horas extraordinarias | Coherente con el dictamen anterior; sin cambios | M-A |
| R7 | Bonificación incentivo en la indemnización (fase 2) | Decreto 78-89 reformado por el Decreto 37-2001: entra en el cálculo de la indemnización. Anotarlo para la fase 2 | M |
| R8 | IGSS: la fecha de baja en la planilla electrónica del mes del fin | Que PL-10 tome `fecha_de_fin` del finiquito y de la ordinaria | A (obligación), M (formato) |
| R9 | Asuetos de empresa que se repiten cada año | Pueden volverse condición adquirida (art. 20). Aviso al inactivar uno anual con más de un año de uso | M |
| R10 | `es_madre` | Incluye madres adoptivas; es un dato que marca el usuario. Bien con el check de sexo | M |

## 5. Preguntas con mi recomendación

| # | Para | Pregunta | Recomendación |
|---|---|---|---|
| P-29 | Dueño | ¿Se conserva `excluyentes` en `planilla.embargos.combinacion`? | **Quitarla** (b). Retener menos de lo ordenado hace responder al patrono ante el juzgado |
| P-30 | Dueño | ¿Las vacaciones compensadas son base embargable? | **a** (base embargable), editable |
| P-31 | Dueño | ¿Se conserva la regla de los 150 días (art. 131) para pagar vacaciones al terminar? | **Siempre proporcionales y sin configuración** (C5) |
| P-32 | Dueño | ¿Cuánto se puede descontar del finiquito? | Según C15: el anticipo hasta el neto (sin aguinaldo, Bono 14 ni indemnización sin autorización escrita); las demás deudas, solo hasta el límite embargable |
| P-35 | Dueño | ¿Salarios pendientes en la ordinaria o en el finiquito? | **a** (en la ordinaria), con el aviso de C13 para que el bloqueo no retrase el pago |
| P-36 | Dueño | Recibo que cruza el inicio del período: ¿prorrateo o por su fecha de fin? | **a** (prorrateo por días calendario) |
| P-37 (nueva) | Dueño | ¿Base del aguinaldo y del Bono 14 con sueldo fijo? | `max(salario vigente, promedio)` (C2) |
| P-38 (nueva) | Dueño | ¿Divisor 360? | Quitarlo, o contar días calendario ÷ 360 sin bajar del resultado con 365 (C3) |
| P-39 (nueva) | Dueño | ¿Certificado del art. 87 y archivo de la constancia firmada? | Sí, las dos cosas en PL-FT y PL-FTc (C12) |
| P-40 (nueva) | Dueño | ¿Confirmación de inamovilidad al terminar? | Casilla obligatoria en el lote y en la terminación individual (C11) |

_Nota de §23.7: el contador y el abogado numeraron por separado sus preguntas nuevas (P-37 a P-40). En el diseño, las del
contador conservan P-37 a P-40 y las del abogado pasan a P-41 (base del sueldo fijo), P-42 (divisor 360), P-43
(certificado y constancia) y P-44 (inamovilidad)._

## 6. Cambios de datos para `arquitecto-de-datos`

1. **`computos_de_finiquito`**: agregar `periodo_de_prestacion date null` (obligatorio con aguinaldo y Bono 14) y cambiar el único a `(recibo_id, prestacion, coalesce(periodo_de_prestacion, '0001-01-01'))` (C1).
2. **`relaciones_laborales`**: agregar `fecha_de_celebracion date null`. El aviso de envío a la DGT se calcula desde esa fecha, y desde cada modificación o novación (C7).
3. **Avisos nuevos** (sin tablas): `contrato_verbal_no_permitido` (C8), `prestacion_post_mortem_fuera_del_sistema` (C9), `terminacion_con_posible_inamovilidad` (C11), `finiquito_sin_pagar` (C13), `embargo_activo_en_terminacion` (C16). Error nuevo: `causa_no_corresponde_al_contrato` (C10). `indemnizacion_fuera_del_sistema` se amplía a las causas de C9.
4. **Configuración**: quitar `vacaciones_con_minimo_de_dias` (C5); `divisor_anual` según P-38 (C3); nueva `planilla.vacaciones.empresa_agricola_art_134` (C6); nueva `planilla.finiquito.dias_para_pagar` (empresa, predeterminado 0) (C13).
5. **Constancia firmada**: archivo adjunto al recibo de finiquito o enlace a la evidencia de PL-9 (C12).
6. **Reporte nuevo**: «Certificado de trabajo (art. 87)» (C12).

## 7. Veredicto

**Correcto con ajustes.** La estructura está bien: finiquito como planilla, salarios en la ordinaria, períodos, art. 134, contratos según los arts. 25 a 27, asuetos y embargos. Antes de programar PL-FT hay que corregir:

- **C1**: hoy se dejaría sin pagar el segundo 50 % del aguinaldo de quien sale en enero, y el Bono 14 de quien sale a inicios de julio. Es una exposición segura.
- **C2, C3 y C5**: son opciones que pueden pagar menos de lo que manda la ley.
- **C9 a C12**: son las demandas típicas de una finca (contrato a plazo en labor permanente, despido de una trabajadora embarazada, falta del certificado del art. 87 y de la prueba del pago).

Los cambios de PL-CR sobre embargos, contratos, asuetos y trabajo en asueto están **correctos**, salvo C7 y C8.

## Fuentes
- [Decreto 42-92, Bono 14 (Justia Guatemala)](https://guatemala.justia.com/nacionales/leyes/decreto-no-42-1992-jul-2-1992/gdoc): pago en la primera quincena de julio. [Copia del Ministerio de Cultura y Deportes](https://mcd.gob.gt/wp-content/uploads/2013/07/bono-14-decreto-42-92.pdf): base sobre el promedio del año que termina en junio.
- [Decreto 76-78, aguinaldo (NATLEX, OIT)](https://natlex.ilo.org/dyn/natlex2/r/natlex/fe/details?p3_isn=20661)
- Código de Trabajo, Decreto 1441: [copia ICNL](https://www.icnl.org/wp-content/uploads/codtrabajo.pdf), [copia USAC](https://auditoria.usac.edu.gt/wp-content/uploads/2014/10/codigodetrabajo.pdf) (arts. 12, 20, 25 a 28, 67, 78 a 87, 96 a 100, 121, 126 a 136, 151, 272 y 380; texto que hay que cotejar con el DCA)
- [Prensa Libre, vacaciones no compensables salvo al cesar](https://www.prensalibre.com/economia/vacacionessi-o-si-sin-excusa/) y [Jibble, compensación de los últimos cinco años](https://www.jibble.io/es/legislacion-laboral/guatemala/vacaciones) (fuentes secundarias)
- Constitución Política, arts. 102 o) y p) y 106; LOJ art. 45; Decreto 19-2018; Decreto 78-89 reformado por el Decreto 37-2001 (sin enlace consultado: cotejar en leyes.congreso.gob.gt)
