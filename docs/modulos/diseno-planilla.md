# Diseño de Planilla — arquitecto de datos, 2026-12-02

_Agente `arquitecto-de-datos`. Nace del pedido del usuario del 2026-12-02: «que en la planilla puedan configurarse
sueldos, por ejemplo sueldo mensual, bonificación de ley, etc., y como dependen de la configuración allí dependen si
generan IGSS o no». La base legal es el dictamen del contador del mismo día (se cita como «dictamen §n», con su
certeza A/M/B). Lo que el arquitecto no comparte del dictamen o del pedido va marcado **[corrige]**._

_Revisado el mismo día por el contador (C1 a C16) y por `seguridad` (S1 a S18): las correcciones ya están dentro del texto
y su lista, con dónde quedó cada una, en §20. Las marcas **[C n]** y **[S n]** remiten a esa lista._

_Adenda del mismo día (§21): catálogo de **puestos** por empresa y **jornaleros** como ciudadanos de primera. Las secciones
que cambian llevan la marca **[§21]**; donde §21 y el texto anterior no coincidan, manda §21._

_Ajuste del 2026-12-08 (§22): dictamen del contador y respuestas P-18 a P-22. El modelo de datos se ajustó en todo el
documento; los cambios llevan la marca **[§22]** y su resumen está en §22.10. Donde §22 y el texto anterior no coincidan,
manda §22._

_Ajuste del 2026-12-09 (§23): cambios de datos por §22.12 y §22.13 (correcciones antes de unir, PL-5, PL-8, core) y
diseño de la liquidación de fin de relación o de temporada (PL-FT). Marca **[§23]**; donde §23 y el texto anterior no
coincidan, manda §23._

Planilla es un **módulo general** activable (no de rubro): sirve a un comercio con tres empleados en planilla del IGSS y a
una finca con cuarenta jornaleros pagados por semana, unos afiliados y otros no. No asume rubro, régimen de IVA ni de ISR.
Reemplaza la «planilla de campo» provisional de Cultivos cuando la empresa la activa (`diseno-cultivos.md` §3.9).

**Ya decidido y que no se vuelve a preguntar:**

| Tema | Decisión | Fuente |
|---|---|---|
| La persona | El trabajador es un tercero de la cuenta (NIT, dirección; DPI si lo tiene); su ficha laboral y su documento de identificación (DPI, CUI de menor, documento de extranjero o pasaporte) viven en Planilla [C3] | `PLAN.md` bitácora («el papel de trabajador sale de Terceros y pasa al futuro módulo de planilla») |
| Jornales de Cultivos | Con `cultivos.jornales.origen = planilla`, la labor solo guarda cantidades y el costo lo asigna Planilla por una orden; nunca los dos | `diseno-cultivos.md` §3.9 (C4) |
| Doble conteo | El pago (Bancos, efectivo) **solo cancela** el pasivo «sueldos por pagar»; nunca es gasto ni costo | `diseno-cultivos.md` §3.4; dictamen §5 |
| Pago en efectivo | Un retiro del banco (cheque o nota) reparte efectivo a varios beneficiarios con recibo firmado | Patrón aprobado en `diseno-cp4-pagos-en-efectivo.md` |
| Contabilidad | Registro de eventos del core + aviso dentro de la transacción; reglas por nombre de evento; roles de enlace | `diseno-contabilidad.md` §3.2 y §3.9 |
| Configuración | Solo niveles empresa e instalación, declarada en el `modulo.ts` | Encargo |
| Excel | Administración importa y exporta; Operación no; Reportes imprime y exporta | Encargo |

## 0. La propuesta en una página

- **Un módulo nuevo**, `planilla` (esquema `planilla`), con `dependeDe: ['terceros']` y `usaTablasDe: ['bancos',
  'cultivos', 'ganaderia']` (llaves hacia movimientos bancarios y labores, que pueden estar apagados). No importa código
  de otro módulo.
- **El centro es el catálogo de conceptos** por empresa. Cada concepto tiene un **tipo** (ingreso, descuento, aporte
  patronal, provisión), una **forma de cálculo** (monto fijo, por día, por hora, por unidad, porcentaje, fórmula acotada)
  y una **naturaleza legal** (salario ordinario, salario extraordinario, bonificación incentivo, prestación,
  reembolso…). **De la naturaleza salen las afectaciones** (si entra en la base del IGSS, del ISR, de la indemnización,
  del aguinaldo y bono 14, de las vacaciones). **[corrige el pedido]** No hay una casilla libre «genera IGSS»: la ley
  (Acuerdo JD 1421, art. 4) dice que es salario lo que se paga «sea cual fuere su denominación»; llamar «bono» a un pago no
  lo saca del IGSS (dictamen §0, D1). El usuario sí elige la naturaleza de sus conceptos propios, y cambiar una afectación a
  mano pide un permiso aparte, un motivo y queda en la auditoría permanente.
- **Los conceptos de ley vienen sembrados** (sueldo ordinario, jornal, destajo, séptimo día, horas extra, bonificación
  incentivo, comisiones, aguinaldo, bono 14, vacaciones, indemnización, IGSS laboral, ISR, IGSS patronal, IRTRA, INTECAP,
  embargos, anticipos, provisiones): no se cambian ni se eliminan; solo se renombran para el recibo.
- **Parámetros legales con vigencia** (tasas del IGSS, IRTRA, INTECAP, bonificación incentivo, salario mínimo por actividad
  y circunscripción, límites de embargo): tablas de la instalación que **solo crecen**, sembradas por migración y
  mantenidas por soporte. Nada de eso va escrito en el código (dictamen §1). La circunscripción sale del departamento de la
  localidad donde trabaja la persona.
- **Trabajador → relación laboral → condiciones**: la ficha (persona, afiliación al IGSS sí/no con número, datos del libro de
  salarios), cada relación de trabajo con su alta, baja y causa, y dentro de ella las **condiciones con vigencia** (grupo de
  pago, localidad, departamento, puesto, jornada, actividad, salario base y **conceptos asignados** con su valor).
- **[§21] Catálogo de puestos** por empresa: cada puesto trae por omisión actividad, tipo de pago (sueldo, jornal, destajo,
  mixto), periodicidad, salario o jornal, jornada y conceptos con su valor. La condición apunta al puesto y **copia** esos
  valores; después se ajustan para la persona sin tocar el puesto. Los **jornaleros** (jornal diario o destajo, planilla
  semanal o catorcenal, con o sin IGSS) son un caso normal del mismo modelo.
- **[§22] Bonificación incentivo, séptimo día y asuetos los pone el motor** a todo el que corresponde (no se asignan en el
  puesto ni en la condición). La **cuadrilla propia** se captura por número de personas, pero sus jornales se **reparten
  entre personas con nombre** y cada una cobra con su recibo; no hay pago en bloque al encargado.
- **Trabajador sin IGSS** = **excepción de riesgo**, no régimen (dictamen §0, D2): se permite con motivo, sale con
  advertencia en la ficha, en el recibo y en un reporte de contingencia, y **sus prestaciones se calculan igual** (D3).
- **Grupos de pago** (mensual, quincenal, catorcenal, semanal) y **planillas** por período con su ciclo **borrador →
  calculada → aprobada → pagada**, y **anulada**. **Quien interviene no aprueba** (novedades, ajustes, cálculo, cambios de
  cuenta bancaria o de salario de sus trabajadores), y la ficha de aprobación muestra los cambios desde la última planilla
  aprobada del grupo [S1]. Una planilla aprobada es inmutable: se corrige con una complementaria o se anula entera.
- **Novedades** del período (días, ausencias, horas extra, unidades de destajo, montos) capturadas a mano, en la grilla de
  la planilla o en el celular, y **traídas de Cultivos** (jornales de las labores por trabajador) por una orden.
- **Cálculo** en dominio puro con un orden fijo (§3.9): ingresos, bonificación proporcional, bases, IGSS laboral, ISR,
  aportes patronales, provisiones, descuentos con prelación y límites de inembargabilidad, avisos (salario mínimo) y
  **reparto del costo** por destino (administración, ventas, producción por localidad y labor).
- **Pago** por Bancos (transferencia en lote con una nota de débito, cheque por trabajador) o en **efectivo con un retiro**
  (cheque o nota a nombre del pagador, reparto por recibo, sobrante y faltante), siempre por órdenes del mediador.
- **Contabilidad** por eventos: el devengo (gasto o «mano de obra por asignar», contra sueldos, IGSS, ISR, embargos y
  provisiones por pagar) y el pago (cancela el pasivo). Lo que se paga de aguinaldo, bono 14, vacaciones o indemnización
  **carga su provisión**, no el gasto otra vez [C2]. **Cultivos** recibe el **costo real** de cada labor, agregado por
  planilla y labor [S7].
- **Fase 1 / fase 2** (dictamen D10): fase 1 opera la planilla ordinaria completa con IGSS, recibos, pago, partida y costo;
  fase 2 trae aguinaldo, bono 14, vacaciones y finiquito automáticos, ISR por proyección (método 2027 del Decreto 13-2026) y
  los archivos oficiales (IGSS, libro de salarios del MINTRAB).

## 1. Lo encontrado en el código y la base (verificado en la rama `integracion` el 2026-12-02)

1. **Módulos con código**: `core`, `empresas`, `terceros`, `bancos`, `libro-de-compras`, `libro-de-ventas`,
   `cuentas-por-pagar`, `caja-chica`, `cuentas-por-liquidar`, `activos-fijos`, `inventarios`, `multimoneda`,
   `contabilidad`, `parcelas`, `cuentas-por-cobrar`. **Cultivos y Ganadería solo tienen diseño** (sin código): los cambios
   que Planilla les pide van como **adenda a su diseño**, no como migración (§4).
2. **Terceros** (`terceros.terceros`): por **cuenta** (`politicaPorCuenta`), con `nombres`, `apellidos`, `nit` (único por
   cuenta salvo CF), `dpi` (único por cuenta), `departamento_codigo`/`municipio_codigo`, `direccion`. **No** guarda sexo,
   fecha de nacimiento ni nacionalidad: esos datos, que pide el libro de salarios, van en la ficha del trabajador.
   Los papeles (`clientes`, `proveedores`) son tablas del módulo con `unique (id, cuenta_id)`.
3. **Empresas**: `empresas.localidades` con `departamento_codigo` y `municipio_codigo` **opcionales** (check: los dos o
   ninguno), único `localidades_id_empresa_unico`, alcance `ALCANCE_DE_LOCALIDADES`. `empresas.departamentos` son **áreas
   internas** (no los de Guatemala), con localidad opcional y `departamentos_id_empresa_unico`. Los departamentos de
   Guatemala están en `core.departamentos (codigo char(2))`.
4. **Bancos** (`bancos.contratos.ts`): órdenes `emitir_cheque_de_origen`, `registrar_nota_de_origen`,
   `anular_movimiento_de_origen`, `fijar_desglose_de_conceptos`, `evaluar_aprobacion`; aviso `movimiento_por_cambiar`;
   `ClaveDeConceptoDeSistema` es una lista cerrada (hay que sumar las de Planilla). `OrigenDeMovimientoContrato = { modulo,
   documentoId }`.
5. **Pago en efectivo con retiro**: Cuentas por pagar ya lo resolvió (`diseno-cp4-pagos-en-efectivo.md`): retiro por cheque o
   nota «no negociable», custodio, reparto, sobrante depositado, faltante con motivo. Planilla copia la forma.
6. **Caja chica** (`caja-chica.contratos.ts`): solo recibe documentos del Libro de compras y vales de gasto; **no** tiene una
   orden para pagar algo de otro módulo. Pagar la planilla desde el fondo deformaría el fondo fijo (§3.12, P-4).
7. **Contabilidad**: roles de enlace en una lista cerrada (`dominio/roles-de-enlace.ts`), con llave opcional; ya existe
   `cuentas_por_cobrar_a_empleados`. Cultivos tiene diseñados `jornales_por_pagar` y `cargas_laborales_por_pagar`. **No hay
   centros de costo** en Contabilidad (fase 2 de su diseño): el destino del gasto de planilla se resuelve con roles por
   destino (§9.3).
8. **Columnas comunes** (`core/base-datos/columnas.ts`): `politicaPorEmpresa`, `politicasDeSoloAgregarEnLaInstalacion`
   (tablas de toda la instalación que solo crecen, como los tipos de cambio), `politicasDeSoloAgregarPorEmpresa`; alcance con
   `politicaPorAlcance` y `politicasDeTablaDeAccesos` (`core/base-datos/alcance.ts`). `btree_gist` ya se usa (Parcelas,
   Inventarios, Libro de ventas) para exclusiones sin traslape.
9. **Correlativos** (`core/compartido/aplicacion/correlativos.ts`) para los números de planilla y de recibo.
10. **Base de desarrollo (solo leída)**: no hay esquema `planilla` ni datos que convertir.

## 2. Alcance

| Fase 1 | Fase 2 (diseño ya preparado; tablas reservadas) | Fuera |
|---|---|---|
| Parámetros legales con vigencia y salario mínimo por actividad y circunscripción | Tramos y método de ISR por proyección; **el de 2027 no se programa hasta tener el texto oficial del Decreto 13-2026** | Planilla de regímenes especiales del IGSS (casa particular/PRECAPI) salvo que P-9 diga otra cosa |
| Catálogo de conceptos con semilla de ley, naturaleza y afectaciones; fórmula acotada | Aguinaldo y bono 14 automáticos (planilla especial con promedios) | Portal del trabajador (los trabajadores no son usuarios) |
| Trabajadores, relaciones laborales, condiciones con conceptos y vigencia | Vacaciones: derecho, goce y pago al terminar | Firma electrónica del recibo |
| Grupos de pago, planillas ordinarias y complementarias, novedades | Finiquito con su constancia | Reloj marcador o biometría |
| Cálculo: ingresos, bonificación, IGSS laboral, aportes patronales, provisiones, ISR **por monto** (lo da el contador) | Archivo para la planilla electrónica del IGSS y libro de salarios del MINTRAB en su formato | Préstamos con intereses (el art. 99 CT los prohíbe con el patrono) |
| Descuentos programados con prelación y límites (embargos, anticipos, préstamos de terceros) | Constancia anual de retención de ISR | Contratistas con factura: van en Libro de compras y Cuentas por pagar |
| Recibos (PDF), pago por Bancos y en efectivo con retiro | Ganadería: costo a lotes (con GA-2) | — |
| Declaración mensual de IGSS (resumen, presentada, pagada) | Adjuntar el recibo firmado escaneado (con revisión de `seguridad`) | — |
| Eventos para Contabilidad; costo real a Cultivos | Provisión de indemnización según NIIF (con `contabilidad.marcos`) | — |
| Reportes equivalentes: libro de salarios, resumen IGSS, contingencia sin IGSS, costo por destino, saldos de provisiones | — | — |

## 3. Modelo

### 3.1 Qué es cada cosa

| Cosa | Qué es | Tabla |
|---|---|---|
| Parámetro legal | Un número de la ley con su fecha de vigencia (tasa, monto, límite) | `parametros_legales` (instalación) |
| Salario mínimo | Monto diario y mensual por actividad y circunscripción, con vigencia | `salarios_minimos` (instalación) |
| Circunscripción | Qué departamento de Guatemala cae en cada circunscripción del acuerdo de salario mínimo | `circunscripciones` (instalación) |
| Escala de suspensión sin IGSS [§22] | Meses cubiertos y porcentaje del salario por antigüedad (CT art. 67) | `escala_de_suspension_sin_igss` (instalación) |
| Asueto laboral [§22] | Los asuetos del CT art. 127 los calcula el core (`core/calendario`); Planilla guarda solo lo que la ley agregue o quite después | `asuetos_laborales` (instalación) |
| Fiesta local [§22] | El día de la festividad de la localidad (CT art. 127), pagado como asueto | `fiestas_locales` (por localidad) |
| Datos patronales | Número patronal del IGSS, **estado de la inscripción** [§22], si paga INTECAP | `datos_patronales` (una fila por empresa) |
| Concepto | Una clase de pago o descuento: «Sueldo ordinario», «Bonificación incentivo», «Horas extra», «Embargo» | `conceptos`, `conceptos_base` |
| Trabajador | La persona (tercero) como trabajador de **una** empresa | `trabajadores` |
| Relación laboral | Cada vez que la persona entra y sale de la empresa (antigüedad, causa de la baja) | `relaciones_laborales` |
| Puesto [§21] | Plantilla por empresa de lo que se pacta con quien ocupa el puesto: actividad, tipo de pago, periodicidad, salario o jornal, jornada y conceptos por omisión | `puestos`, `conceptos_de_puesto` |
| Condición | Lo pactado desde una fecha: grupo, lugar, puesto, jornada, salario y conceptos | `condiciones`, `conceptos_de_condicion` |
| Grupo de pago | Trabajadores que se pagan juntos con la misma periodicidad («Oficina mensual», «Cuadrilla finca El Roble semanal») | `grupos_de_pago` (+ `accesos_a_grupos_de_pago` si P-7 = b) |
| Planilla | Un período de un grupo (o una especial: complementaria; en fase 2 aguinaldo, bono 14, finiquito) | `planillas` |
| Novedad | Un hecho del período que cambia el cálculo: ausencia, horas extra, unidades, días, monto | `novedades` |
| Descuento programado | Un descuento que dura varios períodos: embargo, anticipo, préstamo de tercero, cuota sindical | `descuentos_programados` |
| Recibo | Lo que se le calcula a un trabajador en una planilla (la boleta) | `recibos`, `lineas_de_recibo` |
| Reparto del costo | A dónde va el costo de cada recibo (administración, ventas, producción; localidad; labor de Cultivos) | `costos_de_recibo` |
| Pago | Cómo se pagó cada recibo (transferencia en lote, cheque, efectivo de un retiro) | `pagos`, `pagos_de_recibos`, `retiros_de_efectivo` |
| Declaración de IGSS | El resumen de un mes calendario para la planilla electrónica del IGSS y su pago | `declaraciones_de_igss` |
| Cuadrilla [§21, §22] | Grupo de corte o cosecha con encargado (propia) o de un contratista; su jornada se captura por número de personas | `cuadrillas`, `jornadas_de_cuadrilla` |
| Asistente de la jornada [§22] | Cada persona con nombre entre las que se reparten los jornales y tareas de una jornada de cuadrilla propia; de aquí salen sus novedades | `asistentes_de_jornada` |

### 3.2 Conceptos: tipo, naturaleza y afectaciones (dictamen §2, D1; corregida con C1, C5, C6, C7, C13 y C15)

**Tipo** (`tipo`): `ingreso` (devengo del trabajador), `descuento` (se resta del neto), `aporte_patronal` (costo de la
empresa que no toca el neto) y `provision` (costo devengado que se paga después: aguinaldo, bono 14, vacaciones,
indemnización).

**Naturaleza** (`naturaleza`, lista cerrada en el dominio y en un `check`), y las afectaciones que se derivan de ella:

| Naturaleza | Tipo | Seg. social (IGSS, IRTRA, INTECAP) | ISR | Indemnización | Aguinaldo y bono 14 | Vacaciones | Cuenta para el mínimo |
|---|---|---|---|---|---|---|---|
| `salario_ordinario` (sueldo, jornal, destajo, séptimo día, asuetos) | ingreso | sí | sí | sí | sí | sí | sí |
| `salario_extraordinario` (horas extra) | ingreso | sí | sí | sí | **no** | sí | no |
| `comision` | ingreso | sí | sí | sí | sí (habitual) | sí | no (postura conservadora; la ayuda explica que el vendedor a comisión pura se revisa con el promedio diario, como el destajista) [C13] |
| `especie_alimentos_campo` (productos alimenticios al trabajador del campo, a su voluntad y a precio no mayor que su costo; Constitución art. 102 d) [C1] | ingreso | sí | sí | sí | sí | sí | **sí, hasta el 30 %**, solo con actividad `agricola` en la condición y consentimiento del trabajador registrado |
| `ventaja_economica` (vivienda, ración u otra ventaja valorada; CT art. 90, último párrafo) [C1] | ingreso | sí | sí | sí | sí | sí | **no** (el 30 % del art. 90 sirve para valorarla en prestaciones e indemnización, no para pagar el mínimo) |
| `bonificacion_voluntaria` (cualquier otro bono pactado, también lo que pase de Q250 sin sistema de productividad documentado) | ingreso | **sí** | sí | sí | sí | sí | no |
| `bonificacion_incentivo` (los Q250 de ley) | ingreso | **no** | sí | no | no | **no** [§22 D22-3] | no (se suma aparte al mínimo) |
| `bonificacion_productividad_documentada` (Decreto 78-89 art. 2, por encima de Q250, con referencia obligatoria al sistema de productividad; certeza B, sale en la contingencia) [C5] | ingreso | **no** | sí | no | no | **no** [§22 D22-3] | no |
| `vacaciones_gozadas` (salario ordinario de los días de goce) | ingreso | sí | sí | **sí** [C6] | **sí** [C6] | — | no |
| `vacaciones_compensadas` (al terminar) | ingreso | no | sí | — | — | — | no |
| `aguinaldo`, `bono_14` | ingreso | no | exento hasta el 100 % (LAT art. 70, por confirmar con el texto oficial) [C15] | sí (1/12) | — | — | no |
| `indemnizacion` | ingreso | no | exenta hasta lo legal (LAT art. 70, ídem) [C15] | — | — | — | no |
| `complemento_de_subsidio` (patrono completa el subsidio del IGSS) | ingreso | no | sí | — | — | — | no |
| `reembolso` (viáticos liquidados con documentos) | ingreso | no | no | no | no | no | no |
| `igss_laboral`, `isr`, `embargo_alimentos`, `embargo_judicial`, `anticipo`, `prestamo_de_tercero`, `cuota_sindical`, `otro_descuento_voluntario`, `ajuste_de_neto` | descuento | — | `igss_laboral` resta en la base del ISR | — | — | — | — |
| `igss_patronal`, `irtra`, `intecap` | aporte_patronal | — | — | — | — | — | — |
| `provision_aguinaldo`, `provision_bono_14`, `provision_vacaciones`, `provision_indemnizacion` | provision | — | — | — | — | — | — |

- **[corrige el encargo]** El encargo pedía afectaciones separadas para IGSS, IRTRA e INTECAP. Las tres cuotas usan la
  **misma base** (dictamen §1, A): tres casillas permitirían estados que la ley no admite. Queda **una** afectación,
  `afecta_seguridad_social`; IRTRA e INTECAP se aplican o no según la empresa (`datos_patronales.aplica_intecap`) y según
  la afiliación del trabajador, no según el concepto.
- **[C1] Especie.** Se quitó `salario_en_especie`: eran dos reglas distintas. `especie_alimentos_campo` exige en la línea
  de la condición la fecha del **consentimiento** del trabajador (`conceptos_de_condicion.consentimiento_en`) y una
  condición con actividad `agricola`; si no, el dominio rechaza (`especie_no_admitida`). En la ayuda: el empleador da los
  productos a un precio no mayor que su costo. `ventaja_economica` cotiza y entra en todas las bases, pero no paga el mínimo.
- **[C5] Productividad.** `bonificacion_productividad_documentada` exige `conceptos.referencia_de_productividad`
  (10–300: el sistema de metas o el acuerdo que la respalda); si no hay sistema documentado, el monto sobre Q250 va como
  `bonificacion_voluntaria` (salario completo). Los conceptos con esta naturaleza salen en el reporte de contingencia.
- **[C7] Bonificación incentivo en vacaciones, séptimo día y horas extra (B).** El contador recuerda que el art. 2 del
  Decreto 78-89 (reformado) la excluye de indemnización y aguinaldo «salvo para el cómputo de séptimos días, vacaciones y
  horas extras», pero no pudo confirmar el texto. Hasta confirmarlo, la columna Vacaciones queda en «no» y `salario_hora`
  no la incluye; la corrección es cambiar una fila de `naturalezas.ts` (con su prueba) y la variable del motor. Está en §18.1.
  **[§22] Resuelto (D22-3):** no entra en vacaciones ni en horas extra (la columna queda en «no» y `salario_hora` sin
  ella); el séptimo día la paga por D22-2 (el día de séptimo es día pagado), sin sumarla otra vez al promedio.
- **[C2] Ingresos que pagan una provisión.** Las naturalezas `aguinaldo`, `bono_14`, `vacaciones_gozadas`,
  `vacaciones_compensadas` e `indemnizacion` llevan en `naturalezas.ts` la marca `cancela_provision` con su provisión; el
  evento de aprobación las manda separadas y Contabilidad las carga contra esa provisión (§9.3).
- La matriz vive en `dominio/naturalezas.ts` (es la ley interpretada; cambia por una decisión del contador, con prueba). Al
  crear un concepto, el caso de uso **copia** las afectaciones de la naturaleza a sus columnas: el cálculo lee columnas, y el
  recibo guarda una **foto** de las afectaciones de cada línea (cambiar un concepto no altera lo ya calculado).
- **Ajuste manual de afectaciones** (`AjustarAfectaciones`): solo en conceptos que no son de sistema, con el permiso
  `planilla.conceptos.ajustar-afectaciones`, **motivo** obligatorio (10–300), auditoría `corregir` con el antes y el después
  (recurso permanente) y el concepto queda marcado `afectaciones_ajustadas` (la lista y el reporte de conceptos lo muestran
  con un aviso). Quitar `afecta_seguridad_social` a una naturaleza que la ley afecta muestra el texto fijo: «Según el
  Reglamento del IGSS (Acuerdo 1421, art. 4), es salario todo pago al trabajador sea cual fuere su nombre. Excluirlo puede
  generar cuotas atrasadas con recargos».
- **Concepto de sistema** (`clave_de_sistema` no nula): sembrado, no se elimina, no cambia tipo, naturaleza, forma ni
  afectaciones; sí nombre, código, orden en el recibo y si se imprime. Se inactiva solo si no lo usa ninguna condición vigente
  (p. ej. INTECAP en una empresa exenta se maneja con `datos_patronales`, no inactivando el concepto).

### 3.3 Formas de cálculo y fórmula acotada

| `forma_de_calculo` | Monto | Datos |
|---|---|---|
| `monto_fijo` | El valor por período (proporcional a los días pagados si `proporcional = true`) | `valor` de la condición o del concepto |
| `monto_mensual` [C10] | Un monto **por mes calendario** que se reparte entre las planillas del mes con tope: cada planilla paga o retiene lo que corresponde a sus días y nunca más de lo que falta del mes, sumando las otras planillas calculadas o aprobadas, no anuladas, del mismo mes (como la bonificación incentivo; las pendientes de aprobar cuentan, si no la planilla de cierre retendría de más). Es la forma del ISR en fase 1 | ídem |
| `por_dia` | valor × días (pagados o de la novedad) | ídem |
| `por_hora` | valor × horas de la novedad × (1 + recargo); el recargo de las horas extra sale del parámetro `recargo_hora_extra_pct` (50 %) y de la jornada | ídem |
| `por_unidad` | valor × unidades de la novedad (destajo: quintal cortado, surco, tarea); `unidad` en texto | ídem |
| `porcentaje` | % × base; la base es una de `seguridad_social`, `isr`, `ordinario`, `devengado` o la suma de una lista de conceptos (`conceptos_base`) | `valor` (porcentaje) |
| `formula` | Expresión acotada (abajo) | `formula` |
| `sistema` | La calcula el motor (IGSS, IRTRA, INTECAP, bonificación incentivo, provisiones, séptimo día) con los parámetros legales | — |

**Fórmula acotada** (Interpreter sobre un árbol, **sin `eval` ni `Function`**):

- Se escribe en texto (`min(SUELDO * 0.10, 500)`), el dominio la **analiza** a un árbol (`formula jsonb`) y guarda las dos
  (`formula_texto` para mostrar). El servidor valida el árbol con Zod al recibirlo y al leerlo.
- Nodos permitidos: número; variable del motor; código de otro concepto; parámetro legal (`param.bonificacion_incentivo_mensual`);
  `+ - * /`; `min`, `max`, `redondear(x, 2)`, `si(condicion, entonces, sino)` con `> >= < <= =`. Nada más.
- Variables: `salario_base`, `salario_mensual`, `salario_diario`, `salario_hora`, `dias_del_periodo`, `dias_pagados`,
  `dias_laborados`, `dias_de_ausencia`, `horas_extra`, `unidades`, `base_seguridad_social`, `base_ordinaria`, `devengado`,
  `antiguedad_en_dias`, `afiliado_igss` (1/0).
- Límites: hasta 64 nodos, profundidad 8, texto hasta 300 caracteres; división entre cero da error de cálculo
  (`formula_division_por_cero`, con el trabajador y el concepto), nunca un monto inventado.
- Las referencias entre conceptos forman un grafo: al guardar se revisa **todo el catálogo** de la empresa y se rechaza un
  ciclo (`formula_con_ciclo`). El orden de cálculo sale de ese grafo (orden topológico), no de un número que el usuario
  ponga.
- Una fórmula **no** puede producir afectaciones: las da la naturaleza del concepto.
- **Controles [S8]** (CWE-95, CWE-1333, CWE-1321):
  1. Analizador escrito a mano (descenso recursivo, sin expresiones regulares con retroceso); corta por largo y por
     profundidad **mientras** analiza. El árbol leído de la base pasa por un esquema Zod recursivo con límite de
     profundidad.
  2. Aritmética en enteros escalados (centavos y porcentajes con cuatro decimales), nunca `float`. Un resultado negativo o
     mayor que `numeric(14,2)` da `formula_resultado_invalido`; no se recorta en silencio.
  3. Variables, `param.*` (solo la lista cerrada de §5.1) y códigos de concepto se resuelven en un `Map` o lista blanca,
     nunca por acceso con clave a un objeto (`__proto__`, `constructor`).
  4. `si()` evalúa solo la rama elegida.
  5. Tope de 300 conceptos por empresa y de 2,000 aristas en `conceptos_base` para la revisión de ciclos y el orden.
  6. `ProbarFormula` evalúa solo con los datos de ejemplo de la solicitud (nunca con un trabajador real) y tiene límite de
     solicitudes por usuario.
  7. `formula_texto` y los nombres se muestran por interpolación en Vue (sin `v-html`).
  8. Una fórmula que usa `afiliado_igss` queda marcada en la lista de conceptos (puede servir para pagar distinto a los no
     afiliados).

### 3.4 Parámetros legales con vigencia (dictamen §1)

- Cinco tablas de **toda la instalación** que **solo crecen**: `parametros_legales`, `salarios_minimos`,
  `circunscripciones` y, **[§22]**, `escala_de_suspension_sin_igss` y `asuetos_laborales`. Las siembra una migración con los valores de 2026 y su fuente; los cambios del
  año siguiente los agrega **soporte** (`planilla.parametros.gestionar`, `soloSuperacceso: true`) desde el panel de Soporte
  o una migración. Una cifra mal cargada no se borra: se agrega otra fila con la **misma vigencia y `version` mayor**; la
  lectura toma, para cada clave y fecha, la vigencia más reciente ≤ fecha y, dentro de ella, la versión mayor.
- El recibo guarda los valores usados (tasa, mínimo) en sus líneas: recalcular un período viejo con un parámetro corregido es
  una acción explícita (recalcular una planilla en borrador), nunca automática.
- Lo que depende de la empresa (si paga INTECAP, número patronal) va en `datos_patronales`, no en parámetros.
- **Por confirmar antes de sembrar** (dictamen, «pendiente de verificar»): ~~la cifra de maquila de la circunscripción 2~~
  (**[§22]** resuelta en §22.2: Q105.90 diarios y Q3,221.10 mensuales) y si existe la excepción de INTECAP para patronos
  agrícolas. Ninguna bloquea un paso: son filas de la semilla y una casilla
  por empresa. **[C14]** Mientras no se confirme, `aplica_intecap` nace en `true` y la pantalla **no** sugiere la exención por
  la actividad agrícola.
- **[S3] Solo soporte agrega.** `politicasDeSoloAgregarEnLaInstalacion()` deja insertar a cualquier transacción de
  `arrancar_app` (`withCheck true`), y como la lectura toma la versión mayor, una sola fila insertada desde la transacción de
  una cuenta cambiaría la tasa del IGSS o el mínimo de **todas** las cuentas (CWE-284, OWASP A01). Por eso estas tablas
  (las cinco, [§22]) **no** usan esa política: el `insert` exige `core.es_superacceso_de_la_transaccion()` (función `security definer`
  nueva del core, `search_path` fijo, sin `execute` para `public`, que lee `core.usuarios.es_superacceso` del
  `app.usuario_id`). Cada alta queda en `core.bitacora_superacceso` (`empresa_id` nulo, que la tabla ya admite; `accion`
  `planilla.parametro_agregado`; `detalle` con la tabla, la clave, la vigencia, la versión, el valor y el anterior). Como
  la tabla no tiene empresa, no va a `core.auditoria`. Prueba: un usuario de cuenta que inserta directo recibe `42501`.

### 3.5 Trabajador, relación laboral y la excepción «sin IGSS» (D2, D3)

- **Trabajador**: `tercero_id` (persona individual), una ficha por persona y empresa (`unique (empresa_id, tercero_id)`),
  código interno, sexo, fecha de nacimiento, nacionalidad, estado civil opcional, número de hijos opcional (lo pide el
  informe del empleador; M), **afiliación**: `afiliado_igss` y `numero_de_afiliacion`, o `motivo_sin_igss`. Datos para
  pagar: forma preferida y cuenta bancaria del trabajador (banco, tipo, número; dato sensible, §15).
- **[C3] Documento de identificación** (no siempre DPI): `tipo_de_documento` `dpi` | `cui_menor` | `dpi_extranjero` |
  `pasaporte`, con su número. El DPI se emite a los 18 años; el menor tiene **CUI** en su certificado del RENAP, que es el
  mismo número que llevará su DPI, y el extranjero domiciliado tiene DPI de extranjero (también con CUI). Por eso, con
  `dpi`, `cui_menor` o `dpi_extranjero`, el número es el `dpi` del tercero (Terceros ya lo valida como CUI y lo hace único
  por cuenta; el dominio exige que coincidan); con `pasaporte`, el número y el país emisor viven en la ficha. Error
  `documento_de_identidad_requerido` en lugar de `tercero_sin_dpi`.
  - **Extranjero** (nacionalidad distinta de `GT`): número y vencimiento del **permiso de trabajo** del MINTRAB; aviso
    `permiso_de_trabajo_por_vencer` (30 días) y `permiso_de_trabajo_vencido`, y el texto fijo «contratar a un extranjero
    sin permiso de trabajo es una infracción». Sin permiso se puede guardar (es la realidad), con el aviso en la ficha, en
    cada recibo y en la contingencia (P-13).
  - **Menor de 18**: tipo `cui_menor`; la condición vigente debe tener jornada reducida (CT arts. 148-150; M): el dominio
    avisa `menor_con_jornada_completa`, y el número de la autorización de trabajo, si la hay, se anota en la ficha. Menor
    de 14 se rechaza (`edad_minima`).
- **Sin IGSS**: si el trabajador no está afiliado, el motivo es **obligatorio** (10–300) **esté o no inscrita la empresa**
  [C4], la ficha y cada recibo llevan la marca, y el reporte «Contingencia laboral» lo lista con lo que se habría cotizado.
  La contingencia se **revela** siempre; si la empresa elige `planilla.contingencia.cuotas_omitidas = provisionar`
  (NIIF Pymes sección 21; P-2) [C16], el motor provisiona cada mes la cuota patronal, la laboral no retenida, IRTRA e
  INTECAP con el concepto de sistema `provision_cuotas_omitidas`, contra un gasto no deducible.
- **[C4] Empresa no inscrita.** Desde el AG 9-2023 todo patrono con un trabajador debe inscribirse. Si
  `datos_patronales.estado_de_inscripcion <> 'inscrita'` [§22] y hay al menos un trabajador activo, la contingencia alcanza a **todos**: aviso
  de empresa `empresa_no_inscrita_en_igss` en Datos patronales, en la ficha de cada planilla y en el reporte de
  contingencia. Texto fijo de la ficha (dictamen §0): «Desde el Acuerdo Gubernativo
  9-2023 todo patrono con un trabajador debe inscribirse en el IGSS y reportar a todos sus trabajadores. Sin afiliación, la
  SAT puede negar la deducción del salario en el ISR, el IGSS puede cobrar cuotas atrasadas con recargos y las prestaciones
  se deben igual». Las prestaciones y la bonificación incentivo **se calculan igual** (D3). Configurar la empresa o un
  trabajador sin IGSS **registra un incumplimiento**, no un régimen (D22-18): la pantalla lo dice así.
- **[§22] Sin retención indebida (D22-19).** `datos_patronales.estado_de_inscripcion` reemplaza `inscrita_en_igss`:
  `inscrita` (cotiza y retiene), `en_tramite` (con `fecha_de_tramite`: cotiza y retiene, con el aviso
  `inscripcion_en_tramite`) y `no_inscrita`: el motor **no** calcula ni retiene el IGSS laboral ni los aportes patronales
  de nadie, aunque el trabajador tenga número de afiliación de otro patrono (descontar una cuota que no llega al IGSS es
  retención indebida). El recibo guarda la foto `cotiza_igss` (§5.15); la contingencia y, si la empresa lo eligió, la
  provisión de cuotas omitidas (C16) cubren lo no cotizado. Los sueldos de recibos sin `cotiza_igss` salen en el reporte
  «Sueldos no deducibles por falta de planilla del IGSS» (D22-20, §13).
- Afiliación **en trámite** (el trabajador entra y el número llega días después): `afiliado_igss = true` sin número; el
  cálculo cotiza y la declaración del mes avisa `afiliacion_sin_numero`.
- **Relación laboral**: `fecha_de_inicio`, `fecha_de_fin`, `tipo_de_contrato` (indefinido, plazo fijo, obra determinada),
  `contrato_escrito` (con fecha de registro en el MINTRAB, opcional; el art. 27 CT permite el verbal en labores agrícolas y
  ganaderas), `causa_de_fin` (renuncia, despido justificado, despido injustificado, mutuo acuerdo, fin de plazo,
  fallecimiento, otra). Sin traslape por trabajador (exclusión). Reingresar es **otra relación**: la antigüedad para
  vacaciones e indemnización cuenta desde la relación vigente.
- **[§22] Temporada (D22-9, P-21).** El jornalero de temporada entra con contrato de **plazo u obra** y
  `fecha_de_fin_estimada` (obligatoria con `plazo_fijo` y `obra_determinada`); la relación abierta (`indefinido`) queda
  para los permanentes. El puesto propone el tipo de contrato (§21.3: `obra_determinada` con jornal, destajo o mixto;
  `indefinido` con sueldo). Avisos (no bloquean): `relacion_sin_actividad` cuando una relación vigente con tipo de pago
  jornal, destajo o mixto no tiene novedades en `planilla.relaciones.dias_sin_actividad` días (30), y
  `relacion_vencida` cuando pasa la `fecha_de_fin_estimada`; los dos proponen `TerminarRelacion` con la causa
  `fin_de_plazo_u_obra`. Los dos salen en la contingencia (una relación abierta entre cosechas acumula antigüedad, CT art.
  26).
- Terminar la relación (`TerminarRelacion`) cierra la condición vigente y deja al trabajador fuera de las planillas
  siguientes; el finiquito es fase 2 (mientras, el reporte de saldos de provisiones da los montos de referencia).

### 3.6 Condiciones y conceptos asignados (vigencia)

- Una **condición** rige desde una fecha hasta la siguiente (`vigente_hasta` se pone sola al crear la siguiente; exclusión
  sin traslape por relación). Lleva: grupo de pago, localidad (obligatoria: da la circunscripción y el alcance),
  departamento interno opcional, **puesto del catálogo** [§21], **actividad para el mínimo** (`agricola`, `no_agricola`,
  `exportadora_maquila`), jornada (`diurna`, `mixta`, `nocturna`, `parcial` con horas semanales), **tipo de pago**
  (`sueldo`, `jornal`, `destajo`, `mixto`; reemplaza la forma de remuneración, §21.3), **salario base** y su unidad (`mes`,
  `quincena`, `semana`, `dia`, `hora`), y el **destino del costo** (`administracion`, `ventas`, `produccion`). Al elegir el
  puesto se copian sus valores y conceptos por omisión; luego se ajustan para la persona (§21.2).
- **Conceptos de la condición**: cada concepto que se paga o descuenta en cada período con su valor (si el valor es nulo se
  usa el del concepto). **[§21]** Los propone el **puesto** (sus conceptos por omisión); los conceptos «de oficio» por tipo de
  pago (sueldo: sueldo ordinario; jornal: jornal; destajo: destajo; mixto: jornal y destajo) pasan a ser la propuesta al
  **crear un puesto**.
  Los conceptos `sistema` (IGSS, aportes, provisiones) **no** se asignan: el motor los pone según la afiliación y los datos
  patronales. **[§22] D22-1 y D22-4:** la **bonificación incentivo** (a todo trabajador con recibo), el **séptimo día** (a
  jornal, destajo, mixto y sueldo con unidad `dia` u `hora`; nunca a `mes`, `quincena` ni `semana`, que ya incluyen el
  descanso, CT art. 129) y el **asueto pagado** también los pone el motor: no se asignan ni se quitan, y el puesto y la
  condición los muestran **solo de lectura** (calculados en el DTO, no guardados). La única excepción `sistema` asignable
  sigue siendo el ISR (`monto_mensual`, C10). Se revierte la excepción de §21.3 y se quita el aviso
  `sin_bonificacion_incentivo`.
- Una condición con planillas aprobadas no se edita: se crea otra desde una fecha nueva (los recibos la guardan). Una sin
  usar se corrige o se elimina.
- El salario mínimo se revisa al guardar la condición (aviso, D8) y otra vez al calcular, con la jornada efectiva.
- **[C10]** Asignar el concepto ISR con valor mayor que cero exige que el tercero tenga NIT (no CF): la constancia y la
  declaración lo necesitan (`isr_sin_nit`).
- **[S1]** Cambiar `salario_base` o los conceptos de la condición (crear o corregir una condición) guarda autor y fecha y
  va a la auditoría permanente con antes y después.

### 3.7 Grupos de pago, planillas y su ciclo (D4)

- **Grupo de pago**: periodicidad (`mensual`, `quincenal`, `catorcenal`, `semanal`), fecha ancla (de ella salen los
  períodos semanales y catorcenales **y, [§22] en todo grupo, el día en que empieza la semana de trabajo del séptimo día**,
  D22-5 y D22-7), localidad opcional (si la tiene, solo admite condiciones de esa localidad). **[S5]**
  Se quita la columna `confidencial`, que no tenía efecto: la confidencialidad la da el alcance por grupo (P-7 = b), que
  protege también la ficha del trabajador, sus novedades y descuentos (§5). Varias periodicidades conviven en una empresa; el IGSS se consolida por mes calendario (§3.13).
- **Planilla**: `tipo` (`ordinaria`, `complementaria`; reservados para fase 2 `aguinaldo`, `bono_14`, `finiquito`,
  `vacaciones`), período `desde`–`hasta`, `fecha_de_pago`, `mes_de_seguridad_social` (primer día del mes al que se declara;
  por omisión el mes de `hasta`, §18), número correlativo por empresa y año. Una ordinaria por grupo y período (único parcial
  sin las anuladas).

| Estado | Cómo se llega | Qué se puede |
|---|---|---|
| `borrador` | `CrearPlanilla` (sugiere el período siguiente del grupo) | Novedades, traer jornales de Cultivos, quitar o agregar trabajadores, calcular |
| `calculada` | `CalcularPlanilla` (guarda recibos, líneas, bases, avisos y reparto del costo) | Revisar, ajustar una línea con motivo (`ajuste_manual`, permiso propio), recalcular, volver a borrador, aprobar |
| `aprobada` | `AprobarPlanilla` por **otra persona** que la que la calculó por última vez | Pagar, imprimir recibos; publica el devengo (Contabilidad) y el costo (Cultivos) |
| `pagada` | Sola, cuando todos los recibos con neto > 0 están pagados | Imprimir; anular pagos (vuelve a `aprobada`) |
| `anulada` | `AnularPlanilla` desde `aprobada` sin pagos vigentes, o desde borrador/calculada (descartar) | Solo consultar; publica la reversa |

- **Segregación [S1, S2]** (ACFE: trabajador fantasma y desvío del depósito):
  - **Intervinientes**: cada caso de uso que toca la planilla anota al usuario en `planilla.intervinientes_de_planilla`
    (novedades, ajustes de línea, cálculo, agregar o quitar trabajadores). Al calcular se suman quienes, desde la última
    planilla aprobada del grupo, dieron de alta a alguno de sus trabajadores o cambiaron su cuenta bancaria, su salario o
    los conceptos de su condición, y quienes registraron sus novedades de monto. **Quien aprueba no puede ser ninguno**
    (`interviniente_no_puede_aprobar`); lo revisan el dominio y un disparador de `planillas`.
  - **Misma persona** (P-6): un `check` no puede leer la configuración, así que la tabla lleva
    `aprobada_por_la_misma_persona boolean not null default false` y el check `aprobada_por is null or aprobada_por <>
    calculada_por or aprobada_por_la_misma_persona`; el dominio solo pone `true` si `planilla.aprobacion.misma_persona` lo
    permite, y entonces la regla de intervinientes tampoco aplica (queda marcado en la planilla y la auditoría).
  - **Ficha de aprobación**: «Cambios desde la última planilla aprobada del grupo»: altas, cambios de salario, de cuenta
    bancaria (enmascarada), novedades de monto y ajustes, cada uno con su autor y fecha.
  - Cualquier cambio después de calcular (ajuste, novedad, recálculo) vuelve a poner `calculada_por` en quien lo hizo.
- Aprobar exige que el período contable de la fecha de devengo esté abierto (`contabilidad.estado_de_la_fecha`) y que la
  declaración de IGSS del mes no esté presentada (§3.13).
- **[§22] Semana que cruza períodos (D22-7).** El séptimo de una semana va en la planilla que contiene su último día. En
  grupos semanales y catorcenales la semana coincide con el período (la fecha ancla los alinea); en un grupo `quincenal` o
  `mensual` con jornaleros, el motor toma lo devengado de la semana también de la planilla anterior (las novedades tienen
  fecha) y el recibo lleva el aviso `septimo_entre_periodos`.
- **[§22] Aprobar también exige**: (1) que las jornadas de cuadrilla propia del grupo en el período estén **repartidas**
  entre personas con nombre (`jornadas_sin_repartir`, §21.6; P-18); (2) un **motivo** (`motivo_sin_documento`, como el del
  mínimo) si algún trabajador del recibo pasa en el año calendario los `planilla.sin_dpi.dias_por_anio` días pagados sin
  DPI (P-15; control interno, no plazo legal, D22-16). La ficha de aprobación separa las altas sin documento, los
  `posible_duplicado` y las personas agregadas por reparto de cuadrilla desde la última planilla aprobada del grupo.
- **Inmutable al aprobar**: un disparador rechaza cambiar o borrar recibos, líneas y repartos de una planilla aprobada,
  pagada o anulada (la app no tiene otra puerta), y sus hermanos protegen lo demás que ya se usó (§5.24, S10). Lo olvidado va en una **complementaria** del mismo período (solo los
  trabajadores y conceptos que faltaron; los topes, como la bonificación del mes, se calculan contra lo ya aprobado).
- **Concurrencia**: calcular y aprobar toman `for update` de la planilla y un candado consultivo por planilla; un trabajador
  no puede estar en dos ordinarias del mismo grupo con períodos que se cruzan (exclusión en `recibos`, §5.15).

### 3.8 Novedades

| `clase` | Qué dice | Efecto |
|---|---|---|
| `ausencia` | Días no trabajados con su motivo (`injustificada`, `permiso_sin_goce`, `suspension_igss`, `suspension_sin_cobertura_igss`, `permiso_con_goce`) | Baja los días pagados (salvo con goce); la suspensión del IGSS baja los días y no cotiza ese tiempo. **[C11]** `suspension_sin_cobertura_igss` (trabajador sin IGSS, o de una empresa no inscrita): el patrono debe pagar una parte del salario (CT art. 67); el motor agrega la línea de sistema `pago_por_suspension_sin_igss` (naturaleza `complemento_de_subsidio`) con el porcentaje y los meses cubiertos de la **escala** `escala_de_suspension_sin_igss` según la antigüedad [§22] y avisa la obligación. El día en que empieza una `suspension_igss` lo paga el patrono (Acuerdo 410): el motor no lo descuenta [§22] |
| `dias` | Días laborados de un jornalero (en medios días) | Base del jornal, del séptimo día y de la bonificación proporcional |
| `horas` | Horas extra (o nocturnas) en una fecha | Concepto `por_hora` |
| `unidades` | Unidades de destajo | Concepto `por_unidad` |
| `monto` | Un monto único (comisión del mes, bono pactado, reembolso) | El concepto indicado |

- Cada novedad tiene trabajador, fecha, localidad (copiada de la condición vigente; alcance), concepto (salvo `ausencia`),
  cantidad o monto, `origen` (`manual`, `cultivos`, `ganaderia`, **`cuadrilla`** [§22]) y, si viene de otro módulo,
  `modulo_de_origen` y `documento_de_origen_id` con un único parcial (idempotencia). Las de origen `cuadrilla` las crea el
  reparto de una jornada (§21.6) y apuntan a su asistente (`asistente_id`).
- Una novedad queda **tomada** por la planilla que la calcula (`planilla_id`); al aprobar ya no se edita (se anula con una
  complementaria o se corrige en el origen antes de aprobar). Anular la planilla la libera.
- **[S14] Topes en el servidor**: días ≤ días del período; medio día como fracción mínima; horas extra por día dentro del
  límite legal: **[§22]** horas ordinarias de la jornada + extraordinarias ≤ parámetro `jornada_total_max_horas` (12, CT
  art. 122; reemplaza `horas_extra_max_por_dia`). La clase `monto` exige `planilla.montos.ver`
  también en `/planilla/novedades/campo`.
- **Desde Cultivos** (§3.14): `TraerJornalesDeCultivos` pide los jornales del período por trabajador y crea novedades
  `dias` (y `unidades` si la labor fue a destajo) con origen `cultivos`; volver a traer reemplaza las no tomadas.

### 3.9 El cálculo (dominio puro: `dominio/calculo/`)

Para cada trabajador con condición vigente en el período (si cambió de condición a mitad, se calcula por tramos y se suma):

1. **Días**: días del período (30 por mes para los mensuales y quincenales, `planilla.calculo.dias_por_mes`; reales para
   semanales y catorcenales), días pagados = días en la relación − ausencias sin goce; días laborados de las novedades.
   **[§21.4]** Con tipo de pago `jornal` o `destajo`, los días pagados salen de lo **laborado** (novedades `dias` y
   `unidades`) más séptimos y asuetos ganados, no del calendario; sin nada devengado no hay recibo.
   **[§22] D22-8:** días pagados del jornalero (también `mixto`) = laborados (en medios días) + séptimos (fracción) +
   asuetos + permisos con goce + vacaciones gozadas; sin días, sin recibo (art. 88).
2. **Ingresos de la condición y de las novedades**, en el orden del grafo (§3.3). **[§22] Séptimo día (D22-4, D22-5,
   P-19)**: concepto de sistema `septimo_dia` para quien le corresponde (§3.6). Por cada **semana de trabajo** (desde el día
   de la fecha ancla del grupo) cuyo último día cae en el período: séptimo = (salario ordinario + extraordinario devengado
   en la semana) ÷ `planilla.septimo.dias_de_la_semana` (5 o 6; 6 por omisión), con tope del promedio diario de la semana;
   **proporcional**, sin mínimo de días (se quita `dias_para_septimo`). La línea guarda `semana_desde`, la base de la
   semana (`base`), el divisor (`valor`) y los días laborados (`cantidad`). **Asuetos (D22-6)**: por cada asueto del
   período (calendario del core, `asuetos_laborales` y la fiesta de la localidad de la condición, §5.3c) con relación
   vigente, concepto de sistema `asueto_pagado` (naturaleza `salario_ordinario`) con el promedio diario de la semana
   anterior (art. 129; la mitad si es medio día); a sueldo con unidad `mes` o `quincena` ya está incluido y no se agrega
   línea.
3. **Bonificación incentivo** (concepto de sistema automático, D22-1): `bonificacion_incentivo_mensual` ÷ 30 por **día
   pagado** (laborado, séptimo, asueto, permiso con goce, vacaciones gozadas; no por ausencia injustificada, permiso sin goce
   ni suspensión con subsidio del IGSS; D22-2); con jornada `parcial`, completa o proporcional a las horas según
   `planilla.bonificacion.jornada_parcial` (P-20, `completa` por omisión); nunca más de lo que corresponde al mes **sumando
   las otras planillas del mismo mes** (la semanal no paga Q250 cada semana).
4. **Bases** (por recibo): seguridad social, ISR, ordinaria (aguinaldo y bono 14), indemnización y vacaciones, sumando las
   líneas según sus afectaciones.
5. **IGSS laboral** (si `afiliado_igss` **y la empresa no está `no_inscrita`** [§22 D22-19]; la foto queda en
   `recibos.cotiza_igss`): tasa vigente a la fecha de devengo × base de seguridad social.
6. **ISR**: en fase 1 es un concepto de forma **`monto_mensual`** por trabajador (lo fija el contador con su proyección;
   D6) que se retiene con tope por mes calendario sumando las planillas del mes, igual que la bonificación [C10]; en fase
   2, la proyección con parámetros por año. Todo patrono es agente de retención del ISR de sus asalariados, cualquiera que
   sea su régimen [C9]: no choca con la regla del proyecto de no suponer agente retenedor, que se refiere al IVA y al ISR de
   proveedores.
7. **Aportes patronales** (si `cotiza_igss` [§22]): IGSS patronal, IRTRA e INTECAP (si `aplica_intecap`) sobre la misma base.
8. **Provisiones** (todos, afiliados o no; D3): aguinaldo y bono 14 (1/12 de la base ordinaria), vacaciones (15/360 de la
   base de vacaciones) e indemnización según `planilla.provisiones.indemnizacion` (§10.4; D5); y, si la empresa lo eligió,
   las cuotas omitidas de los no afiliados [C16]. Lo que se paga después con esas naturalezas carga la provisión (§9.3) [C2].
9. **Descuentos programados** con prelación (§3.10).
10. **Neto** = ingresos − descuentos; nunca negativo (lo que no cupo queda pendiente en el descuento, no se fuerza).
11. **Avisos** (no bloquean; se guardan en el recibo, **sin cifras**, §15): salario mínimo (D8, §3.11), neto bajo el
    inembargable, trabajador sin IGSS, empresa no inscrita, afiliado sin número, condición sin localidad con departamento,
    permiso de trabajo vencido, menor con jornada completa, bancarización (§3.12); **[§22]** `inscripcion_en_tramite`,
    `septimo_entre_periodos`, `periodo_de_pago_mayor_al_legal` (clase de trabajo `manual` en grupo `mensual`, D22-10),
    `datos_incompletos` y `dias_sin_dpi_excedidos` (P-15).
12. **Reparto del costo** (§3.14): devengado + aportes + provisiones por destino, localidad, departamento y labor.

Redondeo: cada línea a centavos (`round half up`); los porcentajes con cuatro decimales. Todo en **centavos enteros** en el
código.

### 3.10 Descuentos y su prelación (dictamen §2.2)

- Orden fijo: (1) IGSS laboral, (2) ISR, (3) embargo por alimentos, (4) otros embargos en el orden de la fecha de su orden
  judicial, (5) anticipos y deudas con el patrono, (6) préstamos de terceros, cuotas sindicales y otros voluntarios.
- **[C12] Límites parametrizados, no programados como regla fija.** Las fuentes no coinciden en el CT arts. 96 y 97. El
  porcentaje es parámetro (`embargo_alimentos_max_pct` 50, `embargo_excedente_max_pct` 35) y la lectura es configuración
  de **instalación**: `planilla.embargos.base` = `excedente` (35 % del excedente sobre el mínimo, por omisión, la más
  protectora) | `total` (35 % del salario total sin bajar del mínimo); `planilla.embargos.combinacion` = `excluyentes` (con
  alimentos vigente no se aplica el 35 %; por omisión, la más protectora) | `adicional` (con alimentos, un porcentaje
  adicional `embargo_adicional_con_alimentos_pct`). **PL-8 espera la revisión de un abogado laboralista** (P-14). Los pasos
  4 a 6 no bajan el neto del inembargable (cómo, en §31.1).
- **Descuento programado**: clase, concepto, monto total o cuota o porcentaje, fecha y número de la orden (embargos),
  beneficiario (tercero al que se le paga lo retenido), `autorizacion_escrita` (obligatoria para los voluntarios; CT art.
  61), saldo (= total − lo descontado en planillas aprobadas no anuladas) y estado. Lo no descontado en un período queda en el
  saldo; el anticipo pendiente al terminar la relación aparece en el reporte de saldos (y en el finiquito, fase 2).
- El **anticipo de salario** se entrega por Bancos o en efectivo desde Planilla (`RegistrarAnticipo`, orden de pago igual que
  un recibo) y crea su descuento programado: cuenta por cobrar al trabajador (`cuentas_por_cobrar_a_empleados`, rol que ya
  existe). No usa Cuentas por liquidar: no es dinero por justificar.

### 3.11 Salario mínimo (D8)

- Se compara el salario ordinario por jornada (lo de naturaleza `salario_ordinario` y, **solo con actividad `agricola`**, la
  parte de `especie_alimentos_campo` hasta el 30 % del salario [C1]; nunca `ventaja_economica` ni la bonificación) contra el mínimo diario de la **actividad** y la **circunscripción** vigentes en la fecha,
  proporcional a la jornada parcial. Al destajista, el devengado ordinario entre los días laborados.
- La circunscripción sale de `empresas.localidades.departamento_codigo` → `circunscripciones`. Una localidad sin
  departamento da el aviso `localidad_sin_departamento` y la revisión no se hace (no se adivina).
- **Avisa, no bloquea**: el recibo queda con el aviso y aprobar una planilla con recibos bajo el mínimo pide confirmar con
  **motivo**, que queda en la auditoría de la aprobación.

### 3.12 Pago (por órdenes; Planilla no importa Bancos)

| Forma | Cómo | Movimiento en Bancos |
|---|---|---|
| Transferencia en lote | Se eligen los recibos y una cuenta; **una** nota de débito por el total (`bancos.registrar_nota_de_origen`, concepto `pago_de_planilla`) y el archivo o lista para la banca en línea (fase 1: reporte; fase 2: formato del banco) | 1 nota |
| Cheque | Un cheque por recibo (`bancos.emitir_cheque_de_origen`, no negociable, beneficiario = nombre del trabajador) | 1 por recibo |
| Efectivo | **Retiro** (cheque o nota a nombre del pagador, «no negociable», nunca al portador; concepto `efectivo_para_planilla`) que se **reparte** entre recibos; lo que sobra se deposita (nota de crédito `devolucion_de_efectivo_para_planilla`) y lo que falta queda con motivo | 1 retiro (+ depósito) |

- Un recibo se paga entero y una sola vez por un pago vigente; anular el pago (`AnularPago`) anula el movimiento con
  `bancos.anular_movimiento_de_origen` y el recibo vuelve a pendiente. Bancos ya rechaza cambiar un movimiento con origen de
  un módulo apagado.
- **Sin Bancos activo** (empresa informal que paga en efectivo sin llevar bancos): forma `efectivo_sin_banco` con el pagador
  en texto (P-5). Contablemente cancela sueldos por pagar contra `caja_general_de_planilla` (rol nuevo).
- **Caja chica no paga planilla** en la recomendación (P-4): el fondo es fijo y se repone con documentos; pagar salarios con
  él lo agota y mezcla la planilla con gastos menores. Si el usuario lo quiere, hace falta una orden nueva en Caja chica.
- **[C8] Bancarización** (Decreto 4-2012, M): la regla se refiere al **pago a un beneficiario** de Q30,000 o más, no al
  retiro del banco que luego se reparte. El aviso sale cuando **un solo recibo** (o anticipo) pagado en efectivo a un
  trabajador llega a `umbral_bancarizacion` (típico en un finiquito o un bono anual). El artículo sigue pendiente (§18).
- **[S16] Montos del servidor**: el total de la nota de débito, de cada cheque y de cada reparto se calcula a partir de los
  recibos aprobados; el cuerpo de la solicitud solo trae ids. Un disparador revisa que `pagos_de_recibos.monto =
  recibos.neto` y uno diferido que `pagos.monto` = Σ de sus recibos vigentes. Los pagos de planilla también pasan por
  `bancos.evaluar_aprobacion` (el doble control de Bancos aplica). La lista o archivo para la banca en línea se genera al
  pedirlo, con total y número de registros de control, y su generación queda auditada.
- **[S1] Avisos antifraude al pagar**: cuenta bancaria cambiada hace menos de `planilla.pagos.dias_de_cuenta_reciente`
  días y la misma cuenta (banco + número) en dos o más trabajadores de la empresa (índice no único, §5.8).
- `PagarSinBanco` (pagador en texto) es el control más débil: queda auditado y sale marcado en el reporte de sueldos pagados.
- La marca «entregado» de «Recibos para firmar» la pone solo el custodio del retiro (`custodio_usuario_id` = usuario) con
  `planilla.pagos.pagar`; queda auditada y no se revierte sin `AnularPago` [S14]. **[§22]** La marca dice si la persona
  **firmó o puso huella** (`pagos_de_recibos.constancia`; D22-17, CT art. 27). En la cuadrilla propia, el encargado o
  caporal puede ser ese custodio (representante del patrono, CT art. 4; D22-11): lleva el efectivo, pero cada recibo es
  de una persona con nombre (art. 94; D22-12, P-18).
- Pago del IGSS del mes y del ISR retenido: §3.13 (Planilla los ordena a Bancos con su concepto, contra su pasivo).

### 3.13 Declaración mensual del IGSS

- `PrepararDeclaracion(mes)` suma los recibos de planillas **aprobadas** con ese `mes_de_seguridad_social` y solo los que
  cotizan (`cotiza_igss` [§22]): base, laboral, patronal, IRTRA, INTECAP, número de trabajadores, altas y bajas del mes, y avisos (afiliados sin
  número, planillas calculadas sin aprobar del mes).
- Estados: `preparada` → `presentada` (número de la planilla del IGSS y fecha, a mano en fase 1) → `pagada` (movimiento de
  Bancos con concepto `pago_de_cuotas_igss`, que cancela `cuotas_de_seguridad_social_por_pagar`). Una declaración
  presentada **bloquea** aprobar o anular planillas de ese mes (`mes_de_igss_presentado`): lo que falte va en la del mes
  siguiente o en una rectificación (fase 2).
- Plazo: aviso desde el día 15 si la del mes anterior no está **pagada** (el plazo legal del día 20 es para pagar las cuotas, no solo para presentar; Reglamento de Recaudación del IGSS, Ley Orgánica del IGSS arts. 38 y 40; A). Presentada sin pagar también avisa.
- El ISR retenido se paga a la SAT por Bancos con el concepto `pago_de_isr_retenido` (fase 1: un pago por mes con el total
  del reporte; fase 2, la constancia anual). **[C9] Plazo**: dentro de los primeros 10 días hábiles del mes siguiente (LAT,
  rentas del trabajo; artículo por confirmar, §18.1). Aviso desde `planilla.isr.dia_de_aviso` si el ISR retenido del mes
  anterior no tiene pago registrado. Si después de pagar se aprueba o anula otra planilla de ese mes, el aviso `isr_retenido_con_diferencia`
  (en `del-mes` y en `/avisos`) dice que lo pagado ya no es lo retenido; se corrige anulando el pago y pagando el total vigente.

### 3.14 Costo de la mano de obra en Cultivos y Ganadería

**Sin Planilla activa** (o con `cultivos.jornales.origen = cultivos`): todo sigue como `diseno-cultivos.md` §3.9: la labor
guarda jornales × tarifa + `factor_de_carga_laboral`, contra `jornales_por_pagar`, y el pago en Bancos o Caja chica cancela
ese pasivo. Ganadería en GA-1 no costea mano de obra.

**Con Planilla activa y `cultivos.jornales.origen = planilla`** (adenda a Cultivos, §4.2):

1. La labor guarda **solo cantidades**: jornales por trabajador de Planilla (`trabajadores_de_labor.trabajador_id`) y unidades
   si es a destajo; sin tarifa, sin costo, sin evento de jornales.
2. Planilla trae esas cantidades como novedades (`cultivos.jornales_del_periodo`) y calcula el recibo.
3. Al **aprobar**, Planilla reparte el **costo total del trabajador** en el período (devengado + aportes + provisiones, todo lo
   que no es descuento) entre sus labores, en proporción a los jornales de cada una; los días pagados sin labor (séptimo,
   asuetos, ausencias con goce) se reparten en la misma proporción; lo que no tiene labor (un trabajador de campo que también
   hizo mantenimiento general) va al destino de su condición. Guarda el reparto en `costos_de_recibo` y manda
   `cultivos.asignar_costo_de_planilla` **agregado por planilla y labor** `{ planillaId, laborId, jornales,
   salarialCentavos, cargasCentavos }`, idempotente por (`planillaId`, `laborId`) [S7]: con un recibo por labor, quien
   tiene `cultivos.costos.ver` deduciría el salario de una persona. Cultivos agrega la fila `jornales` a `costos_del_ciclo`
   (origen planilla) y su evento. (Una labor con un solo trabajador sigue revelando su costo: es inherente al costeo; P-11.)
4. Contablemente, Planilla carga la porción de producción a **`mano_de_obra_por_asignar`** (transitoria) y Cultivos la
   pasa al ciclo (Debe en proceso / Haber `mano_de_obra_por_asignar`). Saldo cero de la transitoria = todo asignado;
   el reporte de cuadre lo muestra.
5. **Anular la planilla** manda `cultivos.anular_costo_de_planilla` (fila contraria). Anular una labor incluida en una
   planilla aprobada lo **rechaza** Planilla (aviso `cultivos.labor_por_anular` → `labor_en_planilla_aprobada`): primero se
   anula o complementa la planilla. Un ciclo cerrado que recibe costo tarde: la regla de Cultivos (variación o primera fecha
   abierta) decide, como con los insumos recalculados.
6. **El cambio de origen es por fecha** (`cultivos.jornales.origen_desde`): las labores anteriores conservan tarifa y factor;
   las posteriores solo cantidades. Activar Planilla no cambia el origen solo: la pantalla de configuración de Cultivos lo
   ofrece con un aviso. Mientras el origen siga en `cultivos`, Planilla **no** trae jornales de Cultivos y avisa si un
   trabajador de Planilla con destino producción aparece en una labor con tarifa (`posible_doble_costo`).

**Ganadería**: hasta GA-2 no hay a dónde asignar; la mano de obra con destino `produccion` en una localidad ganadera queda
en `mano_de_obra_por_asignar` con llave de localidad y el reporte la lista. GA-2 decidirá si la reparte a lotes (una orden
`ganaderia.asignar_costo_de_planilla` igual a la de Cultivos) o la deja como costo del período. Las jornadas de Ganadería no
son labores pagadas; si un día se registran jornales en Ganadería, se usa la misma orden `…jornales_del_periodo`.

## 4. Cambios fuera del módulo

### 4.1 Bancos (paso PL-0b)

- `ClaveDeConceptoDeSistema` suma `pago_de_planilla`, `efectivo_para_planilla`, `devolucion_de_efectivo_para_planilla`,
  `faltante_de_efectivo_de_planilla`, `pago_de_cuotas_igss`, `pago_de_isr_retenido`, `pago_de_retencion_a_tercero` (embargos
  y préstamos que se le pagan al beneficiario) y `anticipo_de_salario`. Semilla en el catálogo de conceptos bancarios de cada
  empresa con la misma regla que las otras claves de sistema.
- Ningún cambio de tablas.

### 4.2 Cultivos (adenda a `diseno-cultivos.md`, sin migración porque no hay código; paso PL-0c)

- `cultivos` suma `usaTablasDe: ['planilla']`.
- `trabajadores_de_labor`: `trabajador_id uuid null` con FK compuesta a `planilla.trabajadores (id, empresa_id)` e índice;
  `unidades numeric(12,2) null`. Check: con origen `planilla` (columna `origen_de_jornales` copiada en la labor al crearla),
  `trabajador_id` obligatorio y `tarifa`, `costo_de_jornales` y `carga_laboral` en cero o nulos.
- Variable `cultivos.jornales.origen_desde` (date, empresa).
- Orden `cultivos.jornales_del_periodo` `{ desde, hasta, trabajadorIds }` → `[{ laborId, cicloId, localidadId, fecha,
  trabajadorId, jornales, unidades, unidad }]` (solo labores vigentes con origen `planilla`; lee por función `security definer`
  acotada a la empresa: el operador de Planilla puede no ver la localidad del ciclo, igual que S-1 de Cultivos).
- Órdenes `cultivos.asignar_costo_de_planilla` y `cultivos.anular_costo_de_planilla` (idempotentes por `planillaId` y
  `laborId`; agregadas, sin recibo ni trabajador, S7); aviso `cultivos.labor_por_anular` (que Planilla escucha).
- `cultivos.jornales_del_periodo` cumple las reglas de las funciones `security definer` de §5.24 (S12).
- `costos_del_ciclo.origen` suma `planilla`.

### 4.3 Contabilidad (paso PL-CT)

Roles nuevos en `roles-de-enlace.ts` (§9.3); `llaves_de_enlace` de Planilla responde los conceptos; `saldos_de_auxiliares`
responde sueldos por pagar por trabajador, cuotas por pagar por mes, retenciones a terceros por descuento y provisiones por
trabajador (por omisión; `planilla.contabilidad.detalle_de_provisiones` = `por_rol` las pasa por tipo, sin tercero). Con
`proposito = 'apertura'` responde las cuatro provisiones como saldo acreedor, desde los saldos iniciales (caso a) o el saldo del
auxiliar el día anterior al inicio contable (caso b); no responde `isr_retenido_en_el_anio` (§29).

### 4.4 Ganadería

Nada en GA-1. Nota en `diseno-ganaderia.md` §19 (pendientes): la orden `ganaderia.asignar_costo_de_planilla` para GA-2.

### 4.5 Core

- `RESTRICCIONES_DE_PRIVILEGIOS`: nuevo `restricciones-de-planilla.ts` (§5.24).
- `core.recursos_de_auditoria_permanente`: los recursos de §10.2 (migración `--custom` del módulo).
- **[S3]** Función `core.es_superacceso_de_la_transaccion()` (`security definer`, `search_path` fijo, sin `execute` para
  `public`), para la política de `insert` de los parámetros legales.
- **[S15]** Registro de **recursos con datos sensibles** en el core (lista declarada por cada módulo, como los permisos):
  todo lector de `core.auditoria` que exista o se programe (hoy no hay visor general para cuentas; Cuentas por cobrar lee
  la suya) filtra `anterior` y `despues` de esos recursos sin el permiso que el módulo indique (`planilla.montos.ver`), con
  una prueba. Además Planilla guarda en la auditoría la cuenta bancaria y el DPI ya **enmascarados**.
- **[S2]** Cambios auditados de configuración: `definirConfiguracion` suma la marca `auditada: true` (con motivo
  obligatorio al cambiarla) y el core los registra en la auditoría permanente. Planilla la usa en
  `planilla.aprobacion.misma_persona`, `planilla.trabajadores.permitir_sin_igss`, `planilla.provisiones.indemnizacion` y
  `planilla.contingencia.cuotas_omitidas`. Si no, quien gestiona la configuración apaga un control, aprueba y lo enciende
  sin rastro.
- **[S13] Pino**: `redact` de `numero_de_cuenta`, `dpi`, `numeroDeDocumento` y los campos de dinero en los cuerpos de
  solicitud registrados.
- El mediador, el registro de eventos y los correlativos ya existen; el registro de eventos del core no se expone por
  ninguna ruta de lectura general.

### 4.6 Terceros (paso PL-0d)

- `terceros.terceros` suma `unique (id, cuenta_id)` (`terceros_id_cuenta_unico`) como destino de las llaves compuestas
  de Planilla [S11]. Migración pequeña, sin datos que convertir (el `id` ya es único).
- **[C3]** No cambia el documento de Terceros: el CUI de un menor y el DPI de un extranjero domiciliado caben en `dpi` (es
  el mismo número de 13 dígitos que valida `Dpi`); el pasaporte vive en la ficha del trabajador. Si el usuario prefiere un
  documento general en Terceros (tipo + número, para clientes y proveedores extranjeros también), es otro paso de Terceros
  (P-13).
- La revisión «tercero con trabajador activo» al inactivar un tercero mira **todas las empresas de la cuenta**: con RLS de
  empresa no se ven, así que Planilla responde por una función `security definer` que devuelve solo un booleano (§5.24).

## 5. Datos (esquema `planilla`)

Comunes a toda tabla de empresa: `id uuid` PK, `empresa_id uuid not null` (FK `core.empresas`, `on delete cascade`),
`...marcasDeTiempo`, `...autoria`, `politicaPorEmpresa()`, y `unique (id, empresa_id)` como destino de llaves compuestas.
Dinero `numeric(14,2)`; cantidades `numeric(10,2)`; porcentajes `numeric(7,4)`. Las tablas con `localidad_id` llevan FK
compuesta `(localidad_id, empresa_id)` → `empresas.localidades` y `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`;
si P-7 = b, las que llevan `grupo_de_pago_id` suman `politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id')` (las
políticas de alcance son restrictivas: se combinan con AND, así que sumar el grupo no abre nada). Toda FK con su índice.

**[S4, S5] Alcance también en las tablas hijas con salarios.** `lineas_de_recibo`, `costos_de_recibo`,
`pagos_de_recibos`, `conceptos_de_condicion`, `saldos_iniciales` y **`asistentes_de_jornada`** [§22] llevan copiados `localidad_id` y (si P-7 = b)
`grupo_de_pago_id` del padre, con una **FK compuesta** al padre (`(recibo_id, localidad_id, grupo_de_pago_id, empresa_id)`
→ `recibos`, que suma ese único; ídem `condiciones` y `relaciones_laborales`) y la misma `politicaPorAlcance` restrictiva:
la FK garantiza que la copia coincide y evita una subconsulta por fila en 10,000 líneas. Con P-7 = b, `trabajadores`,
`relaciones_laborales`, `novedades` y `descuentos_programados` llevan también `grupo_de_pago_id` (el de la condición
vigente, mantenido por el caso de uso como `localidad_id`). `pagos`, `retiros_de_efectivo` y `declaraciones_de_igss`
mezclan localidades: ver su detalle exige alcance sobre **todos** los recibos incluidos y `montos.ver`.

**[S11] Llaves que saltan RLS.** En PostgreSQL 16 «las revisiones de integridad referencial siempre saltan la seguridad por
filas»: una FK simple a `terceros.terceros` acepta el UUID de un tercero de otra cuenta. Por eso `trabajadores` y
`descuentos_programados` llevan `cuenta_id` (fijada por la unidad de trabajo) y FK compuestas `(tercero_id, cuenta_id)` y
`(beneficiario_tercero_id, cuenta_id)` → `terceros.terceros (id, cuenta_id)` (§4.6), y el caso de uso lee el tercero bajo
RLS antes de insertar. `complementa_a`, `pago_movimiento_id`, `retiro_id`, `novedad_id`, `descuento_programado_id`,
`movimiento_de_deposito_id`, `movimiento_id` y `labor_id` van como FK compuestas con `empresa_id`; `calculada_por`,
`aprobada_por`, `anulada_por`, `custodio_usuario_id` y `cuenta_cambiada_por`, con FK a `core.usuarios`.

### 5.1 `planilla.parametros_legales` (instalación; solo crece)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `clave` | text | no | `in ('igss_laboral_pct','igss_patronal_pct','irtra_pct','intecap_pct','bonificacion_incentivo_mensual','recargo_hora_extra_pct','embargo_alimentos_max_pct','embargo_excedente_max_pct','embargo_adicional_con_alimentos_pct','provision_indemnizacion_fiscal_pct','umbral_bancarizacion','jornada_total_max_horas')` (S14). **[§22]** Se quitan `dias_para_septimo` (D22-5: el divisor es configuración de empresa), `suspension_sin_igss_pct` (pasa a la escala de §5.3b) y `horas_extra_max_por_dia` (reemplazado por `jornada_total_max_horas` = 12, CT art. 122) |
| `vigente_desde` | date | no | |
| `version` | smallint | no | `>= 1` |
| `valor` | numeric(14,4) | no | `>= 0` |
| `fuente` | text | no | 1–300 (acuerdo, decreto, artículo) |
| `creado_en`, `creado_por` | | | Sin `actualizado_*` |

Único `(clave, vigente_desde, version)`. RLS **propia** (no `politicasDeSoloAgregarEnLaInstalacion()`, S3): `select` con
`true`; `insert` con `withCheck core.es_superacceso_de_la_transaccion()`; sin `update` ni `delete`. La app solo inserta y
lee (privilegios, §5.24). Semilla 2026 en la migración (`0002_semilla_parametros`, `--custom`, como dueño de la base).

### 5.2 `planilla.salarios_minimos` (instalación; solo crece)

`vigente_desde date`, `version smallint`, `actividad text in ('agricola','no_agricola','exportadora_maquila')`,
`circunscripcion smallint in (1, 2)`, `diario numeric(14,2) > 0`, `mensual numeric(14,2) > 0`, `fuente text`. Único
`(actividad, circunscripcion, vigente_desde, version)`. Mismas políticas que §5.1 (S3).

**[§22] Semilla 2026** (AG 256-2025, DCA 22-12-2025; §22.2), diario y mensual tal como los publica el acuerdo:

| Actividad | Circ. 1 | Circ. 2 |
|---|---|---|
| `agricola` | Q124.64 / Q3,791.20 | Q119.21 / Q3,625.89 |
| `no_agricola` | Q131.58 / Q4,002.28 | Q125.49 / Q3,816.90 |
| `exportadora_maquila` | Q112.10 / Q3,409.73 | Q105.90 / Q3,221.10 |

### 5.3b `planilla.escala_de_suspension_sin_igss` [§22] (instalación; solo crece)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `antiguedad_minima_meses` | smallint | no | `>= 0` |
| `meses_cubiertos` | smallint | no | `> 0` |
| `porcentaje` | numeric(7,4) | no | `> 0` y `<= 100` |
| `vigente_desde` | date | no | |
| `version` | smallint | no | `>= 1` |
| `fuente` | text | no | 1–300 |
| `creado_en`, `creado_por` | | | Sin `actualizado_*` |

Único `(antiguedad_minima_meses, vigente_desde, version)`. La lectura toma la escala **como un conjunto**: para la fecha, la vigencia más reciente de toda la tabla (una
vigencia nueva debe traer la escala completa y así puede quitar un escalón) y, dentro de ella, la versión mayor de cada escalón; y el escalón con la mayor antigüedad mínima que el trabajador cumple. Mismas políticas y
privilegios que §5.1 (S3). Semilla (CT art. 67, **por cotejar** con el DCA, §22.2): 2 meses → 1 mes; 6 → 2; 9 → 4; 50 %.
Reemplaza el parámetro `suspension_sin_igss_pct`.

### 5.3c Asuetos: `planilla.asuetos_laborales` [§22] (instalación; solo crece) y `planilla.fiestas_locales` [§22]

**Calendario.** Los asuetos del CT art. 127 (fijos, Jueves, Viernes y Sábado Santo y los medios días del 24 y 31 de
diciembre) **ya los calcula el core** (`core/calendario/dominio/feriados-calculados.ts`, que excluye el 15 de agosto por ser
fiesta del municipio de Guatemala). Planilla los lee de ahí (un módulo sí importa de `core`) y **no** usa `core.feriados`:
esos son asuetos de la SAT o del gobierno para los plazos tributarios, se pueden quitar y no obligan al patrono privado a
pagar. Lo que falta para la planilla son dos cosas:

`planilla.asuetos_laborales` (lo que una ley agregue o quite después, sin tocar el código):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `fecha` | date | no | |
| `version` | smallint | no | `>= 1`; único `(fecha, version)` |
| `efecto` | text | no | `in ('agrega','quita')`: `quita` retira un asueto calculado por el core desde esa fecha |
| `nombre` | text | no | 1–80 |
| `medio_dia` | boolean | no | default `false` |
| `fuente` | text | no | 1–300 (decreto y artículo) |
| `creado_en`, `creado_por` | | | Sin `actualizado_*` |

Para cada fecha vale la fila de versión mayor; una fila mal cargada se corrige con otra de versión mayor. Mismas políticas,
privilegios y bitácora de superacceso que §5.1 (S3). Sin semilla (lo de 2026 ya lo da el core).

`planilla.fiestas_locales` (por empresa; la fiesta de la localidad, art. 127):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `localidad_id` | uuid | no | FK compuesta `(localidad_id, empresa_id)` → `empresas.localidades`; índice; alcance |
| `nombre` | text | no | 1–80 (p. ej. «Feria de San Juan») |
| `repeticion` | text | no | `in ('anual','unica')` |
| `mes`, `dia` | smallint | sí | Obligatorios con `anual`, nulos con `unica` (check; fecha válida, dominio) |
| `fecha` | date | sí | Obligatoria con `unica` (año en que la fecha cambia o una fiesta movible), nula con `anual` (check) |
| `medio_dia` | boolean | no | default `false` |
| `activa` | boolean | no | default `true` |

Únicos parciales `(empresa_id, localidad_id) where repeticion = 'anual' and activa` (una fiesta anual por localidad) y
`(empresa_id, localidad_id, fecha) where repeticion = 'unica'`; en un año con fila `unica`, esa reemplaza a la anual.
`politicaPorEmpresa()` + `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`. Sin restricción de privilegios. El
motor la lee para la localidad de la condición; una localidad sin fiesta registrada da el aviso de empresa
`localidad_sin_fiesta_local` (en Datos patronales, no en el recibo). Cambios auditados (`corregir`/`eliminar`, recurso
permanente `planilla.fiestas-locales`): cambian lo que se paga.

### 5.3 `planilla.circunscripciones` (instalación; solo crece)

`departamento_codigo char(2)` FK `core.departamentos`, `circunscripcion smallint in (1,2)`, `vigente_desde date`, `version
smallint`, `fuente`. Único `(departamento_codigo, vigente_desde, version)`. Mismas políticas que §5.1 (S3). Semilla:
Guatemala (01) = 1; los otros 21 = 2.

### 5.4 `planilla.tramos_isr` (reservada, fase 2)

`anio smallint`, `version`, `desde numeric(14,2)`, `hasta numeric(14,2) null`, `importe_fijo`, `porcentaje`, `fuente`. Se crea
en PL-23, no antes.

### 5.5 `planilla.datos_patronales` (una fila por empresa)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `estado_de_inscripcion` [§22] | text | no | `in ('inscrita','en_tramite','no_inscrita')`, default `'no_inscrita'`; reemplaza `inscrita_en_igss` (D22-19) |
| `fecha_de_tramite` [§22] | date | sí | Obligatoria con `en_tramite`, nula con `no_inscrita` (check) |
| `numero_patronal` | text | sí | `^[0-9]{1,12}$`; obligatorio con `inscrita` (check) |
| `fecha_de_inscripcion` | date | sí | Obligatoria con `inscrita` (check) [§22] |
| `aplica_intecap` | boolean | no | default `true` (C14: la pantalla no sugiere la exención agrícola) |
| `motivo_sin_intecap` | text | sí | 10–300; `aplica_intecap or motivo is not null` |
| `actividad_predeterminada` | text | no | Misma lista que el mínimo; la propone a las condiciones |
| `libro_de_salarios_autorizacion` | text | sí | Número de autorización del MINTRAB |

Único `(empresa_id)`. Cambios auditados (`corregir`, permanente). **[§22]** Pasar a `no_inscrita` con planillas
calculadas sin aprobar da el aviso de que hay que recalcularlas (el IGSS laboral desaparece de sus recibos).

### 5.6 `planilla.conceptos`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `codigo` | text | no | `^[A-Z0-9_]{1,16}$`, único por empresa (lo usan las fórmulas) |
| `nombre` | text | no | 1–80, único por empresa (normalizado) |
| `nombre_en_recibo` | text | sí | 1–40 |
| `tipo` | text | no | `in ('ingreso','descuento','aporte_patronal','provision')` |
| `naturaleza` | text | no | Lista de §3.2; check de coherencia con `tipo` |
| `clave_de_sistema` | text | sí | Única parcial por empresa; los de sistema no se eliminan |
| `forma_de_calculo` | text | no | `in ('monto_fijo','monto_mensual','por_dia','por_hora','por_unidad','porcentaje','formula','sistema')`; `sistema` solo con clave |
| `referencia_de_productividad` | text | sí | 10–300; obligatoria con `bonificacion_productividad_documentada` (check) [C5] |
| `usa_afiliacion` | boolean | no | default `false`; la fórmula usa `afiliado_igss` (marca en la lista) [S8] |
| `valor` | numeric(14,4) | sí | Predeterminado; `>= 0` |
| `proporcional` | boolean | no | default `true` (monto fijo prorrateado por días) |
| `base_de_porcentaje` | text | sí | `in ('seguridad_social','isr','ordinario','devengado','conceptos')`; obligatorio si `porcentaje` |
| `unidad` | text | sí | 1–30; obligatorio si `por_unidad` |
| `formula` | jsonb | sí | Árbol validado (§3.3); `(forma = 'formula') = (formula is not null)` |
| `formula_texto` | text | sí | 1–300; con `formula` |
| `afecta_seguridad_social`, `afecta_isr`, `afecta_indemnizacion`, `afecta_aguinaldo_bono14`, `afecta_vacaciones`, `cuenta_para_minimo` | boolean | no | Copiadas de la naturaleza |
| `afectaciones_ajustadas` | boolean | no | default `false` |
| `motivo_de_ajuste` | text | sí | 10–300; `afectaciones_ajustadas = (motivo is not null)`; `not (ajustadas and clave_de_sistema is not null)` |
| `orden_en_recibo` | smallint | no | |
| `imprimir` | boolean | no | default `true` |
| `activo` | boolean | no | default `true` |

Siembra perezosa e idempotente al primer uso de la empresa (`SembrarConceptosDeLey`, como los medios de pago de Ventas y
cobros), con `insert … on conflict (empresa_id, clave_de_sistema) do nothing`. **[§22]** La semilla incluye, con forma
`sistema`, `bonificacion_incentivo`, `septimo_dia` y `asueto_pagado` (los dos últimos con naturaleza `salario_ordinario`),
además de `pago_por_suspension_sin_igss` (C11).

### 5.7 `planilla.conceptos_base`

`concepto_id`, `concepto_base_id` (FK compuestas con `empresa_id`, `cascade` desde el concepto), PK `(concepto_id,
concepto_base_id)`, check distintos. El dominio revisa ciclos con todo el grafo.

### 5.8 `planilla.trabajadores`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `cuenta_id` | uuid | no | La de la transacción; FK `core.cuentas` [S11] |
| `tercero_id` | uuid | no | FK compuesta `(tercero_id, cuenta_id)` → `terceros.terceros (id, cuenta_id)` (`no action`) [S11]; único `(empresa_id, tercero_id)`; el dominio exige persona individual |
| `tipo_de_documento` | text | no | `in ('dpi','cui_menor','dpi_extranjero','pasaporte')` [C3] |
| `numero_de_pasaporte`, `pais_del_pasaporte` | text, char(2) | sí | Los dos solo con `pasaporte` (check); único parcial `(empresa_id, pais_del_pasaporte, numero_de_pasaporte)`. Con los otros tipos el número es el `dpi` del tercero (dominio) |
| `permiso_de_trabajo_numero`, `permiso_de_trabajo_vence` | text, date | sí | Los dos o ninguno; solo con nacionalidad distinta de `GT` (check); aviso si falta o vence [C3] |
| `autorizacion_de_menor` | text | sí | 1–60; número de la autorización de trabajo del menor (opcional) [C3] |
| `codigo` | text | no | `^[A-Z0-9-]{1,12}$`, único por empresa (correlativo sugerido) |
| `sexo` | char(1) | no | `in ('F','M')` (libro de salarios) |
| `fecha_de_nacimiento` | date | no | Edad ≥ 14 (`edad_minima`); menor de 18 exige `cui_menor` y avisa la jornada (CT arts. 148-150; M) |
| `nacionalidad` | char(2) | no | ISO 3166, default `'GT'` |
| `estado_civil`, `hijos` | text, smallint | sí | Informe del empleador |
| `afiliado_igss` | boolean | no | |
| `numero_de_afiliacion` | text | sí | `^[0-9]{1,13}$`; solo si afiliado |
| `motivo_sin_igss` | text | sí | 10–300; `afiliado_igss or motivo is not null` (check; vale esté o no inscrita la empresa, C4) |
| `localidad_id` | uuid | no | La de la condición vigente (la mantiene el caso de uso; alcance) |
| `grupo_de_pago_id` | uuid | sí | Solo si P-7 = b: el de la condición vigente; alcance [S5] |
| `forma_de_pago` | text | no | `in ('transferencia','cheque','efectivo')` |
| `banco`, `tipo_de_cuenta`, `numero_de_cuenta` | text | sí | Los tres o ninguno; obligatorios con transferencia; dato sensible: enmascarado (últimos 4) en listas, ficha, exportación y auditoría; completo solo al armar el pago o el archivo del banco [S13] |
| `cuenta_cambiada_en`, `cuenta_cambiada_por` | timestamptz, uuid | sí | Los pone el caso de uso al cambiar la cuenta; aviso de cuenta reciente [S1] |
| `activo` | boolean | no | Falso sin relación vigente (lo mantiene el caso de uso) |

**[§21.5] Con P-13 = a y el alta rápida**: `tipo_de_documento`, pasaporte, permiso de trabajo y `autorizacion_de_menor` no se
crean en fase 1 (solo guatemaltecos; el documento es el `dpi` del tercero, **opcional**); `fecha_de_nacimiento`
pasa a nula, con la columna `datos_incompletos` y su aviso (§21.5).

**[§22] Datos mínimos (D22-17)**, para toda alta (rápida, formulario o Excel):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `sexo` | char(1) | **no** | `in ('F','M')`; vuelve a ser obligatorio (se revierte esa parte de §21.5) |
| `fecha_de_nacimiento` | date | sí | Si se conoce, edad ≥ 18 a la fecha de inicio de la relación (`edad_minima`; P-13 = a: sin menores) |
| `mayoria_declarada_por` | uuid | sí | FK `core.usuarios`; el usuario que verificó y declaró que la persona es mayor de edad |
| `mayoria_declarada_en` | timestamptz | sí | Con la anterior (check: las dos o ninguna) |
| `vecindad_departamento_codigo`, `vecindad_municipio_codigo` | char(2), char(2) | no | Municipio de vecindad; FK compuesta → `core.municipios (departamento_codigo, codigo)`; índice. El formulario lo propone de la dirección del tercero (obligatorio para todos: pendiente de P-23, §22.10) |
| `datos_incompletos`, `incompleto_desde` | boolean, date | no / sí | Como §21.5; ahora `true` si falta el DPI del tercero o la fecha de nacimiento |

Check `fecha_de_nacimiento is not null or mayoria_declarada_por is not null` (`mayoria_de_edad_requerida`: sin fecha de
nacimiento ni declaración no hay alta; Constitución art. 102 l, CT arts. 148 y 150). La declaración la pone el caso de uso
con el usuario de la sesión (nunca la manda el cliente) y no se cambia después (disparador hermano, §5.24).

Índices: `(tercero_id, cuenta_id)`, `(localidad_id)`, `(grupo_de_pago_id)`, `(empresa_id, banco, numero_de_cuenta)` **no
único** (aviso de cuenta repetida, S1), único parcial `(empresa_id, numero_de_afiliacion)` donde no nulo, **[§22]**
`(empresa_id, vecindad_departamento_codigo, vecindad_municipio_codigo, sexo)` para el aviso `posible_duplicado` (mismo
nombre normalizado del tercero, sexo y municipio; lo responde la función `planilla.posibles_duplicados`, §5.24, para que
el aviso vea también las localidades fuera del alcance del usuario) y `(mayoria_declarada_por)`. Sin DPI no se registra
cuenta bancaria (regla del dominio, que lee el tercero bajo RLS; no cabe en un check porque el DPI vive en Terceros). El mensaje de
`trabajador_ya_existe` no dice localidad ni datos (los únicos revelan que existe alguien fuera del alcance; canal menor
aceptado, S11). Auditoría permanente, con antes y después enmascarados.

### 5.9 `planilla.relaciones_laborales`

`trabajador_id` (FK compuesta, `no action`), `fecha_de_inicio date`, `fecha_de_fin date null` (`>= inicio`),
`tipo_de_contrato` (`in ('indefinido','plazo_fijo','obra_determinada')`), **`fecha_de_fin_estimada date null`** [§22]
(obligatoria con `plazo_fijo` y `obra_determinada`, nula con `indefinido`; `>= inicio`; check), `contrato_escrito boolean`,
`fecha_de_registro_mintrab date null`, `causa_de_fin text null` (lista de §3.5, donde «fin de plazo» pasa a
`fin_de_plazo_u_obra` [§22]; `(fecha_de_fin is null) = (causa_de_fin is null)`), `observaciones`. Índice parcial
`(empresa_id, fecha_de_fin_estimada) where fecha_de_fin is null` para el aviso `relacion_vencida` [§22]. Exclusión `(trabajador_id with =,
daterange(inicio, fin, '[]') with &&)`. `localidad_id` copiado del trabajador para el alcance.

### 5.10 `planilla.condiciones`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `relacion_id` | uuid | no | FK compuesta |
| `vigente_desde`, `vigente_hasta` | date | no / sí | Dentro de la relación; exclusión sin traslape por relación |
| `grupo_de_pago_id` | uuid | no | FK compuesta; si el grupo tiene localidad, la misma (dominio) |
| `localidad_id` | uuid | no | Alcance |
| `departamento_id` | uuid | sí | FK compuesta `empresas.departamentos (id, empresa_id)` |
| `puesto_id` [§21] | uuid | no | FK compuesta `(puesto_id, empresa_id)` → `planilla.puestos` (`no action`); índice `(puesto_id) where vigente_hasta is null` |
| `nombre_del_puesto` [§21] | text | no | 1–80; **foto** del nombre del puesto al crear la condición (libro de salarios); reemplaza `puesto` text |
| `ajustada` [§21] | boolean | no | default `false`; `true` si al crearla algún valor o concepto difiere del puesto (lo pone el caso de uso) |
| `actividad` | text | no | Mínimo |
| `jornada` | text | no | `in ('diurna','mixta','nocturna','parcial')` |
| `horas_semanales` | numeric(4,1) | sí | Obligatorio con `parcial`; `> 0` y `< 48` |
| `tipo_de_pago` [§21] | text | no | `in ('sueldo','jornal','destajo','mixto')` (reemplaza `remuneracion`) |
| `clase_de_trabajo` [§22] | text | no | `in ('manual','intelectual','domestico')`; copiada del puesto (D22-10); con grupo `mensual` y `manual`, aviso `periodo_de_pago_mayor_al_legal` |
| `salario_base` | numeric(14,2) | sí | `>= 0`; obligatorio salvo `destajo` |
| `unidad_del_salario` | text | sí | `in ('mes','quincena','semana','dia','hora')`; con el salario; check por tipo de pago (§21.3) |
| `destino_del_costo` | text | no | `in ('administracion','ventas','produccion')` |

### 5.11 `planilla.conceptos_de_condicion`

`condicion_id` (`cascade`), `concepto_id` (`no action`), `valor numeric(14,4) null`, `cantidad numeric(10,2) null`,
`consentimiento_en date null` (obligatorio con `especie_alimentos_campo`, dominio; C1), `localidad_id` y (P-7 = b)
`grupo_de_pago_id` copiados con FK compuesta a `condiciones` y alcance restrictivo (S4). PK `(condicion_id, concepto_id)`.
Check de dominio: no admite conceptos `sistema`, salvo el ISR (`monto_mensual`, C10). **[§22]** Se revierte la excepción
de §21.3: la bonificación incentivo, el séptimo día y el asueto pagado los pone el motor y **no** se guardan aquí
(`concepto_de_sistema`). **[§21]** Suma `del_puesto boolean not null default false` (la línea vino del puesto;
la usa «Aplicar a condiciones vigentes»).

### 5.10b `planilla.puestos` y `planilla.conceptos_de_puesto` [§21]

Detalle en §21.3 (con `clase_de_trabajo` y `tipo_de_contrato` [§22]). Cuadrillas (`cuadrillas`, `jornadas_de_cuadrilla`
y, **[§22]**, `asistentes_de_jornada`; ya no `liquidaciones_de_cuadrilla` ni `pagos_de_liquidaciones`): §21.6.

### 5.12 `planilla.grupos_de_pago` (y `accesos_a_grupos_de_pago` si P-7 = b)

`codigo`, `nombre` (únicos), `periodicidad`, `fecha_ancla date not null` (en todo grupo; su día de la semana es el inicio
de la semana del séptimo, [§22] D22-5), `localidad_id null` (FK compuesta; `politicaPorAlcanceOpcional`),
`activo` (sin `confidencial`, S5). Si P-7 = b, la tabla de accesos estándar (`politicasDeTablaDeAccesos`) con el
recurso `planilla.grupos-de-pago` en `recursosConAlcance` y el disparador `core.asignar_registro_al_creador`.

### 5.13 `planilla.planillas`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `numero`, `anio` | integer, smallint | no | Correlativo por empresa y año; único |
| `grupo_de_pago_id` | uuid | no | FK compuesta |
| `tipo` | text | no | `in ('ordinaria','complementaria','aguinaldo','bono_14','finiquito','vacaciones')` (los cuatro últimos, check de dominio hasta fase 2) |
| `complementa_a` | uuid | sí | FK compuesta `(complementa_a, empresa_id)` a otra planilla; obligatorio con `complementaria` |
| `desde`, `hasta` | date | no | `hasta >= desde`, máximo 31 días |
| `fecha_de_pago`, `fecha_de_devengo` | date | no | Devengo = `hasta` por omisión |
| `mes_de_seguridad_social` | date | no | Primer día del mes (check) |
| `estado` | text | no | `in ('borrador','calculada','aprobada','pagada','anulada')` |
| `calculada_por`, `calculada_en` | uuid, timestamptz | sí | Con `calculada` en adelante |
| `aprobada_por`, `aprobada_en`, `motivo_bajo_minimo` | uuid, timestamptz, text | sí | FK `core.usuarios` |
| `motivo_sin_documento` [§22] | text | sí | 10–300; lo exige el dominio al aprobar si algún recibo pasa `planilla.sin_dpi.dias_por_anio` (P-15, D22-16) |
| `aprobada_por_la_misma_persona` | boolean | no | default `false`; check `aprobada_por is null or aprobada_por <> calculada_por or aprobada_por_la_misma_persona` (S2) |
| `anulada_por`, `anulada_en`, `fecha_de_anulacion`, `motivo_de_anulacion` | | sí | Los cuatro juntos |
| `total_devengado`, `total_descuentos`, `total_neto`, `total_aportes`, `total_provisiones` | numeric(14,2) | no | default 0 |
| `localidad_id` | uuid | sí | La del grupo |

Único parcial `(empresa_id, grupo_de_pago_id, desde)` donde `tipo = 'ordinaria' and estado <> 'anulada'`. Índices `(grupo_de_pago_id, desde)`, `(mes_de_seguridad_social)`.

**`planilla.intervinientes_de_planilla`** [S1]: `planilla_id` (FK compuesta, `cascade` solo en borrador), `usuario_id` (FK
`core.usuarios`), `papel in ('novedad','ajuste','calculo','trabajadores','alta_de_trabajador','cambio_de_cuenta',
'cambio_de_salario','novedad_de_monto','reparto_de_cuadrilla')` (**[§22]** `reparto_de_cuadrilla`: quien repartió una
jornada cuyas novedades entran en la planilla; agregar nombres a una cuadrilla es la vía del trabajador fantasma),
`referencia_id uuid null` (trabajador, novedad o jornada), `localidad_id` (alcance). PK
`(planilla_id, usuario_id, papel, referencia_id)` con `nulls not distinct`. Lo llenan los casos de uso y el cálculo; el
disparador de aprobación rechaza `aprobada_por` presente aquí salvo `aprobada_por_la_misma_persona`. Solo `insert` y
`delete` mientras la planilla está en borrador o calculada.

### 5.14 `planilla.novedades`

`trabajador_id`, `localidad_id`, `grupo_de_pago_id` (P-7 = b), `fecha`, `clase` (§3.8), `motivo_de_ausencia null`, `concepto_id null` (`(clase =
'ausencia') = (concepto_id is null)`), `cantidad numeric(10,2) null`, `monto numeric(14,2) null` (uno de los dos según la
clase), `origen in ('manual','cultivos','ganaderia','cuadrilla')` [§22], `modulo_de_origen`, `documento_de_origen_id`,
**`asistente_id uuid null`** [§22] (FK compuesta `(asistente_id, empresa_id)` → `asistentes_de_jornada`, `no action`;
check `(origen = 'cuadrilla') = (asistente_id is not null)`), `planilla_id null` (tomada), `estado in
('vigente','anulada')`, `observaciones`. Único parcial `(empresa_id, modulo_de_origen, documento_de_origen_id,
trabajador_id, concepto_id)` donde vigente; **[§22]** único parcial `(asistente_id, concepto_id)` donde vigente (un
asistente da a lo sumo una novedad de días y una de unidades). Índices `(trabajador_id, fecha)`, `(planilla_id)`,
`(asistente_id)`.

### 5.15 `planilla.recibos`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `planilla_id` | uuid | no | `cascade` solo mientras sea borrador (disparador) |
| `numero` | integer | no | Correlativo por empresa y año |
| `trabajador_id`, `relacion_id`, `condicion_id` | uuid | no | Foto de con qué se calculó |
| `grupo_de_pago_id`, `localidad_id`, `departamento_id` | uuid | no/no/sí | Alcance y reporte |
| `periodo` | daterange | no | El de la planilla; exclusión `(trabajador_id =, grupo_de_pago_id =, periodo &&)` donde `tipo = 'ordinaria' and vigente` (columnas `tipo_de_planilla` y `vigente` copiadas) |
| `afiliado_igss` | boolean | no | Foto |
| `cotiza_igss` [§22] | boolean | no | Foto: afiliado y empresa `inscrita` o `en_tramite` (D22-19); check `not cotiza_igss or afiliado_igss`. La declaración del IGSS y el reporte de sueldos no deducibles (D22-20) se basan en ella |
| `sin_documento` [§22] | boolean | no | Foto: el tercero no tenía DPI al calcular. Suma de `dias_pagados` por trabajador y año para el control de P-15; índice parcial `(trabajador_id) where sin_documento` |
| `dias_pagados`, `dias_laborados` | numeric(5,2) | no | |
| `base_seguridad_social`, `base_isr`, `base_ordinaria`, `base_indemnizacion`, `base_vacaciones` | numeric(14,2) | no | |
| `devengado`, `descuentos`, `neto`, `aportes`, `provisiones` | numeric(14,2) | no | `neto = devengado − descuentos`, `neto >= 0` |
| `avisos` | jsonb | no | Lista de `{ codigo, detalle }` (sin montos de otros recibos) |
| `estado_de_pago` | text | no | `in ('pendiente','pagado','sin_pago')` (sin_pago si neto = 0) |

Único `(id, localidad_id, grupo_de_pago_id, empresa_id)`: destino de las FK compuestas de las tablas hijas (S4).

### 5.16 `planilla.lineas_de_recibo`

`recibo_id` (`cascade`), `concepto_id`, `tipo`, `naturaleza` y las seis afectaciones (**foto**), `cantidad numeric(10,2)
null`, `valor numeric(14,4) null`, `base numeric(14,2) null`, `monto numeric(14,2) not null >= 0`, `origen in
('condicion','novedad','descuento_programado','sistema','ajuste_manual')`, `novedad_id null`, `descuento_programado_id
null`, `parametro_id null` (el parámetro legal usado), `motivo_de_ajuste null` (obligatorio con `ajuste_manual`),
`pendiente_no_descontado numeric(14,2) default 0`, **`semana_desde date null`** [§22] (inicio de la semana de trabajo de
una línea de séptimo día o de asueto; check: solo con esos conceptos, dominio), `localidad_id` y `grupo_de_pago_id`
copiados del recibo (FK compuesta;
alcance restrictivo, S4). `novedad_id` y `descuento_programado_id` como FK compuestas con `empresa_id`. Índices
`(recibo_id, localidad_id, grupo_de_pago_id)`, `(descuento_programado_id)`, `(novedad_id)`.

### 5.17 `planilla.costos_de_recibo`

`recibo_id`, `localidad_id` y `grupo_de_pago_id` **del recibo** (FK compuesta; alcance, S4), `destino in
('administracion','ventas','produccion')`, `localidad_de_destino_id` (la del costo, que con labores puede ser otra; FK
compuesta a `empresas.localidades`), `departamento_id null`, `modulo_de_rubro
null in ('cultivos','ganaderia')`, `labor_id null` (FK compuesta a `cultivos.labores (id, empresa_id)`, `usaTablasDe`;
`no action`), `jornales numeric(8,2) null`, `salarial numeric(14,2)`, `cargas numeric(14,2)`. Check `labor_id` solo con
`cultivos`. Σ por recibo = devengado + aportes + provisiones (dominio y prueba).

### 5.18 `planilla.descuentos_programados`

`cuenta_id`, `trabajador_id`, `localidad_id`, `grupo_de_pago_id` (P-7 = b), `concepto_id`, `clase` (§3.10), `monto_total
null`, `cuota null`, `porcentaje null` (exactamente una forma de cuota; total opcional para embargos por plazo indefinido),
`fecha_de_inicio`, `fecha_de_orden null`, `numero_de_orden null` (obligatorios en embargos), `beneficiario_tercero_id null`
(FK compuesta `(beneficiario_tercero_id, cuenta_id)` → `terceros.terceros (id, cuenta_id)`, S11),
`autorizacion_escrita boolean` (obligatoria en voluntarios), `estado in ('vigente','terminado','anulado')`, `motivo`. El
saldo se calcula. Auditoría permanente (los embargos son órdenes judiciales).

### 5.19 `planilla.pagos` y `planilla.pagos_de_recibos`

`pagos`: `numero` (correlativo), `forma in ('transferencia','cheque','efectivo','efectivo_sin_banco')`, `fecha`, `monto`,
`movimiento_id null` (FK `bancos.movimientos (id, empresa_id)`, `usaTablasDe`), `retiro_id null`, `pagador text null`,
`estado in ('vigente','anulado')`, `fecha_de_anulacion`, `motivo_de_anulacion`. Checks por forma (movimiento con
transferencia y cheque; retiro con efectivo; pagador con efectivo sin banco).
`pagos_de_recibos`: `pago_id`, `recibo_id`, `localidad_id` y `grupo_de_pago_id` del recibo (FK compuesta; alcance, S4),
`monto` (= neto del recibo, disparador; S16), `vigente boolean`, `entregado_en`, `entregado_por` (marca del custodio en
efectivo, S14), **`constancia text null`** [§22] (`in ('firma','huella')`; check `(entregado_en is null) = (constancia is
null)`; D22-17); único parcial `(recibo_id)` donde vigente (un recibo se paga una vez). `pagos.monto` = Σ de sus recibos
vigentes (disparador diferido, S16).

### 5.20 `planilla.retiros_de_efectivo`

Como `cuentas_por_pagar.retiros_de_efectivo` (CP4-E): `numero`, `forma in ('cheque','nota_de_debito')`, `movimiento_id`,
`custodio text`, `custodio_usuario_id null`, `fecha`, `monto`, `estado in ('abierto','liquidado','anulado')`,
`sobrante`, `movimiento_de_deposito_id null`, `faltante`, `motivo_de_faltante`, `fecha_de_anulacion`. Lo repartido no pasa
del monto (dominio con `for update` del retiro).

### 5.21 `planilla.declaraciones_de_igss`

`mes date` (primer día; único por empresa donde no anulada), `estado in ('preparada','presentada','pagada','anulada')`,
`trabajadores integer`, `base`, `laboral`, `patronal`, `irtra`, `intecap`, `total` (numeric(14,2)), `numero_de_planilla_igss
null`, `fecha_de_presentacion null`, `pago_movimiento_id null` (FK Bancos), `observaciones`.

### 5.22 `planilla.saldos_iniciales` (carga inicial, §8)

`trabajador_id`, `relacion_id`, `fecha_de_corte`, `ordinario_desde_dic` y `ordinario_desde_jul` (acumulados para aguinaldo y
bono 14), `promedio_ultimos_6_meses`, `dias_de_vacaciones_pendientes numeric(5,2)`, `provision_aguinaldo`,
`provision_bono_14`, `provision_vacaciones`, `provision_indemnizacion`, `isr_retenido_en_el_anio`, `localidad_id` y
`grupo_de_pago_id` copiados de la relación (FK compuesta; alcance, S4). Único por relación.

### 5.23 Reservadas para fase 2

`periodos_de_vacaciones`, `goces_de_vacaciones`, `finiquitos`, `tramos_isr`, `proyecciones_isr`. No se crean en fase 1.

### 5.24 Privilegios (`restricciones-de-planilla.ts`)

| Tabla | Sin | Columnas que se pueden actualizar |
|---|---|---|
| `parametros_legales`, `salarios_minimos`, `circunscripciones`, `escala_de_suspension_sin_igss` [§22], `asuetos_laborales` [§22] | `update`, `delete` | — |
| `jornadas_de_cuadrilla` [§21.6, §22] | `delete` (se anulan) | `estado`, `observaciones`, `fecha_de_anulacion`, `motivo_de_anulacion` |
| `trabajadores` [§22] | Ninguno | Todas **salvo** `mayoria_declarada_por`, `mayoria_declarada_en`, `cuenta_id` y `tercero_id` (privilegio por columna: la declaración no se reescribe) |
| `lineas_de_recibo`, `costos_de_recibo` | `update` (se reescriben al recalcular: `delete` + `insert` en borrador; el disparador protege las aprobadas) | — |
| `planillas`, `recibos` | Ninguno (`delete` hace falta para descartar un borrador; el disparador rechaza el resto) | Todas |
| `pagos` | `delete` | `estado`, `fecha_de_anulacion`, `motivo_de_anulacion` (S10) |
| `pagos_de_recibos` | `delete` | `vigente`, `entregado_en`, `entregado_por`, `constancia` [§22] |
| `retiros_de_efectivo` | `delete` | `estado`, `sobrante`, `faltante`, `motivo_de_faltante`, `movimiento_de_deposito_id`, `fecha_de_anulacion` |
| `declaraciones_de_igss` | `delete` | `estado`, `numero_de_planilla_igss`, `fecha_de_presentacion`, `pago_movimiento_id`, `observaciones` |
| Las demás | `null` (sin restricción) | — |

Disparador `planilla.proteger_planilla_cerrada` (migración `--custom`): rechaza `update`/`delete` sobre `recibos`,
`lineas_de_recibo`, `costos_de_recibo` e `intervinientes_de_planilla` cuya planilla no esté en `borrador` o `calculada`;
en `planillas`, rechaza cambios de estado no permitidos y cambiar totales, `calculada_por`, `aprobada_por`, período y
grupo fuera de borrador o calculada, y aprobar con un interviniente (S1).

**Disparadores hermanos [S10]** (la misma migración):

| Tabla | Rechaza |
|---|---|
| `novedades` | Cambiar o borrar una novedad tomada por una planilla aprobada, pagada o anulada (salvo liberar `planilla_id` al anular la planilla) |
| `descuentos_programados` | Cambiar `monto_total`, `cuota`, `porcentaje`, `beneficiario_tercero_id`, `clase`, número y fecha de la orden si ya tiene líneas en planillas aprobadas (solo `estado` y `motivo`) |
| `condiciones`, `conceptos_de_condicion` | Cambiar `salario_base`, `puesto_id`, `nombre_del_puesto`, `tipo_de_pago`, conceptos o valores de una condición con recibos (solo `vigente_hasta`, que se pone al crear la siguiente) [§21] |
| `jornadas_de_cuadrilla`, `asistentes_de_jornada` [§21.6, §22] | Anular una jornada, o cambiar o borrar un asistente, si alguna de sus novedades (`novedades.asistente_id`) está tomada por una planilla calculada, aprobada, pagada o anulada; agregar asistentes a una jornada anulada o de una cuadrilla de contratista |
| `declaraciones_de_igss` | Cambiar las cifras de una declaración presentada o pagada |
| `pagos_de_recibos` | `monto` distinto del `neto` del recibo (S16) |

**Funciones `security definer` [S12]** (`0003 --custom`): `cultivos.jornales_del_periodo` (en Cultivos),
`planilla.labor_en_planilla_aprobada(labor_id)`, `planilla.trabajadores_para_elegir(...)`,
`planilla.tercero_con_trabajador_activo(tercero_id)` y, **[§22]**, `planilla.posibles_duplicados(personas jsonb)`
(recibe hasta 200 `{ nombres, apellidos, sexo, departamento, municipio }` y devuelve por posición solo un booleano;
compara con todos los trabajadores de la empresa, aunque estén fuera del alcance del usuario, sin decir cuál ni dónde). Reglas para todas: la empresa sale de
`current_setting('app.empresa_id')` (la cuenta, de `app.cuenta_id` en la última), nunca de un parámetro; `set search_path
= pg_catalog, <esquema>`; `revoke execute ... from public` y `grant` solo a `arrancar_app`; devuelven lo mínimo (booleano,
id, nombre o código; nunca montos, DPI ni cuenta). `trabajadores_para_elegir` respeta el alcance de localidad (y de grupo si
P-7 = b). Una prueba por función con dos empresas de dos cuentas.

### 5.25 Migraciones y datos existentes

`0001_planilla` (tablas), `0002_semilla_parametros` (`--custom`: valores 2026, mínimos de §5.2, circunscripciones y la
escala de suspensión [§22]), `0003_proteccion`
(`--custom`: disparadores, exclusiones y funciones `security definer`), `0004_auditoria_permanente` (`--custom`). Fuera
del módulo: Terceros suma `unique (id, cuenta_id)` (PL-0d) y el core, `core.es_superacceso_de_la_transaccion()` (PL-0a).
Sin datos existentes que convertir. Los jornales ya registrados en Cultivos (si Cultivos se programa antes) quedan con su tarifa: el
cambio de origen es por fecha (§3.14).

## 6. Reglas (un caso de uso por acción)

| Grupo | Casos de uso |
|---|---|
| Parámetros | `AgregarParametroLegal`, `AgregarSalarioMinimo`, `AgregarCircunscripcion`, `AgregarEscalonDeSuspension` [§22], `AgregarAsuetoLaboral` [§22] (soporte) |
| Empresa | `GuardarDatosPatronales`; **[§22]** `CrearFiestaLocal`, `EditarFiestaLocal`, `InactivarFiestaLocal`, `EliminarFiestaLocal` (sin planillas calculadas que la usaran: si no, inactivar) |
| Conceptos | `SembrarConceptosDeLey`, `CrearConcepto`, `EditarConcepto`, `AjustarAfectaciones`, `InactivarConcepto`, `ReactivarConcepto`, `EliminarConcepto` (sin uso), `ProbarFormula` (evalúa con datos de ejemplo, sin guardar) |
| Trabajadores | `CrearTrabajador` (con su primera relación y condición), `EditarTrabajador`, `CambiarAfiliacion` (auditada), `IniciarRelacion` (reingreso), `TerminarRelacion`, `AnularTerminacion` (si no hay planillas posteriores), `EliminarTrabajador` (sin recibos) |
| Condiciones | `CrearCondicion` (cierra la anterior; copia el puesto, §21.2), `CorregirCondicion` (sin recibos), `EliminarCondicion` (sin recibos; reabre la anterior) |
| Puestos [§21] | `CrearPuesto`, `EditarPuesto`, `InactivarPuesto`, `ReactivarPuesto`, `EliminarPuesto` (sin condiciones), `CondicionesVigentesDelPuesto` (consulta), `AplicarPuestoACondiciones` |
| Alta rápida y cuadrillas [§21, §22] | `AltaRapidaDeTrabajadores` (lote, con los datos mínimos de D22-17 y el aviso `posible_duplicado`), `CompletarDatosDelTrabajador`, `CrearCuadrilla`, `EditarCuadrilla`, `CerrarCuadrilla`, `RegistrarJornadasDeCuadrilla`, `AnularJornadaDeCuadrilla`, **`RepartirJornada`** (asistentes con nombre y sus novedades; reemplaza `IdentificarIntegrantes`; puede dar de alta rápida a los que falten en la misma transacción) |
| Grupos | `CrearGrupo`, `EditarGrupo`, `InactivarGrupo`, `ReactivarGrupo`, `EliminarGrupo` |
| Planillas | `CrearPlanilla`, `CrearComplementaria`, `AgregarTrabajadorAPlanilla`, `QuitarTrabajadorDePlanilla`, `CalcularPlanilla`, `AjustarLinea`, `VolverABorrador`, `AprobarPlanilla`, `AnularPlanilla`, `DescartarPlanilla` (borrador o calculada), `CambiosDesdeLaUltimaAprobada` (consulta para la ficha de aprobación, S1) |
| Novedades | `RegistrarNovedades` (lote, para la grilla y el celular), `AnularNovedad`, `TraerJornalesDeCultivos` |
| Descuentos | `CrearDescuento`, `EditarDescuento` (sin aplicaciones), `TerminarDescuento`, `AnularDescuento`, `RegistrarAnticipo` |
| Pagos | `PagarPorTransferencia`, `PagarConCheques`, `AbrirRetiro`, `RepartirRetiro`, `MarcarEntregado` (solo el custodio), `LiquidarRetiro`, `AnularRetiro`, `PagarSinBanco`, `AnularPago`, `PagarRetencionATercero`, `PagarIsrRetenido`, `GenerarArchivoDeBanca` (auditado) |
| IGSS | `PrepararDeclaracion`, `MarcarPresentada`, `PagarDeclaracion`, `AnularDeclaracion` |
| Carga | `CargarSaldosIniciales` (Excel, con la carga de la empresa abierta) |

Validaciones comunes: la persona y sus fechas existen en la relación; la localidad es visible y activa; nada con fecha en un
período contable cerrado; montos en centavos; todo lo que cambia estado o borra va a la auditoría (§10.2).

## 7. Cálculos (dominio puro, con pruebas)

- `naturalezas.ts`: la matriz de §3.2 (una prueba por fila con su fuente).
- `formula/`: analizador, árbol, evaluador y detector de ciclos (pruebas: precedencia, límites, división entre cero, ciclo
  directo e indirecto, nodos prohibidos).
- **[§22]** `calculo/septimo.ts` (semana de trabajo desde la fecha ancla, divisor 5 o 6, proporcional, tope del promedio,
  semana entre dos planillas) y `calculo/asuetos.ts` (calendario del core + `asuetos_laborales` + fiesta local, medio día,
  promedio de la semana anterior); los ejemplos de §22.3 son casos de prueba obligatorios.
- `calculo/dias.ts`, `calculo/bonificacion.ts` (tope mensual con varias planillas; **[§22]** por día pagado ÷ 30 y la
  opción de jornada parcial), `calculo/cuotas.ts` (**[§22]** sin cuotas con empresa `no_inscrita`),
  `calculo/provisiones.ts`, `calculo/prelacion.ts` (embargos con y sin alimentos, neto inembargable), `calculo/minimo.ts`
  (jornada parcial, destajo, especie), `calculo/reparto-de-costo.ts` (proporción por jornales, días sin labor, redondeo que
  cuadra al centavo), `calculo/motor.ts` (orquesta un recibo; Template Method no hace falta: es una tubería de pasos).
- Casos de referencia del contador (§18): mensual con sueldo y bonificación; jornalero semanal con séptimo día y horas extra;
  destajista bajo el mínimo; sin IGSS; embargo de alimentos más un judicial (con las dos lecturas de C12); cambio de
  condición a mitad de quincena; jornalero con alimentos en especie (actividad agrícola y no agrícola, C1); mes con
  vacaciones gozadas en el promedio (C6); ISR mensual en cuatro planillas semanales (C10); suspensión sin IGSS (C11).

## 8. Carga inicial (EM-2)

- Planilla responde `empresas.revisar_cierre_de_carga`: avisa si hay trabajadores activos sin saldo inicial cuando la fecha de
  alta es anterior al corte.
- Excel «Saldos iniciales de planilla» (Administración, con la carga abierta): acumulados para aguinaldo y bono 14,
  promedio de seis meses, vacaciones pendientes, provisiones al corte e ISR retenido del año. Las provisiones al corte son
  saldos de los auxiliares de Contabilidad (`saldos_de_auxiliares`), contra el puente de apertura.

## 9. Integración (`core/contratos/planilla.contratos.ts`)

### 9.1 Mediador

| Mensaje | Tipo | Planilla | Para qué |
|---|---|---|---|
| `bancos.registrar_nota_de_origen`, `emitir_cheque_de_origen`, `anular_movimiento_de_origen`, `medios_de_pago`, `evaluar_aprobacion` | orden | pide | Pagos, retiros, IGSS, ISR, terceros |
| `bancos.movimiento_por_cambiar` | aviso | escucha | Rechaza cambiar un movimiento de un pago vigente |
| `cultivos.jornales_del_periodo`, `asignar_costo_de_planilla`, `anular_costo_de_planilla` | orden | pide | §3.14 |
| `cultivos.labor_por_anular` | aviso | escucha | Rechaza con `labor_en_planilla_aprobada` (por función `security definer`, sin montos) |
| `contabilidad.estado_de_la_fecha` | orden | pide | Aprobar, anular, pagar |
| `contabilidad.llaves_de_enlace`, `saldos_de_auxiliares`, `revisar_cierre` | pregunta | responde | Enlaces por concepto; auxiliares; cierre del mes con planillas calculadas sin aprobar o retiros abiertos |
| `empresas.revisar_cierre_de_carga` | pregunta | responde | §8 |
| `terceros.tercero_por_inactivar` / `por_eliminar` (si existen) | aviso | escucha | Rechaza con trabajador activo o recibos |
| `planilla.trabajadores_para_elegir` | orden | atiende | Para Cultivos (selector de trabajadores en la labor, sin montos) |

### 9.2 Eventos (por `PublicadorDeEventos`, dentro de la transacción; dinero en centavos)

| Evento | Datos |
|---|---|
| `planilla.planilla_aprobada` / `planilla_anulada` | `planillaId`, `tipo`, `fechaDeDevengo`, `fechaDeAnulacion`, líneas agregadas `{ conceptoId, tipo, naturaleza, destino, localidadId, moduloDeRubro, montoCentavos }`, retenciones por beneficiario, totales por pasivo |
| `planilla.pago_registrado` / `pago_anulado` | `pagoId`, `forma`, `movimientoId`, `retiroId`, `montoCentavos`, recibos `{ reciboId, trabajadorId, montoCentavos }` |
| `planilla.retiro_abierto` / `retiro_liquidado` / `retiro_anulado` | `retiroId`, `montoCentavos`, `sobranteCentavos`, `faltanteCentavos` |
| `planilla.declaracion_pagada` / `pago_de_declaracion_anulado` | `declaracionId`, `mes`, montos por cuota |
| `planilla.anticipo_entregado` / `anticipo_anulado` | `descuentoId`, `trabajadorId`, `montoCentavos` |

Los eventos llevan montos agregados por concepto y destino, **no** el detalle por trabajador salvo en los de pago (el
auxiliar de sueldos por pagar lo necesita) y en las líneas de provisión y de naturalezas con `cancela_provision`, que
llevan `trabajadorId` porque el auxiliar de provisiones es por trabajador (C2). Nunca llegan al cliente, y el registro de
eventos del core no se lee por ninguna ruta general (S13).

### 9.3 Partidas que hará Contabilidad (paso PL-CT; las valida el contador)

| Evento | Debe | Haber |
|---|---|---|
| Planilla aprobada | `planilla_administracion` / `planilla_ventas` (llave: concepto) por ingresos, aportes y provisiones de esos destinos; `mano_de_obra_por_asignar` por los de producción; **los ingresos con `cancela_provision` (aguinaldo, bono 14, vacaciones gozadas o compensadas, indemnización) cargan su provisión** y solo la diferencia entre lo pagado y el saldo provisionado del trabajador va al gasto o al costo [C2] | `sueldos_por_pagar` (neto), `cuotas_de_seguridad_social_por_pagar` (laboral + patronal + IRTRA + INTECAP), `isr_de_asalariados_por_pagar`, `retenciones_a_terceros_por_pagar` (embargos, préstamos, sindicato), `cuentas_por_cobrar_a_empleados` (anticipos descontados), `provision_aguinaldo`, `provision_bono_14`, `provision_vacaciones`, `provision_indemnizacion` |
| Costo asignado por Cultivos | `cultivos_en_proceso` / `plantaciones_en_formacion` | `mano_de_obra_por_asignar` |
| Pago (transferencia, cheque, efectivo del retiro) | `sueldos_por_pagar` | `cuenta_bancaria` / `efectivo_para_planilla` |
| Retiro abierto / sobrante depositado / faltante | `efectivo_para_planilla` / `cuenta_bancaria` / `cuentas_por_cobrar_a_empleados` o `perdidas_no_deducibles` | `cuenta_bancaria` / `efectivo_para_planilla` / `efectivo_para_planilla` |
| Pago sin banco | `sueldos_por_pagar` | `caja_general_de_planilla` |
| Declaración pagada | `cuotas_de_seguridad_social_por_pagar` | `cuenta_bancaria` |
| Anticipo entregado | `cuentas_por_cobrar_a_empleados` | `cuenta_bancaria` / efectivo |

**[C2] Sin doble cargo de prestaciones.** El motor provisiona cada mes contra gasto; si al pagar el aguinaldo se cargara
otra vez el gasto, quedaría dos veces. Por eso: (1) la regla de Contabilidad para las naturalezas con `cancela_provision`
carga `provision_*` hasta el saldo del auxiliar del trabajador y el exceso al gasto o costo de su destino (el defecto, si
sobra provisión, se queda para el ajuste del cierre); (2) el sueldo del trabajador mensual durante sus días de goce se
registra con la naturaleza `vacaciones_gozadas` (la planilla parte los días del período entre `salario_ordinario` y
`vacaciones_gozadas` con una novedad de goce), así la misma regla lo carga contra la provisión, sin reclasificar a mano;
(3) esta regla entra en **PL-CT de la fase 1**, no en la fase 2: si el módulo sale antes de diciembre, el aguinaldo (50 %
en diciembre, Decreto 76-78) se paga con una complementaria y un concepto manual de naturaleza `aguinaldo` (P-3). PL-CT lo
prueba con un caso de provisión parcial.
Con la opción C16, `provision_cuotas_omitidas` va contra `gasto_no_deducible_de_planilla` (rol nuevo).

Anulaciones: la partida contraria con la fecha de la anulación. Los roles de pasivo con auxiliar (sueldos por pagar por
trabajador, cuotas por mes, provisiones por trabajador) cumplen el criterio del contador de 2026-11-23. La diferencia NIIF de
la provisión de indemnización (D5) queda como nota para `contabilidad.marcos` (fase 2).

## 10. Permisos, auditoría, errores y configuración

### 10.1 Permisos (PLAN §3.5)

| Recurso | Permisos |
|---|---|
| Parámetros legales | `planilla.parametros.ver` (todos), `planilla.parametros.gestionar` (`soloSuperacceso`) |
| Datos patronales | `planilla.datos-patronales.ver`, `.editar` |
| Conceptos | `planilla.conceptos.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar`, **`.ajustar-afectaciones`** |
| Trabajadores (con relaciones y condiciones) | `planilla.trabajadores.ver`, `.crear`, `.editar` (incluye terminar la relación y nuevas condiciones), `.eliminar`, `.importar`, `.exportar`; **`.cuenta-bancaria`** (ver completa y cambiar la cuenta del trabajador, separado de editar; S1, S13) |
| Grupos de pago | `planilla.grupos-de-pago.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar`, `.asignar` (si P-7 = b) |
| Puestos [§21] | `planilla.puestos.ver`, `.crear`, `.editar` (incluye inactivar y reactivar), `.eliminar`, `.importar`, `.exportar`, **`.aplicar`** (aplicar a condiciones vigentes; además exige `montos.ver`). Los montos del puesto siguen `planilla.montos.ver` |
| Cuadrillas [§21.6] | `planilla.cuadrillas.ver`, `.crear`, `.editar` (incluye cerrar), `.eliminar` (sin jornadas); registrar jornadas = `.crear`; **[§22]** repartir una jornada = `.crear` **y** `planilla.novedades.crear` (crea novedades); alta rápida = `planilla.trabajadores.crear` |
| Fiestas locales [§22] | `planilla.fiestas-locales.ver`, `.crear`, `.editar` (incluye inactivar), `.eliminar`, `.importar`, `.exportar` |
| Escala de suspensión y asuetos laborales [§22] | Como los parámetros: `planilla.parametros.ver` y `.gestionar` (`soloSuperacceso`) |
| Planillas | `planilla.planillas.ver`, `.crear`, **`.calcular`** (incluye novedades y traer jornales), **`.aprobar`**, **`.ajustar-linea`**, **`.anular`** |
| Novedades | `planilla.novedades.ver`, `.crear` (incluye anular las no tomadas) |
| Descuentos | `planilla.descuentos.ver`, `.crear`, `.editar`, `.anular`, `.importar`, `.exportar`; el detalle de un embargo (tipo, beneficiario, número de orden) según P-14: **`planilla.embargos.ver`** (recomendado) o `montos.ver` (S13) |
| Pagos | `planilla.pagos.ver`, **`.pagar`** (transferencia, cheque, retiro, sin banco), **`.anular`** |
| IGSS | `planilla.declaraciones.ver`, `.preparar`, `.presentar`, `.pagar`, `.anular` |
| Montos | **`planilla.montos.ver`**: sin él, trabajadores, condiciones, planillas, recibos, novedades de monto, descuentos y reportes salen **sin montos** (como `cultivos.costos.ver`); calcular, aprobar, registrar novedades de monto, `recibos.pdf` e importar trabajadores con salario o cuenta lo exigen. **[S6]** Se aplica con **un único proyector de DTO por recurso** que separa los campos de dinero (lo usan controladores, reportes, exportación, PDF, avisos y errores), y una **prueba de contrato** recorre todas las rutas GET y de exportación de `/planilla` con un usuario sin `montos.ver` y falla si aparece un campo de dinero o una cifra en `avisos` o `detalles` |
| Saldos iniciales | `planilla.saldos-iniciales.importar` (con `.montos.ver`) |
| Reportes | `planilla.reportes.ver`, `.exportar` (los de montos exigen `montos.ver`) |

Alcance: `empresas.localidades` (trabajadores, relaciones, condiciones, novedades, recibos, descuentos) y, si P-7 = b, el de
grupos de pago. Calcular, aprobar o anular una planilla exige ver **todos** sus recibos (si el usuario no ve alguna
localidad o grupo del período: `planilla_fuera_de_alcance`).

### 10.2 Auditoría (en la unidad de trabajo; recursos **permanentes**: `planilla.puestos` [§21], `planilla.cuadrillas` [§21], `planilla.fiestas-locales` [§22], `planilla.conceptos`, `planilla.trabajadores`, `planilla.condiciones`, `planilla.planillas`, `planilla.descuentos`, `planilla.pagos`, `planilla.declaraciones`, `planilla.datos-patronales`, `planilla.parametros`)

| Caso de uso | `accion` | `anterior` |
|---|---|---|
| Eliminar o inactivar/reactivar concepto, grupo, trabajador, condición, puesto [§21], cuadrilla [§21] | `eliminar` / `inactivar` / `reactivar` | DTO completo (con montos; quien no tiene `montos.ver` lo ve sin `anterior`, abajo) |
| `AjustarAfectaciones`, `CambiarAfiliacion`, `GuardarDatosPatronales`, `AjustarLinea` | `corregir` | Antes y después, con motivo |
| `TerminarRelacion`, `AnularTerminacion` | `cerrar` / `reabrir` | Relación |
| `AprobarPlanilla` | `autorizar` | Totales y, si hubo, el motivo bajo el mínimo |
| `AnularPlanilla`, `DescartarPlanilla`, `AnularPago`, `AnularRetiro`, `AnularDescuento`, `AnularDeclaracion`, `AnularNovedad` | `anular` / `eliminar` | DTO |
| **[S1, S15]** `CrearTrabajador`, `EditarTrabajador` (en especial la cuenta bancaria, enmascarada), `CrearCondicion`, `CorregirCondicion` (salario y conceptos), `EditarConcepto` (valor o fórmula), `RegistrarNovedades` de clase `monto` | `crear` / `corregir` | Antes y después |
| **[S15]** `VolverABorrador`, `MarcarPresentada`, `PagarDeclaracion`, `RegistrarAnticipo`, `PagarPorTransferencia`, `PagarConCheques`, `AbrirRetiro`, `RepartirRetiro`, `MarcarEntregado`, `LiquidarRetiro`, `PagarSinBanco`, `PagarRetencionATercero`, `PagarIsrRetenido`, `GenerarArchivoDeBanca` | `corregir` / `autorizar` / `pagar` | Lo registrado (ids y montos calculados en el servidor) |
| **[§21]** `EditarPuesto` (montos, conceptos, tipo de pago), `AplicarPuestoACondiciones` (una entrada `corregir` en `planilla.puestos` con la vigencia y los ids, más la de cada condición creada en `planilla.condiciones`), `CompletarDatosDelTrabajador`, `AnularJornadaDeCuadrilla` | `corregir` / `anular` | Antes y después |
| **[§22]** `RepartirJornada` (en `planilla.cuadrillas`: asistentes antes y después, con quién y cuántos jornales), `AltaRapidaDeTrabajadores` (cada alta con la declaración de mayoría de edad y su usuario), `EditarCuadrilla` de contratista (número patronal, contrato, medios propios, documento de cobro), fiestas locales | `crear` / `corregir` / `eliminar` | Antes y después |
| **[S2]** Cambios de configuración de Planilla marcados `auditada` | `corregir` | Valor anterior, nuevo y motivo (lo registra el core) |

Los parámetros legales no van aquí: no tienen empresa y se registran en `core.bitacora_superacceso` (S3). Recursos
permanentes nuevos: `planilla.novedades`, `planilla.retiros`, `planilla.configuracion` (este último, en la migración 0030).

**[S15]** La auditoría guarda `anterior` y `despues` con la cuenta bancaria y el DPI **ya enmascarados**. Hoy no existe un
visor general de `core.auditoria` para usuarios de cuenta, así que la regla de «sin montos para quien no tiene
`montos.ver`» se vuelve una regla del core: el registro de recursos con datos sensibles (§4.5) que todo lector futuro
filtra, con una prueba.

### 10.3 Errores nuevos (código propio, familias del core)

`documento_de_identidad_requerido` (reemplaza `tercero_sin_dpi`, C3), `edad_minima`, `isr_sin_nit` (C10),
`especie_no_admitida` (C1), `referencia_de_productividad_requerida` (C5), `formula_resultado_invalido` (S8),
`interviniente_no_puede_aprobar` (S1), `tercero_de_otra_cuenta` (S11), `trabajador_ya_existe` (sin localidad ni datos),
`motivo_sin_igss_requerido`, `relacion_con_traslape`, `condicion_con_traslape`,
`condicion_con_recibos`, `concepto_de_sistema`, `concepto_en_uso`, `naturaleza_no_admite_tipo`, `formula_invalida`,
`formula_con_ciclo`, `formula_division_por_cero`, `afectacion_de_sistema`, `planilla_ya_existe`, `planilla_no_editable`,
`misma_persona_calcula_y_aprueba`, `planilla_fuera_de_alcance`, `motivo_bajo_minimo_requerido`, `mes_de_igss_presentado`,
`periodo_contable_cerrado`, `recibo_ya_pagado`, `retiro_sin_saldo`, `planilla_con_pagos`, `labor_en_planilla_aprobada`,
`descuento_sin_autorizacion`, `montos_sin_permiso` (400 si llegan montos sin `montos.ver`, nunca se ignoran),
`requiere_bancos`, `requiere_cultivos`. **[§21]** `puesto_ya_existe`, `puesto_inactivo`, `puesto_en_uso`,
`concepto_no_admitido_en_puesto`, `aplicacion_con_planilla_aprobada`, `demasiadas_condiciones` (tope de 500 por aplicación),
`cuadrilla_cerrada`, `cuadrilla_con_jornadas`. Avisos (no errores): `puesto_bajo_minimo`, `periodo_de_pago_mayor_al_legal`,
`datos_incompletos`, `jornalero_sin_dias`, `posible_relacion_laboral` (§21.7).
**[§22]** Errores: `mayoria_de_edad_requerida`, `concepto_de_sistema` (también para bonificación, séptimo y asueto en el
puesto o la condición), `jornadas_sin_repartir` (al aprobar), `reparto_no_cuadra` (Σ jornales o unidades de los asistentes
≠ la jornada, o asistentes ≠ personas), `jornada_de_contratista` (repartir una jornada de contratista),
`motivo_sin_documento_requerido`, `cuenta_sin_dpi` (cuenta bancaria a un trabajador sin DPI), `fiesta_local_ya_existe`.
Avisos: `inscripcion_en_tramite`, `septimo_entre_periodos`, `relacion_sin_actividad`, `relacion_vencida`,
`posible_intermediario`, `posible_duplicado`, `dias_sin_dpi_excedidos`, `localidad_sin_fiesta_local`. Se quita
`sin_bonificacion_incentivo`.

### 10.4 Configuración (`configuracion.ts`; solo `empresa` e `instalacion`)

| Clave | Nivel | Predeterminado | Qué hace |
|---|---|---|---|
| `planilla.calculo.dias_por_mes` | empresa | `30` | Divisor del salario mensual (30 o días reales) |
| `planilla.provisiones.indemnizacion` | empresa | `fiscal` | `ninguna`, `fiscal` (8.33 %), `niif` (fase 2) (D5). **Auditada** (S2) |
| `planilla.aprobacion.misma_persona` | empresa | `false` | P-6: permitir que quien calcula apruebe (marcado en la planilla). **Auditada** (S2) |
| `planilla.trabajadores.permitir_sin_igss` | empresa | `true` | D2: con `false`, la empresa no admite trabajadores sin afiliación. **Auditada** (S2) |
| `planilla.contingencia.cuotas_omitidas` | empresa | `revelar` | C16: `revelar` (solo el reporte) o `provisionar` (provisión mensual contra gasto no deducible). **Auditada** |
| `planilla.recibos.texto_al_pie` | empresa | vacío | Texto del recibo (p. ej. «Recibí conforme») |
| `planilla.igss.dia_de_aviso` | empresa | `15` | Desde qué día avisa la declaración pendiente |
| `planilla.isr.pago_antes_del_cierre` | empresa | `bloquear` | PL-10: qué hace pagar el ISR retenido de un mes que todavía no termina: `bloquear` (`mes_no_cerrado`) o `avisar`. **Auditada** (§32) |
| `planilla.isr.mes_de_retencion` | empresa | `pago` | PL-10: mes al que pertenece el ISR retenido de una planilla, el de su fecha de pago (por omisión: la retención se hace al pagar o acreditar, LAT) o el de su fecha de devengo. **Auditada** (su rastro es permanente: `planilla.configuracion` ya está en el catálogo desde la migración 0029 de PL-13). Ver «Respuesta del contador» en §32 |
| `planilla.isr.dia_de_aviso` | empresa | `5` | C9: desde qué día del mes avisa el ISR retenido del mes anterior sin pago (plazo: 10 días hábiles) |
| `planilla.pagos.dias_de_cuenta_reciente` | empresa | `30` | S1: avisa al pagar a una cuenta cambiada hace menos de esos días |
| `planilla.septimo.dias_de_la_semana` [§22] | empresa | `6` | D22-5, P-19: `5` o `6` días de la semana «según costumbre» (divisor del séptimo). **Auditada** |
| `planilla.bonificacion.jornada_parcial` [§22] | empresa | `completa` | P-20: `completa` o `proporcional` (a las horas de la jornada parcial). **Auditada** |
| `planilla.relaciones.dias_sin_actividad` [§22] | empresa | `30` | D22-9, P-21: días sin novedades para el aviso `relacion_sin_actividad` (7 a 365) |
| `planilla.sin_dpi.dias_por_anio` [§21.11, §22] | empresa | `30` | P-15: días pagados sin DPI por persona y año calendario antes de pedir motivo al aprobar (control interno, D22-16). **Auditada**. Reemplaza `planilla.trabajadores.dias_para_completar` de §21.9 |
| `planilla.embargos.base` **[§23: reemplazada, ver §23.3 PL-8]** | instalación | `excedente` | C12: `excedente` (35 % del excedente sobre el mínimo) o `total` (35 % del total sin bajar del mínimo) |
| `planilla.embargos.combinacion` **[§23: reemplazada, ver §23.3 PL-8]** | instalación | `excluyentes` | C12: `excluyentes` (con alimentos no se aplica otro embargo) o `adicional` (porcentaje adicional del parámetro) |
| `planilla.parametros.permitir_edicion_en_soporte` | instalación | `true` | Muestra el panel de parámetros a soporte |

## 11. API (todas con `proteger({ permiso })`; dinero como texto)

`/planilla/parametros` (GET; POST soporte), `/planilla/datos-patronales` (GET, PUT), `/planilla/conceptos` (CRUD,
`…/:id/afectaciones` PUT, `…/probar-formula` POST, intercambio), `/planilla/trabajadores` (CRUD, `…/:id/relaciones`,
`…/:id/condiciones`, `…/:id/terminar`, intercambio; `…/alta-rapida` POST lote, `…/datos-incompletos` GET),
`/planilla/puestos` (CRUD, `…/:id/condiciones-vigentes` GET, `…/:id/aplicar` POST con idempotencia, intercambio) [§21],
`/planilla/cuadrillas` (CRUD, `…/:id/jornadas` GET/POST, `…/:id/jornadas/:jornadaId/anular`, **`…/:id/jornadas/:jornadaId/reparto`
PUT con idempotencia** [§22]) [§21], `/planilla/fiestas-locales` (CRUD, intercambio) [§22], `/planilla/parametros/asuetos` y
`/planilla/parametros/suspension` (GET; POST soporte) [§22], `/planilla/grupos-de-pago` (CRUD, intercambio, accesos si P-7 = b),
`/planilla/planillas` (GET, POST, `…/:id/calcular`, `…/:id/aprobar`, `…/:id/anular`, `…/:id/volver-a-borrador`,
`…/:id/novedades` GET/POST, `…/:id/traer-jornales`, `…/:id/recibos`, `…/:id/recibos/:reciboId/lineas/:lineaId` PATCH,
`…/:id/recibos.pdf`), `/planilla/novedades/campo` (POST lote, celular), `/planilla/descuentos` (CRUD, intercambio),
`/planilla/pagos` (POST transferencia, cheques, sin banco; `…/:id/anular`), `/planilla/retiros` (POST, `…/:id/repartir`,
`…/:id/liquidar`, `…/:id/anular`), `/planilla/declaraciones` (GET, POST preparar, `…/:id/presentada`, `…/:id/pagar`,
`…/:id/anular`), `/planilla/reportes/*` (GET y `…/exportar`). Reintentos de calcular, aprobar y pagar con clave de
idempotencia.

**[S17] Límites y cabeceras**: límite de solicitudes por usuario en calcular, `probar-formula`, `recibos.pdf` y la
exportación de reportes; la clave de idempotencia queda acotada a (usuario, empresa, ruta) y la respuesta guardada solo se
repite al mismo usuario; los PDF de recibos los hace `pdfkit` en el servidor (texto, sin HTML: sin inyección de HTML ni
SSRF), con `Content-Disposition` de nombre saneado y un tope de recibos por solicitud. Las respuestas con salarios, cuentas
o documentos llevan `Cache-Control: no-store`.

## 12. Cliente (`cliente/src/modulos/planilla/`)

| Sección | Pantallas |
|---|---|
| Operación | **Planillas** (lista por grupo y estado; ficha con pestañas Recibos, Novedades, Avisos, Costo, Pagos; botones Calcular, Aprobar, Anular según el estado y el permiso), **Novedades** (grilla por planilla: trabajadores × días, horas extra y unidades, con atajos de teclado), **Pagos y retiros**, **Declaración del IGSS** |
| Administración | **Puestos** [§21] (lista con tipo de pago y periodicidad; formulario en página con los conceptos por omisión **y, solo de lectura, bonificación, séptimo y asueto** [§22]; ficha con «Quiénes lo ocupan» y «Aplicar a condiciones vigentes»), **Cuadrillas** [§21.6] (las de contratista con sus datos y el aviso `posible_intermediario` [§22]), **Fiestas locales** [§22] (dentro de Datos patronales, por localidad), **Trabajadores** (lista con el filtro «Datos incompletos»; formulario en página donde el puesto llena la condición; «Alta rápida» de varios por nombre; ficha con Datos, Relaciones, Condiciones con conceptos, Descuentos, Recibos), **Conceptos** (lista con la naturaleza y la marca de ajuste; formulario con el editor de fórmula y «Probar»), **Grupos de pago**, **Datos patronales**, **Saldos iniciales** |
| Reportes | §13 |
| Soporte | **Parámetros legales** (solo superacceso; agregar vigencias) |

**En el celular** (caporal o encargado de finca):
- «Asistencia de la cuadrilla»: la lista de trabajadores de su localidad y grupo, un toque por día completo o medio día,
  horas extra y unidades; se envía en lote con clave de idempotencia (con conexión, como toda la app). Sin montos si no tiene
  `montos.ver`.
- «Recibos para firmar»: la lista de recibos de la planilla aprobada con el neto (con permiso) para entregar el efectivo, y la
  marca «entregado», que solo pone el custodio del retiro (S14), **con «firmó» o «puso huella»** [§22].
- **[§22]** «Jornada de la cuadrilla»: fecha, cuántas personas, jornales o tareas; después, «Repartir»: la lista de la
  cuadrilla con un toque por persona (medio día o día) y sus tareas, «agregar persona» con el alta rápida (nombres y
  apellido, sexo, municipio, «verifiqué que es mayor de edad») y el total que debe cuadrar con la jornada.

Componentes: `CamposDePuesto`, `CamposDeCuadrilla`, `VentanaDeAplicarPuesto` [§21], `CamposDeConcepto`, `CamposDeTrabajador`, `CamposDeCondicion`, `EditorDeFormula`, `TablaDeNovedades`,
`ReciboDePlanilla`. Lógica pura en `edicion-de-formula.ts` y `edicion-de-novedades.ts` con pruebas.

## 13. Reportes (sección Reportes: imprimir y exportar)

| Reporte | Contenido | Fase |
|---|---|---|
| Planilla del período | Recibos con conceptos en columnas, totales | 1 |
| Recibos (boletas) | Uno por trabajador para firmar, con el aviso «sin IGSS» si aplica | 1 |
| Libro de salarios (equivalente) | Columnas del formato del MINTRAB (AM 124-2019) por trabajador y período | 1 (formato oficial: 2) |
| Resumen del IGSS del mes | Base y cuotas por trabajador afiliado | 1 (archivo oficial: 2) |
| Trabajadores con datos incompletos [§21.5] | Quiénes no tienen DPI, NIT, sexo o fecha de nacimiento, desde cuándo y en qué planillas cobraron | 1 |
| Cuadrillas [§21.6] | Jornadas por cuadrilla, labor y período; **[§22]** jornadas sin repartir y personas de cada jornada; cantidades de la cuadrilla de contratista para revisar su factura | 1 |
| Sueldos no deducibles por falta de planilla del IGSS [§22] | Por mes: recibos sin `cotiza_igss` (devengado), para el ajuste de la conciliación del ISR (LAT art. 23 f; D22-20) | 1 |
| Contingencia laboral | Empresa no inscrita o en trámite (C4, D22-19), trabajadores sin IGSS, **cuadrillas de contratista con `posible_intermediario`** y sin factura [§21.6, §22], **`relacion_sin_actividad` y `relacion_vencida`** [§22], altas sin documento y días pagados sin DPI en el año [§22], salario bajo el mínimo, relaciones sin contrato escrito, extranjeros sin permiso de trabajo vigente y menores con jornada completa (C3), conceptos de productividad documentada (C5), con las cuotas que se habrían pagado (y la provisión, si la empresa eligió provisionar, C16) | 1 |
| Costo de la mano de obra | Por destino, localidad, departamento, ciclo y labor; saldo de `mano_de_obra_por_asignar` | 1 |
| Saldos de provisiones y de descuentos | Por trabajador (referencia del finiquito) | 1 |
| Sueldos pagados y por pagar | Por planilla y forma de pago; retiros abiertos | 1 |
| ISR retenido por mes | Para la declaración | 1 |
| Constancia de retención de ISR | Anual por trabajador | 2 |
| Informe del empleador | Datos para el sistema del MINTRAB | 2 |

## 14. Excel (según la sección del menú)

| Pantalla | Sección | Importar | Exportar |
|---|---|---|---|
| Conceptos | Administración | sí (sin conceptos de sistema; fórmula en texto) | sí |
| Puestos [§21] | Administración | sí (sin conceptos: se proponen los de oficio del tipo de pago; montos con `montos.ver`) | sí (los conceptos en una columna de texto, solo informativa) |
| Cuadrillas [§21.6] | Administración | sí (el catálogo, con los datos del contratista [§22]; las jornadas y su reparto no: son operación) | sí |
| Fiestas locales [§22] | Administración | sí (localidad por su código) | sí |
| Trabajadores (con su relación y condición vigente) | Administración | sí (**puesto por su nombre**, obligatorio; los montos que no traiga la fila salen del puesto; tercero por DPI y, si no tiene DPI o no existe, se crea con el alta rápida, §21.5) [§21]; **[§22]** sexo, municipio de vecindad y **fecha de nacimiento obligatoria** (la declaración de mayoría de edad solo se hace en pantalla, persona por persona; pendiente de P-24, §22.10) | sí (montos con `montos.ver`) |
| Grupos de pago | Administración | sí | sí |
| Descuentos programados | Administración | sí | sí |
| Saldos iniciales | Administración | sí | sí |
| Planillas, novedades, pagos, declaraciones | Operación | **no** (la grilla de novedades y la orden de Cultivos cubren la captura masiva) | no |
| Reportes de §13 | Reportes | — | sí, e imprimir |

**[S9] Reglas del Excel de Planilla:**
1. Importar conceptos **no** acepta columnas de afectaciones, `clave_de_sistema` ni `afectaciones_ajustadas`: las
   afectaciones salen de la naturaleza (si no, importar sería un atajo que salta `ajustar-afectaciones` y su motivo).
2. Importar trabajadores con salario, conceptos o cuenta bancaria exige `montos.ver` (y `.cuenta-bancaria` para la
   cuenta); cada fila pasa por `CrearTrabajador` con su auditoría y sus intervinientes.
3. Importar descuentos exige número y fecha de la orden en los embargos y la autorización escrita en los voluntarios, igual
   que el formulario.
4. La exportación (exceljs `addRows` con valores primitivos) no crea fórmulas: una celda de texto que empieza con «=»
   queda como texto. Se mantiene así, con una prueba de un nombre «=HYPERLINK(...)» que sale como texto (CWE-1236).
5. Exportar trabajadores enmascara la cuenta bancaria salvo con `.cuenta-bancaria`.

## 15. Convivencia y riesgos

- **Datos sensibles**: salarios, cuentas bancarias del trabajador, embargos (revelan pensiones alimenticias) y el motivo
  sin IGSS. Controles: `planilla.montos.ver` en DTO, exportaciones, reportes y errores (detalles sin montos); alcance por
  localidad (y por grupo si P-7 = b); la auditoría de `planilla.*` sin `anterior` para quien no ve montos; nada sensible en
  los eventos del bus que llegan al cliente; los PDF de recibos no se guardan (se generan al pedirlos). `seguridad` ya
  revisó el diseño (S1 a S18, §20); vuelve a revisar PL-3 y PL-9 al programarlos.
- **[S7] Salarios vistos desde otros módulos** (inferencia):
  | Módulo | Permiso | Qué ve | Control |
  |---|---|---|---|
  | Cultivos | `cultivos.costos.ver` | Costo de mano de obra por labor | Agregado por planilla y labor; con un solo trabajador en la labor se deduce su costo (P-11) |
  | Bancos | `bancos.movimientos.ver` | Cada cheque con beneficiario y monto; la nota de débito del lote solo con el total | Preferir la transferencia en lote |
  | Contabilidad | ver auxiliares | Sueldos por pagar y provisiones por trabajador (`lineas_de_partida.tercero_id`) | Es el auxiliar que pide el contador; decisión del usuario (P-11) |
- **Lo que la ley cambia cada año** (salario mínimo, ISR 2027): datos con vigencia, no código. El método de ISR de 2027 no se
  programa sin el texto oficial.
- **Cultivos sin programar**: si Planilla llega antes, la adenda de §4.2 entra en el diseño de Cultivos y CU-3 la programa con
  `trabajador_id` desde el principio. Si Cultivos llega antes, el cambio de origen por fecha evita migrar labores viejas.
- **Doble costo** (labor con tarifa + planilla del mismo trabajador): aviso `posible_doble_costo` y la regla de una sola
  puerta (§3.14).
- **Planilla grande**: 500 trabajadores × 20 líneas = 10,000 filas por cálculo: inserción por lotes en una transacción,
  dentro de los límites; el cálculo es puro y en memoria.
- **Bonificación con varias planillas en el mes** y **cambio de condición a mitad de período**: casos de prueba obligatorios.
- **Riesgo legal**: Arrancar calcula según parámetros; las cifras y la matriz las valida el contador, y lo B se marca en la
  ayuda.
- **[§22] Calendario compartido con el core**: los asuetos del CT art. 127 salen de `core/calendario`
  (`feriadosCalculados`), que también usa Libro de ventas para los plazos. Un cambio ahí cambia lo que paga Planilla: la
  prueba de `calculo/asuetos.ts` fija la lista laboral esperada, y lo que una ley agregue o quite va en
  `asuetos_laborales`, no en el código del core. `core.feriados` (asuetos de la SAT) **no** se usa en Planilla.

## 16. Pasos (un commit cada uno; servidor y cliente por separado, con pruebas)

**«Depende de»** = pasos en `main` antes. **«Espera»** = pregunta (§17) o validación (§18) sin la cual el paso no se cierra.

| Paso | Qué | Quién | Depende de | Espera |
|---|---|---|---|---|
| **PL-0a** | Esqueleto del módulo (`dependeDe: ['terceros']`, `usaTablasDe`), `parametros_legales` (**con las claves de §5.1 ajustadas** [§22]), `salarios_minimos`, `circunscripciones`, **`escala_de_suspension_sin_igss` y `asuetos_laborales`** [§22] (`0001`, `0002 --custom` con la semilla 2026 de §5.1, §5.2 y §5.3b), lectura por fecha y versión, **calendario laboral de Planilla** (core + `asuetos_laborales`) [§22], panel de Soporte; privilegios de esas tablas; `core.es_superacceso_de_la_transaccion()`, política de `insert` solo para soporte y registro en la bitácora, con la prueba del `42501` (S3) | backend | — | — (§22.2 resolvió la cifra de maquila; el contador coteja la columna `fuente` con el DCA en la revisión del paso) |
| **PL-0d** | Terceros: `unique (id, cuenta_id)` (S11) | backend | — | — |
| **PL-0e** | Core: marca `auditada` en `definirConfiguracion` (S2), registro de recursos con datos sensibles para lectores de `core.auditoria` (S15) y `redact` de pino (S13) | backend | — | — |
| PL-0ac | Soporte → Parámetros legales **(hecho 2026-12-14, §22.19)** | frontend | PL-0a | — |
| **PL-0b** | Bancos: claves de concepto de sistema de §4.1 y su semilla | backend | — | — |
| **PL-0f** [§21] | Terceros: orden `terceros.registrar_personas_individuales` (lote; solo nombres y apellidos, DPI y NIT opcionales, Terceros valida y deduplica por DPI) para el alta rápida (§21.5) | backend | — | — |
| PL-0c | Adenda a `diseno-cultivos.md` (§4.2 **y §21.8**: vínculo `jornaleros.trabajador_id`, cuadrilla en la labor) y a `diseno-ganaderia.md` (§21.8: trabajadores y cuadrillas en la jornada, orden `ganaderia.jornales_del_periodo`) | arquitecto | — | P-11 |
| **PL-1** | `datos_patronales` (**con `estado_de_inscripcion`** [§22] y el aviso de empresa no inscrita, C4), **`fiestas_locales`** (CRUD, alcance, Excel, auditoría permanente) [§22], `conceptos` (semilla con bonificación, séptimo y asueto de sistema [§22]), `conceptos_base`, `dominio/naturalezas.ts` con la matriz corregida (C1, C5, C6, `cancela_provision`), semilla perezosa, CRUD, ajuste de afectaciones con permiso y auditoría permanente (`0004 --custom`), Excel sin afectaciones (S9) | backend | PL-0a, PL-0e | P-1, P-8 |
| **PL-2** | Fórmula acotada: analizador, evaluador, ciclos, `ProbarFormula` (dominio puro y ruta) con los controles de S8 | backend | PL-1 | — |
| PL-1c **(hecho 2026-12-14, §25)** | Conceptos (lista, formulario con editor de fórmula y «Probar»), Datos patronales **y Fiestas locales dentro de Datos patronales** [§22]. Decisiones: el tipo sale de la naturaleza elegida; el ajuste de afectaciones es una ventana aparte con resumen y motivo; «Probar» pide solo los datos que la fórmula usa; los datos patronales piden solo lo que corresponde al estado de la inscripción | frontend | PL-1, PL-2 | — |
| **PL-PU** [§21] | `puestos` (**con `clase_de_trabajo` y `tipo_de_contrato`** [§22]), `conceptos_de_puesto` (§21.3): CRUD, conceptos de oficio por tipo de pago, reglas de conceptos admitidos (sin especie, ISR, descuentos **ni conceptos de sistema** [§22]; bonificación, séptimo y asueto solo de lectura), aviso `puesto_bajo_minimo` y `periodo_de_pago_mayor_al_legal`, montos con `montos.ver` en el proyector, auditoría permanente, Excel | backend | PL-1 | — |
| PL-PUc [§21] **(hecho 2026-12-14, §26)** | Puestos (lista, formulario con conceptos por omisión, ficha con quiénes lo ocupan). Decisiones: la tarjeta lleva a la ficha y desde ahí se edita, inactiva, reactiva o elimina; al guardar se abre la ficha, donde están los avisos; el tipo de pago propone la clase y los conceptos de oficio (solo en el puesto nuevo); sin `montos.ver` no se ven ni se mandan montos y el Excel se oculta; los ocupantes salen solo con `puestos.aplicar` | frontend | PL-PU, PL-1c | — |
| **PL-3** | `trabajadores` (DPI opcional y `datos_incompletos` [§21.5], **sexo obligatorio, municipio de vecindad, declaración de mayoría de edad con su privilegio por columna, función `posibles_duplicados`, sin cuenta sin DPI** [§22], cuenta con fecha de cambio; `cuenta_id` y FK compuesta a Terceros), `relaciones_laborales` (**`fecha_de_fin_estimada`, avisos `relacion_sin_actividad` y `relacion_vencida`** [§22]), `condiciones` (**con `puesto_id`, `nombre_del_puesto`, `tipo_de_pago` y `ajustada`; copia del puesto** [§21.2]), `conceptos_de_condicion` (alcance copiado, `del_puesto`), `grupos_de_pago` (y accesos si P-7 = b); casos de uso de §6 con su auditoría (S1); **alta rápida** por la orden de PL-0f; **`AplicarPuestoACondiciones`** [§21.2]; alcance por localidad (y grupo); **proyector de DTO y prueba de contrato de `montos.ver`** (S6); función `tercero_con_trabajador_activo`; Excel con el puesto por nombre (S9) | backend | PL-1, PL-0d, **PL-PU, PL-0f** | P-15 (§21.10); revisión de `seguridad` del paso (alta sin DPI y aplicar en lote) |
| PL-3c **(hecho 2026-12-14, §29)** | Trabajadores (formulario donde el puesto llena la condición y marca lo ajustado, alta rápida, filtro de datos incompletos, ficha con relaciones y condiciones), Grupos de pago, «Aplicar a condiciones vigentes» en la ficha del puesto [§21]. Decisiones: el puesto llena la condición y solo se manda lo que la persona cambia (se muestra «Ajustada»); alta rápida con confirmación y clave de idempotencia; reingreso y condiciones nuevas piden `montos.ver`; Excel de trabajadores exporta solo con `montos.ver`; Grupos de pago suma localidad, eliminar y accesos | frontend | PL-3, PL-1c, PL-PUc | — |
| **PL-4** | `planillas` (con `motivo_sin_documento` [§22]), `intervinientes_de_planilla`, `novedades` (topes con `jornada_total_max_horas`, S14 y [§22]; `origen` `cuadrilla` y `asistente_id` se agregan en PL-CU), `recibos` (con `cotiza_igss` y `sin_documento` [§22]), `lineas_de_recibo`, `costos_de_recibo` (alcance copiado); crear, novedades (lote y celular), disparador de protección, hermanos (S10) y exclusiones (`0003 --custom`) | backend | PL-3 | — |
| **PL-5** | Motor de cálculo (§3.9-§3.11, §7) con los casos del contador; `monto_mensual` (C10), especie (C1), suspensión sin IGSS (C11), cuotas omitidas (C16); **jornal, destajo y mixto: días pagados de lo laborado, sin recibo si no devengó, bonificación y séptimo del jornalero** [§21.4]; **[§22] bonificación automática por día pagado y jornada parcial configurable, séptimo por semana de trabajo (divisor configurable, proporcional, entre dos planillas), asuetos con fiesta local, escala de suspensión sin IGSS, sin cuotas con empresa `no_inscrita`, control de días sin DPI** | backend | PL-2, PL-4 | Casos de referencia (§18.6; los de §22.3 ya están). C7 y §18.8 resueltos en §22 |
| **PL-6** | Calcular, ajustar línea, aprobar (intervinientes, misma persona con su columna, ficha de cambios desde la última aprobada, mínimo con motivo, **motivo sin documento** [§22], período abierto), anular, complementaria; eventos `planilla_aprobada`/`anulada` | backend | PL-5 | P-6 |
| PL-6c **(hecho 2026-12-14, §30)** | Planillas (lista, ficha con recibos, avisos y costo), grilla de Novedades, «Asistencia de la cuadrilla» en el celular. Decisiones: aprobar es la confirmación, con resumen, cambios desde la última aprobada y solo los motivos que la planilla pide; las acciones salen según el estado y el permiso; la grilla se marca con un pincel y el teclado; la asistencia es de tarjetas con botones grandes y confirma con resumen **Pendiente (respuesta del 2026-12-21, §34, decisión 5):** mostrar las `advertencias` que ahora responde aprobar (`retencion_sin_beneficiario`); `usar-ventanas-de-planilla.ts` las ignora (lo puede tomar PL-8c) | frontend | PL-6, PL-3c | — |
| **PL-7** | Recibos en PDF y reporte de la planilla. **Servidor hecho (2026-12-14), ver §25; cliente hecho (2026-12-14): pantalla «Planilla del período», PL-7c pendiente de los botones en las fichas** | backend + frontend | PL-6 | — |
| **PL-8** | `descuentos_programados`, prelación y límites en el motor con la base y la combinación configurables (C12), anticipos (con pago) | backend | PL-6, **PL-FTa** (no se abre el descuento sobre prestaciones sin el escrito guardado), PL-9 para el anticipo | **revisión de un abogado laboralista** (P-14) |
| **PL-8** [hecho 2026-12-14, servidor: §31 y §31.1 (correcciones tras la revisión de Opus); pendiente: pagar la retención a un tercero (paso PL-8b, necesita su modelo de datos de `arquitecto-de-datos`), reglas del finiquito (PL-FT), piso exacto con el contador, cotejo de los arts. 96 y 97 con el DCA, las pantallas PL-8c; **tercera ronda (2026-12-15, §31.3): consultas de §31.2 respondidas, rótulo único del embargo en todas las salidas, separación de funciones del anticipo (estado «por pagar», `PagarAnticipo`, migración `0043`) y condonación con `planilla.anticipos.condonar`**; **cuarta ronda (2026-12-15, §31.4): pago de anticipo con bloqueo e idempotencia, anular cuando el dinero ya salió es condonar (mismas reglas) o pasa por Bancos, y el aviso `condonacion_puede_ser_salario`; pendientes nuevos: consulta al contador y variable `tratamiento_de_condonacion`, abono por devolución (§31.4 2 d) y proponer el descuento del saldo en la liquidación**; **quinta ronda (2026-12-15, §31.5): anular un anticipo vigente se decide por el estado y bajar el monto total editando es condonar; pendientes nuevos en PL-8c: variable `aumento_de_deuda`, aviso `inicio_de_cobro_lejano` y el reporte «Anticipos y deudas condonados (total o parcial)»**; siguen pendientes: PL-8c con la forma `vale_del_periodo` y la variable `planilla.anticipos.vales_del_periodo`, los reportes «Anticipos registrados y pagados por la misma persona» y «Anticipos terminados con saldo (condonados)», la variable `planilla.anticipos.periodos_minimos`, la constancia del sindicato (número y fecha del oficio) y la de daños (§31.3, puntos 2 d) y 3), la regla del rótulo en el libro de salarios cuando exista, la consulta al contador sobre la condonación, el cotejo de los arts. 61, 96, 97 y 99 con el DCA y P-29 (dueño)] | `descuentos_programados`, prelación y límites en el motor con la base y la combinación configurables (C12), anticipos (con pago) | backend | PL-6, PL-9 para el anticipo | cotejo del abogado laboralista (ya no espera para la base: PE-1 a PE-3 respondidas) |
| **PL-9** [hecho 2026-12-14, servidor: §27 a §27.2; decisión del representante programada en §27.3; pendiente: clave de idempotencia en calcular y aprobar, pantallas y ayuda (PL-9c), tarea aparte de Cuentas por pagar (O2), ayuda de usuario sobre entregas (O1), nombre legal del DPI y arqueo por muestreo (fase 2); el visto bueno de `seguridad` de las funciones `security definer` 0024 y 0025 lo reemplaza la revisión de Opus (§27.4); el destino del faltante ya está en la 0026, §27.4] | `pagos`, `pagos_de_recibos` (con `constancia` [§22]), `retiros_de_efectivo`; transferencia, cheques, retiro con reparto, entrega del custodio (firma o huella) y liquidación, sin banco; montos del servidor y disparadores (S16); `evaluar_aprobacion`; avisos de cuenta reciente o repetida (S1) y de bancarización por recibo (C8); eventos de pago; aviso de Bancos | backend | PL-6, PL-0b | P-4, P-5; revisión de `seguridad` del paso |
| PL-9c [hecho 2026-12-14, ver §31] | Pagos y retiros; «Recibos para firmar» en el celular | frontend | PL-9, PL-6c | — |
| PL-8c [**hecho en parte (2026-12-15):** lo pendiente de §34 pasa a PL-8d y PL-8dc; ver §34] | Descuentos en la ficha del trabajador. **Pendiente de §31.6:** el campo «Monto total» obligatorio para `anticipo` y `deuda_con_el_patrono` y la ayuda de la clase (cada préstamo, vale o daño es un descuento propio, con su monto y su documento). **Pendiente de §31.1.1:** subtipo (`prestamo`, `tienda_o_comisariato`, `danos`) y constancia obligatorios de `deuda_con_el_patrono` (en `danos`, solo aceptación escrita o sentencia, CT art. 61), con la ayuda de la clase; aviso `embargo_sin_minimo_conocido` destacado en la pantalla de cálculo y al aprobar; mostrar `recibosConEmbargoFijadoSobreElTope` y los avisos `embargo_fijado_excede_limite` y `embargo_fijado_desplaza_prelacion`; abono o descuento nuevo como movimiento contrario de un descuento terminado | frontend | PL-8, PL-3c | — | **Hecho en §34 y §34.2:** lista y ficha, registrar, corregir, terminar, anular, anticipo con su pago, pago del anticipo por pagar, monto total obligatorio, ayuda de la clase, avisos de embargos y bloqueo al aprobar; segunda vuelta (§34.2): ayuda de «Terminar» sin prometer lo que no se hace, anticipo sin medio de pago («Registrar para que otra persona lo pague»; servidor y cliente), beneficiario de `cuota_sindical` y `otro_voluntario` y confirmaciones según el caso. **Queda pendiente (§34):** subtipo y constancia de `deuda_con_el_patrono`, abono por devolución, `vale_del_periodo`, reportes de condonados: pasan a **PL-8d** y **PL-8dc**.
| PL-8d | **Pendiente.** **Suma (§34.1):** el anticipo también se paga con el efectivo de un retiro cuando Bancos está activo (patrón de PL-9 y CP4: cheque o nota a nombre del custodio, reparto, firma o huella y aviso de bancarización C8 por anticipo). Antes, `arquitecto-de-datos` planifica el modelo (columnas de subtipo y constancia; tabla o forma del abono y del reintegro). Orden: a) subtipo (`prestamo`, `tienda_o_comisariato`, `danos`) y constancia obligatorios en `deuda_con_el_patrono`, regla fija del dominio y de la importación (`danos` solo con aceptación escrita o sentencia, CT art. 61; `tienda_o_comisariato` con el número del documento de venta; `prestamo` con constancia firmada y sin intereses); b) abono y reintegro (dos movimientos con nombre propio, motivo, auditoría y permiso asignable, p. ej. `planilla.anticipos.abonar` y `planilla.descuentos.reintegrar`; `planilla.descuentos.forma_de_reintegro`: `en_planilla` por omisión o `por_bancos`); c) `vale_del_periodo` con `planilla.anticipos.vales_del_periodo` (empresa, `false`, §31.2) y el aviso `vale_excede_devengado`; d) `planilla.anticipos.periodos_minimos` y la **vista previa del plan de descuento**; e) `planilla.descuentos.aumento_de_deuda` e `inicio_de_cobro_lejano` (§31.5); f) `planilla.anticipos.tratamiento_de_condonacion` (`ingreso_afecto_en_planilla` por omisión o `solo_avisar`; `auditada: true`; sin `no_afecto` hasta que el abogado descarte el IGSS); g) los tres reportes de condonados y de lo registrado y pagado por la misma persona; h) la constancia del efectivo del anticipo (firma o huella, misma configuración que PL-9, §22 y §27; el asiento futuro contra caja). **Suma (§34.2):** i) el texto de «Terminar» lee `planilla.anticipos.tratamiento_de_condonacion` (con `ingreso_afecto_en_planilla`: «se agregará como ingreso afecto en la próxima planilla»; con `solo_avisar`, el texto de §34.2); j) aviso y filtro «Anticipos por pagar con más de N días» en el reporte de anticipos, con `planilla.anticipos.dias_por_pagar_para_avisar` (empresa e instalación, 3 por omisión; solo avisa); k) pasan a esta fila elegir el concepto del descuento, mostrar el beneficiario por su nombre al corregir, las acciones que diga el servidor y el enlace del aviso `embargo_sin_minimo_conocido` a la ficha de la persona o a la localidad. **Condición:** debe estar en main antes de que una empresa real use Planilla con `deuda_con_el_patrono`; PL-8d no se cierra sin la prueba de punta a punta de `pruebas-qa` (registrar, pagar, terminar y anular, con avisos) **Suma (PL-CT, §34 de PL-CT):** `planilla.anticipos.tratamiento_de_condonacion` (cuenta y empresa, auditada; `ingreso_afecto_en_planilla` por omisión), la pregunta «¿Se entregó el dinero al trabajador?» al anular un anticipo vigente sin movimiento de Bancos («No» es `reversion`), el beneficiario obligatorio en la pantalla de embargos la partida de origen de la deuda con el patrono, la subida del monto de un anticipo ya informado con un ajuste publicado (hoy se bloquea con `anticipo_informado_no_sube`, §34), la pregunta «¿se entregó el dinero?» y la variable `planilla.descuentos.reconocimiento_de_deuda` (empresa e instalación, `auditada: true`; `exigir` por omisión, `avisar` con el aviso `deuda_sin_reconocimiento`). **Suma (respuesta del 2026-12-21, §34):** l) la pregunta «¿se entregó el dinero?» pide también la fecha de entrega (la que capture el usuario o, si no, la del movimiento de Bancos; NIIF para las PYMES 11.12); m) el beneficiario del embargo es obligatorio en el formulario y su ayuda dice que puede ser el juzgado o el Organismo Judicial (el servidor ya responde `embargo_sin_beneficiario`, 400). | backend | PL-8 | — |
| PL-8dc | **Pendiente.** Las pantallas de PL-8d: subtipo y constancia, abono y reintegro, vale del período, vista previa del plan antes de confirmar el anticipo, reportes de condonados; quita la exigencia provisional de la autorización escrita en `deuda_con_el_patrono` | frontend | PL-8d, PL-8c | — |
| **PL-8b** | **Pendiente de la respuesta del 2026-12-21 (§34, requisito de este paso y antes de que una empresa real registre embargos):** la línea manual con el beneficiario de un embargo hereda la reserva (decisión 1; rechazo genérico sin `planilla.embargos.ver`; el índice y la forma de elegir la orden, de `arquitecto-de-datos`); `FiltroDeAuditoriaSensible` oculta también el `motivo` («Motivo reservado») y los campos de motivo de anular un embargo y reversar una partida reservada llevan la ayuda «No escriba datos del proceso ni nombres» (decisión 2); ampliar `lectura-reservada.prueba.ts` (todo `servidor/src`, `tercero_id` en `sql`, `select()` sin columnas sobre `lineasDePartida`, ningún `PartidaDto` armado desde la entidad) y la comparación del total del auxiliar con y sin permiso (decisión 3); el pago exige `planilla.embargos.ver` además del permiso de pagar y su línea lleva la misma reserva; el pago bloquea una retención sin beneficiario (decisión 5). **Antes de la primera empresa real:** referencia EMB- única por empresa y su formato (HMAC con secreto de la instalación o número por empresa), de `arquitecto-de-datos` (decisión 4). **Regla fija (§34.2 punto 3): el pago de una retención a un tercero exige el beneficiario (servidor), en embargos, `prestamo_de_tercero`, `cuota_sindical` y `otro_voluntario`.** `PagarRetencionATercero` y pago del ISR retenido: tabla de pagos de retención (beneficiario, monto, movimiento de Bancos, estado y anulación), consulta de lo retenido en planillas aprobadas y aún sin pagar, orden a Bancos con el concepto `pago_de_retencion_a_tercero` (§31.1) | backend | PL-8, PL-9, modelo de `arquitecto-de-datos` | **modelo de datos de `arquitecto-de-datos` (sin él lo retenido por embargos y préstamos de terceros no tiene cómo pagarse al juzgado o al beneficiario)**; parte del ISR, con PL-10 |
| **PL-10** **(hecho 2026-12-14, servidor: §32)** | `declaraciones_de_igss`: preparar (solo recibos con `cotiza_igss` [§22]), presentar, pagar; bloqueo del mes; aviso del día 15; pago y aviso del ISR retenido (C9). Decisiones: las cifras las suma el servidor de toda la empresa con dos funciones `security definer`; presentar revisa que las planillas no hayan cambiado; el ISR tiene su propia tabla de pagos (`pagos_de_isr_retenido`, un pago vigente por mes) y comparte los permisos `planilla.declaraciones.*`; migraciones 0031 (tablas), 0032 (funciones), 0033 (mes de retención del ISR), 0034 (el ISR por la fecha real del pago) y 0035 (el ISR de los recibos con neto 0); la auditoría permanente de `planilla.configuracion` la trae la 0029 de PL-13. **Corregido tras la revisión de Opus (2026-12-15), ver §32:** el IGSS solo se prepara, presenta y paga con el mes cerrado (`mes_no_cerrado`; el mes en curso es una vista previa), el ISR por pago cuenta por la fecha del pago vigente del recibo y pagar un mes no cerrado se configura con `planilla.isr.pago_antes_del_cierre`. Pendiente: la constancia anual con el mismo criterio de los recibos `sin_pago` (§32), el caso d de pruebas (finiquito con neto 0 por anticipo, con PL-8) y el reparto del anticipo en mínimo 5 períodos sin autorización escrita (art. 99, PL-8, revisión del abogado), el aviso `isr_retenido_con_diferencia` al aprobar en vez de solo al consultar (PL-6), PL-10c (con la vista previa del mes en curso), el aviso de pago en otro mes que `mes_de_seguridad_social` al aprobar y al pagar (§32, nota 4; PL-6 y PL-9), la constancia anual del ISR por fecha real de pago, eventos para Contabilidad (PL-CT), plazo legal y artículo del ISR y número exacto del artículo y del plazo del ISR (§18.1), pago complementario del ISR | backend | PL-6, PL-9 | — |
| PL-10c [hecho 2026-12-15, ver §33] | Declaración del IGSS y pago del ISR retenido | frontend | PL-10 | — |
| **PL-CU** [§21.6, §22] | `cuadrillas` (con los datos del contratista y el aviso `posible_intermediario`), `jornadas_de_cuadrilla`, **`asistentes_de_jornada`**; `novedades` suma el origen `cuadrilla` y `asistente_id`: catálogo, jornadas (celular), **`RepartirJornada`** (asistentes con nombre, alta rápida en la misma transacción, novedades individuales, interviniente `reparto_de_cuadrilla`), bloqueo de aprobar con jornadas sin repartir, disparador hermano; cuadrilla de contratista solo con cantidades; reporte de cuadrillas y contingencia. Sin liquidación ni pago al encargado (P-18) | backend | PL-6, PL-3 | Revisión de `seguridad` del paso (reparto y alta en lote) |
| PL-CUc [§21.6, §22] | Cuadrillas (catálogo con los datos del contratista; «Jornada de la cuadrilla» y «Repartir» en el celular; jornadas sin repartir en la ficha de la planilla) | frontend | PL-CU, PL-6c | — |
| **PL-JC** [§21.8] | Vincular jornaleros de Cultivos con trabajadores de Planilla (asistente: crea por alta rápida los que falten y manda `cultivos.vincular_jornalero`) | backend + frontend | PL-3, CU-1 con la adenda | — |
| **PL-11** | Integración con Cultivos: traer jornales **por trabajador vinculado y por cuadrilla** [§21.8], reparto del costo por labor, órdenes de asignar y anular costo **agregadas por planilla y labor** (S7), aviso `labor_por_anular` (funciones con las reglas de S12) | backend | PL-6, CU-3 con la adenda | P-11 |
| **PL-CT** **(hecho 2026-12-15, servidor: §34; hallazgos abiertos corregidos 2026-12-16)** | Contabilidad: roles de §9.3, reglas de los eventos de §9.2 **con el cargo a la provisión de lo pagado por prestaciones (C2)**, `llaves_de_enlace` y `saldos_de_auxiliares`. **Además, según la respuesta del representante (§29): (a)** `saldos_de_auxiliares` con `proposito = 'apertura'` trae las cuatro provisiones como saldo acreedor (caso a: los de `planilla.saldos_iniciales` al corte; caso b: el saldo del auxiliar el día anterior al inicio contable; se pasa lo cargado aunque la política de indemnización sea `ninguna`); **(b)** una sola función «saldo de provisión por relación y tipo a una fecha» = saldo inicial + provisiones de los recibos aprobados − lo cargado por `cancela_provision` − lo liberado (P-33), que usan C2, la apertura, la cuadratura mensual y `computos_de_finiquito.provisionado`; **(c)** prueba obligatoria: una relación con saldo inicial de aguinaldo y el pago de diciembre después del inicio carga primero la provisión de apertura y manda solo el exceso al gasto; **(d)** no responde `isr_retenido_en_el_anio`, y avisa en `pendientes` que sueldos por pagar, cuotas del IGSS e ISR por enterar al corte no tienen auxiliar en Planilla y van en la partida de apertura del contador; **(e)** el detalle de las líneas sigue `planilla.contabilidad.detalle_de_provisiones` (`por_trabajador` por omisión; ya declarada en PL-13); **(f)** el total de provisiones de Planilla en el desglose por módulo de la revisión de Contabilidad se muestra solo a quien tenga `planilla.montos.ver`, y sin ese permiso no se puede consultar antes y después de cada carga; si no se cumple, el desglose no se muestra (revisión de `seguridad`, §29 (b)); antes de programar, verificar el numeral del art. 21 del Decreto 10-2012 de la reserva de indemnización del 8.33 %. Debe estar en `main` antes del primer diciembre con Planilla en uso **Corregido (2026-12-21):** el embargo que llega por la condición se rechaza (422) y, si ya estaba guardado, calcular y aprobar responden 422 `embargo_sin_orden`, nunca un 500 (§33, respuesta del 2026-12-21, «embargo que llega desde la condición»). **Pendiente (§34, 2026-12-16):** el monto legal del período para «liberar al pagar» (la opción se retiró hasta tener el puerto del motor); en PL-8c, `planilla.anticipos.tratamiento_de_condonacion` y la pregunta «¿se entregó el dinero?» al anular un vale; el enmascarado del pago del embargo (Bancos y Cuentas por pagar), que define `seguridad` cuando se programe ese pago, y la subida del monto de un anticipo con un ajuste publicado, junto con `tratamiento_de_condonacion`, `reconocimiento_de_deuda` y el origen de la deuda con el patrono (PL-8c); el cotejo de LAT arts. 21 num. 20, 68, 72 y 73, CT arts. 61, 88, 96, 97 y 99, Decreto 76-78 art. 1, Decreto 42-92 arts. 2 y 3 y C. de Comercio art. 368; el punto 9 (cadena con antigüedad heredada aunque la anterior tenga finiquito, retención de la indemnización con aviso y los 30 días de P-40), en el paso dueño de la antigüedad; los bajos del punto 10 y el cotejo de los artículos. | backend | PL-6, PL-9, PL-10 | validación del contador (§18) |
| **PL-GA** [§21.8] | Integración con Ganadería: traer días de los trabajadores y cuadrillas de las jornadas (`ganaderia.jornales_del_periodo`), costo a `mano_de_obra_por_asignar` con llave de localidad hasta GA-2 | backend | PL-6, GAN-4 con la adenda | — |
| **PL-12** | Reportes de §13 (fase 1, con los de §21 **y «Sueldos no deducibles por falta de planilla del IGSS»** [§22]) y su exportación. **Servidor hecho (2026-12-15) y corregido tras la revisión de Opus (2026-12-16), ver §34, §34.1 y §34.2 (retiros abiertos, ISR neto, foto al corte, permisos de exportación; migración `0049`). Pendiente de otros pasos: el reporte de cuadrillas con `posible_intermediario` y las jornadas sin repartir (PL-CU); el aviso de extranjeros sin permiso de trabajo (Planilla no guarda el permiso; no hay avisos de menores porque la empresa no admite menores de 18 años, P-13); que la relación sin finiquito deje de salir al adjuntar la constancia firmada o al marcarla «liquidada fuera del sistema» (PL-FTa: la columna `constancia_firmada_archivo_id` y la marca no existen todavía); el ajuste de «Sueldos no deducibles» (LAT art. 23 f): Confirmado por contador-guatemala (2026-12-16): correcto con ajustes (A, B y C) (§36.1); falta el cotejo de los arts. 258 a 264 y 272 del CT con el texto oficial; la constancia anual de ISR (fase 2) debe usar `planilla.fecha_de_retencion_del_isr`; `relacion_sin_actividad` en la ficha; cotejar las columnas del libro con la plantilla vigente del portal del MINTRAB (quien tenga acceso de patrono)** | backend | PL-10 | — |
| **PL-12c** | Pantallas de reportes **(hecho 2026-12-16, §36)**: lista de reportes y una página que arma cualquiera de los diez según la clave, con período, atajos, notas, secciones aparte, Excel e impresión. **Pendiente (pasada de reportes, §36.1):** leer `regimenIsr` para la nota que corresponde (arquitecto-de-datos decide `usaTablasDe: ['libro-de-compras']` o datos fiscales en core); columnas «Afecto al IGSS», «Bonificación incentivo», «Otros», prestaciones por separado y marca de meses `en_tramite` | frontend | PL-12 | — |
| **PL-13** | Saldos iniciales (Excel) y respuesta a la carga inicial. **Servidor y cliente hechos (2026-12-14), ver §29 y §30; corregido tras la revisión de Opus (alcance de la fecha y de la revisión, llaves compuestas, personas al corte, eliminar ficha con saldo) y con la decisión del representante (§29): avisos de coherencia sin dinero, `montos_en_revision`, tope de vacaciones, `detalle_de_provisiones` declarado y totales por tipo de provisión en la pantalla y su Excel.** **Revisión de seguridad (2026-12-14, §29): `totales` no lleva mínimo de saldos, exige `planilla.montos.ver` y suma solo lo que el operador ve; el cambio de la fecha de inicio también rechaza saldos de relaciones ya terminadas al corte (migración `0030`).** Pendiente: que `seguridad` confirme el RLS de `saldos_iniciales`, las funciones `0028`, `0029` y `0030` y la exportación con montos; que Empresas filtre las cifras de tipo monto al leer los cierres guardados (hoy las lee quien tiene `empresas.carga-inicial.ver-cierres`); y la respuesta de `abogado-laboral-guatemala` (tope de vacaciones, art. 136). **Corregido en PL-FT (2026-12-15, §26.7): el formulario y el Excel piden confirmar «Pendiente del período anterior: Q0.00, pagado en su totalidad» (aguinaldo y Bono 14) y avisan si el corte cae en la época de pago.** Lo de PL-CT y PL-FT está en sus filas | backend + frontend | PL-3 | — |
| PL-QA | Punta a punta: conceptos con un bono propio ajustado → **puestos «Secretaria» (sueldo mensual) y «Cortador» (jornal y destajo semanal)** → trabajador afiliado, uno sin IGSS, un jornalero **dado de alta solo con su nombre** y una **cuadrilla de corte** → **cambiar el puesto y aplicarlo a una condición** → planilla semanal con asistencia del celular → calcular → aprobar con otra persona → pagar por transferencia y por retiro → declaración del mes → partida → costo en un ciclo | pruebas-qa | todo lo anterior | — |
| PL-20 a PL-25 (fase 2) | Aguinaldo y bono 14 · vacaciones · finiquito · ISR por proyección (con el texto del Decreto 13-2026) · archivos del IGSS y del MINTRAB · Ganadería en GA-2 | varios | fase 1 | diseño de cada uno |

**[§23]** Pasos nuevos PL-CR, PL-1b, CORE-30J, PL-FT y PL-FTc, y cambios en PL-5, PL-8, PL-12, PL-13, PL-CT, PL-QA y la
fase 2: ver §23.5.

**Primeros pasos programables**: PL-0a, PL-0b, PL-0d, PL-0e y PL-0f (no esperan nada salvo una cifra de la semilla); PL-1 en
cuanto se respondan P-1 y P-8 (P-8 decide si se siembran activas las dos naturalezas de especie).

## 17. Preguntas para el usuario

**[§21.1] El usuario respondió el 2026-12-02**: acepta todas las recomendaciones, salvo P-8 (c, con comida y vivienda
opcionales por trabajador) y P-13 (a, pero con DPI opcional); las preguntas nuevas, P-15 a P-17, están en §21.10.

Catorce preguntas, ordenadas por cuánto cambian las tablas. Con las revisiones del 2026-12-02 se sumaron P-13 y P-14 y se
juntaron en P-2, P-3, P-8 y P-11 las preguntas nuevas del contador y de `seguridad`.

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| P-1 | ¿Cómo se decide si un concepto (sueldo mensual, bonificación de ley, un bono propio…) cotiza al IGSS? (D1) | a) Casilla libre por concepto; b) por la **naturaleza legal** del concepto (de ella salen IGSS, ISR, indemnización, aguinaldo, bono 14 y vacaciones), con ajuste manual solo con permiso, motivo y auditoría | **b**: la ley define el salario por lo que es, no por su nombre; con a) un bono mal configurado deja de cotizar sin que nadie lo note. El contador y `seguridad` lo confirman |
| P-13 | ¿Hay o habrá trabajadores **extranjeros** (p. ej. hondureños o salvadoreños en la temporada de corte) o **menores de 18**? (C3) | a) Solo DPI: no se registra a quien no lo tenga; b) documento con tipo en la ficha del trabajador (DPI, CUI de menor, DPI de extranjero o pasaporte) y, para el extranjero, número y vencimiento del permiso de trabajo del MINTRAB con aviso; Terceros no cambia; c) b, y además un documento general (tipo + número) en Terceros para clientes y proveedores extranjeros | **b**: el menor y el extranjero domiciliado ya tienen un CUI que cabe en el `dpi` de Terceros; solo el pasaporte necesita columnas propias. c) es un cambio mayor en Terceros que hoy nadie pide |
| P-7 | Confidencialidad de salarios | a) Solo el permiso «ver montos»; b) a + **alcance por grupo de pago** copiado a trabajadores, relaciones, novedades, descuentos y líneas (cada usuario ve solo sus grupos, p. ej. no ve la planilla de gerencia); c) a + un permiso aparte para grupos «confidenciales» | **b**: es el mecanismo estándar del proyecto, protege también la ficha del gerente y ponerlo después obliga a migrar políticas. Se quita la columna `confidencial`, que no hacía nada (S5) |
| P-8 | ¿Cómo se paga a los jornaleros y qué reciben además del dinero? (C1; pregunta 2 del contador) | Forma: a) por día; b) por tarea o destajo; c) las dos. Comida: d) como **parte del salario**, a voluntad del trabajador y a precio no mayor que su costo (cuenta para el mínimo hasta el 30 %, solo en actividad agrícola); e) como **prestación adicional** (no cuenta para el mínimo); f) no dan. Vivienda: g) sí; h) no | **c**; las dos naturalezas de especie (alimentos del campo y ventaja económica) se siembran inactivas y cada empresa activa la que usa. Díganos qué hacen las fincas que conocen |
| P-2 | Trabajadores sin IGSS (D2, C4, C16) | a) Prohibido; b) permitido con motivo, aviso, marca en el recibo y reporte de contingencia (solo **revelar**); c) b, y cada empresa puede elegir además **provisionar** las cuotas omitidas contra gasto no deducible (NIIF Pymes sección 21) | **c con «revelar» por omisión**: la decisión de provisionar es del contador de cada empresa. En los dos casos, una empresa no inscrita con trabajadores ve el aviso en toda la planilla, porque desde el AG 9-2023 debe inscribirse |
| P-14 | Embargos (C12, S13) | Regla: a) parametrizar la base (35 % del excedente sobre el mínimo, o del total) y la combinación con alimentos, con la **lectura más protectora** por omisión (excedente y excluyentes) y PL-8 en espera de un abogado laboralista; b) programar ya la lectura del dictamen. Detalle del embargo (tipo, beneficiario, número de orden): c) con `montos.ver`; d) con un permiso propio `planilla.embargos.ver` | **a y d**: las fuentes no coinciden y un error perjudica al trabajador; un embargo de alimentos revela litigios familiares y no todo el que ve salarios necesita verlo |
| P-6 | ¿Quien interviene en la planilla puede aprobarla? (S1, S2) | a) Nunca; b) nunca, salvo que la empresa lo permita (empresas de una sola persona), y queda marcado en la planilla y el cambio de la opción queda auditado | **b con la opción apagada**: protege a la mayoría (fraude por trabajador fantasma o desvío de cuenta) y no traba a la empresa de un solo administrador |
| P-11 | Costo del jornal en Cultivos con Planilla y salarios vistos desde otros módulos (S7) | a) Planilla reparte el costo real por labor, **agregado por planilla y labor**; se acepta que en una labor de un solo trabajador se deduzca su costo y que el contador vea los auxiliares por trabajador; b) Cultivos recibe el costo solo por ciclo y período (pierde el detalle por labor); c) Cultivos sigue con su tarifa y Planilla solo paga | **a**: el costo del ciclo deja de ser estimado y no se cuenta dos veces; la visibilidad que queda es la del costeo y la del auxiliar, documentada en §15, y se prefiere la transferencia en lote |
| P-3 | Alcance de la fase 1 y el aguinaldo de diciembre (D10, D6, C2) | a) Fase 1 como §2; si sale antes de diciembre, el aguinaldo se paga con una complementaria y un concepto manual de naturaleza aguinaldo que **carga la provisión** (la regla va en PL-CT desde el principio); b) adelantar a la fase 1 el aguinaldo y el bono 14 automáticos; c) esperar la fase 2 y pagar ese aguinaldo fuera del sistema | **a**: permite pagar y contabilizar todos los meses sin doble gasto; c) deja un hueco en las provisiones y en el libro de salarios |
| P-4 | ¿Cómo se paga en efectivo? | a) **Retiro** propio de Planilla (cheque o nota al pagador, reparto por recibo, entrega marcada por el custodio, sobrante y faltante), como el de Cuentas por pagar; b) desde Caja chica (orden nueva en ese módulo); c) como anticipo en Cuentas por liquidar | **a**: es el patrón ya aprobado; Caja chica es un fondo fijo para gastos menores y se agotaría con la planilla |
| P-5 | ¿Planilla exige Bancos? | a) Sí (`dependeDe`); b) no: sin Bancos solo se paga «en efectivo sin banco» con el pagador anotado (auditado y marcado en el reporte) | **b**: muchas fincas informales no llevan bancos en el sistema; con Bancos activo, la forma sin banco se oculta |
| P-9 | ¿Regímenes especiales del IGSS? (pregunta 1 del contador) | a) Fuera de v1 (casa particular/PRECAPI); tiempo parcial sí, con jornada y proporción; b) incluirlos | **a**, salvo que haya un cliente con trabajadoras de casa particular |
| P-10 | Provisión de la indemnización (D5; pregunta 3 del contador) | a) Sin provisión; b) 8.33 % fiscal por omisión, configurable por empresa (cambio auditado); c) según NIIF | **b**; díganos si alguna empresa paga indemnización a todos los que salen (cambia el tratamiento NIIF) |
| P-12 | Salario por debajo del mínimo (D8) | a) Solo avisar; b) avisar y pedir motivo al aprobar; c) bloquear | **b**: bloquear impediría registrar la realidad; el motivo queda en la auditoría y en el reporte de contingencia |

## 18. Para validar con el contador antes de programar

1. **Pendientes del dictamen y de la revisión**: excepción de INTECAP para patronos agrícolas (C14; la semilla queda en
   `aplica_intecap = true`); cifra de maquila de la circunscripción 2; artículo de la LAT de rentas exentas (C15: las
   fuentes secundarias dicen art. 70, no 72; se corrige al sembrar la fuente en `naturalezas.ts`, con el texto oficial);
   artículo y plazo del ISR retenido (C9); número de períodos del art. 99 CT; artículo de la bancarización (Decreto 4-2012,
   C8); **texto del art. 2 del Decreto 78-89 reformado** sobre la bonificación incentivo en vacaciones, séptimo día y horas
   extra (C7; si se confirma, cambia una fila de la matriz y `salario_hora`); porcentaje y plazos del CT art. 67 para la
   suspensión sin IGSS (C11); límite de horas extra por día (CT art. 122; S14).
2. **Mes del IGSS** de una planilla semanal que cruza dos meses: ¿mes de `hasta`, mes de pago o reparto por días? (el diseño
   usa `hasta` por omisión y deja el campo editable en borrador).
3. ~~**Séptimo día del jornalero**: días mínimos trabajados en la semana para pagarlo (parámetro `dias_para_septimo`) y cálculo
   al destajista.~~ **[§22]** Resuelto en D22-5 y P-19 (proporcional, divisor de empresa; sin `dias_para_septimo`). Del
   punto 1 quedan resueltos C7 (D22-3), la cifra de maquila (§22.2), C11 (escala, por cotejar) y S14 (`jornada_total_max_horas`).
4. **Embargos combinados**: ya no los decide el contador solo; pasan a la revisión de un abogado laboralista (C12, P-14).
5. **Roles y partidas** de §9.3, en especial la transitoria `mano_de_obra_por_asignar` (confirmada con NIC 2 y sección 13),
   el cargo a la provisión de lo pagado por prestaciones (C2) y `gasto_no_deducible_de_planilla` (C16).
6. **Casos de referencia** numéricos para las pruebas del motor (§7), con los nuevos de C1, C6, C10, C11 y C12.
7. `seguridad` revisa PL-3 y PL-9 al programarlos (el diseño ya pasó su revisión, §20).
8. **[§21] Adenda de puestos, jornaleros, cuadrillas y servicios**: días pagados, séptimo y bonificación del jornalero y
   del mixto; plazo máximo de pago al trabajador manual (CT art. 92); cuadrilla propia sin identificar; contratista o
   intermediario (CT art. 5); relación laboral encubierta (CT arts. 18 y 19); y la inconsistencia de §21.3 sobre la
   bonificación incentivo como concepto asignable. **[§22]** Resuelto en el dictamen de §22 (D22-1 a D22-21).

## 19. Pendientes que este diseño deja anotados

- Fase 2 con diseño propio: aguinaldo, bono 14, vacaciones, finiquito, ISR por proyección (2027), archivos oficiales.
- Ganadería GA-2: `ganaderia.asignar_costo_de_planilla`.
- Formato de archivo de la banca en línea por banco (transferencia en lote).
- **Recibo firmado escaneado** (fase 2, S18): pasa por la canalización de `docs/modulos/seguridad-de-archivos.md` (firma real
  del contenido, PDF revisado con qpdf sin JavaScript ni archivos incrustados, imagen recodificada sin metadatos). No se
  programa sin una revisión de `seguridad`. La firma en el celular, igual.
- Documento general de identificación en Terceros, si P-13 = c.
- `PLAN.md` §6: reemplazar «Planilla: informal por ahora (jornales)» por este diseño y anotar en la bitácora cuando el
  usuario responda.

## 20. Revisiones (2026-12-02)

### 20.1 Contador: «correcto con ajustes» (conforme = no hasta corregir C1, C2 y C3; ya corregidos)

Confirmó: una sola afectación de seguridad social para IGSS, IRTRA e INTECAP; la foto de afectaciones y parámetros en cada
línea; la fórmula sin poder cambiar afectaciones; las provisiones también para el trabajador sin IGSS; el tope mensual de
la bonificación; la segregación; la complementaria; que Caja chica no pague planilla; que el anticipo no use Cuentas por
liquidar; un solo costo con Cultivos y la transitoria que también traslada aportes y provisiones (NIC 2 y sección 13); la
circunscripción por el departamento de la localidad.

| # | Certeza | Qué corrige | Dónde quedó |
|---|---|---|---|
| C1 | A | El 30 % en especie para el mínimo es solo de productos alimenticios al trabajador del campo, a su voluntad (Constitución art. 102 d); el 30 % del CT art. 90 es para valorar ventajas en prestaciones | §3.2 (dos naturalezas), §3.11, §5.11 (`consentimiento_en`), P-8 |
| C2 | NIIF Pymes 28 | Doble cargo: lo pagado por aguinaldo, bono 14, vacaciones e indemnización debe cargar la provisión; regla desde la fase 1 | §3.2 (`cancela_provision`), §3.9 paso 8, §9.2, §9.3, PL-CT, P-3 |
| C3 | A | No todos tienen DPI: menores (CUI) y extranjeros; permiso de trabajo y jornada del menor | §3.5, §4.6, §5.8, §10.3, P-13 |
| C4 | A | Desde el AG 9-2023 la empresa no inscrita con un trabajador tiene la contingencia en todos; motivo siempre | §3.5, §5.8, §13 |
| C5 | Coherencia | Sin fila mixta: productividad documentada (como la incentivo) o bonificación voluntaria (salario) | §3.2, §5.6 |
| C6 | M | Vacaciones gozadas entran en indemnización, aguinaldo y bono 14 | §3.2 |
| C7 | B | Bonificación incentivo en vacaciones, séptimo y horas extra: pendiente del texto | §3.2, §18.1 |
| C8 | M | Bancarización: pago de Q30,000 o más a un beneficiario, no el retiro | §3.12 |
| C9 | M | Todo patrono retiene ISR de asalariados; plazo de 10 días hábiles; aviso | §3.9 paso 6, §3.13, §10.4 |
| C10 | M | ISR por monto mensual con tope por mes; NIT del trabajador con ISR | §3.3 (`monto_mensual`), §3.6, §3.9, §5.6 |
| C11 | M | Suspensión sin cobertura del IGSS: el patrono paga una parte (CT art. 67) | §3.8, §5.1 |
| C12 | B | Embargos: base y combinación parametrizadas, lectura protectora; abogado antes de PL-8 | §3.10, §10.4, §16, P-14 |
| C13 | Opinión | Comisión: se deja «no cuenta para el mínimo» con ayuda | §3.2 |
| C14 | A | INTECAP agrícola sin confirmar: semilla en `true`, sin sugerir la exención | §3.4, §5.5 |
| C15 | M | Exenciones de ISR en la LAT art. 70 (por confirmar) | §3.2, §18.1 |
| C16 | Opinión | Opción por empresa de provisionar las cuotas omitidas | §3.5, §3.9, §9.3, §10.4, P-2 |

### 20.2 Seguridad: no conforme hasta incorporar S1 a S18 (incorporados)

Lo bien resuelto según `seguridad`: la naturaleza decide las afectaciones; la fórmula como árbol sin `eval`; los
parámetros con vigencia; el disparador sobre lo aprobado; pagos por órdenes con un único parcial por recibo; `montos.ver`;
las políticas de alcance restrictivas (AND). `npm audit --omit=dev` solo da `terser` (moderada, de compilación).

| # | Nivel | Qué | Dónde quedó |
|---|---|---|---|
| S1 | Alta | Fraude de nómina (trabajador fantasma, desvío de cuenta): auditoría con antes y después, ficha de cambios desde la última aprobada, intervinientes que no aprueban, avisos de cuenta reciente o repetida | §0, §3.6, §3.7, §3.12, §5.8, §5.13 (`intervinientes_de_planilla`), §10.1 (`.cuenta-bancaria`), §10.2 |
| S2 | Alta | El check de segregación no lee configuración: columna `aprobada_por_la_misma_persona`; configuración auditada | §3.7, §4.5, §5.13, §10.4, PL-0e |
| S3 | Alta | Cualquier cuenta podía insertar parámetros legales de toda la instalación | §3.4, §4.5, §5.1-§5.3, PL-0a |
| S4 | Media-alta | Tablas hijas con salarios sin alcance (IDOR) | §5 (alcance copiado con FK compuesta), §5.11, §5.15-§5.17, §5.19, §5.22 |
| S5 | Media-alta | P-7 incompleto y `confidencial` sin semántica | §3.7, §5, §5.8, §5.12, P-7 |
| S6 | Media | `montos.ver` ruta por ruta: proyector único y prueba de contrato | §10.1, PL-3 |
| S7 | Media | Salarios inferidos desde Cultivos, Bancos y Contabilidad | §3.14, §4.2, §15, P-11 |
| S8 | Media | Controles de la fórmula | §3.3, §5.6 |
| S9 | Media | Excel: sin afectaciones, permisos de montos y cuenta, embargos completos, fórmulas como texto, cuenta enmascarada | §14 |
| S10 | Media | Huecos de inmutabilidad; privilegios por columna; montos de pago verificados | §5.19, §5.24 |
| S11 | Media | FK que saltan RLS: `cuenta_id` y FK compuestas | §4.6, §5, §5.8, §5.18, PL-0d |
| S12 | Media | Reglas de las funciones `security definer` | §4.2, §4.6, §5.24 |
| S13 | Media | Datos sensibles: cuenta enmascarada, `redact` de pino, detalle del embargo, eventos | §4.5, §5.8, §9.2, §10.1, P-14 |
| S14 | Baja-media | Celular: novedades de monto con `montos.ver`, topes, entrega solo del custodio | §3.8, §3.12, §5.19, §12 |
| S15 | Baja | Auditoría enmascarada y registro de recursos sensibles en el core; casos de uso que faltaban | §4.5, §10.2 |
| S16 | Baja | Pagos: montos del servidor, archivo auditado, `evaluar_aprobacion`, sin banco marcado | §3.12, §5.19, §6 |
| S17 | Baja | Límites de solicitudes, idempotencia acotada, PDF con pdfkit, `no-store` | §11 |
| S18 | Baja | Recibo escaneado (fase 2) por la canalización de archivos | §19 |

## 21. Adenda: catálogo de puestos y jornaleros (2026-12-02)

_Agente `arquitecto-de-datos`. Pedidos del usuario del 2026-12-02: «en planilla debemos configurar los puestos», «recuerde
que se pueden tener empleados por jornales» y «recuerda los trabajadores por servicios», con sus respuestas a P-1 a P-14
(§21.1). Lo que esta sección cambia en el texto anterior lleva la marca **[§21]** allí. Donde no coincidan, manda esta
sección. No hay código ni migraciones de Planilla: todo entra en `0001_planilla` y no hay datos que convertir._

### 21.1 Respuestas del usuario (2026-12-02)

| # | Respuesta | Efecto en el diseño |
|---|---|---|
| P-1 a P-12, P-14 | **Acepta la recomendación** de cada una (P-1 b, P-7 b, P-6 b con la opción apagada, P-11 a, P-3 a, P-4 a, P-5 b, P-9 a, P-10 b, P-12 b, P-14 a y d) | Las condiciones «si P-n = …» del texto quedan resueltas así: el alcance por grupo de pago (P-7 = b) y `planilla.embargos.ver` (P-14 = d) entran |
| P-8 | **c**: se paga por día **y** a destajo o tarea. La comida y la vivienda son **opcionales por trabajador** | Tipo de pago `mixto` (§21.3). Las dos naturalezas de especie se siembran inactivas (recomendación), pero se asignan **solo en la condición** de quien las recibe: el puesto no las admite (`concepto_no_admitido_en_puesto`) |
| P-13 | **a**, con un cambio: solo guatemaltecos, sin extranjeros ni menores, **pero el DPI no es obligatorio** («vienen cuadrillas a cortar o cosechar y no da tiempo de meter a todos, y si se meten no traen el DPI») | Sin `tipo_de_documento`, pasaporte, permiso de trabajo ni autorización de menor en fase 1 (C3 queda como reserva). Alta rápida con solo el nombre y cuadrillas (§21.5 y §21.6). Menor de 18 con fecha de nacimiento conocida: `edad_minima` |
| P-2 | **c**, con «revelar» por omisión | Como §3.5. La cuadrilla propia sin identificar entra en la contingencia (§21.6) |

### 21.2 El puesto: plantilla que se copia, no regla viva

- **Qué es.** Un catálogo por empresa (`planilla.puestos`) con lo que normalmente se pacta con quien ocupa el puesto:
  departamento interno, actividad para el salario mínimo, tipo de pago, periodicidad, salario o jornal, jornada, destino del
  costo y **conceptos por omisión** con su valor (p. ej. «Secretaria»: sueldo ordinario Q4,000 mensual + bonificación
  incentivo; «Cortador de café»: jornal Q110 + destajo Q35 por quintal + séptimo día + bonificación, semanal).
- **[corrige el pedido] Dos ejes, no una lista.** El pedido junta en una lista «mensual, quincenal, semanal, catorcenal, por
  jornal diario, a destajo». Son dos datos distintos: **cómo se mide el pago** (`tipo_de_pago`: `sueldo`, `jornal`,
  `destajo`, `mixto`) y **cada cuánto se paga** (`periodicidad`: `mensual`, `quincenal`, `catorcenal`, `semanal`). Un
  jornalero puede cobrar semanal o catorcenal; un sueldo puede ser semanal. Con una sola lista no se podría decir «jornal
  pagado cada catorce días». La periodicidad del puesto solo **propone** el grupo de pago (el que manda es el grupo, §3.7);
  si no coinciden, aviso.
- **La condición apunta al puesto y copia.** `condiciones.puesto_id` es obligatorio. Al elegir el puesto, el formulario (o
  el servidor, en Excel, en el alta rápida y al aplicar) **copia** actividad, tipo de pago, salario y unidad, jornada,
  departamento, destino y conceptos con su valor (`conceptos_de_condicion.del_puesto = true`). La persona se ajusta
  después en su condición sin tocar el puesto; si algo difiere del puesto al guardarla, la condición queda `ajustada =
  true`. El nombre se guarda como **foto** (`nombre_del_puesto`): el libro de salarios muestra el puesto que tenía cuando
  cobró, aunque después se renombre.
- **Cambiar un puesto no cambia a nadie.** `EditarPuesto` solo cambia el catálogo (auditado). Para llevar el cambio a quienes
  lo ocupan existe la acción aparte **«Aplicar a condiciones vigentes»** (`AplicarPuestoACondiciones`, permiso
  `planilla.puestos.aplicar` + `planilla.montos.ver`):
  1. `CondicionesVigentesDelPuesto` lista las condiciones vigentes **que el usuario ve** (RLS de localidad y de grupo), con
     lo de hoy y lo que quedaría; las `ajustada = false` vienen marcadas y las ajustadas no (el usuario decide).
  2. El usuario elige la fecha de vigencia y qué llevar: salario y conceptos del puesto (siempre), jornada y actividad
     (opcionales). Los conceptos propios de la persona (`del_puesto = false`: comida, vivienda, ISR, un bono personal) se
     conservan.
  3. En **una** transacción, cada condición elegida pasa por `CrearCondicion` (cierra la vigente y crea la nueva desde la
     fecha), con sus reglas, su auditoría con antes y después y su interviniente `cambio_de_salario` (S1). Todo o nada;
     tope de 500 condiciones (`demasiadas_condiciones`); un id que el usuario no ve da «no encontrado» y no se aplica nada.
     Si la fecha cae en un período con planilla aprobada del grupo, `aplicacion_con_planilla_aprobada`: lo retroactivo va
     con una complementaria (§3.7).
  4. Una entrada `corregir` en `planilla.puestos` con la vigencia, los campos y los ids de las condiciones creadas.
- **Montos del puesto**: siguen `planilla.montos.ver` como los salarios (proyector único, S6). Crear o editar un puesto con
  montos sin ese permiso da `montos_sin_permiso`. Quien no ve montos **puede** dar de alta a un trabajador con el puesto
  (p. ej. el caporal): el servidor copia los montos del puesto sin mostrarlos y la persona no puede cambiarlos; ajustar
  exige `montos.ver`. Queda como interviniente `alta_de_trabajador` (S1).
- **Puesto con una sola persona** (gerente): ver su monto en el catálogo revela su salario a quien tiene `puestos.ver` y
  `montos.ver`, aunque el alcance por grupo (P-7 = b) le oculte la ficha. Por eso el salario del puesto es **opcional**: un
  puesto confidencial se deja sin monto y el salario se pone en la condición. La pantalla lo explica.
- **Salario mínimo en el puesto**: al guardarlo, aviso `puesto_bajo_minimo` si el salario por jornada de su actividad queda
  bajo el mínimo de alguna circunscripción (el puesto no tiene localidad; el aviso dice cuál). La revisión de §3.11 sigue
  en la condición y al calcular.

### 21.3 Tablas

**`planilla.puestos`** (`politicaPorEmpresa()`; sin alcance: es un catálogo de la empresa)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `nombre` | text | no | 1–80; único `(empresa_id, nombreNormalizado(nombre))` (`puestos_nombre_unico`) |
| `descripcion` | text | sí | 1–300 (funciones, para el contrato) |
| `departamento_id` | uuid | sí | FK compuesta `(departamento_id, empresa_id)` → `empresas.departamentos`; índice |
| `actividad` | text | no | `in ('agricola','no_agricola','exportadora_maquila')`; la propone `datos_patronales.actividad_predeterminada` |
| `tipo_de_pago` | text | no | `in ('sueldo','jornal','destajo','mixto')` |
| `periodicidad` | text | no | `in ('mensual','quincenal','catorcenal','semanal')` |
| `salario_base` | numeric(14,2) | sí | `> 0`; nulo en `destajo` (check) y opcional en los demás (puesto confidencial) |
| `unidad_del_salario` | text | sí | `(salario_base is null) = (unidad is null)`; `sueldo` → `in ('mes','quincena','semana')`; `jornal` y `mixto` → `in ('dia','hora')` o los de sueldo en `mixto` (check) |
| `jornada` | text | no | `in ('diurna','mixta','nocturna','parcial')` |
| `horas_semanales` | numeric(4,1) | sí | Obligatorio con `parcial`; `> 0` y `< 48` |
| `destino_del_costo` | text | no | `in ('administracion','ventas','produccion')`; default `administracion` |
| `clase_de_trabajo` [§22] | text | no | `in ('manual','intelectual','domestico')` (CT art. 92, D22-10); el formulario propone `manual` con jornal, destajo o mixto. Con `manual` y periodicidad `mensual`, aviso `periodo_de_pago_mayor_al_legal` |
| `tipo_de_contrato` [§22] | text | no | `in ('indefinido','plazo_fijo','obra_determinada')`; lo copia la relación al dar de alta; el formulario propone `obra_determinada` (temporada) con jornal, destajo o mixto e `indefinido` con sueldo (D22-9, P-21) |
| `activo` | boolean | no | default `true` |

`unique (id, empresa_id)` (destino de la FK de `condiciones`). **[§22]** La ayuda del puesto explica que con unidad
`mes` o `quincena` el salario ya incluye el séptimo y los asuetos; con `semana` incluye el séptimo, pero el asueto se paga aparte
(`asueto_pagado`, D22-4 y D22-6; corregido en la revisión de PL-PUc). Índice `(empresa_id, activo)`. Inactivo: no se ofrece para
condiciones nuevas (`puesto_inactivo`); las existentes siguen. Se elimina solo sin condiciones (`puesto_en_uso`; la FK de
`condiciones` es `no action`).

**`planilla.conceptos_de_puesto`** (`politicaPorEmpresa()`)

`puesto_id` (FK compuesta, `cascade`), `concepto_id` (FK compuesta, `no action`; índice), `valor numeric(14,4) null`,
`cantidad numeric(10,2) null`. PK `(puesto_id, concepto_id)`. Reglas del dominio (`concepto_no_admitido_en_puesto`): solo
ingresos; no admite el ISR (es de la persona y exige NIT, C10), las naturalezas de especie (`especie_alimentos_campo` y
`ventaja_economica`: opcionales por trabajador según P-8, y la primera exige el consentimiento de cada uno, C1),
descuentos, conceptos de sistema (**[§22]** tampoco bonificación incentivo, séptimo ni asueto: los pone el motor) ni
conceptos inactivos. Al **crear** un puesto se proponen los conceptos de oficio de su tipo de pago (§3.6).

**Cambios en `condiciones` y `conceptos_de_condicion`**: los de §5.10 y §5.11 (`puesto_id`, `nombre_del_puesto`,
`ajustada`, `tipo_de_pago` en lugar de `remuneracion`, `del_puesto`). El check de `unidad_del_salario` por tipo de pago es el
mismo que en `puestos`; `destajo` sin salario base.

**[§22] Este párrafo queda sin efecto** (D22-1, D22-4): la bonificación incentivo y el séptimo día son automáticos, no
se admiten en `conceptos_de_puesto` ni en `conceptos_de_condicion` y no hay aviso `sin_bonificacion_incentivo` (§3.6).
Texto anterior, solo como registro:

**[corrige §5.11] Bonificación incentivo y séptimo día.** §3.3 los pone como forma `sistema`, §3.6 los propone «de oficio»
en la condición y §5.11 prohíbe asignar conceptos `sistema` salvo el ISR: el texto se contradecía. Se resuelve así: la
condición y el puesto **admiten** los de clave `bonificacion_incentivo` y `septimo_dia` con `valor` nulo (el monto lo
calcula el motor con el parámetro); una condición sin bonificación incentivo da el aviso `sin_bonificacion_incentivo` (es
obligatoria para todo trabajador del sector privado, Decreto 37-2001; certeza M). El contador confirma (§18.8) si debe ser
automática para todos en lugar de asignable.

### 21.4 Jornaleros: lo que ya estaba y lo que cambia

Ya resuelto en el diseño (no se repite):

| Tema | Dónde |
|---|---|
| Afiliación al IGSS sí o no **por trabajador**, con motivo, aviso y reporte; prestaciones igual | §3.5 (D2, D3, C4, C16), P-2 = c |
| Planilla semanal o catorcenal | §3.7 (grupos de pago) |
| Días, horas y tareas como novedades; asistencia de la cuadrilla en el celular | §3.8, §12 |
| Días y tareas de Cultivos (labores) | §3.14, §4.2 (y §21.8 para el catálogo de jornaleros de Cultivos) |
| Séptimo día y bonificación proporcional con tope mensual | §3.9 pasos 2 y 3 |
| Salario mínimo diario agrícola y su aviso; al destajista, devengado entre días laborados | §3.11 (D8), §5.2 |
| Comida en especie hasta el 30 % solo en actividad agrícola y con consentimiento | §3.2 (C1), §3.11 |
| Prestaciones y provisiones sobre lo devengado (base ordinaria del recibo) | §3.9 paso 8 (D3), C2 |
| Contrato verbal admitido en labores agrícolas y ganaderas | §3.5 (CT art. 27) |

Lo nuevo:

1. **Tipo de pago en el puesto y en la condición** (`jornal`, `destajo`, `mixto` = por día **y** por tarea, P-8 = c). En
   `mixto` la novedad de cada fecha dice si fue día (`dias`) o tarea (`unidades`); las dos en la misma fecha y persona dan
   aviso, no error (medio día de jornal y una tarea es posible).
2. **Días pagados del jornalero** (§3.9 paso 1): con `jornal`, `destajo` o `mixto`, los días pagados salen de lo laborado
   (novedades) más séptimos y asuetos ganados, no del calendario. La bonificación proporcional y las provisiones usan esos
   días y ese devengado. El contador confirma la regla (§18.8).
3. **Sin días, sin recibo.** Un jornalero con relación vigente que no laboró en el período no recibe recibo ni sale como
   recibo en cero; la planilla lo lista en Avisos (`jornalero_sin_dias`, sin cifras). Así el que trabaja por temporadas no
   tiene que terminar y reingresar cada semana: la relación sigue y solo cobra cuando trabaja. **[§22] D22-9, P-21:** eso
   vale dentro de una temporada; entre cosechas la relación se cierra (contrato de plazo u obra con
   `fecha_de_fin_estimada`) y los avisos `relacion_sin_actividad` y `relacion_vencida` lo proponen (§3.5).
4. **Periodo de pago del trabajador manual** (CT art. 92: no mayor de una quincena para trabajadores manuales; certeza M,
   §18.8): un puesto o condición `jornal`, `destajo` o `mixto` en un grupo `mensual` da el aviso
   `periodo_de_pago_mayor_al_legal`. **[§22] D22-10:** el aviso sale por `clase_de_trabajo = 'manual'` (del puesto, copiada
   en la condición) con grupo o periodicidad `mensual`, no por el tipo de pago.
5. **Alta rápida y cuadrillas** para quien llega sin DPI o sin tiempo de registrarlo: §21.5 y §21.6.

### 21.5 Alta rápida y datos incompletos (P-13 = a con DPI opcional)

- **`AltaRapidaDeTrabajadores`** (lote de hasta 200, `planilla.trabajadores.crear`, con idempotencia): por persona,
  nombres (obligatorio), apellidos, DPI y NIT opcionales; para todo el lote, localidad, puesto, grupo de pago y fecha de
  inicio. En una transacción: la orden `terceros.registrar_personas_individuales` (paso PL-0f; Terceros valida, crea la
  persona individual y, si trae DPI, reutiliza la que ya exista con ese DPI), el trabajador, su relación (contrato verbal,
  plazo u obra) y la condición copiada del puesto. Sin DPI: `afiliado_igss = false` con el motivo fijo «Alta rápida sin
  documento» (editable) y `datos_incompletos = true`.
- **[§22] Datos mínimos por persona (D22-17):** nombres y **un apellido** (obligatorio), **sexo**, **municipio de vecindad**,
  y fecha de nacimiento si se sabe o la **declaración de mayoría de edad** (casilla por persona; queda a nombre del usuario
  que da el alta; sin ella no hay alta). DPI y NIT opcionales. Para el lote: localidad, puesto, grupo y fecha de inicio;
  la relación toma el `tipo_de_contrato` del puesto y pide `fecha_de_fin_estimada` si es de plazo u obra. **Con DPI y la
  empresa inscrita o en trámite** [D22-13]: `afiliado_igss = true` sin número (afiliación en trámite, §3.5), no el motivo
  fijo; el motivo «Alta rápida sin documento: el IGSS no recibe a nadie sin DPI» queda solo para quien no lo trae. Cada
  persona del lote pasa por `planilla.posibles_duplicados` y la respuesta marca `posible_duplicado` (no bloquea).
- **`planilla.trabajadores`** (cambia §5.8): `fecha_de_nacimiento` pasa a nula (**[§22]** `sexo` vuelve a ser obligatorio); suma `datos_incompletos boolean not
  null default false` e `incompleto_desde date null` (check `datos_incompletos = (incompleto_desde is not null)`); los
  mantiene el caso de uso cuando falta DPI (en el tercero), sexo o fecha de nacimiento. Índice parcial `(empresa_id) where
  datos_incompletos`. Afiliado al IGSS sin DPI: aviso (el IGSS identifica por DPI).
- **Aviso y reporte**: la ficha, cada recibo y la ficha de aprobación muestran `datos_incompletos`; el reporte
  «Trabajadores con datos incompletos» (§13) dice quién, desde cuándo y en qué planillas cobró. `CompletarDatosDelTrabajador`
  (auditado `corregir`) lo resuelve.
- **Control antifraude** (a revisar por `seguridad` en PL-3): un alta con solo un nombre es la forma más fácil de un
  trabajador fantasma (S1). Por eso: no se registra cuenta bancaria a un trabajador sin DPI (se le paga en efectivo por retiro
  o con cheque a su nombre); la ficha de aprobación separa «altas sin documento desde la última planilla aprobada»; y lo que
  decida P-15 sobre el plazo para completar (**[§22]** resuelto en §21.11: `planilla.sin_dpi.dias_por_anio`, contado con
  `recibos.sin_documento`, y `planillas.motivo_sin_documento`; más la declaración de mayoría de edad con su usuario, la
  firma o huella en cada pago y el aviso `posible_duplicado`, §22.4).

### 21.6 Cuadrillas de corte o cosecha

_**[§22]** Reescrita con D22-11 a D22-15 y P-18 (con nombres) y P-22 (solo aviso). Ya no hay `liquidaciones_de_cuadrilla` ni
`pagos_de_liquidaciones`: la cuadrilla propia es una **herramienta de captura y costeo**, y quien cobra es cada persona._

- **Qué es.** Un grupo de personas que trabaja unos días (corte de café, cosecha, chapeo) con un **encargado** o un
  **contratista**. La jornada se captura rápido, por **cuántas personas** y **cuántos jornales o tareas**; en la cuadrilla
  propia, antes de aprobar la planilla, esos jornales y tareas se **reparten entre personas con nombre** (alta rápida,
  §21.5), y cada una cobra con su recibo.
- **Dos clases** (P-16):
  - `propia` **[§22]**: la empresa es **patrono directo** de cada persona y el encargado o caporal es su **representante**
    (CT art. 4), no intermediario (D22-11). El salario se paga **directamente** a cada persona (art. 94): el reparto crea
    sus novedades (`dias` y `unidades`, origen `cuadrilla`), cada una sale en la planilla de su grupo con su recibo, su
    bonificación, su séptimo y su IGSS según la regla de §3.5 (D22-13: «no hay a quién afiliar» no es motivo legal). El
    encargado solo puede ser el **custodio del retiro** de efectivo (§3.12) y cada persona firma o pone huella.
  - `contratista`: un tercero (persona o empresa) presta el servicio con su gente y **factura**. No es planilla: el
    documento va al **Libro de compras** y el pago a **Cuentas por pagar**, con sus retenciones; Planilla solo registra las
    cantidades para el control y el costeo. **[§22] D22-14, P-22:** solo es contratista quien trabaja con equipos o
    capitales propios (art. 5); si no, es intermediario y la empresa responde solidariamente. La cuadrilla guarda el
    número patronal del contratista, si hay contrato escrito, si tiene medios propios, si la empresa dirige el trabajo y
    con qué documento cobra; el aviso `posible_intermediario` (calculado, no guardado) sale si falta el número patronal,
    no hay medios propios, cobra con factura especial o la empresa dirige el trabajo. **Solo aviso y contingencia** (P-22);
    se revela, no se provisiona salvo reclamo (NIIF Pymes 21). La factura especial para mano de obra (D22-15) es adenda a
    Libro de compras: exigir FEL y, si es especial, el mismo aviso.
- **Riesgos** (resueltos por el contador en §22): los de la cuadrilla propia desaparecen con el reparto por persona; quedan
  los del alta sin DPI (§22.4) y los del contratista (`posible_intermediario`).

**Tablas** (todas con `politicaPorEmpresa()`, alcance por localidad y, con P-7 = b, por grupo; el grupo es opcional en las
de contratista: `politicaPorAlcanceOpcional`):

`planilla.cuadrillas`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `nombre` | text | no | 1–80, único normalizado por empresa |
| `clase` | text | no | `in ('propia','contratista')` |
| `localidad_id` | uuid | no | FK compuesta; alcance |
| `encargado_trabajador_id` | uuid | sí | FK compuesta `(…, empresa_id)` → `trabajadores`; obligatorio con `propia` |
| `grupo_de_pago_id` | uuid | sí | FK compuesta; obligatorio con `propia`, nulo con `contratista` |
| `puesto_id` | uuid | sí | FK compuesta; obligatorio con `propia`: da puesto, condición y contrato a quien se da de alta desde el reparto |
| `cuenta_id`, `contratista_tercero_id` | uuid | sí | FK compuesta `(contratista_tercero_id, cuenta_id)` → `terceros.terceros` (S11); obligatorio con `contratista` |
| `numero_patronal_del_contratista` [§22] | text | sí | `^[0-9]{1,12}$`; solo con `contratista` |
| `contrato_escrito` [§22] | boolean | sí | Obligatorio con `contratista`, nulo con `propia` |
| `medios_propios` [§22] | boolean | sí | Ídem (equipos o capital propios, art. 5) |
| `empresa_dirige_el_trabajo` [§22] | boolean | sí | Ídem |
| `documento_de_cobro` [§22] | text | sí | `in ('factura','factura_especial')`; obligatorio con `contratista` |
| `tarifa_diaria`, `tarifa_por_unidad`, `unidad` | numeric(14,2), numeric(14,4), text | sí | **[§22]** Solo con `contratista` (lo pactado, para revisar la factura); con `propia` son nulas: cada persona cobra según su condición |
| `vigente_desde`, `vigente_hasta` | date | no / sí | |
| `estado` | text | no | `in ('abierta','cerrada')` |
| `observaciones` | text | sí | |

Checks por clase (los de arriba). Índices de cada FK. Cambios de los datos del contratista, auditados (`corregir`).

`planilla.jornadas_de_cuadrilla`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `cuadrilla_id`, `localidad_id`, `grupo_de_pago_id` | uuid | no / no / sí | Copiados con FK compuesta `(cuadrilla_id, localidad_id, grupo_de_pago_id, empresa_id)` → `cuadrillas` (que suma ese único; `nulls not distinct`) |
| `fecha` | date | no | |
| `personas` | smallint | no | `> 0` |
| `jornales` | numeric(8,2) | no | Múltiplo de 0.5, `> 0`, `<= personas` |
| `unidades` | numeric(12,2) | sí | `> 0` |
| `origen`, `modulo_de_origen`, `documento_de_origen_id` | text, text, uuid | no / sí / sí | `origen in ('manual','cultivos','ganaderia')` |
| `estado` | text | no | `in ('vigente','anulada')` |
| `repartida` [§22] | boolean | no | default `false`; la pone `RepartirJornada` cuando cuadra (abajo); siempre `false` en las de contratista |
| `fecha_de_anulacion`, `motivo_de_anulacion` | date, text | sí | Los dos con `anulada` |
| `observaciones` | text | sí | |

Único parcial `(empresa_id, modulo_de_origen, documento_de_origen_id, cuadrilla_id)` donde vigente (idempotencia).
Índices `(cuadrilla_id, fecha)` y, **[§22]**, `(empresa_id, grupo_de_pago_id, fecha) where estado = 'vigente' and not
repartida` (bloqueo al aprobar). **[§22]** Se quita `planilla_id`: lo tomado por una planilla son las novedades del
reparto.

`planilla.asistentes_de_jornada` **[§22]** (solo cuadrilla propia)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `jornada_id` | uuid | no | FK compuesta `(jornada_id, localidad_id, grupo_de_pago_id, empresa_id)` → `jornadas_de_cuadrilla` (`no action`: las jornadas no se borran, se anulan) |
| `localidad_id`, `grupo_de_pago_id` | uuid | no | Copiados de la jornada (alcance restrictivo, S4) |
| `trabajador_id` | uuid | no | FK compuesta `(trabajador_id, empresa_id)` → `trabajadores` (`no action`); índice |
| `jornales` | numeric(4,2) | no | `in (0.5, 1)` (medio día o día; check) |
| `unidades` | numeric(12,2) | sí | `> 0` |

PK `(jornada_id, trabajador_id)`. Reglas de `RepartirJornada` (una transacción, idempotente, reemplaza el reparto anterior
si ninguna novedad está tomada): el trabajador tiene relación vigente en la fecha (si no existe, se da de alta rápida en la
misma transacción con el puesto y el grupo de la cuadrilla); `count(asistentes) = personas`, `Σ jornales = jornales` y
`Σ unidades = unidades` de la jornada, o `reparto_no_cuadra` (la pantalla ofrece «repartir las tareas en partes
iguales» como propuesta editable); con eso marca `repartida = true` y crea por asistente una novedad `dias` y, si hay
tareas, una `unidades`, con origen `cuadrilla`, `asistente_id`, la localidad y el grupo de la **condición** del trabajador.
Un asistente con otra novedad de días en la misma fecha, o en dos jornadas que suman más de un día, da aviso (no error,
como el mixto de §21.4). Corregir una jornada repartida: anular las novedades no tomadas y repartir de nuevo; con
novedades tomadas, la jornada ya no cambia (disparador hermano, §5.24).

- **Captura**: «Jornada de la cuadrilla» en el celular (fecha, cuántas personas, jornales o tareas) y, **[§22]** el mismo
  día o antes de aprobar, «Repartir» (§12). La cuadrilla de contratista se captura igual, sin montos y sin reparto.
- **Aprobar** **[§22]**: `AprobarPlanilla` rechaza con `jornadas_sin_repartir` si el grupo tiene jornadas de cuadrilla
  propia vigentes en el período sin repartir; quien repartió queda como interviniente `reparto_de_cuadrilla` (§5.13).
- **Contabilidad** **[§22]**: nada propio: las personas de la cuadrilla son recibos como cualquier otro y van en el evento
  `planilla_aprobada` con sus líneas (sin llave de cuadrilla). El contratista no genera eventos de Planilla.
- **Costo a Cultivos y Ganadería**:
  - **Propia**: la labor de Cultivos (o la jornada de Ganadería) registra `cuadrilla_id` con sus jornales o tareas; Planilla
    los trae como jornadas de cuadrilla (origen `cultivos` o `ganaderia`) que **se reparten** como las manuales. **[§22]**
    Al aprobar, el costo de cada recibo se reparte por labor como en §3.14: la labor de una novedad de origen `cuadrilla`
    sale de su asistente → jornada → `documento_de_origen_id`; la orden `cultivos.asignar_costo_de_planilla` sigue
    agregada por planilla y labor. En Ganadería, a `mano_de_obra_por_asignar` con llave de localidad hasta GA-2.
  - **Contratista**: el costo es la **factura** en el Libro de compras, que Cultivos asigna al ciclo o a la bolsa como
    cualquier compra (`cultivos.asignaciones`) y Ganadería, en GA-2, como costo de origen compra. Las cantidades de la
    cuadrilla sirven para revisar la factura y repartirla; no se costean dos veces (Planilla no manda orden de costo).

### 21.7 Trabajadores por servicios (técnicos o profesionales)

Personas contratadas por servicios, sin relación laboral: sin IGSS ni prestaciones; cobran con factura (o la empresa emite
factura especial si no están inscritas), con retención de ISR y quizá de IVA según el régimen de cada parte.

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| **A** | Quedan en **Libro de compras** (la factura y sus retenciones, que ese módulo ya calcula según la configuración) y **Cuentas por pagar** (el pago). Planilla no los calcula; su reporte de contingencia los **muestra** con una pregunta por el mediador a Libro de compras (si está activo): personas individuales con servicios facturados en varios meses seguidos | Una sola puerta para el documento fiscal; no duplica retenciones; funciona sin Planilla | El «pago periódico pactado» no tiene ficha propia |
| B | Planilla registra «prestadores de servicios» con el pago pactado y su periodicidad, y cada período manda una orden para crear el cargo en Cuentas por pagar, ligado a la factura del Libro de compras | Ve en un lugar a todos los que cobran «sueldo» | Dos módulos con el mismo pago; la factura llega después del cargo; más casos de anular |
| C | A, más un catálogo de **contratos de servicio** en Planilla solo de control (tercero, objeto, monto y periodicidad pactados, vigencia) con aviso si un mes no tiene factura | Control del contrato sin tocar el pago | Otra tabla para algo que el Libro de compras ya muestra |

**Recomendación: A** (P-17). Con ella, el **aviso de riesgo de relación laboral encubierta** (`posible_relacion_laboral`,
«a validar por el contador»): un contrato es laboral por la realidad, no por el nombre (CT arts. 18 y 19: prestación
personal, dependencia continuada y dirección; indicios: horario fijo, subordinación, exclusividad, pago periódico igual).
Se muestra en el reporte de contingencia de Planilla y, como adenda a Libro de compras, al registrar la tercera factura de
servicios seguida de la misma persona individual (texto fijo, no bloquea). Una persona que es a la vez trabajador y
prestador de servicios en la misma empresa también da el aviso. **Costo**: la factura se asigna a Cultivos (ciclo o bolsa,
`cultivos.asignaciones`) y a Ganadería (GA-2, origen compra) como cualquier compra; Planilla no interviene.

### 21.8 Jornaleros de Cultivos y días de Ganadería

- **Cultivos ya diseñó `cultivos.jornaleros`** (su §22.1), que dice que Planilla «lo absorberá con una migración». **[corrige
  `diseno-cultivos.md` §22.9]** No se puede absorber: Cultivos tiene que funcionar sin Planilla (es activable). Se propone un
  **vínculo**: `cultivos.jornaleros.trabajador_id uuid null` (FK compuesta a `planilla.trabajadores (id, empresa_id)`,
  `usaTablasDe: ['planilla']`, único parcial e índice), puesto por la orden `cultivos.vincular_jornalero`. Con origen
  `planilla` (§3.14), el renglón de la labor exige un jornalero vinculado (o una cuadrilla, `labores.cuadrilla_id` con FK
  compuesta a `planilla.cuadrillas`), copia `trabajador_id` como dice §4.2 y no calcula cargas; la afiliación que vale es la
  de Planilla. El paso **PL-JC** es un asistente que vincula por DPI o nombre y crea por alta rápida a los que falten.
- **Ganadería** (adenda a `diseno-ganaderia.md`, en PL-0c): sus jornadas son sesiones de captura de eventos con un
  `responsable` en texto; no registran quién trabajó. Para que los días lleguen de Ganadería, la jornada suma
  `ganaderia.trabajadores_de_jornada` (`jornada_id`, `localidad_id` copiada, `trabajador_id` o `cuadrilla_id` con FK
  compuesta a Planilla, `jornales numeric(8,2)`, `unidades null`; `usaTablasDe: ['planilla']`), la actividad `trabajo`
  (chapeo, cercas, potreros: jornadas sin eventos de animales) y la orden `ganaderia.jornales_del_periodo`, igual que la de
  Cultivos, con las reglas de S12. Planilla las trae como novedades o jornadas de cuadrilla con origen `ganaderia` (paso
  PL-GA) y el costo queda en `mano_de_obra_por_asignar` hasta GA-2 (§3.14). Sin esto, los vaqueros y jornaleros de la finca
  ganadera se registran igual con la asistencia de la cuadrilla en el celular (§12).

### 21.9 Permisos, auditoría, privilegios, RLS, Excel y migraciones (resumen; el detalle está en cada sección)

- **Permisos** (§10.1): `planilla.puestos.*` con `.aplicar`; `planilla.cuadrillas.*`. Ninguno `soloSuperacceso`.
- **Auditoría** (§10.2): recursos permanentes nuevos `planilla.puestos` y `planilla.cuadrillas`; aplicar, editar un puesto
  con montos, completar datos y anular una jornada de cuadrilla registran antes y después.
- **Privilegios** (`restricciones-de-planilla.ts`, §5.24): `puestos`, `conceptos_de_puesto` y `cuadrillas` sin restricción;
  `jornadas_de_cuadrilla` sin `delete` (se anulan; columnas actualizables `estado`, `observaciones`, `fecha_de_anulacion`,
  `motivo_de_anulacion` **[§22]**, sin `planilla_id`); **[§22]** `asistentes_de_jornada` sin restricción (el reparto se
  rehace con `delete` + `insert` mientras sus novedades no estén tomadas; lo protege el disparador hermano). Ya no existen
  `liquidaciones_de_cuadrilla` ni `pagos_de_liquidaciones`. Los disparadores hermanos suman las cuadrillas y las columnas
  nuevas de `condiciones` (§5.24).
- **RLS**: `puestos` y `conceptos_de_puesto` solo por empresa; las tres de cuadrillas (`cuadrillas`, `jornadas_de_cuadrilla`
  y `asistentes_de_jornada` **[§22]**), por empresa más alcance de localidad (y de grupo, opcional en las de contratista),
  copiado con FK compuesta en las hijas (S4).
- **Excel** (§14): Puestos y Cuadrillas en Administración (importan y exportan); Trabajadores con el puesto por nombre y
  alta sin DPI; las jornadas de cuadrilla son Operación (no importan). Reportes nuevos en §13.
- **Configuración**: ~~`planilla.trabajadores.dias_para_completar`~~ **[§22]** reemplazada por `planilla.sin_dpi.dias_por_anio`
  (§21.11, §10.4).
- **Migraciones**: todo en `0001_planilla`; `0004_auditoria_permanente` suma los dos recursos. Fuera: Terceros (PL-0f, sin
  tablas), y las adendas de Cultivos y Ganadería sin migración (no tienen código).
- **Para el contador** (§18.8, resuelto en §22) y **para `seguridad`** (alta rápida sin DPI, aplicar en lote, **reparto de
  la jornada de cuadrilla** [§22], en la revisión de PL-3 y PL-CU).

**Tomado con la recomendación del arquitecto** (el usuario puede objetarlo): los dos ejes tipo de pago y periodicidad;
puesto obligatorio en la condición con foto del nombre; aplicar preselecciona las condiciones no ajustadas; quien no ve
montos puede usar los del puesto sin cambiarlos; destino del costo por omisión en el puesto; vínculo (no absorción) de los
jornaleros de Cultivos; trabajadores en la jornada de Ganadería.

### 21.10 Preguntas para el usuario

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| P-15 | Un trabajador dado de alta **sin DPI**, ¿cuánto tiempo puede seguir cobrando así? | a) Sin plazo: solo el aviso y el reporte; b) plazo por empresa (30 días por omisión): pasado el plazo, aprobar una planilla que lo incluya pide un **motivo** (como el salario bajo el mínimo), y sin DPI nunca se le registra cuenta bancaria; c) pasado el plazo no se le paga | **b**: no frena la cosecha y obliga a que alguien firme por qué sigue sin documento; c) dejaría a la persona sin su pago, y la ley no lo permite |
| P-16 | ¿A quién se le paga una cuadrilla de corte o cosecha? | a) Solo **propias**: la empresa es el patrono y paga al encargado, que reparte; b) solo de **contratista**: factura en el Libro de compras y pago en Cuentas por pagar; c) **las dos**, elegidas por cuadrilla | **c**, sujeto a lo que diga el contador (§18.8): las dos existen en las fincas, y la diferencia legal (patrono, intermediario o contratista) cambia quién responde por el IGSS y las prestaciones |
| P-17 | ¿Dónde se manejan los **trabajadores por servicios** (técnicos o profesionales con factura)? | A) Libro de compras y Cuentas por pagar; Planilla solo los muestra y avisa el riesgo de relación encubierta; B) Planilla los registra con su pago pactado y manda el cargo a Cuentas por pagar; C) A, más un catálogo de contratos de servicio en Planilla solo para control | **A**: la factura y sus retenciones ya tienen su módulo y no se duplican; el aviso de riesgo sale en los dos lugares (§21.7) |

### 21.11 Respuestas del usuario a P-15 a P-17 (2026-12-02)

- **P-15:** el usuario explica que las cuadrillas sin DPI «como es por cosecha, realmente están máximo un mes por año». Queda un
  plazo **por persona y por año calendario** (30 días pagados sin DPI, configurable por empresa en
  `planilla.sin_dpi.dias_por_anio`): mientras no lo pase, solo aviso y reporte; pasado el plazo, aprobar la planilla pide motivo.
- **P-16 = las dos formas:** cuadrilla propia (en planilla; **[§22]** ya no liquidada al encargado: repartida entre personas
  con nombre, P-18) o de contratista (compra de servicios con
  factura); cada cuadrilla dice cuál es, con los riesgos que valida el contador.
- **P-17 = a:** los trabajadores por servicios viven en Libro de compras y Cuentas por pagar, con el aviso
  `posible_relacion_laboral`; su costo llega a Cultivos y Ganadería como cualquier compra.

## 22. Dictamen del contador sobre §18.8 y §21 (2026-12-08)

_Agente `contador-guatemala`. Resuelve lo que §18 (en especial §18.1 y §18.8) y §21 dejaron «a validar por el contador» y
que bloquea PL-0a, PL-5, PL-CU y PL-3. Certeza: **A** = texto legal conocido y estable; **M** = texto confirmado en fuentes
secundarias concordantes o práctica uniforme; **B** = la ley no lo dice: criterio u opinión. No se pudieron extraer en texto
los PDF oficiales del Código de Trabajo ni de los decretos; antes de sembrar la columna `fuente` se coteja cada artículo con
el Diario de Centro América. Donde §22 y el texto anterior no coincidan, manda §22._

### 22.1 Decisiones que el diseño debe adoptar

| # | Tema | Decisión | Certeza | Cambia |
|---|---|---|---|---|
| D22-1 | Bonificación incentivo | Concepto de sistema **automático** para todo trabajador con relación laboral y recibo: no se asigna ni se quita en el puesto ni en la condición (en las dos se muestra solo de lectura). Se quita el aviso `sin_bonificacion_incentivo` | A (obligatoria, Decreto 37-2001) | §3.6, §5.11, §21.3 |
| D22-2 | Monto y proporción | Parámetro `bonificacion_incentivo_mensual` (Q250 con vigencia); valor diario = mensual ÷ 30; se paga por **día pagado** (laborado, séptimo, asueto, permiso con goce, vacaciones gozadas); no por ausencia injustificada, permiso sin goce ni días de suspensión con subsidio del IGSS; tope por mes calendario sumando planillas (ya en §3.9) | M (práctica Q8.33 diarios) | §3.9 paso 3 |
| D22-3 | Afectaciones de la bonificación (cierra C7) | No cotiza IGSS, IRTRA ni INTECAP; sí ISR; no indemnización, aguinaldo ni bono 14; **sí séptimo día** («se computará como salario ordinario»); **no** vacaciones ni horas extra (el texto vigente del art. 2 del Decreto 78-89 solo exceptúa el séptimo día); no cuenta para el mínimo (art. 3) | M | §3.2 (Vacaciones queda «no»), `salario_hora` sin bonificación |
| D22-4 | Séptimo día: a quién | Concepto de sistema **automático** para tipo de pago `jornal`, `destajo`, `mixto` y sueldo con unidad `dia` u `hora`. **No** para unidad `mes` o `quincena` (art. 129 CT: ese salario ya incluye descansos y asuetos). Unidad `semana`: se entiende que incluye el descanso (la ayuda del puesto lo explica) | A (mes y quincena); B (semana) | §3.6, §21.3 |
| D22-5 | Séptimo día: cálculo | Por **semana de trabajo** (desde la fecha ancla del grupo): séptimo = (salarios ordinarios + extraordinarios devengados en la semana) ÷ `planilla.septimo.dias_de_la_semana` (5 o 6, «según costumbre», art. 126; por omisión 6), con tope del promedio diario de la semana. El destajo queda con la «sexta parte» del art. 126 (con 5 días el divisor favorece al trabajador y se admite). Resultado **proporcional**, sin umbral de días (P-19). La bonificación del día de séptimo sale por D22-2; no se suma otra vez al promedio | M | §3.9 paso 2; se quita `dias_para_septimo` |
| D22-6 | Asuetos | El jornalero con relación vigente cobra el asueto (art. 127) con el promedio diario de la semana anterior (art. 129). Hace falta un calendario de asuetos de instalación y la fiesta local por localidad | A | Datos (§22.6) |
| D22-7 | Semana que cruza períodos | El séptimo va en la planilla que contiene el último día de la semana; grupos de jornaleros semanales o catorcenales alineados a la semana. Jornalero en grupo quincenal: aviso `septimo_entre_periodos` | B | §3.7 |
| D22-8 | Días pagados del jornalero (§21.4.2) | Se confirma: laborados (en medios días) + séptimos (fracción) + asuetos + permisos con goce + vacaciones gozadas. Sin días, sin recibo (art. 88) | M | §3.9 paso 1 |
| D22-9 | Temporero con relación abierta | Una relación abierta entre cosechas acumula **antigüedad** y el art. 26 CT tiene por indefinidos los contratos a plazo de labores permanentes. Se recomienda contrato de **plazo u obra (temporada)** con fecha de fin estimada y el aviso `relacion_sin_actividad` tras `planilla.relaciones.dias_sin_actividad` (empresa, 30), que propone terminarla por «fin de plazo u obra» (P-21) | M | §3.5, §21.4.3 |
| D22-10 | Plazo de pago (art. 92) | El salario del trabajador **manual** se paga en plazo no mayor de una quincena (intelectual y doméstico, un mes). El puesto suma `clase_de_trabajo` (`manual`, `intelectual`, `domestico`; con jornal, destajo o mixto se propone `manual`); aviso `periodo_de_pago_mayor_al_legal` con manual + mensual. Avisa, no bloquea | A (regla); opinión (cómo) | §21.3, §21.4.4 |
| D22-11 | Cuadrilla propia: quién es el patrono | La empresa es **patrono directo** de cada persona; el encargado o caporal es **representante del patrono** (art. 4), no intermediario. Cada persona tiene contrato desde que empieza a trabajar (arts. 18 y 19) | A | §21.6 |
| D22-12 | Cuadrilla propia: pago | **[corrige §21.6]** El salario se paga **directamente** al trabajador o a quien él indique por escrito (art. 94): no se liquida la cuadrilla en bloque al encargado. La cuadrilla queda como **herramienta de captura y costeo**: la jornada se registra por número de personas, pero para **calcular y aprobar** se reparten los jornales entre personas con nombre (alta rápida, §21.5) y salen **recibos individuales**. El encargado es solo **custodio** del retiro de efectivo (§3.12), con firma o huella de cada persona. Se quitan `liquidaciones_de_cuadrilla` y `pagos_de_liquidaciones` (P-18) | A | §21.6, §5, §9.3 |
| D22-13 | Cuadrilla propia e IGSS | **[corrige §21.6]** «Sin IGSS porque no hay a quién afiliar» no es motivo legal: con la empresa inscrita se reporta a todos, también a los temporales. Cada persona sigue la regla de afiliación de §3.5 | M | §21.6 |
| D22-14 | Cuadrilla de contratista | Solo es contratista quien trabaja «con equipos o capitales propios» (art. 5); si no, es **intermediario** y la empresa responde **solidariamente**. La cuadrilla de contratista suma: número patronal del contratista, contrato escrito, medios propios y documento con que cobra (factura o factura especial). Aviso `posible_intermediario` si falta el número patronal, no hay medios propios, cobra con factura especial o la empresa dirige el trabajo; entra en la contingencia. Pasivo **contingente**: se revela, no se provisiona salvo reclamo (NIIF Pymes 21) | A (art. 5); M (IGSS solidario) | §21.6, §13 |
| D22-15 | Factura especial a un contratista | Posible (Ley del IVA art. 52), pero para mano de obra es la señal más fuerte de intermediación ante la SAT y el IGSS. Se recomienda exigir FEL; la especial solo con el aviso de D22-14. Retenciones, en Libro de compras | M | Adenda a Libro de compras |
| D22-16 | Alta sin DPI: naturaleza del plazo | Los 30 días por persona y año (P-15) son un **control interno**, no un período de gracia legal; la pantalla lo dice así | A | §21.5, §21.11 |
| D22-17 | Alta sin DPI: datos mínimos | Obligatorios: nombres y un apellido, **sexo**, **declaración de mayoría de edad** (con el usuario que la verificó; sin ella no hay alta: Constitución art. 102 l, CT arts. 148 y 150), municipio de vecindad, localidad y puesto. Fecha de nacimiento si se sabe. En cada pago, firma o **huella**. Sin cuenta bancaria. Aviso `posible_duplicado` por nombre normalizado + sexo + municipio | A (edad); M (AM 124-2019) | §21.5, §5.8 |
| D22-18 | Sin IGSS: validez | Configurar empresa o trabajador sin IGSS **registra un incumplimiento**, no un régimen (AG 9-2023: inscripción desde el primer trabajador). Se mantiene permitido con motivo, aviso y contingencia (P-2 = c) | M | §3.5 |
| D22-19 | Sin IGSS: retención indebida | **[nuevo]** Con la empresa **no inscrita** el motor **no** calcula ni retiene el IGSS laboral: descontar una cuota que no llega al IGSS es retención indebida. `datos_patronales.inscrita_en_igss` pasa a `estado_de_inscripcion` (`inscrita`, `en_tramite` con fecha, `no_inscrita`); en trámite sí se retiene, con aviso | A (principio); M (tipo penal) | §3.5, §3.9 paso 5, §5.5 |
| D22-20 | Sin IGSS: ISR de la empresa | Los sueldos sin planilla del IGSS **no son deducibles** (LAT art. 23 f): ajuste de la conciliación del ISR (solo Régimen sobre las Utilidades). Reporte «Sueldos no deducibles por falta de planilla del IGSS» por mes | M | §13 |
| D22-21 | Trabajadores por servicios (§21.7, P-17 = a) | **Correcto.** El aviso `posible_relacion_laboral` es adecuado (arts. 18 y 19); si se recalifica, se deben IGSS, prestaciones y retención del ISR como asalariado | A | — |

### 22.2 §18.1: lo que bloquea PL-0a y PL-5

| Pendiente | Dictamen | Certeza | Paso |
|---|---|---|---|
| Mínimos 2026 | Exportadora y maquila C2: **Q105.90 diarios, Q3,221.10 mensuales** (AG 256-2025, DCA 22-12-2025). Agrícola Q124.64/Q3,791.20 (C1) y Q119.21/Q3,625.89 (C2); no agrícola Q131.58/Q4,002.28 y Q125.49/Q3,816.90; maquila C1 Q112.10/Q3,409.73. Sembrar diario y mensual tal como los publica el acuerdo | M-A | PL-0a |
| C7 | Resuelto en D22-3 | M | PL-1, PL-5 |
| `dias_para_septimo` | Se reemplaza por `planilla.septimo.dias_de_la_semana` (D22-5) | M | PL-0a, PL-5 |
| S14, horas extra por día | Art. 122: ordinaria + extraordinaria **≤ 12 horas al día**; prohibidas en labores insalubres o peligrosas. Parámetro `jornada_total_max_horas` = 12 en lugar de `horas_extra_max_por_dia`. Recargo 50 % (art. 121) | A | PL-0a, PL-4 |
| C11, suspensión sin IGSS (art. 67) | Mitad del salario con tope según antigüedad (2 meses → 1 mes; 6 → 2; 9 o más → 4; **por cotejar**). Se siembra como **tabla** (antigüedad mínima → meses cubiertos → porcentaje) | M | PL-0a, PL-5 |
| Suspensión con IGSS | El día en que empieza la incapacidad lo paga el patrono (Acuerdo 410); la novedad `suspension_igss` lo deja pagado | M | PL-5 |
| §18.2, mes del IGSS de una semanal que cruza meses | Mes de `hasta`, editable en borrador; por confirmar con el IGSS | B | PL-10 |
| INTECAP agrícola, exenciones de la LAT, plazo del ISR retenido, art. 99, bancarización | Pendientes; no bloquean PL-0a ni PL-5. La semilla sigue con `aplica_intecap = true` | — | — |

### 22.3 Bonificación incentivo y séptimo día: ¿fijos o configurables?

| Elemento | Fijo | Configurable (empresa, auditado) |
|---|---|---|
| Bonificación: existe y alcanza a todos | Concepto de sistema automático | — |
| Bonificación: monto | Parámetro legal con vigencia | — |
| Bonificación: afectaciones | Fijas en `naturalezas.ts` | — |
| Bonificación: valor diario (÷30) y días que la generan | Fijo (D22-2) | — |
| Bonificación en jornada parcial | — | `planilla.bonificacion.jornada_parcial` = `completa` (omisión) o `proporcional` (P-20) |
| Bonificación sobre Q250 | — | Concepto propio (`bonificacion_voluntaria`, `bonificacion_productividad_documentada`) |
| Séptimo: existe para jornal, destajo, mixto, día u hora | Concepto de sistema automático | — |
| Séptimo: fórmula | Fija (arts. 126 y 129) | — |
| Séptimo: días de la semana según costumbre | — | `planilla.septimo.dias_de_la_semana` (5 o 6) |
| Séptimo con semana incompleta | Proporcional (D22-5) | Solo si P-19 = b |
| Nombre en el recibo | — | Sí (§3.2) |

**Por qué fijos:** son obligaciones de ley para todo trabajador; si se pudieran asignar, una plantilla de puesto mal hecha
dejaría a una cuadrilla sin bonificación ni séptimo.

**Ejemplo de prueba (§7)**, semana de 6 días y jornal de Q110:
- 6 días laborados: séptimo Q110; bonificación 7 × Q8.33 = Q58.33.
- 4 días laborados (2 ausencias injustificadas): séptimo Q440 ÷ 6 = Q73.33; bonificación (4 + 4/6) × Q8.33 = Q38.89.
- Destajista con Q780 en la semana: séptimo Q130.
- Mixto con Q330 de jornal + Q300 de destajo + Q55 de horas extra: séptimo Q685 ÷ 6 = Q114.17.

### 22.4 Riesgos del alta sin DPI (para la ayuda y la ficha de aprobación)

| Riesgo | Base | Mitigación |
|---|---|---|
| Trabajador fantasma | Fraude de nómina (S1) | Sin cuenta bancaria; huella o firma; altas sin documento separadas en la ficha de aprobación; aviso de duplicado |
| Trabajo de menores | Constitución art. 102 l; CT arts. 148 y 150 | Declaración de mayoría de edad obligatoria con quién la verificó |
| Extranjero sin permiso de trabajo | P-13 | Texto fijo en la ficha |
| No se puede reportar al IGSS | AG 9-2023; Acuerdo 1118 | Contingencia (§3.5) |
| Gasto no deducible en el ISR | LAT art. 23 f | Reporte de D22-20 |
| Libro de salarios incompleto | CT arts. 61 a) y 102; AM 124-2019 | Reporte «Datos incompletos» (§21.5) |
| En juicio se presume lo que afirma el trabajador | CT art. 30 | Recibos con días, tareas y firma o huella (art. 27) |

### 22.5 Preguntas para el usuario

| # | Pregunta | Recomendación |
|---|---|---|
| P-18 | Cuadrilla propia: ¿se le puede pagar al encargado un total sin los nombres? | **No**: los jornales se reparten entre personas con nombre y cada una firma o pone huella; el encargado solo lleva el efectivo (art. 94) |
| P-19 | Séptimo del jornalero que no completa la semana | **Proporcional** (una sexta parte por día); semana de 5 o 6 días según la finca |
| P-20 | Bonificación de quien trabaja jornada parcial | **Configurable por empresa, «completa» por omisión** |
| P-21 | ¿La relación del jornalero de temporada se cierra al terminar la cosecha? | **Contrato por temporada** por omisión; relación abierta para los permanentes; aviso a los 30 días sin actividad |
| P-22 | Contratista de cuadrilla sin número patronal | **Solo aviso y contingencia** |

### 22.6 Cambios de datos para `arquitecto-de-datos`

1. Bonificación incentivo y séptimo: los pone el motor; no se admiten en `conceptos_de_puesto` ni `conceptos_de_condicion`
   (se revierte la excepción de §21.3 y §5.11); se quitan `sin_bonificacion_incentivo` y `dias_para_septimo`.
2. Configuración de empresa (auditada): `planilla.septimo.dias_de_la_semana` (5 | 6, omisión 6),
   `planilla.bonificacion.jornada_parcial` (`completa` | `proporcional`), `planilla.relaciones.dias_sin_actividad` (30).
3. Parámetros legales: `jornada_total_max_horas` (12) en lugar de `horas_extra_max_por_dia`; suspensión sin IGSS como tabla.
4. Calendario de asuetos de instalación que solo crece (fecha o regla de Semana Santa, medio día, fuente) y fiesta local por
   localidad.
5. `puestos.clase_de_trabajo` (`manual`, `intelectual`, `domestico`).
6. Alta rápida: `sexo` obligatorio, `declara_mayoria_de_edad` + `mayoria_verificada_por`, `municipio_de_vecindad`; aviso
   `posible_duplicado`.
7. Cuadrillas (si P-18 = no): se quitan `liquidaciones_de_cuadrilla` y `pagos_de_liquidaciones`; la jornada de cuadrilla se
   reparte entre trabajadores con nombre (p. ej. `asistentes_de_jornada`) que pasan como novedades; el pago va por el retiro
   con el encargado como custodio.
8. Cuadrilla de contratista: `numero_patronal_del_contratista`, `contrato_escrito`, `medios_propios`, `documento_de_cobro`
   y el aviso `posible_intermediario`.
9. `datos_patronales.estado_de_inscripcion` (`inscrita`, `en_tramite` con fecha, `no_inscrita`); con `no_inscrita` no hay
   IGSS laboral.
10. Reportes: «Sueldos no deducibles por falta de planilla del IGSS»; la contingencia suma `posible_intermediario` y
    `relacion_sin_actividad`.

### 22.7 Fuentes

- Código de Trabajo, Decreto 1441: arts. 4, 5, 18, 19, 26, 27, 30, 61, 67, 88, 92, 94, 102, 121, 122, 126, 127, 129, 148 y
  150. https://www.amsclae.gob.gt/wp-content/uploads/2026/08/10.-DECRETO-1441-CODIGO-DE-TRABAJO.pdf
- Decreto 78-89 reformado (y Decreto 37-2001), bonificación incentivo.
  https://guatemala.justia.com/nacionales/leyes/decreto-no-78-1989-dec-7-1989/gdoc
- Constitución, arts. 102 y 106.
- Salario mínimo 2026, AG 256-2025. https://www.ey.com/es_ce/technical/tax/tax-alerts/guatemala-salario-minimo-2026
- AG 9-2023 (Acuerdo JD 1529 del IGSS).
  https://consortiumlegal.com/2023/01/20/guatemala-acuerdo-gubernativo-9-2023-reglamento-de-inscripcion-en-el-regimen-de-seguridad-social/
- IGSS, Acuerdos 1118 y 410. https://www.igssgt.org/wp-content/uploads/ley_acceso_info/pdf/inciso6/410.pdf
- Ley de Actualización Tributaria, Decreto 10-2012, art. 23 f. Ley del IVA, art. 52. NIIF para las Pymes, sección 21.

### 22.8 Veredicto

**Correcto con ajustes.** Antes de programar se adoptan D22-1 a D22-5 y D22-19 (PL-5), D22-12 y D22-13 (PL-CU), D22-17
(PL-3) y la semilla de §22.2 (PL-0a). Con P-18 a P-22 respondidas, PL-0a y PL-5 pueden programarse.

### 22.9 Respuestas del usuario (2026-12-08)

- **P-18 = con nombres:** la cuadrilla propia no se liquida en bloque al encargado; los jornales se reparten entre personas
  con nombre (alta rápida), cada una firma o pone huella y el encargado solo lleva el efectivo (D22-12, §22.6 punto 7).
- **P-19 = proporcional, semana de 6 días por omisión** (`planilla.septimo.dias_de_la_semana`, configurable a 5).
- **P-20 = por empresa, «completa» por omisión** (`planilla.bonificacion.jornada_parcial`, auditado).
- **P-21 = contrato por temporada** por omisión; relación abierta solo para permanentes, con aviso `relacion_sin_actividad`
  a los 30 días.
- **P-22 = solo aviso** `posible_intermediario` y contingencia para el contratista sin número patronal.

Con esto Planilla queda lista para que `arquitecto-de-datos` ajuste §5 según §22.6 y se programe PL-0a.

### 22.10 Ajustes del modelo de datos (2026-12-08)

_Agente `arquitecto-de-datos`. Aplica §22.1, §22.2, §22.6 y las respuestas de §22.9 a todo el documento; cada cambio lleva
la marca **[§22]** en su sección. No hay código ni migraciones de Planilla: todo entra en las migraciones de cada paso y no
hay datos que convertir._

**Tablas nuevas**

| Tabla | Nivel | Para qué | Sección |
|---|---|---|---|
| `escala_de_suspension_sin_igss` | Instalación, solo crece (S3) | CT art. 67 por antigüedad; reemplaza `suspension_sin_igss_pct` | §5.3b |
| `asuetos_laborales` | Instalación, solo crece (S3) | Lo que una ley agregue (`agrega`) o quite (`quita`) al calendario del core | §5.3c |
| `fiestas_locales` | Empresa + alcance de localidad | Fiesta de la localidad (art. 127), anual o de un año | §5.3c |
| `asistentes_de_jornada` | Empresa + alcance copiado (S4) | Reparto de la jornada de cuadrilla propia entre personas con nombre (P-18) | §21.6 |

**Tablas quitadas**: `liquidaciones_de_cuadrilla` y `pagos_de_liquidaciones` (D22-12, P-18).

**Columnas que cambian**

| Tabla | Cambio |
|---|---|
| `parametros_legales.clave` | Sale `dias_para_septimo`, `suspension_sin_igss_pct` y `horas_extra_max_por_dia`; entra `jornada_total_max_horas` (12) |
| `salarios_minimos` | Semilla 2026 de §22.2 (§5.2) |
| `datos_patronales` | `inscrita_en_igss` → `estado_de_inscripcion` (`inscrita`, `en_tramite`, `no_inscrita`) + `fecha_de_tramite`; `fecha_de_inscripcion` obligatoria con `inscrita` |
| `conceptos` (semilla) | `bonificacion_incentivo`, `septimo_dia` y `asueto_pagado` con forma `sistema`; no se asignan (D22-1, D22-4) |
| `conceptos_de_puesto`, `conceptos_de_condicion` | Sin conceptos de sistema salvo el ISR en la condición; se revierte la excepción de §21.3 |
| `puestos` | + `clase_de_trabajo` (`manual`, `intelectual`, `domestico`) y `tipo_de_contrato` (propuesta para la relación) |
| `condiciones` | + `clase_de_trabajo` (copiada del puesto) |
| `relaciones_laborales` | + `fecha_de_fin_estimada` (obligatoria con plazo u obra); causa `fin_de_plazo_u_obra`; índice para `relacion_vencida` |
| `trabajadores` | `sexo` vuelve a ser obligatorio; + `mayoria_declarada_por`/`_en` (check con `fecha_de_nacimiento`; privilegio por columna: no se reescribe); + municipio de vecindad (FK a `core.municipios`); índice para `posible_duplicado` |
| `grupos_de_pago` | `fecha_ancla` obligatoria en todo grupo (inicio de la semana del séptimo) |
| `planillas` | + `motivo_sin_documento` (P-15) |
| `intervinientes_de_planilla` | Papel `reparto_de_cuadrilla` |
| `novedades` | Origen `cuadrilla` + `asistente_id` (FK compuesta, único parcial por concepto) |
| `recibos` | + `cotiza_igss` (D22-19, D22-20) y `sin_documento` (P-15) |
| `lineas_de_recibo` | + `semana_desde` (séptimo y asueto) |
| `pagos_de_recibos` | + `constancia` (`firma`, `huella`) |
| `cuadrillas` | + datos del contratista (`numero_patronal_del_contratista`, `contrato_escrito`, `medios_propios`, `empresa_dirige_el_trabajo`, `documento_de_cobro`); `puesto_id` y `grupo_de_pago_id` solo con `propia`; tarifas solo con `contratista` |
| `jornadas_de_cuadrilla` | + `repartida`, `grupo_de_pago_id` copiado, anulación con fecha y motivo; − `planilla_id` |

**Configuración nueva** (empresa; §10.4): `planilla.septimo.dias_de_la_semana` (6, auditada),
`planilla.bonificacion.jornada_parcial` (`completa`, auditada), `planilla.relaciones.dias_sin_actividad` (30) y
`planilla.sin_dpi.dias_por_anio` (30, auditada; ya acordada en §21.11, faltaba en §10.4).

**Privilegios y RLS** (§5.24): las dos tablas nuevas de instalación como `parametros_legales`; `jornadas_de_cuadrilla`
sin `delete`; `trabajadores` con privilegio por columna para la declaración de mayoría de edad; `pagos_de_recibos` suma
`constancia`; disparador hermano de jornadas y asistentes; función `security definer` nueva
`planilla.posibles_duplicados` (booleano por persona, toda la empresa, sin ids).

**Pasos** (§16): PL-0a suma la escala, los asuetos laborales y la semilla de mínimos, y ya no espera la cifra de maquila;
PL-1 suma `estado_de_inscripcion` y fiestas locales; PL-PU, `clase_de_trabajo` y `tipo_de_contrato`; PL-3, los datos
mínimos del alta; PL-4, las fotos del recibo; PL-5, séptimo, bonificación, asuetos y la regla de `no_inscrita`; PL-CU,
el reparto (ya no depende de PL-9). Permisos, auditoría, errores, Excel, cliente y reportes, en §10 a §14.

**Tomado con la recomendación del arquitecto** (el usuario puede objetarlo):
- **Calendario**: no se crea un calendario completo en Planilla. Los asuetos del art. 127 se leen del core
  (`feriadosCalculados`, que ya calcula Semana Santa y los medios días); Planilla solo guarda lo que la ley cambie después
  (`asuetos_laborales`) y la fiesta local. `core.feriados` (asuetos de la SAT) no se usa: se pueden quitar y no obligan al
  patrono privado.
- **Reparto**: medio día o día por persona y jornada; asistentes = personas de la jornada; aprobar se **bloquea** con
  jornadas propias sin repartir (consecuencia directa de P-18).
- **Alta con DPI** en la empresa inscrita: entra afiliada en trámite, no con el motivo fijo sin IGSS (D22-13).
- **Sin cuenta bancaria sin DPI**: regla del dominio (el DPI vive en Terceros y un check no lo ve).

**Preguntas para el usuario**

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| P-23 | ¿El **municipio de vecindad** se pide a **todos** los trabajadores o solo en el alta sin DPI? | a) A todos (columna obligatoria; el formulario lo propone de la dirección del tercero); b) solo sin DPI | **a**: una sola regla, sirve para el aviso de duplicados y el libro de salarios, y quien tiene DPI lo sabe |
| P-24 | Importar trabajadores desde **Excel** sin fecha de nacimiento: ¿se acepta una columna «Declaro que es mayor de edad»? | a) Sí, y la declaración queda a nombre de quien importa; b) no: en Excel se exige la fecha de nacimiento y la declaración solo se hace en pantalla, persona por persona | **b**: declarar 200 personas de un golpe le quita valor de control a la declaración (D22-17); la cosecha usa el alta rápida o el reparto en el celular, donde se marca persona por persona |

**Para el contador** (no bloquean PL-0a; sí la revisión de PL-5):
1. Que la lista laboral del core (`feriados-calculados.ts`: incluye Sábado Santo y los medios días del 24 y 31 de
   diciembre, y excluye el 15 de agosto como fiesta local) coincide con el art. 127 vigente.
2. Si el contrato «por temporada» se registra como `obra_determinada` (la cosecha) o `plazo_fijo` por omisión (art. 25).
3. Bonificación del medio día de asueto (24 y 31 de diciembre): ¿medio día pagado o día completo?
4. Trabajo en día de asueto o de descanso (pago adicional): queda fuera de fase 1 salvo como novedad de monto; confirmar.

### 22.11 Respuestas del usuario a P-23 y P-24 (2026-12-08)

- **P-23 = a todos:** el municipio de vecindad se pide a todos los trabajadores (libro de salarios y aviso de duplicados).
- **P-24 = no:** al importar desde Excel se exige la fecha de nacimiento; la declaración de mayoría de edad se hace en
  pantalla, persona por persona.

### 22.12 Dictamen del contador sobre PL-0a y PL-0b ya programados (2026-12-09)

**PL-0a (semilla de cifras).** Correcto: IGSS 4.83/10.67, IRTRA 1, INTECAP 1, bonificación Q250, recargo 50 % (piso, art. 121),
tope de 12 horas (art. 122), los seis salarios mínimos 2026 (Acuerdo Gubernativo 256-2025; el mensual se usa tal como sale,
no se recalcula del diario) y las circunscripciones (CE1 = los 17 municipios del departamento de Guatemala; se quita «por
cotejar»). Hay que corregir:
- **Escala del art. 67:** el tercer escalón es (9 meses o más → **3** meses de medio salario), no 4. El primer umbral es
  **estricto** («mayor de dos meses»): con exactamente 2 meses no corresponde. La antigüedad es trabajo continuo desde el
  inicio de la relación hasta el día en que empieza la suspensión, en meses de calendario (LOJ art. 45 c: el mes termina la
  víspera del día en que empezó); los contratos sucesivos no cortan la continuidad (CT art. 26). Pruebas en los bordes 2, 6
  y 9 meses exactos.
- **Fuentes:** IRTRA = Decreto 1528 art. 12, reformado por el Decreto 43-92 (no «Decreto 1440»). IGSS = IVS 1.83/3.67
  (Acuerdo 1124) + enfermedad y maternidad 2/4 + accidentes 1/3. INTECAP = Decreto 17-72 (artículo por confirmar).
  Embargo por alimentos 50 % = CT art. 97 primer párrafo (se quita «por revisar»). Embargo general 35 % = CT art. 96 e)
  (65 % inembargable); su base va en `planilla.embargos.base` (C12, P-14).
- **Sembrar `embargo_adicional_con_alimentos_pct` = 10** (CT art. 97 último párrafo; los de alimentos tienen prioridad). El
  abogado (P-14) solo valida cómo se combinan.

**PL-0b (conceptos de Bancos).** Correcto: `pago_de_planilla`, `pago_de_cuotas_igss` (una sola boleta con IRTRA e INTECAP),
`pago_de_retencion_a_tercero` y `anticipo_de_salario` en operación (NIIF pymes 7.4 d); `efectivo_para_planilla` y su
devolución sin flujo; reservas y aprobación como los demás reservados. Un **préstamo** al empleado (a plazos, no salario
adelantado) es de inversión (7.5 e) y no usa `anticipo_de_salario`: decirlo en la ayuda del concepto y en PL-8. Hay que
corregir:
- **Duplicados (P-25, respuesta del usuario):** se **quitan** de la lista sugerida «Planilla» e «IGSS, IRTRA e INTECAP». Las
  empresas que ya los tienen los conservan (con sus movimientos) y pueden inactivarlos.
- **Retenciones (P-26):** `pago_de_isr_retenido` y `pago_de_retencion_a_tercero` van en un grupo propio **«Retenciones de
  planilla pagadas»**, no en «Pago de impuestos» (el ISR retenido es del trabajador; mezclarlo infla los impuestos propios y
  estorba la revelación de 7.17). Nombre aceptable: «Pago de ISR retenido de planilla».
- **Faltantes (P-27):** `faltante_de_efectivo_de_planilla` comparte el grupo «Faltantes de efectivo» con `faltante_de_efectivo`.
- **Leyenda del flujo:** el texto pasa a «Los pagos en efectivo (a proveedores y de planilla) se muestran en la fecha del
  retiro del banco, no en la del pago. Es un reporte de gestión.» y debe salir siempre que haya un movimiento que venga de un
  retiro de efectivo (también cuando se gastó completo sin faltante), no solo cuando aparece la clave `efectivo_para_*` o
  `faltante_*`. El mismo hueco existe en Cuentas por pagar con `pago_a_proveedor`.
- **P-28:** se siembra ya el 10 % del embargo adicional (arriba).

Quedan por confirmar (sin bloquear): el acuerdo del IGSS que fija enfermedad, maternidad y accidentes; el artículo del
Decreto 17-72 y si hay patronos exentos; la numeración de la sección 7 en la 3.ª edición de la NIIF para las pymes. El
acuerdo de salarios mínimos 2027 debe publicarse en diciembre de 2026: Soporte agrega la vigencia 2027-01-01.

### 22.13 Respuestas del representante del usuario (2026-12-09)

_Respuestas a PE-1 a PE-8 del dictamen del abogado laboral (`dictamen-laboral-planilla-2026-12-09.md`), tomadas con el
criterio del dueño. El dueño puede revisarlas y cambiarlas. PE-6 la decide el dueño._

- **PE-1 = `literal` por omisión.** `planilla.embargos.base` = `literal` | `total_con_piso` (instalación; el segundo con el
  aviso `neto_bajo_minimo_por_embargo`). Se quita `excedente`. **Cambia el valor por omisión que fijó P-14** («excedente»),
  que esperaba esta revisión: «excedente» viene de una iniciativa archivada y retener menos de lo ordenado hace responder al
  patrono. Los arts. 96 y 97 se cotejan con el DCA antes de PL-8.
- **PE-2 = combinación fija.** Alimentos primero; comunes entre todos hasta el 10 % de la base (P-28); total ≤ 50 %
  (`embargo_total_max_con_alimentos_pct` = 50). Se quitan `excluyentes` y `planilla.embargos.combinacion`. Alimentos
  atrasados de más de 6 meses = embargo común.
- **PE-3 = base del dictamen.** Devengado salarial − IGSS laboral − ISR; sin bonificación incentivo ni especie; aguinaldo y
  Bono 14 solo si la orden lo dice; indemnización solo por alimentos; manda la orden.
- **PE-4 = en fase 1.** Novedad `horas_en_descanso_o_asueto` (fecha, horas): se paga el día más las horas como
  extraordinarias (1.5); cuentan para `jornada_total_max_horas` y para la base del séptimo de la semana; sin otra
  bonificación. Reemplaza «solo como novedad de monto».
- **PE-5 = el puesto propone el contrato por la naturaleza de la labor**, no por el tipo de pago. Temporada = `plazo_fijo`
  con modalidad `hecho`. `obra_determinada` solo para el caso de ley (precio global) y nunca se propone para una temporada.
  Afina P-21.
- **PE-6:** ver la respuesta del dueño abajo.
- **PE-7 = sí.** `trabajadores.es_madre` (default `false`, solo con sexo femenino) y asueto automático el 10 de mayo sin
  traslado, en el calendario laboral de Planilla (no en el core). Se coteja el decreto antes de sembrar la fuente.
- **PE-8 = un solo pago (el séptimo).** Además, el asueto pagado entre semana cuenta como día y monto en la base del
  séptimo (con prueba).

**Cambios de diseño aprobados:**
1. §3.10, §5.18 y §10.4: se quitan `excedente`, `excluyentes` y `planilla.embargos.combinacion`; `planilla.embargos.base`
   = `literal` | `total_con_piso` (instalación, `literal`); parámetro `embargo_total_max_con_alimentos_pct` = 50.
2. §5.18 (descuento programado): clase `alimentos_presentes` | `comun`, `juzgado`, `expediente`, `fecha_de_notificacion`
   (orden de los comunes), forma monto mensual con tope por mes calendario, monto total (deuda y costas) que detiene el
   embargo al cubrirse, `alcanza_aguinaldo_y_bono14` e `incluye_bonificacion` (default `false`); afectación
   `base_embargable`; avisos `embargo_sin_margen` («informe al juzgado»), `embargo_excede_limite` y
   `neto_bajo_minimo_por_embargo`. El embargo sigue aunque cambie el puesto. Paso PL-8.
3. §3.8 y §5.14: novedad `horas_en_descanso_o_asueto`; §3.9: valoración del art. 128 y entrada en la base del séptimo.
   Paso PL-5 (o PL-5b si ya se cerró).
4. §3.9 y `calculo/asuetos.ts`: medio asueto del 24 y 31 de diciembre (mañana trabajada: jornal y bonificación completos;
   mañana faltada sin justificación: medio asueto y media bonificación); asueto en día de descanso = solo el séptimo;
   asueto entre semana en la base del séptimo; 10 de mayo con `es_madre`. Paso PL-5.
5. Core (`core/calendario/dominio/feriados-calculados.ts`): traslado del 30 de junio (Decreto 19-2018; martes o miércoles
   → lunes anterior; de jueves a domingo → lunes siguiente; el 1 de mayo y el 20 de octubre no se trasladan). Paso pequeño
   del core; revisar qué plazos del core usan ese calendario.
6. §3.5, §5.9, §21.3 y §5.10b: `tipo_de_contrato` conserva los tres tipos del art. 25; `plazo_fijo` suma `modalidad`
   (`fecha` | `hecho`) y `descripcion_del_hecho` (obligatoria con `hecho`); `fecha_de_fin_estimada` obligatoria con
   `plazo_fijo`; fecha de envío a la DGT si hay contrato escrito y constancia del art. 27 si es verbal; `puestos` suma la
   naturaleza de la labor (`permanente` | `temporal`), de la que sale la propuesta de contrato (se quita la propuesta por
   tipo de pago); aviso `posible_contrato_indefinido`. Pasos PL-PU y PL-3, en el paso de correcciones antes de unir Planilla.
7. §5.8: `trabajadores.es_madre`. Paso PL-3 (correcciones).
8. §5.3b: columna `comparacion` (`mayor` | `mayor_o_igual`) o conteo en días, con la corrección 9→3 de §22.12. El afiliado
   sin derecho al subsidio del IGSS también entra en la escala.
9. **Por conciliar con el contador** (no bloquea PL-5 ni PL-6): «los contratos sucesivos en una labor permanente no cortan
   la antigüedad (art. 26); las temporadas de una labor temporal, cerradas y liquidadas, sí la cortan». Mientras tanto, la
   antigüedad del art. 67 cuenta desde el inicio de la relación vigente.

Por cotejar con el DCA (sin bloquear PL-5 ni PL-6): arts. 96, 97, 127 y 128; si el aguinaldo y el Bono 14 son embargables;
número del decreto del 10 de mayo; remisión del art. 67 al art. 82.

**PE-6, respuesta del dueño (2026-12-09): sí, en la primera versión.** Liquidación de fin de relación (pendientes + aguinaldo,
Bono 14 y vacaciones proporcionales) como paso nuevo **PL-FT**, después de PL-6 y antes de PL-QA, en una planilla especial
de tipo `finiquito` que carga las provisiones, para todos los que terminan a la vez (fin de temporada). Lo diseña
`arquitecto-de-datos` y lo valida `contador-guatemala` (promedios y proporcionales) con `abogado-laboral-guatemala`. Cambia el
alcance de P-3 = a solo en esto; la indemnización del contrato indefinido sigue en fase 2.

**Nota del dueño sobre §22.12 y §22.13 (2026-12-09): todo depende de la configuración.** Arrancar se vende a cualquier
empresa, así que cada decisión de arriba es el **valor predeterminado**, no una regla fija:
- Embargos: `planilla.embargos.base` (`literal` | `total_con_piso`) y la combinación con alimentos
  (`planilla.embargos.combinacion`, se conserva con la regla del abogado como predeterminada) se configuran por empresa,
  con tope de instalación; los porcentajes (50, 35, 10 y el tope total de 50) son parámetros de ley que Soporte actualiza.
  La base embargable (qué conceptos entran) se marca por concepto con la afectación `base_embargable`, editable.
- Trabajo en asueto o descanso: el recargo sale de `recargo_hora_extra_pct` (piso de ley; la empresa puede pagar más).
- Tipo de contrato: la naturaleza de la labor es un dato del puesto que cada empresa fija; la propuesta de contrato es
  editable en cada relación.
- Asuetos: el traslado del 30 de junio y el 10 de mayo son de ley (calendario del core y de Planilla); la fiesta local, por
  localidad; la empresa puede sumar días que conceda por su cuenta.
- Liquidación de fin de temporada (PL-FT): la empresa decide si la usa; los conceptos que entran son configurables.
- Art. 67, medio asueto y asueto en día de descanso: reglas de ley; las cifras van en parámetros por vigencia.

## 23. Cambios de datos por §22.12 y §22.13, y diseño de PL-FT (2026-12-09)

_Agente `arquitecto-de-datos`. Aplica el dictamen del contador sobre PL-0a y PL-0b (§22.12), las respuestas del
representante a PE-1 a PE-8 (§22.13), la nota del dueño «todo depende de la configuración» y el dictamen del abogado
laboral (`dictamen-laboral-planilla-2026-12-09.md`). Revisado contra el código de los pasos aprobados sin unir (rama
`worktree-wf_306053fc-594-7`: migraciones `0000` a `0012` de Planilla, `0043` de Bancos). Los cambios llevan la marca
**[§23]**; donde §23 y el texto anterior no coincidan, manda §23 (y dentro de §23, manda **§23.7**: dictámenes del contador y
del abogado sobre §23 y respuestas del representante). No hay nada de Planilla en producción ni en `main`: no hay
datos que convertir, pero **las migraciones ya escritas en las ramas no se editan**: cada corrección es una migración nueva
que se agrega (así los historiales de las bases de prueba y de los demás agentes siguen concordando)._

**Regla de lectura de la nota del dueño.** Cada decisión de §22.12 y §22.13 queda como **valor predeterminado**. Se separa
así: (1) **cifra de ley** → parámetro con vigencia (`parametros_legales` o tabla de instalación que solo crece; la cambia
Soporte); (2) **criterio que una empresa puede elegir** → `definirConfiguracion` en nivel `empresa` (y `instalacion` como
predeterminado de la instalación), **auditada** si cambia lo que se paga o se retiene; (3) **regla de ley sin cifra** (medio
asueto, asueto en el día de descanso, umbral estricto del art. 67) → dominio con su prueba, sin configuración: hacerla
configurable permitiría pagar menos de lo que la ley manda.

### 23.1 Qué cambia y en qué paso

| # | Origen | Cambio | Paso |
|---|---|---|---|
| 1 | §22.12 | Escala del art. 67: tercer escalón 9 → **3** meses; umbral de 2 meses **estricto** | PL-CR |
| 2 | §22.12 | Fuentes corregidas (IRTRA, IGSS por riesgo, embargos, circunscripciones sin «por cotejar») | PL-CR |
| 3 | §22.12, §22.13 | Parámetros de embargo: `embargo_adicional_con_alimentos_pct` = 10, `embargo_total_max_con_alimentos_pct` = 50 (nuevo), `embargo_excedente_max_pct` → `embargo_comun_max_pct` | PL-CR |
| 4 | §22.12 | Bancos: grupos del flujo y lista sugerida; leyenda del flujo (también Cuentas por pagar) | PL-CR (Bancos) |
| 5 | §22.13 PE-5 | Contrato: `modalidad_del_plazo`, `descripcion_del_hecho`, envío a la DGT, constancia del art. 27; puesto con `naturaleza_de_la_labor`; aviso `posible_contrato_indefinido` | PL-CR (PL-PU y PL-3) |
| 6 | §22.13 PE-7 | `trabajadores.es_madre`; `asuetos_laborales.aplica_a` | PL-CR (PL-3 y PL-0a) |
| 7 | §22.10 (faltaba) | `planilla.relaciones.dias_sin_actividad` no está en `configuracion.ts` | PL-CR |
| 8 | §22.13 PE-4 | Novedad `horas_en_descanso_o_asueto`, concepto de sistema y recargo configurable | PL-5 (o PL-5b) |
| 9 | §22.13 punto 4, PE-8 | Medio asueto, asueto en el día de descanso, asueto entre semana en la base del séptimo, 10 de mayo; séptimo de la semana cortada por el fin de la relación | PL-5 (o PL-5b) |
| 10 | Nota del dueño | Asuetos que concede la empresa (`asuetos_de_empresa`) | PL-1b (datos) y PL-5 (motor) |
| 11 | §22.13 PE-1 a PE-3 | Embargos: configuración por empresa con tope de instalación, descuento programado ampliado, afectación `base_embargable` | PL-8 |
| 12 | §22.13 punto 5 | Traslado del 30 de junio en el calendario del core | CORE-30J |
| 13 | PE-6 | Liquidación de fin de relación o de temporada | **PL-FT** (§23.4) |

**PL-CR** es el «paso de correcciones antes de unir Planilla» que pide `DONDE-QUEDAMOS.md`: una rama sobre la última
aprobada de Planilla, con una migración nueva por esquema; se une con el resto. Si PL-5 ya está aprobado cuando se
programe lo de las filas 8 y 9, van en **PL-5b** (mismo contenido, otro commit).

### 23.2 Cifras de ley (PL-CR; migración `--custom` de Planilla como dueño de la base)

**Escala del art. 67** (`planilla.escala_de_suspension_sin_igss`):

| Columna nueva | Tipo | Nulo | Regla |
|---|---|---|---|
| `comparacion` | text | no | `in ('mayor','mayor_o_igual')`, default `'mayor_o_igual'` |

Se agrega la versión 2 del conjunto, misma vigencia `2026-01-01` (la lectura ya toma la escala como conjunto, commit
`7663225d`): `(2, 1, 50, 'mayor')`, `(6, 2, 50, 'mayor_o_igual')`, `(9, 3, 50, 'mayor_o_igual')`, fuente «Código de Trabajo,
art. 67; antigüedad en meses de calendario (LOJ art. 45 c)». El dominio cuenta la antigüedad en **meses de calendario
cumplidos** desde el inicio de la relación vigente hasta el día en que empieza la suspensión (el mes termina la víspera del
día en que empezó) y aplica `comparacion`. Pruebas en los bordes: exactamente 2 meses → nada; 2 meses y 1 día → 1 mes;
exactamente 6 → 2; exactamente 9 → 3. **[§23.7]** La antigüedad se cuenta desde `relaciones_laborales.antiguedad_desde`
(§23.7.4 y §23.7.5), no solo desde la relación vigente.

**`planilla.parametros_legales`**: la migración quita y vuelve a crear el check de `clave` con la lista nueva (hoy no hay
filas que lo rompan). Cambios:

| Clave | Cambio | Valor (2026-01-01) | Fuente |
|---|---|---|---|
| `embargo_excedente_max_pct` | **Se renombra** a `embargo_comun_max_pct` (`update` como dueño; la tabla no está en producción). «Excedente» era la iniciativa archivada: dejar el nombre confundiría al que programe PL-8 | 35 | CT art. 96 e) |
| `embargo_alimentos_max_pct` | Versión 2 con la fuente corregida | 50 | CT art. 97, primer párrafo |
| `embargo_adicional_con_alimentos_pct` | Se siembra (antes quedó sin cifra) | 10 | CT art. 97, último párrafo |
| `embargo_total_max_con_alimentos_pct` | **Nueva** | 50 | CT art. 97 (dictamen laboral §1) |
| `irtra_pct` | Versión 2 con la fuente | 1 | Decreto 1528, art. 12, reformado por el Decreto 43-92 |
| `igss_laboral_pct`, `igss_patronal_pct` | Versión 2 con la fuente desglosada | 4.83 / 10.67 | IVS 1.83/3.67 (Acuerdo 1124) + enfermedad y maternidad 2/4 + accidentes 1/3 (acuerdo por confirmar) |
| `intecap_pct` | Sin cambio (artículo del Decreto 17-72 por confirmar) | 1 | — |
| PL-FT (§23.4.8) | **Nuevas**: `aguinaldo_pct`, `bono_14_pct`, `vacaciones_dias_por_anio`, `vacaciones_meses_promedio_agricola`, `vacaciones_meses_promedio_general`, `vacaciones_dias_minimos_trabajados` | 100, 100, 15, 3, 12, 150 | Decreto 76-78 art. 1; Decreto 42-92 art. 1; CT arts. 130, 131 y 134 |

Las claves de PL-FT se agregan al check **en PL-CR** (una sola vez) aunque solo las lea PL-FT, para no volver a tocar el
check. `circunscripciones`: versión 2 de las 22 filas con la fuente sin «por cotejar». Cada fila nueva va a
`core.bitacora_superacceso` como las de Soporte (la migración la escribe con `accion` `planilla.parametro_agregado`).

**`planilla.asuetos_laborales`** [PE-7]:

| Columna nueva | Tipo | Nulo | Regla |
|---|---|---|---|
| `aplica_a` | text | no | `in ('todos','madres')`, default `'todos'` |

El 10 de mayo **no** se siembra como fila: como los fijos del core, lo calcula el calendario laboral de Planilla
(`asuetos-de-planilla.ts`) con `aplica_a = 'madres'`, sin traslado, con su prueba; la columna existe para que una ley que lo
cambie se cargue como `quita`/`agrega` sin tocar código. El dominio de PL-5 lo paga solo a quien tiene `es_madre`.

### 23.3 Tablas, checks y configuración por paso

#### PL-CR: correcciones de PL-PU y PL-3 [PE-5, PE-7]

**`planilla.puestos`**

| Columna | Cambio | Tipo | Nulo | Regla |
|---|---|---|---|---|
| `naturaleza_de_la_labor` | Nueva | text | no | `in ('permanente','temporal')`, default `'permanente'` en la migración (no hay filas en producción); el formulario la pide siempre |
| `tipo_de_contrato` | **Se quita** | — | — | Era la propuesta por tipo de pago, que PE-5 descarta. La propuesta sale de la naturaleza: `permanente` → `indefinido`; `temporal` → `plazo_fijo` con modalidad `hecho`. Dejar las dos columnas permitiría un puesto «permanente» con propuesta de plazo fijo |

Excel de puestos: la columna «Tipo de contrato» se cambia por «Naturaleza de la labor» (`Permanente` / `Temporal`). La ayuda
cita ejemplos sin suponer rubro: «cosecha de tabaco o corte de milpa: temporal; ordeño, cuido de ganado, papaya que se
cosecha todo el año, secretaria: permanente» (dictamen laboral §5).

**`planilla.relaciones_laborales`**

| Columna | Cambio | Tipo | Nulo | Regla |
|---|---|---|---|---|
| `tipo_de_contrato` | Sin cambio | text | no | Los tres del art. 25; `obra_determinada` solo con precio global por el resultado: la pantalla no la propone nunca para una temporada |
| `modalidad_del_plazo` | Nueva | text | sí | `in ('fecha','hecho')`; obligatoria con `plazo_fijo`, nula con los otros (check) |
| `descripcion_del_hecho` | Nueva | text | sí | 10–300 (p. ej. «fin de la cosecha de tabaco 2026»); obligatoria con `hecho`, nula con `fecha` y sin plazo (check) |
| `fecha_de_fin_estimada` | Sin cambio | date | sí | El check actual ya la exige con `plazo_fijo` y `obra_determinada` (§22); con `hecho` es la estimada, con `fecha` es la pactada |
| `fecha_de_registro_mintrab` | **Se renombra** `fecha_de_envio_a_dgt` | date | sí | Solo con `contrato_escrito` (check nuevo). Aviso `contrato_sin_enviar_a_dgt` a los 15 días calendario de la **celebración** y de cada modificación (CT art. 28; **[§23.7]**: `fecha_de_celebracion`, `condiciones.fecha_de_envio_a_dgt`) |
| `constancia_verbal_entregada_en` | Nueva | date | sí | Solo sin `contrato_escrito` (check); la constancia del art. 27 del contrato verbal. Sin ella, aviso `contrato_verbal_sin_constancia` |

Aviso **`posible_contrato_indefinido`** (no bloquea; entra en la contingencia): relación `plazo_fijo` u `obra_determinada`
cuyo puesto vigente es `permanente`; condición nueva a un puesto `permanente` dentro de una relación a plazo; relación a plazo
con novedades después de su `fecha_de_fin_estimada` (ya existe el índice parcial de vencimiento). Error nuevo:
`descripcion_del_hecho_requerida`.

**`planilla.trabajadores`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `es_madre` | boolean | no | default `false`; check `not es_madre or sexo = 'F'` |

Se agrega a `COLUMNAS_ACTUALIZABLES_DE_TRABAJADORES` (`restricciones-de-planilla.ts`). Cambiarla es `corregir` en la
auditoría permanente de `planilla.trabajadores` (cambia lo que se paga). Excel de trabajadores: columna «Madre (sí/no)».

**Configuración** que faltaba en `configuracion.ts` (§22.10): `planilla.relaciones.dias_sin_actividad` (empresa e
instalación, `30`, entero 7–365, no auditada).

**Bancos (PL-0b)**: migración nueva de Bancos (no se edita la `0043`): `pago_de_isr_retenido` y
`pago_de_retencion_a_tercero` al grupo «Retenciones de planilla pagadas»; `faltante_de_efectivo_de_planilla` al grupo
«Faltante de efectivo» (el de `faltante_de_efectivo`). En `conceptos-iniciales.ts` se quitan de la lista **sugerida** «Planilla» e «IGSS, IRTRA e INTECAP»
(P-25); las empresas que ya los tienen los conservan (no se borra nada). La leyenda del flujo se
decide por el **origen** del movimiento (vino de un retiro de efectivo), no por la clave del concepto; el mismo arreglo para
`pago_a_proveedor` en Cuentas por pagar va en su propio commit dentro de PL-CR.

**Hecho en la rama de PL-CR (2026-12-09):**
- La lista sugerida de `conceptos-iniciales.ts` ya no trae «Planilla» ni «IGSS, IRTRA e INTECAP» (las empresas que los tienen
  los conservan).
- Se unió la rama de PL-0b (ocho conceptos de sistema de Bancos para Planilla, aprobada por Opus). Su migración se renumeró:
  `0047_conceptos_de_planilla` (la `0043` de esa rama chocaba con `0043_plantillas_de_cheque_en_capas`; al unir `main` se corrieron las tres de Bancos de este paso, a `0047`, `0048` y `0049`, detrás de `0046_multimoneda`).
- `0049_grupos_de_planilla_del_flujo`: `pago_de_isr_retenido` y `pago_de_retencion_a_tercero` pasan al grupo «Retenciones de
  planilla pagadas» y `faltante_de_efectivo_de_planilla` a «Faltante de efectivo» (el de `faltante_de_efectivo`); solo si siguen con el grupo que sembró la
  `0047` (si la empresa lo cambió, se respeta). `conceptos-iniciales.ts` siembra ya esos grupos.
- La leyenda del flujo («Los pagos en efectivo (a proveedores y de planilla) se muestran en la fecha del retiro del banco…»)
  sale cuando algún movimiento del período **es el retiro de efectivo de su módulo de origen**, no solo cuando aparece la
  clave `efectivo_para_*` o `faltante_*`. Para eso `bancos.movimientos` tiene `es_retiro_de_efectivo` (migración
  `0048_retiro_de_efectivo_en_movimientos`, con relleno de los retiros que aún dejan huella de efectivo en su concepto o reparto;
  uno gastado por completo antes de la migración no se puede reconocer). El origen lo declara el módulo
  (`origen.esRetiroDeEfectivo`); `totalesPorConcepto` lo lleva en `deRetiroDeEfectivo`.
- Cuentas por pagar (commit propio): los retiros de efectivo de `pago_a_proveedor` declaran `esRetiroDeEfectivo: true`, con
  lo que su leyenda sale aunque el retiro se haya gastado completo. Planilla hará lo mismo con sus retiros (PL-9).
- Alta rápida (§23.3, decisión del coordinador): un puesto de naturaleza temporal sin `tipoDeContrato` explícito da plazo fijo
  con la modalidad de `planilla.contratos.modalidad_temporal_predeterminada` (empresa e instalación, `hecho` por omisión,
  `fecha` la alternativa). Con `hecho` el esquema HTTP admite `descripcionDelHecho` (una para todo el lote) y, si falta, el
  error `descripcion_del_hecho_requerida` trae `detalles.campo = 'descripcionDelHecho'`.
- PL-6: `CrearComplementaria` toma el candado de la original antes de revisar si hay otra pendiente; calcular o aprobar una
  complementaria exige que la original siga aprobada o pagada (`original_de_la_complementaria_no_vigente`); anular una
  ordinaria con complementaria en borrador o calculada se rechaza (`ordinaria_con_complementaria_pendiente`); en
  `calcularAsuetos`, `yaHabiaPago` sale de lo pagado originalmente en la semana; y la edición de un trabajador sin `esMadre`
  no borra la marca.

#### PL-5 (o PL-5b): trabajo en descanso o asueto, medio asueto y 10 de mayo [PE-4, PE-7, PE-8]

**`planilla.novedades`**: el check de `clase` suma `'horas_en_descanso_o_asueto'` (fecha y `cantidad` en horas; concepto
obligatorio). Concepto de sistema nuevo en la semilla perezosa: `trabajo_en_descanso_o_asueto` (código `TRAB_DESCANSO`,
naturaleza `salario_extraordinario`, forma `sistema`). Tope: horas ≤ `jornada_total_max_horas`. Error
`fecha_no_es_descanso_ni_asueto` si la fecha no es el día de descanso de la semana de trabajo (fecha ancla) ni asueto para
ese trabajador.

Motor (sin tablas nuevas):
- Trabajo en descanso o asueto (art. 128): el día ya está pagado (séptimo o asueto); las horas se pagan como
  extraordinarias con `salario_hora × (1 + recargo)`; entran en la base del séptimo de su semana; no generan otra
  bonificación.
- Recargo: nueva configuración `planilla.recargos.hora_extra_pct` (empresa e instalación, predeterminado **nulo** = el
  parámetro de ley, número 0–300, **auditada**). El motor usa `max(parámetro, configuración)`: la empresa puede pagar más,
  nunca menos; vale para toda hora extra.
- Medio asueto (24 y 31 de diciembre): con novedad de días ≥ 0.5 esa fecha, jornal y bonificación de día completo; sin ella
  (o con ausencia injustificada), medio asueto y media bonificación. Sueldo `mes`/`quincena`: ya incluido (art. 129).
- Asueto que cae en el día de descanso: solo el séptimo, sin línea de asueto. Asueto entre semana: cuenta como día y monto
  en la base del séptimo (prueba obligatoria: semana con 5 laborados y 1 asueto, séptimo igual al de 6 laborados).
- 10 de mayo: asueto para `es_madre`, sin traslado.
- **[§23] Nuevo, para PL-FT**: si la relación termina dentro de una semana de trabajo, el séptimo proporcional de esa
  semana cortada va en la planilla que contiene la **fecha de fin**, no en la que contiene el último día de la semana
  (D22-7 suponía relaciones abiertas).

#### PL-1b: asuetos que concede la empresa [nota del dueño]

Tabla nueva **`planilla.asuetos_de_empresa`** (no se reutiliza `fiestas_locales`: su único parcial «una fiesta anual por
localidad» y la localidad obligatoria no sirven aquí):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `nombre` | text | no | 1–80 (p. ej. «Día del trabajador de la finca») |
| `localidad_id` | uuid | sí | FK compuesta `(localidad_id, empresa_id)` → `empresas.localidades`; índice; nula = todas |
| `repeticion` | text | no | `in ('anual','unica')` |
| `mes`, `dia` | smallint | sí | Con `anual` (check) |
| `fecha` | date | sí | Con `unica` (check) |
| `medio_dia` | boolean | no | default `false` |
| `activo` | boolean | no | default `true` |

`politicaPorEmpresa()` + `politicaPorAlcanceOpcional(ALCANCE_DE_LOCALIDADES, 'localidad_id')`; sin restricción de
privilegios (`null` en el mapa). El motor lo paga como `asueto_pagado` (mismo concepto y regla que la fiesta local). Permisos
`planilla.asuetos-de-empresa.ver`, `.crear`, `.editar` (incluye inactivar), `.eliminar`, `.importar`, `.exportar`;
auditoría permanente (`planilla.asuetos-de-empresa`, en la migración `--custom`); Excel en Administración (importa y
exporta); pantalla junto a Fiestas locales. Error `asueto_de_empresa_ya_existe` (único parcial `(empresa_id,
coalesce(localidad_id, '00000000-0000-0000-0000-000000000000'), mes, dia) where repeticion = 'anual' and activo` y el
equivalente por `fecha`).

**Servidor hecho (2026-12-14).** Migraciones `0021_asuetos_de_empresa` y `0022_auditoria_permanente_de_asuetos_de_empresa`
(`--custom`); rutas `/api/planilla/asuetos-de-empresa` (CRUD, `exportar`, `plantilla`, `importar`) con los seis permisos.
Decisiones:
- **Únicos solo entre activos.** Tanto el anual `(empresa, localidad o 0, mes, día)` como el de fecha `(empresa, localidad o 0, fecha)` llevan
  `where activo`; así un asueto inactivo no estorba al que lo reemplaza. Se llaman `asuetos_de_empresa_anual_unico` y
  `asuetos_de_empresa_fecha_unica` y se registraron en `unicos-de-catalogos.ts` (la respuesta es `409` con código `conflicto`,
  como el resto de los catálogos; no se creó un código `asueto_de_empresa_ya_existe` aparte).
- **Dominio** `AsuetoDeEmpresa` con `localidadId` nulable; el error de datos es `asueto_de_empresa_invalido`. Con localidad
  se exige que exista, se vea y esté activa; sin ella no se revisa nada.
- **Alcance:** `politicaPorAlcanceOpcional`: quien tiene acceso limitado a localidades ve y registra los de «todas» y los de sus
  localidades. En Excel la columna Localidad no es obligatoria (vacía = todas).
- **Aviso de condición adquirida (abogado R9).** Al inactivar un asueto **anual** el `PUT` responde el asueto con
  `avisos: string[]`; trae el aviso del art. 20 si el registro tiene más de un año (`creado_en`). Pendiente de PL-5: cuando
  el motor registre en qué planillas se pagó, el aviso debe medirse por uso real y no por antigüedad del registro
  (`ConsultasAsuetosDeEmpresa.tieneMasDeUnAnio` es el único punto que cambiaría).
- **Cliente hecho (2026-12-14):** sección «Asuetos de la empresa» en Datos patronales, bajo Fiestas locales (visible con
  `planilla.asuetos-de-empresa.ver`), con tarjetas, ventana de alta y edición, Excel (importar y exportar) y eliminación con
  confirmación. El selector de localidad empieza en «Todas las localidades» (`null`); los `avisos` del `PUT` (condición
  adquirida) se muestran como avisos informativos tras guardar, y la ventana advierte antes en el interruptor «Activo».
- **Pendiente para PL-5:** el motor debe leer los asuetos de la empresa (activos, de la localidad del puesto o de todas; el anual
  y el de fecha concreta reemplazan a la anual en ese año) y pagarlos como `asueto_pagado`; la eliminación debe impedirse si una
  planilla ya los usó (hoy se elimina y queda en la auditoría permanente).

#### PL-8: embargos [PE-1 a PE-3, nota del dueño]

**Configuración** (reemplaza las dos filas de embargos de §10.4):

| Clave | Nivel | Predeterminado | Qué hace |
|---|---|---|---|
| `planilla.embargos.base` | empresa, instalación | `literal` | `literal` (art. 96 e: hasta el 35 % del total aunque quede menos del mínimo) o `total_con_piso` (35 % sin bajar del mínimo; aviso `neto_bajo_minimo_por_embargo`). **Auditada**. Se quita `excedente` |
| `planilla.embargos.combinacion` | empresa, instalación | `adicional` | `adicional` = regla del abogado: alimentos primero, comunes entre todos hasta `embargo_adicional_con_alimentos_pct` de la base, total ≤ `embargo_total_max_con_alimentos_pct`. Se conserva `excluyentes` como opción (ver P-29). **Auditada** |
| `planilla.embargos.bases_permitidas` | instalación | `['literal','total_con_piso']` | El **tope de instalación**: qué valores de `base` puede elegir una empresa |
| `planilla.embargos.combinaciones_permitidas` | instalación | **`['adicional']`** [§23.7, P-29] | Ídem para `combinacion` |

Si el valor de la empresa no está en la lista permitida, el lector de Planilla usa el de la instalación y la ficha de la
planilla avisa `configuracion_de_embargos_no_permitida` (el core no valida una clave contra otra; si `PL-0e` dejó un gancho
de validación al guardar, se usa también ahí).

**`planilla.conceptos`** y **`planilla.lineas_de_recibo`**: afectación nueva `afecta_base_embargable boolean not null`
(columna y foto). En `naturalezas.ts`: `true` para `salario_ordinario`, `salario_extraordinario`, `comision`,
`vacaciones_gozadas`, `vacaciones_compensadas` (P-30 = a, §23.7) y `bonificacion_voluntaria`; `false` para
bonificación incentivo, especie, ventaja económica, reembolso, aguinaldo, bono 14 e indemnización (estas tres solo entran
por la orden, abajo). La migración la llena por naturaleza en los conceptos existentes. Es **editable** con el mismo
`AjustarAfectaciones` (permiso `.ajustar-afectaciones`, motivo, auditoría permanente) en conceptos que no son de sistema.

**`planilla.descuentos_programados`** (§5.18, columnas nuevas o que cambian):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `clase` | text | no | `in ('embargo_alimentos','embargo_comun','anticipo','prestamo_de_tercero','cuota_sindical','otro_voluntario')` |
| `juzgado`, `expediente` | text | sí | 1–120 / 1–60; obligatorios con las dos clases de embargo (check) |
| `fecha_de_notificacion` | date | sí | Obligatoria con embargo (check); ordena los comunes; índice `(trabajador_id, clase, fecha_de_notificacion)` |
| `forma` | text | no | `in ('cuota','porcentaje','monto_mensual')`; `monto_mensual` con tope por mes calendario sumando planillas (como C10) |
| `monto_total` | numeric(14,2) | sí | Deuda y costas: al cubrirse, el embargo se detiene (`estado = 'terminado'` lo pone el caso de uso al aprobar) |
| `alcanza_aguinaldo_y_bono14` | boolean | no | default `false` (PE-3: solo si la orden lo dice) |
| `incluye_bonificacion` | boolean | no | default `false` |
| `alimentos_atrasados_desde` | date | sí | Solo con alimentos; si la deuda es de más de 6 meses, el dominio la trata como común (dictamen §1) |

Avisos nuevos (sin cifras): `embargo_sin_margen` («informe al juzgado»), `embargo_excede_limite`,
`neto_bajo_minimo_por_embargo`. Base embargable = Σ líneas con `afecta_base_embargable` (+ bonificación si la orden la
incluye; + aguinaldo y bono 14 si la orden los alcanza; + indemnización solo con alimentos) − IGSS laboral − ISR. Disparador
hermano de §5.24: suma `juzgado`, `expediente`, `fecha_de_notificacion`, `forma`, `monto_total` y las dos marcas a lo que no se
cambia con líneas aprobadas. Excel de descuentos: columnas nuevas, mismas reglas que el formulario.

#### CORE-30J: traslado del 30 de junio

`core/calendario/dominio/feriados-calculados.ts`: el 30 de junio pasa al lunes anterior si cae martes o miércoles y al lunes
siguiente si cae de jueves a domingo (Decreto 19-2018); 1 de mayo y 20 de octubre no se trasladan. Sin tablas. Antes de
cambiarlo se listan los usos del calendario (Libro de ventas y los plazos de la SAT): si algún plazo debe seguir contando el
30 de junio sin traslado, el calculador recibe una opción y cada uso la elige. Prueba: 2026 → lunes 29 de junio; un año con
el 30 en lunes, sin traslado.

### 23.4 PL-FT: liquidación de fin de relación o de temporada

#### 23.4.1 Qué es y qué no

Una **planilla de tipo `finiquito`** de un grupo de pago que liquida a **todos los que terminan a la vez** (fin de temporada)
o a uno solo (renuncia, despido). Paga lo proporcional de **aguinaldo, Bono 14 y vacaciones** (más vacaciones pendientes de
años anteriores), carga sus provisiones y deja una **constancia** por trabajador. No calcula la **indemnización** (fase 2;
P-3 sigue igual salvo en esto) ni el ISR del finiquito (fase 1 no proyecta el ISR).

**Salarios, séptimos y asuetos pendientes** (opciones):

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| a | Van en la **ordinaria** del período que contiene la fecha de fin (el motor ya corta la relación a mitad del período y, con §23.3, cierra el séptimo de la semana cortada). El finiquito **exige** que esa ordinaria esté aprobada y lo dice en la constancia («salarios hasta el dd/mm pagados en la planilla N») | Un solo motor de salarios; no hay dos puertas que paguen el mismo día; el séptimo, la bonificación y el IGSS del último tramo salen como siempre | Si la ordinaria del grupo aún no se cierra, el finiquito espera |
| b | El finiquito calcula también los días no pagados | Un solo documento con todo | Duplica la regla de «qué ya se pagó», el IGSS del tramo y la bonificación del mes; riesgo de doble pago |

**Recomendación: a**, con el bloqueo explícito de abajo. El dueño pidió «pendientes + proporcionales»: con **a** la
constancia los muestra igual (con referencia a su planilla), que es lo que firma el trabajador.

#### 23.4.2 Quién entra

`CrearPlanillaDeFiniquito` recibe grupo de pago, rango de fechas de fin (`desde`–`hasta`, ≤ 31 días como toda planilla),
fecha de pago y, opcional, la lista de relaciones. Propone las relaciones que cumplen **todo**:
1. `fecha_de_fin` dentro del rango y `causa_de_fin` puesta (relación terminada);
2. su última condición es de ese grupo de pago (alcance de localidad y de grupo del usuario sobre todas, `planilla_fuera_de_alcance`);
3. sin recibo de finiquito vigente (único parcial, abajo);
4. la empresa tiene `planilla.finiquito.habilitado = true`.

Al **calcular**, por relación, bloquea con `finiquito_con_salarios_pendientes` (sin cifras) si: hay novedades vigentes del
trabajador con fecha ≤ fin no tomadas por una planilla aprobada; hay recibos suyos en una planilla en `borrador` o
`calculada`; o la ordinaria del grupo cuyo período contiene la fecha de fin no está aprobada. La ficha lo lista para quitar
al trabajador o esperar.

Para el fin de temporada, **`TerminarRelacionesEnLote`** (nuevo): grupo o puesto, fecha de fin, causa (por omisión
`fin_de_plazo_u_obra`; **[§23.7]** error `causa_no_corresponde_al_contrato` con indefinidos y confirmación obligatoria de
inamovilidad), hasta 500 relaciones, idempotente; cada una pasa por `TerminarRelacion` con su auditoría (`cerrar`).
Error `novedades_despues_del_fin` si alguna tiene novedades posteriores. Los avisos `relacion_vencida` y
`relacion_sin_actividad` llevan el botón a este lote.

Avisos del recibo de finiquito (sin cifras): `indemnizacion_fuera_del_sistema` (causa `despido_injustificado` con
`indefinido`: se paga fuera hasta la fase 2), `sin_historial_completo` (la relación empezó antes del primer recibo en el
sistema y no hay saldos iniciales: revise y ajuste la línea), `relacion_anterior_sin_finiquito` (otra relación del mismo
trabajador terminada sin finiquito), `isr_de_finiquito_por_revisar` (hay vacaciones compensadas y el trabajador tiene
concepto ISR). **[§23.7]** Avisos nuevos y
`indemnizacion_fuera_del_sistema` ampliado: §23.7.6.

#### 23.4.3 Cálculo (dominio puro: `dominio/calculo/finiquito/`)

Para cada relación, cada prestación incluida en `planilla.finiquito.prestaciones` (**[§23.7]**: períodos anteriores
pendientes, `max(vigente, promedio)`, 360 con días calendario, sin redondeo intermedio, art. 134 por empresa y lo pagado por
cadena de antigüedad: §23.7.3; la cita de las vacaciones proporcionales es el CT art. 133, párrafo 2):

| Prestación | Período de cómputo | Días | Monto |
|---|---|---|---|
| Aguinaldo (Decreto 76-78) | Del 1 de diciembre anterior (o del inicio de la relación, si es posterior) a la fecha de fin | Días calendario de la relación en el período | Según `planilla.finiquito.base_de_aguinaldo_y_bono14` (abajo) × `aguinaldo_pct` − lo ya pagado del mismo período |
| Bono 14 (Decreto 42-92) | Del 1 de julio anterior (o del inicio) a la fecha de fin | Ídem | Ídem con `bono_14_pct` |
| Vacaciones (CT arts. 130, 133 y 134) | Del último aniversario del inicio de la relación (o del inicio) a la fecha de fin | Ídem | `vacaciones_dias_por_anio` × días ÷ divisor = días de derecho; − días gozados en ese año de servicio; + días pendientes de años anteriores (saldos iniciales); × salario diario de vacaciones |

**Bases y promedios** (todo de los recibos de **esa relación** en planillas aprobadas o pagadas, no anuladas; un recibo que
cruza el borde de la ventana entra **prorrateado por días calendario**):
- Aguinaldo y Bono 14, base = Σ `recibos.base_ordinaria` del período (salario ordinario: sueldo, jornal, destajo, séptimo,
  asuetos, comisiones habituales, vacaciones gozadas; **sin** bonificación incentivo ni horas extra, D22-3).
  - `salario_vigente_para_sueldo_fijo` (predeterminado): con tipo de pago `sueldo` y unidad `mes` o `quincena`, salario
    mensual de la última condición × días ÷ divisor; con los demás (jornal, destajo, mixto, sueldo por semana, día u hora),
    **promedio**: Σ base ÷ 12 (equivale al promedio diario del período × días ÷ 12 meses de divisor/12 días; coincide con
    la provisión de 1/12 y no deja diferencia en Contabilidad).
  - `promedio_para_todos`: el promedio también para el sueldo fijo.
- Vacaciones, salario diario = promedio de lo ordinario **y extraordinario** (Σ `recibos.base_vacaciones`) de los últimos
  `vacaciones_meses_promedio_agricola` meses (3) si la última condición tiene actividad `agricola` (la empresa agrícola o
  ganadera del art. 134), o `vacaciones_meses_promedio_general` (12) en los demás casos; la ventana no empieza antes del
  inicio de la relación; (Σ ÷ meses de la ventana) ÷ 30, con los meses contados hacia atrás desde la fecha de fin por meses
  aniversario: exactamente 3 o 12 si la antigüedad no recorta la ventana y, si la recorta, cada mes aniversario completo cuenta 1
  y el mes de ingreso sus días ÷ 30 (§26.6, §26.7). Con `salario_vigente_para_sueldo_fijo` y sueldo `mes`/`quincena`:
  salario mensual ÷ 30 (siempre, no `planilla.calculo.dias_por_mes`) + el promedio diario de lo extraordinario de la ventana.
- Divisor anual: `planilla.finiquito.divisor_anual` (365 por omisión; 360 hace coincidir el pago con la provisión de 15/360).
- **Ya pagado**: Σ líneas de naturaleza `aguinaldo` o `bono_14` de la relación con el mismo `periodo_de_prestacion`
  (columna nueva, abajo); días gozados: Σ `cantidad` de las líneas `vacaciones_gozadas` del año de servicio (sin cantidad:
  aviso `vacaciones_gozadas_sin_dias` y se cuentan cero). El monto nunca baja de cero.
- Saldos iniciales (PL-13): si la relación empezó antes del primer recibo en el sistema, se suman los acumulados de la carga
  inicial para la parte anterior al corte.
- Redondeo: cada línea a centavos, `round half up`, en enteros (como §3.9).

Pasos del motor para un recibo de finiquito: líneas de prestaciones (arriba) + novedades de `monto` que el usuario agregue
(conceptos propios de ingreso o descuento de forma `monto_fijo`, p. ej. «bono de fin de temporada»); bases; IGSS laboral y
aportes solo sobre lo que afecte la seguridad social (aguinaldo, Bono 14 y vacaciones compensadas no cotizan); **sin**
bonificación incentivo, **sin** provisiones (paso 8 no corre: la relación terminó y estas líneas cancelan provisiones);
descuentos programados con prelación **solo si PL-8 está programado** (las reglas de embargos sobre prestaciones de §23.3; el
saldo de un anticipo se descuenta hasta el neto, P-32); neto ≥ 0.

Líneas: `aguinaldo`, `bono_14` y `vacaciones_compensadas` (conceptos de sistema ya sembrados, naturalezas con
`cancela_provision`), con `cantidad` = días, `valor` = promedio o salario usado, `base` = Σ de la ventana. El detalle va en
`computos_de_finiquito`.

#### 23.4.4 Datos

**`planilla.computos_de_finiquito`** (nueva; una fila por recibo y prestación; se rehace al recalcular como las líneas)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id`, `empresa_id`, marcas, autoría | | | Comunes |
| `recibo_id`, `localidad_id`, `grupo_de_pago_id` | uuid | no | FK compuesta `(recibo_id, localidad_id, grupo_de_pago_id, empresa_id)` → `recibos_alcance_unico`, `on delete cascade` (solo en borrador, disparador); alcance restrictivo (S4) |
| `prestacion` | text | no | `in ('aguinaldo','bono_14','vacaciones')`; único `(recibo_id, prestacion)` (**[§23.7]**: pasa a `nulls not distinct (recibo_id, prestacion, periodo_de_prestacion)`, §23.7.5) |
| `computo_desde`, `computo_hasta` | date | no | `hasta >= desde` |
| `dias_computados` | numeric(6,2) | no | `>= 0` |
| `ventana_desde`, `ventana_hasta` | date | no | Ventana del promedio |
| `metodo` | text | no | `in ('salario_vigente','promedio','doceava')` |
| `base_de_la_ventana` | numeric(14,2) | no | `>= 0` |
| `salario_usado` | numeric(14,2) | no | Mensual (aguinaldo, Bono 14) o diario (vacaciones) |
| `divisor_anual` | smallint | no | `in (360, 365)` |
| `dias_de_derecho`, `dias_gozados`, `dias_pendientes_iniciales` | numeric(6,2) | sí | Solo con `vacaciones` (check) |
| `calculado`, `ya_pagado`, `monto` | numeric(14,2) | no | `monto = greatest(calculado − ya_pagado, 0)`; todos `>= 0` |
| `provisionado` | numeric(14,2) | no | Saldo de provisión de la relación a la fecha: saldo inicial + Σ de las líneas de provisión − lo cargado a la provisión − lo liberado (informativo: la diferencia con `monto` la resuelve Contabilidad, C2). Corrección de §29: el saldo inicial cuenta |
| `parametros` | jsonb | no | Ids y valores de los parámetros usados (foto, como `lineas_de_recibo.parametro_id`) |

Índice `(recibo_id, localidad_id, grupo_de_pago_id)`. `politicaPorEmpresa()` + `politicaPorAlcance` de localidades y de
grupos. Privilegios: `{ sin: ['update'] }` (se reescribe con `delete` + `insert` en borrador). El disparador
`proteger_planilla_cerrada` suma esta tabla.

**Columnas nuevas en tablas existentes**

| Tabla | Columna o índice | Regla |
|---|---|---|
| `recibos` | Único parcial `recibos_finiquito_por_relacion (relacion_id) where tipo_de_planilla = 'finiquito' and vigente` | Un finiquito vigente por relación; error `relacion_ya_finiquitada` |
| `recibos` | Índice `(relacion_id, periodo_hasta)` | Ventanas de promedio por relación |
| `recibos` | Check: con `finiquito`, `periodo_desde = periodo_hasta` = fecha de fin (dominio pone el valor) | — |
| `lineas_de_recibo` | `periodo_de_prestacion date null` | Primer día del período (1 de diciembre o 1 de julio); check `(naturaleza in ('aguinaldo','bono_14')) = (periodo_de_prestacion is not null)` y día 1 de julio o diciembre |
| `novedades` | `periodo_de_prestacion date null` | Lo pide el dominio en una novedad de `monto` con concepto de naturaleza `aguinaldo` o `bono_14` (el pago manual de P-3 = a); la pantalla lo propone por la fecha. Mismo check de día y mes |
| `relaciones_laborales` | Disparador hermano | Rechaza cambiar `fecha_de_inicio`, `fecha_de_fin` o `causa_de_fin` (y por tanto `AnularTerminacion`) si la relación tiene recibo de finiquito vigente en planilla no anulada; error `relacion_con_finiquito` |
| `planillas` | Sin cambios de tabla | `TIPOS_DE_PLANILLA_ACTIVOS` suma `finiquito`; el dominio exige `complementa_a` nulo (ya lo exige el check) y `mes_de_seguridad_social` = mes de `hasta` |

Migración `00xx_finiquitos` (tablas) y `00xx_proteccion_de_finiquitos` (`--custom`: único parcial, disparadores, auditoría
permanente sin cambios porque `planilla.planillas` ya es permanente). Sin datos que convertir.

#### 23.4.5 Contabilidad, Bancos y eventos

- `planilla.planilla_aprobada` con `tipo = 'finiquito'`: las líneas con `cancela_provision` ya llevan `trabajadorId` (§9.2);
  PL-CT carga `provision_aguinaldo`, `provision_bono_14` y `provision_vacaciones` hasta el saldo del auxiliar del trabajador
  y el exceso al gasto o costo de su destino (C2). Se suma al evento `relacionesLiquidadas: [{ trabajadorId, relacionId,
  causaDeFin, tipoDeContrato }]` para que PL-CT pueda **liberar** lo que sobre (P-33).
- Pago: por PL-9 como cualquier recibo (transferencia, cheque, retiro; firma o huella). El aviso de bancarización por recibo
  (C8) aplica.
- La declaración del IGSS (PL-10) toma sus recibos como siempre: solo cuenta los que tengan base de seguridad social.

- **Revisión de PL-CT (2026-12-16):** en el finiquito el cargo de aguinaldo y Bono 14 contra `provision_*` usa el saldo completo de la cadena más el devengo de la misma planilla; al gasto va solo lo pagado por encima y a la liberación solo el sobrante real. En las planillas ordinarias el cargo sigue tocando solo el período cerrado (ver §34, «Revisión de PL-CT»).

#### 23.4.6 Configuración (`definirConfiguracion`, empresa e instalación)

**[§23.7]** Las filas de `base_de_aguinaldo_y_bono14`, y `divisor_anual` cambian, y hay claves
nuevas: ver §23.7.6.

| Clave | Predeterminado | Qué hace |
|---|---|---|
| `planilla.finiquito.habilitado` | `true` | La empresa usa o no la liquidación en Arrancar. Con `false` no se crean planillas de finiquito (`finiquito_deshabilitado`) y la contingencia lista las relaciones terminadas sin finiquito con el texto «la liquidación se hace fuera de Arrancar; guarde la constancia firmada». **Auditada** |
| `planilla.finiquito.prestaciones` | `['aguinaldo','bono_14','vacaciones']` | Las prestaciones que calcula (subconjunto; puede quedar vacía y pagar solo conceptos propios). Lo excluido sale en la constancia como «no incluido». **Auditada** |
| `planilla.finiquito.base_de_aguinaldo_y_bono14` | `salario_vigente_para_sueldo_fijo` | O `promedio_para_todos`. **Auditada** |
| `planilla.finiquito.divisor_anual` | `365` | `365` o `360`. **Auditada** |

Conceptos propios en el finiquito: los de ingreso o descuento con forma `monto_fijo`, por novedad de monto (no hace falta
una lista configurable aparte: el catálogo de conceptos ya es de la empresa).

#### 23.4.7 Permisos, auditoría, errores, Excel y reportes

- **Permisos**: los de planillas (`planilla.planillas.crear`, `.calcular`, `.aprobar`, `.ajustar-linea`, `.anular`) y
  `planilla.montos.ver` para ver cifras; `TerminarRelacionesEnLote` exige `planilla.trabajadores.editar`. La constancia en PDF
  exige `planilla.planillas.ver` y `montos.ver`. No hace falta un permiso nuevo: es una planilla más, con su segregación
  (quien interviene no aprueba).
- **Auditoría** (recurso permanente `planilla.planillas` y `planilla.trabajadores`): crear (`crear`), aprobar (`autorizar`,
  con totales), anular o descartar (`anular`/`eliminar`, DTO), ajustar línea (`corregir` con motivo), cada terminación del
  lote (`cerrar`, relación antes), cambios de la configuración `auditada` (los registra el core).
- **Errores**: `finiquito_deshabilitado`, `finiquito_con_salarios_pendientes`, `relacion_ya_finiquitada`,
  `relacion_con_finiquito`, `relacion_no_terminada`, `novedades_despues_del_fin`, `novedad_no_admitida_en_finiquito` (solo
  `monto`).
- **Excel**: el finiquito es Operación: no importa ni exporta. Reportes (imprimir y exportar):
  - «Constancia de liquidación» (PDF por trabajador con `pdfkit`, como los recibos: períodos, días, salario o promedio,
    divisor, ya pagado, monto, salarios pendientes con su planilla, «no incluido», firma o huella; no se guarda).
  - «Finiquitos del período» (en PL-12): por grupo, trabajador, causa y prestación.
  - Contingencia (PL-12): suma relaciones terminadas sin finiquito, `posible_contrato_indefinido` y
    `indemnizacion_fuera_del_sistema`.
- **Cliente (PL-FTc)**: en Planillas, «Nueva planilla de finiquito» (solo con la configuración y el permiso); la ficha
  muestra por recibo la pestaña «Cómputo» (tabla de `computos_de_finiquito`); en Trabajadores, la acción en lote «Terminar
  temporada»; botón «Constancia» por recibo. Lógica pura en `edicion-de-finiquito.ts` con pruebas.

#### 23.4.8 Casos de referencia para las pruebas (los valida el contador)

**[§23.7]** El contador los recalculó y cuadran; ajustes (supuesto del caso 2, período anterior, sin «meses de 30», pruebas
nuevas) en §23.7.6.

**Caso 1, jornalero de temporada** (tabaco o milpa; actividad `agricola`, grupo semanal con ancla lunes, jornal Q120,
contrato `plazo_fijo`/`hecho`): del lunes 2026-02-02 al domingo 2026-06-14 = **133 días**, 19 semanas; trabaja los 6 días de
cada semana salvo los asuetos (2, 3 y 4 de abril; 1 de mayo), que se pagan a Q120 y cuentan en la base del séptimo
(PE-8). Cada semana: base ordinaria = base de vacaciones = **Q840** (6 × 120 + séptimo 120); Σ del período = **Q15,960.00**.
Provisiones acumuladas: aguinaldo y Bono 14 19 × 70.00 = Q1,330.00 cada una; vacaciones 19 × 35.00 = Q665.00.

| Prestación | Predeterminado (divisor 365, promedio para variables) | Variante |
|---|---|---|
| Aguinaldo (período desde el 1-dic-2025; en la relación, 2-feb a 14-jun-2026: 133 días) | 15,960 ÷ 12 = **Q1,330.00** | Promedio en meses de 30: 15,960 × 30 ÷ 365 = Q1,311.78 |
| Bono 14 (período desde el 1-jul-2025; en la relación: 133 días) | **Q1,330.00** | Q1,311.78 |
| Vacaciones (ventana 2026-03-15 a 2026-06-14 = exactamente 3 meses, Σ Q11,040 ÷ 3 ÷ 30 = diario Q122.67, §26.7) | 122.67 × 15 × 133 ÷ 365 = **Q670.47** | Divisor 360: Q679.78 |
| Total | **Q3,330.47** (sin IGSS; aguinaldo y Bono 14 exentos de ISR) | — |

En Contabilidad: las provisiones de aguinaldo y Bono 14 quedan en cero; la de vacaciones queda corta Q5.47 (670.47 − 665.00), que va al gasto; la de
indemnización (8.33 % fiscal de 19 × 840 = Q1,329.43) queda sin usar porque un plazo fijo no da indemnización (P-33).

**Caso 2, secretaria con sueldo fijo** (Q4,200 mensuales, `no_agricola`, indefinido desde 2025-03-01, renuncia con fin
2026-01-15, gozó 5 días de vacaciones en diciembre de 2025, sin horas extra):

| Prestación | Predeterminado (365, salario vigente) | Variante 360 (días de mes comercial) |
|---|---|---|
| Aguinaldo (1-dic-2025 a 15-ene-2026: 46 días) | 4,200 × 46 ÷ 365 = **Q529.32** | 45 días: Q525.00 |
| Bono 14 (1-jul-2025 a 15-ene-2026: 199 días) | 4,200 × 199 ÷ 365 = **Q2,289.86** | 195 días: Q2,275.00 |
| Vacaciones (año de servicio 1-mar-2025 a 15-ene-2026: 321 días; diario 4,200 ÷ 30 = Q140) | 140 × (15 × 321 ÷ 365 − 5) = **Q1,146.85** (derecho 13.19 días − 5 gozados) | 315 días: 140 × (13.125 − 5) = Q1,137.50 |
| Total | **Q3,966.03** | Q3,937.50 |

Con `promedio_para_todos`, el aguinaldo sale de la base ordinaria del período (Σ ÷ 12) y la prueba lo compara con el de
salario vigente.

**Pruebas obligatorias además**: aguinaldo pagado en diciembre por el período anterior (no se descuenta: otro
`periodo_de_prestacion`); 50 % del aguinaldo pagado por adelantado en el período en curso (sí se descuenta); recibo semanal
que cruza el 1 de diciembre (prorrateo por días); relación con aniversario dentro del período (las vacaciones cuentan desde el
último aniversario); finiquito bloqueado por la ordinaria sin aprobar; `AnularTerminacion` rechazada con finiquito vigente y
permitida tras anular la planilla de finiquito; usuario sin `montos.ver` no ve cifras de `computos_de_finiquito` (prueba de
contrato S6).

### 23.5 Pasos (§16): filas nuevas y cambios

**Filas nuevas**

| Paso | Qué | Quién | Depende de | Espera |
|---|---|---|---|---|
| **PL-CR** [§23] | Correcciones antes de unir Planilla: §23.2 (escala con `comparacion` y versión 2, fuentes, embargos, renombre a `embargo_comun_max_pct`, claves de PL-FT, `asuetos_laborales.aplica_a`), §23.3 PL-CR (`naturaleza_de_la_labor` sin `tipo_de_contrato` en puestos, modalidad y hecho, envío a la DGT, constancia verbal, `posible_contrato_indefinido`, `es_madre`, `dias_sin_actividad`) y Bancos (grupos, lista sugerida, leyenda del flujo; Cuentas por pagar en otro commit) | backend | PL-4 (rama de Planilla) | — |
| **PL-1b** [§23] **(servidor y cliente hechos 2026-12-14)** | `asuetos_de_empresa`: CRUD, alcance opcional, Excel, auditoría permanente | backend + frontend | PL-1, PL-1c | — |
| **CORE-30J** [§23] | Traslado del 30 de junio en el calendario del core, con la revisión de sus usos | backend | — | — |
| **PL-FT** [§23] | Liquidación de fin de relación o de temporada (§23.4): `computos_de_finiquito`, `periodo_de_prestacion` en novedades y líneas, único de finiquito por relación, disparador hermano de relaciones, `TerminarRelacionesEnLote`, motor de finiquito, constancia en PDF, configuración de §23.4.6, evento con `relacionesLiquidadas` | backend (y, por la respuesta del 2026-12-15, la casilla de inamovilidad y el período de la prestación del cliente). **Hecho (2026-12-14), ver §26, §26.1 y §26.2: servidor con la constancia en PDF, el certificado del art. 87, el aviso del ISR y el período anterior configurable; lo partido está en PL-FTa. Corregido el 2026-12-15 tras la revisión de Opus, ver §26.7: el finiquito lee `planilla.saldos_iniciales` (Corrección (§29): `computos_de_finiquito.provisionado` debe incluir el saldo inicial), los meses de la ventana del art. 134 se cuentan por meses aniversario, la opción de los 150 días se borró, y la casilla de inamovilidad y el período de la prestación salen del cliente** | PL-6, PL-7, PL-CR | Validación del contador (promedios, divisor, P-31, P-33; divisor de `dias_por_mes = reales` en vacaciones, §26.z) y del abogado (P-32). **Los dos bloqueos de §26.4 están resueltos (2026-12-15, §26.6).** §23.7.7 nº 2, 8 y 14 quedaron resueltos (§26.7). **Corregido el 2026-12-15 con el saldo inicial (§26.7, respuesta del representante): período anterior al corte cerrado, `provisionado` por cadena y por concepto, y confirmación de los pendientes en Q0 en PL-13.** **Pendiente de otros pasos (§26.6):** cotejo del contador con el texto oficial del DCA de las numeraciones citadas (ISR en el Decreto 10-2012, art. 70 o 72; Decreto 76-78, art. 4; CT arts. 25, 26, 84, 87 y 134); revisión del `arquitecto-de-datos` de la migración `0041` (no cambia columnas ni índices) y de la `0042`, y que ninguna fórmula de empresa dependa de la opción de los 150 días que se borró |
| PL-FTa [§26.2] | Lo que se separó de PL-FT con la respuesta del representante (2026-12-14): `constancia_firmada_archivo_id` con el permiso `planilla.planillas.adjuntar-constancia` y el aviso `constancia_firmada_sin_adjuntar`; `autorizacion_de_descuento_archivo_id`; lista opcional de relaciones del finiquito (`relacion_no_terminada`, `relacion_ya_finiquitada`); aviso `embargo_activo_en_terminacion`, junto con PL-8; **más, de §26.7 punto 7 (reimpresión de la constancia, opción a) — pasó a PL-FTc el 2026-12-15 (§34); aquí queda solo si el abogado la pide también para el recibo de planilla ordinaria:** las cifras de la reimpresión salen solo de lo congelado (`recibos`, `lineas_de_recibo`, `computos_de_finiquito`), cada impresión queda en la auditoría y, desde la segunda, la constancia dice «Reimpresión, copia de la constancia emitida el dd-mm-aaaa» con el mismo número y la fecha de aprobación, y se congela la versión del texto (declaraciones, causa y leyendas: la plantilla lleva una versión y el cómputo guarda con la que se emitió; `arquitecto-de-datos` decide la columna); la constancia se conserva permanentemente | backend, con revisión de `seguridad` y del arquitecto de datos | PL-FT | Contador: artículo del Decreto 10-2012 del aviso del ISR y cotejo X-1/X-2; cotejo de CT arts. 87 y 264 con el DCA |

| PL-FTa [§26.2] | **Más (§34.2, 2026-12-16): marca «liquidada fuera del sistema» en la relación, con fecha de liquidación y motivo, auditada y sin configuración; si la relación terminó antes del corte de la carga inicial (saldos iniciales) el adjunto es opcional, y si terminó después la constancia firmada es obligatoria; la nota «posible prescripción» a los 24 meses se mantiene (no borra el aviso de la contingencia).** Lo que se separó de PL-FT con la respuesta del representante (2026-12-14): `constancia_firmada_archivo_id` con el permiso `planilla.planillas.adjuntar-constancia` y el aviso `constancia_firmada_sin_adjuntar`; `autorizacion_de_descuento_archivo_id`; lista opcional de relaciones del finiquito (`relacion_no_terminada`, `relacion_ya_finiquitada`); aviso `embargo_activo_en_terminacion`, junto con PL-8; **más, de §26.7 punto 7 (reimpresión de la constancia, opción a):** las cifras de la reimpresión salen solo de lo congelado (`recibos`, `lineas_de_recibo`, `computos_de_finiquito`), cada impresión queda en la auditoría y, desde la segunda, la constancia dice «Reimpresión, copia de la constancia emitida el dd-mm-aaaa» con el mismo número y la fecha de aprobación, y se congela la versión del texto (declaraciones, causa y leyendas: la plantilla lleva una versión y el cómputo guarda con la que se emitió; `arquitecto-de-datos` decide la columna); la constancia se conserva permanentemente | backend, con revisión de `seguridad` y del arquitecto de datos | PL-FT | Contador: artículo del Decreto 10-2012 del aviso del ISR y cotejo X-1/X-2; cotejo de CT arts. 87 y 264 con el DCA |

| PL-FTa [§26.2] | **Más (§34.2, 2026-12-16): marca «liquidada fuera del sistema» en la relación, con fecha de liquidación y motivo, auditada y sin configuración; si la relación terminó antes del corte de la carga inicial (saldos iniciales) el adjunto es opcional, y si terminó después la constancia firmada es obligatoria; la nota «posible prescripción» a los 24 meses se mantiene (no borra el aviso de la contingencia).** Lo que se separó de PL-FT con la respuesta del representante (2026-12-14): `constancia_firmada_archivo_id` con el permiso `planilla.planillas.adjuntar-constancia` y el aviso `constancia_firmada_sin_adjuntar`; `autorizacion_de_descuento_archivo_id`; lista opcional de relaciones del finiquito (`relacion_no_terminada`, `relacion_ya_finiquitada`); aviso `embargo_activo_en_terminacion`, junto con PL-8; **más, de §26.7 punto 7 (reimpresión de la constancia, opción a) — pasó a PL-FTc el 2026-12-15 (§35); aquí queda solo si el abogado la pide también para el recibo de planilla ordinaria:** las cifras de la reimpresión salen solo de lo congelado (`recibos`, `lineas_de_recibo`, `computos_de_finiquito`), cada impresión queda en la auditoría y, desde la segunda, la constancia dice «Reimpresión, copia de la constancia emitida el dd-mm-aaaa» con el mismo número y la fecha de aprobación, y se congela la versión del texto (declaraciones, causa y leyendas: la plantilla lleva una versión y el cómputo guarda con la que se emitió; `arquitecto-de-datos` decide la columna); la constancia se conserva permanentemente | backend, con revisión de `seguridad` y del arquitecto de datos | PL-FT | Contador: artículo del Decreto 10-2012 del aviso del ISR y cotejo X-1/X-2; cotejo de CT arts. 87 y 264 con el DCA |
| PL-FTd [§26.5] | Causa de fin `despido_indirecto` (CT arts. 79 y 82): check de `relaciones_laborales`, selector del cliente y `indemnizacion_fuera_del_sistema` para el indefinido | backend y frontend, con el arquitecto de datos | PL-FT | — |
| **PL-FTc** [§23] **(hecho 2026-12-15, cliente: §34; corregido el 2026-12-16 tras la revisión de Opus: condiciones (a) a (c), certificado de trabajo y causas del lote, migraciones `0047` y `0048`; tercera revisión: una impresión cuenta solo si el PDF se generó, texto v1 inmutable, ordinaria citada congelada y autoría en la reimpresión, §35)** | Nueva planilla de finiquito, pestaña Cómputo, «Terminar temporada» (causa del lote solo fin de plazo u obra o despido injustificado; renuncia y mutuo acuerdo por persona con la casilla del escrito firmado), constancia con marca de proyecto y reimpresión, certificado de trabajo (art. 87). **Pendiente de §26.6:** textos de los avisos `prestacion_mensualizada_riesgo_salarial`, `prestacion_por_condicion_por_revisar` y `posible_contrato_indefinido`; en «Terminar temporada», la lista de quienes no calzan con `fin_de_plazo_u_obra` con una causa por persona (`causasPorTrabajador`) o quitarlas del lote; el campo `yaPagadoPorCondicion` de la constancia y, de §26.7, los campos del saldo inicial (`saldoInicialAl`, `yaPagadoPorSaldoInicial`, `pendienteDelSaldoInicial`, `diasDelSaldoInicial`, `cerradoAlCorte` con su leyenda de período saldado); la casilla de inamovilidad de «Terminar temporada» (una por lote; la de la terminación individual ya está en PL-FT); la ayuda que recomienda pactar los contratos de temporada «por hecho» («hasta concluir la cosecha de …») | frontend (con el servidor de las condiciones (a) a (c) y del certificado) | PL-FT, PL-6c y las condiciones (a) a (c) de §26.2 (marca de proyecto, reimpresión con auditoría y versión del texto, que pasaron de PL-FTa a este paso; el resto de PL-FTa sigue aparte) | Lo que queda pendiente está al final de §35. **PL-FTa debe sumar (b) y (c) al recibo de la planilla ordinaria (§34, decisión 2 del 2026-12-15)** |
| PL-EL | Embarazo y lactancia (servidor y cliente; revisión de `seguridad`). Permiso propio `planilla.embarazo_y_lactancia.ver` (y su `.editar`). Datos: fecha del aviso a la empresa, fecha en que presentó la certificación médica (sin archivo ni diagnóstico), fecha probable y fecha real del parto, y fecha de fin de la lactancia (el sistema propone 10 meses según el art. 153 y la persona la puede cambiar). Auditoría permanente. Aviso o rechazo al terminar la relación según §26.7 nº 6 (el valor predeterminado `rechazar` lo puede cambiar el dueño a `avisar`; una casilla aparte para renuncia y mutuo acuerdo se decide al diseñarla). Reemplaza a la casilla de inamovilidad solo en lo que toca a embarazo y lactancia | backend y frontend, con revisión de `seguridad` | PL-FT | **Servidor hecho (2026-12-16, §34.13)**: tabla `protecciones_de_maternidad`, permisos `planilla.embarazo-y-lactancia.ver` y `.editar`, sección aparte de la ficha, regla genérica al terminar (`terminacion_con_proteccion_registrada`), casilla de renuncia para todas y las cuatro configuraciones, con los controles de la decisión de §34.12. **Cliente hecho (2026-12-16, §34.14)**. Revisión de `seguridad` y del abogado corregida el 2026-12-16 (§34.15 y §34.16: lactancia desde el regreso a labores, casilla general, ratificación de renuncias, autorización firme, terminación sin oráculo). Segunda revisión corregida el 2026-12-16 (§34.17: reingreso por relación, sección plegada, eliminar sin oráculo). Tercera revisión corregida el 2026-12-21 (§34.18: eliminar la ficha sin delatar ninguna causa, respuesta genérica de la fecha de la autorización, `proteccion_usada_en_una_terminacion`, autorización por registro de la relación, `try/finally` de `conDatosSensibles`, registro de errores sin parámetros; migración `0055`). **Pendiente, sin bloquear:** que Soporte, con el abogado, coteje en el DCA los arts. 26, 83, 151 a 153, 260 y 264, incluido el plazo de la certificación del 151 c; la pantalla de terminación en lote en el cliente; la prueba de punta a punta de `pruebas-qa`; los avisos de §34.6; la fuente de la suspensión por maternidad (art. 67); de §34.18: la copia del registro al reingreso con la fecha de aviso original marcada como copia (nº 7, la forma la decide `arquitecto-de-datos`; la búsqueda por persona cubre el hueco), la lactancia con la mayor de las cifras vigentes al parto y hoy (nº 8) y las avisos de la fecha de ratificación de la renuncia con sus dos configuraciones (nº 9; hoy solo se pide que exista) |
| PL-8f | Embargos, anticipos y descuentos programados en el finiquito, con el dato `en_la_liquidacion` de cada orden, el saldo del anticipo y cuatro claves auditadas (ver «Respuesta del representante del usuario (2026-12-16): PL-8f» al final de este documento). Incluye pedir `en_la_liquidacion` en el formulario de embargos | backend y frontend; `arquitecto-de-datos` diseña columnas, disparador y migración | PL-8, PL-FT (en main); aguinaldo y Bono 14 con autorización, de PL-FTa | Pendiente (decidido por el representante, 2026-12-16) |
| PL-NX **(servidor y cliente hechos y corregidos 2026-12-21, §26.8; segunda revisión del aviso de exceso hecha el 2026-12-21; pendientes: el cotejo de artículos con el DCA y, en una fase posterior, la prestación mayor que la de ley por pacto o contrato, §26.8 nº 4)** | Excel de novedades de monto de aguinaldo y Bono 14 con la columna «Período de la prestación» y su prueba de importación (§26.7 punto 2 b). Hoy **no existe** un Excel de novedades (ni ruta ni permiso de importar): se crea con el generador de recursos y el motor de `core/intercambio`, con el período propuesto por la regla de §26.7 cuando falte | backend y frontend | PL-FT | Hecho |
| **PL-FT** [§23] | Liquidación de fin de relación o de temporada (§23.4): `computos_de_finiquito`, `periodo_de_prestacion` en novedades y líneas, único de finiquito por relación, disparador hermano de relaciones, `TerminarRelacionesEnLote`, motor de finiquito, constancia en PDF, configuración de §23.4.6, evento con `relacionesLiquidadas`. **Corrección (§29):** `computos_de_finiquito.provisionado` debe incluir el saldo inicial (usa la función única de saldo de provisión de PL-CT) **[§31.4 3: si el trabajador termina con saldo de anticipo, proponer primero descontarlo de la liquidación (CT art. 99, dentro de los límites del art. 97) y solo después ofrecer condonar; pendiente]** | backend | PL-6, PL-7, PL-CR | Validación del contador (promedios, divisor, P-31, P-33) y del abogado (P-32) |
| PL-FTc [§23] | Nueva planilla de finiquito, pestaña Cómputo, «Terminar temporada», constancia | frontend | PL-FT, PL-6c | — |

**Cambios en filas existentes**

| Paso | Cambio |
|---|---|
| PL-0a, PL-0b, PL-PU, PL-3 | Aprobados sin unir: no se reabren; sus correcciones van en PL-CR |
| PL-4 | Sin cambios; `horas_en_descanso_o_asueto` entra en PL-5 |
| PL-5 | Suma las filas 8 y 9 de §23.1 (o PL-5b si ya se aprobó): novedad y concepto de trabajo en descanso o asueto, `planilla.recargos.hora_extra_pct`, medio asueto, asueto en descanso, asueto entre semana en el séptimo, 10 de mayo, asuetos de empresa (si PL-1b está), séptimo de la semana cortada por el fin de la relación |
| PL-8 | Con §23.3 PL-8: configuración por empresa con tope de instalación, descuento programado ampliado, `afecta_base_embargable`, reglas sobre prestaciones del finiquito. Ya no espera al abogado para la base (PE-1 a PE-3 respondidas); sí el cotejo de los arts. 96 y 97 con el DCA |
| PL-12 | Suma «Finiquitos del período» y, en la contingencia, relaciones terminadas sin finiquito, `posible_contrato_indefinido` e `indemnizacion_fuera_del_sistema` |
| PL-13 | `saldos_iniciales` suma `aguinaldo_pagado_del_periodo`, `bono_14_pagado_del_periodo` y `promedio_diario_de_vacaciones` (numeric(14,2), no nulos, default 0) para el finiquito de relaciones anteriores al sistema |
| PL-CT | Suma la regla del finiquito: carga de provisiones por trabajador y, según P-33, la liberación con `relacionesLiquidadas`. Corregido tras la revisión de Opus (§34, «Lo corregido» y «Revisión de PL-CT»; migración 0048). **Pendiente de otros pasos:** la prueba de punta a punta del cargo contra `computos_de_finiquito.provisionado` (PL-QA); Cultivos debe tomar solo `excesoCentavos` (PL-11) y absorber `mano_de_obra_por_asignar`; PL-8c (variable `tratamiento_de_condonacion` y la pregunta «¿se entregó el dinero?», §34); B3 (novedad de goce de vacaciones); PL-12 (reporte «Especie entregada en el mes» y la ayuda del IVA de la especie); verificar con el texto oficial los arts. 21 de la LAT, 3 de la Ley del IVA y 86, 97, 99, 133 y 260 del CT; **unión (2026-12-21): la condición de §34 se cumplió con la revisión de `seguridad` (ver «Respuesta del representante del usuario (2026-12-21)»); lo que quedó para otros pasos: PL-8b (decisiones 1 a 3 y 5 y el pago reservado), `arquitecto-de-datos` antes de la primera empresa real (referencia EMB- única y su formato), PL-6c o PL-8c (mostrar `advertencias`), PL-8c/PL-8d (beneficiario obligatorio, fecha de entrega del anticipo), punto 10 (guardar el valor de `detalle_de_sueldos_por_pagar` con que se aprobó y avisar al cambiarlo con planillas sin pagar) y el cotejo literal de artículos (LAT 21 num. 20 y 23 lit. f, Ley del IVA art. 3 num. 6, antes de mostrarlos) y del abogado (Decreto 76-78 y CT 86, 97, 99, 133 y 260)** |
| PL-QA | Suma el cierre de temporada: «Terminar temporada» del grupo de cortadores → ordinaria de la última semana → finiquito → aprobar con otra persona → pagar por retiro con huella → partida con la provisión cargada |
| PL-20 a PL-25 | El finiquito sale de la fase 2 salvo la **indemnización** y los cómputos de vacaciones por períodos (`periodos_de_vacaciones`, `goces_de_vacaciones`); la tabla reservada `finiquitos` ya no se crea (la reemplaza la planilla de tipo `finiquito` con `computos_de_finiquito`) |

**Orden recomendado** (un commit cada uno): PL-CR (Planilla) → PL-CR (Bancos) → PL-CR (Cuentas por pagar, leyenda) →
CORE-30J → PL-5/PL-5b → PL-1b → PL-6 → PL-7 → **PL-FT** → PL-FTc → PL-8 → … → PL-QA.

### 23.6 Preguntas abiertas

**[§23.7]** Respondidas por el representante del usuario (§23.7.2); lo que queda pendiente está en §23.7.7.

| # | Para | Pregunta | Opciones | Recomendación |
|---|---|---|---|---|
| P-29 | Dueño (y abogado) | ¿Se conserva `excluyentes` en `planilla.embargos.combinacion`? El abogado dice que no tiene base y retener menos de lo ordenado hace responder al patrono | a) Conservarla como opción; b) quitarla y dejar solo `adicional` | **b**, o a) solo con el tope de instalación sin ella por omisión (`combinaciones_permitidas = ['adicional']`) |
| P-30 | Abogado | ¿Las vacaciones compensadas al terminar son base embargable (salario) o prestación que solo alcanza la orden que lo diga? | a) Base; b) como aguinaldo y Bono 14 | Que lo decida el abogado; mientras, **a** (`afecta_base_embargable = true`, editable) |
| P-31 | Contador y abogado | ¿Rige el mínimo de 150 días trabajados (CT art. 131) para pagar vacaciones proporcionales al terminar? En el caso 1 decide entre Q663.10 y Q0 | a) Siempre proporcionales; b) solo con 150 días | **a**; la opción de los 150 días se **borró** (respuesta del dueño, 2026-12-15, §26.7) |
| P-32 | Abogado | ¿Se puede descontar del finiquito el saldo completo de un anticipo, o rige un límite como en el salario? | — | Hasta el neto, salvo dictamen |
| P-33 | Contador | Al liquidar un plazo fijo, ¿Contabilidad libera la provisión de indemnización que quedó sin usar (y lo que sobre de las demás) contra el gasto, o queda para el ajuste del cierre? ¿Debe provisionarse indemnización a los contratos a plazo? | a) Liberar en la partida del finiquito; b) ajuste del cierre; c) además, no provisionar indemnización con `plazo_fijo` | **a** con el evento `relacionesLiquidadas`; **c** como configuración de PL-5 si el contador lo confirma |
| P-34 | Contador | Convención de días: divisor 365 (práctica del MINTRAB, algo más favorable) o 360 (coincide con las provisiones); y, para el sueldo fijo, salario vigente o promedio | — | **365** y **salario vigente** por omisión, las dos configurables |
| P-35 | Dueño | Salarios pendientes del último tramo: ¿en la ordinaria (opción a de §23.4.1) o dentro del finiquito (b)? | a / b | **a** |
| P-36 | Contador | Recibo semanal que cruza el inicio del período del aguinaldo o del Bono 14: ¿prorrateo por días calendario o se toma entero por su fecha de fin? | a) Prorrateo; b) por `periodo_hasta` | **a** |

### 23.7 Dictámenes y respuestas del representante (2026-12-09)

_Agente `arquitecto-de-datos`. Incorpora el dictamen del contador sobre §23
(`dictamen-contador-planilla-finiquito-2026-12-09.md`), el del abogado laboral sobre §23
(`dictamen-laboral-planilla-finiquito-2026-12-09.md`; el de §22 sigue en `dictamen-laboral-planilla-2026-12-09.md`) y las
respuestas del representante del usuario. Los dos dictámenes van completos en sus archivos; aquí queda lo decidido y cómo
cambia el diseño. **Donde §23.7 y §23.1 a §23.6 no coincidan, manda §23.7.** Lo marcado **[pendiente del dueño]** o
**[pendiente del abogado]** no bloquea: el diseño sigue con el predeterminado indicado hasta la respuesta._

#### 23.7.1 Veredictos y numeración

| Quién | Veredicto | Lo que pide antes de programar PL-FT |
|---|---|---|
| Contador | **Correcto con ajustes** (C-1 a C-6). Los casos de referencia cuadran; el Caso 2 debe escribir un supuesto (C-1) | C-1 a C-6, D-1 a D-6; cotejar X-1, X-2, X-6 |
| Abogado laboral | **Correcto con ajustes** (C1 a C16). Los cambios de PL-CR sobre embargos, contratos, asuetos y trabajo en asueto están correctos, salvo C7 y C8 | C1 (exposición segura), C2, C3, C5 (pagan menos que la ley), C9 a C12 (demandas típicas de una finca) |

**Numeración de preguntas.** Los dos especialistas numeraron por separado sus preguntas nuevas. Se fija así: P-37 a P-40
son las del contador (P-37 período anterior pendiente, P-38 base del sueldo fijo, P-39 regla de antigüedad, P-40 días de
hueco); las del abogado pasan a **P-41** (base del sueldo fijo, igual a P-38), **P-42** (divisor 360), **P-43** (certificado
del art. 87 y constancia firmada) y **P-44** (inamovilidad). La P-34 del contador (indemnización en contratos a plazo) se
respondió junto con P-33.

#### 23.7.2 Respuestas del representante del usuario (2026-12-09)

_Respuestas a P-29 a P-36 y a las preguntas nuevas del contador y del abogado, tomadas con el criterio del dueño. El dueño
puede revisarlas y cambiarlas. Son valores predeterminados configurables, salvo lo que la ley no deja elegir._ Antecedentes
que mandan: §22.13 PE-1 y PE-2 (no se retiene menos de lo que ordena el juzgado); la nota del dueño en §22.13 (la combinación
de embargos se conserva como configuración, con la regla del abogado como predeterminada; todo depende de la configuración);
§22.13 punto 9 (antigüedad pendiente de conciliar con el contador, que aquí se cierra).

- **P-29 = se conserva la clave, `excluyentes` cerrada.** `planilla.embargos.combinacion` = `adicional` por omisión.
  `combinaciones_permitidas` = `['adicional']` en la instalación: `excluyentes` solo la habilita Soporte, con el aviso
  `embargo_excede_limite` en la ficha de la empresa. Respeta la nota del dueño (la clave se conserva) y PE-2 (no retener menos
  de lo ordenado); nadie llega a esa opción por accidente. El abogado pedía quitarla del todo: **[pendiente del dueño]**.
- **P-30 = a.** Las vacaciones compensadas son base embargable (`afecta_base_embargable = true`, editable por concepto y
  empresa). El abogado (R2) y el arquitecto coinciden: es salario del descanso (art. 134).
- **P-31 = siempre proporcionales, sin mínimo** (caso 1: Q670.47 tras §26.7). La opción `vacaciones_con_minimo_de_dias` se
  **borró del todo** (respuesta del dueño del 2026-12-15, §26.7); CT art. 133, párrafo 2; contador C-4, abogado C5.
- **P-32 = según el art. 99.**
  - El **anticipo de salario** se descuenta completo, hasta el neto, sin tocar aguinaldo, Bono 14 ni indemnización salvo
    autorización escrita del trabajador en ese momento, guardada y auditada.
  - `prestamo_de_tercero` y `otro_voluntario`: solo hasta el límite del art. 96 (el porcentaje es un parámetro).
  - `cuota_sindical`: no se descuenta en el finiquito.
  - Lo que no alcance queda como saldo, con el aviso `saldo_de_deuda_sin_cubrir`.
  - Contador y abogado coinciden (arts. 96, 99 y 100); es la opción que no deja al patrono descontando lo que no puede.
- **P-33 = a + c.**
  - a) El resto de la provisión se libera en la misma partida del finiquito, contra el mismo gasto o costo, con el evento
    `relacionesLiquidadas` (NIIF para las PYMES 28.4 y sección 10: cambio de estimación).
  - c) No se provisiona indemnización a los contratos `plazo_fijo` ni `obra_determinada`:
    `planilla.provisiones.indemnizacion_en_contratos_a_plazo` (empresa, `false`). Las relaciones con
    `posible_contrato_indefinido` van a la contingencia (se revelan, no se provisionan).
  - Rige solo para provisiones nuevas; las ya registradas no se tocan y se liberan en su finiquito. Es lo conservador en lo
    fiscal: no se deduce una reserva del 8.33 % que después se revierte como ingreso (Decreto 10-2012, artículo por cotejar).
- **P-34 = 365 y `max_vigente_o_promedio`.**
  - Divisor 365 por omisión, auditado. El 360 queda como opción, pero cuenta **días calendario ÷ 360**, nunca días
    comerciales: nunca paga menos que con 365 (abogado C3). La variante «meses de 30» no se programa (abogado C4).
  - Base del sueldo fijo: `planilla.finiquito.base_de_aguinaldo_y_bono14` = `max_vigente_o_promedio` (predeterminado) o
    `promedio_para_todos`. **Se quita `salario_vigente_para_sueldo_fijo`**: con una rebaja reciente pagaba menos que la ley
    (contador C-2, abogado C2). Responde también P-38 y P-41.
- **P-35 = a.** Los salarios pendientes van en la planilla ordinaria. Aviso `finiquito_sin_pagar` con
  `planilla.finiquito.dias_para_pagar` (empresa, 0), para que el bloqueo no retrase el pago.
- **P-36 = a.** Prorrateo por días calendario. Cuando los recibos traigan fecha por línea, se usarán esas fechas. No es
  configuración: es la medida del «tiempo laborado» en el período.
- **P-37 = sí, fijo (contador C-1, abogado C1).** Una línea por cada `periodo_de_prestacion` pendiente de aguinaldo y Bono 14:
  lo calculado menos lo pagado de ese período. Es deuda devengada; la ley no deja elegir.
- **P-39 = sí, se adopta `antiguedad_desde`** con las cuatro condiciones del contador (§23.7.4). Se cierra §22.13 punto 9.
  El sistema la propone; se edita con motivo y auditoría permanente. Aviso `antiguedad_por_revisar` desde la primera
  versión; lo pagado se busca por cadena de antigüedad; `saldos_iniciales` se amplía.
- **P-40 = [pendiente del abogado].** Días de hueco que no cortan la antigüedad: `planilla.antiguedad.dias_de_hueco_que_no_cortan`
  (empresa, con tope de instalación). Mientras no dé la cifra, **el hueco solo no corta la antigüedad** y se avisa siempre.
  No bloquea el diseño.
- **P-42 = 360 con días calendario** (ver P-34).
- **P-43 = sí:** certificado del art. 87 y constancia firmada guardada, en PL-FT y PL-FTc. Sin cláusulas de «nada se me
  adeuda».
- **P-44 = confirmación obligatoria** de inamovilidad en el lote y en la terminación individual: «nadie está embarazada, en
  lactancia ni con inamovilidad». Aviso por persona con `es_madre` o con el dato registrado. Es un bloqueo porque el riesgo es
  alto (reinstalación), pero cuesta un clic y no frena el fin de temporada.
- **Renombre** `embargo_excedente_max_pct` → `embargo_comun_max_pct`: se hace antes de unir, con una **migración nueva**
  (`update` como dueño) y el cambio de `dominio/parametros-legales.ts` en el mismo paso; no se editan las migraciones
  `0000_cifras_de_la_ley.sql` ni `0001_semilla_de_cifras_2026.sql`, que otras ramas ya aplicaron. El nombre viejo sigue en
  ramas sin unir (`wf_306053fc-594-3`, y `wf_92c85289-90a-33`, `-28` y `-1`); la búsqueda se cortó por tiempo: **antes de
  unir se repite sobre las ramas vivas**.

**Correcciones aprobadas:** del contador, C-1 a C-6, D-1 a D-6 y X-3; del abogado, C1 a C16, R1 y X-5 (del contador). Por
cotejar con el Diario de Centro América antes de programar PL-FT: X-1, X-2, X-6 (contador) y R5 (abogado).

#### 23.7.3 Cambios al cálculo de §23.4.3

| # | Origen | Cambio |
|---|---|---|
| 1 | Contador C-1, abogado C1, P-37 | **Períodos.** Para aguinaldo y Bono 14 el motor calcula el período en curso **y cada período anterior con saldo**: el inmediato anterior siempre (fin entre el 1 de diciembre y el pago de enero; fin entre el 1 y el 15 de julio); los anteriores a ese, solo si la cadena de antigüedad los cubre en el sistema o hay saldo inicial (fila 9). Cada período: su cómputo (`computos_de_finiquito`), su «ya pagado» y su línea con su `periodo_de_prestacion`. Lo que no se pueda calcular por falta de historial sale con `sin_historial_completo`. **Propuesta del arquitecto:** hasta cuántos períodos atrás se considera «no prescrito» lo cotejan el abogado y el contador (§23.7.7) |
| 2 | Contador C-2, abogado C2, P-34 | **Base del sueldo fijo:** `max(salario vigente × días ÷ divisor, promedio)`, donde promedio = Σ base ordinaria del período ÷ 12 (como jornal y destajo). `metodo` guarda el que ganó y `salario_alternativo` el otro (§23.7.5). Pruebas nuevas: aumento a mitad del período (gana el vigente) y rebaja a mitad del período (gana el promedio). Lo mismo para el diario de vacaciones del sueldo fijo: `max(mensual ÷ dias_por_mes + extraordinario diario, promedio diario de la ventana)` |
| 3 | Abogado C3 y C4, P-34 | Con divisor 360 los días son **calendario** (nunca de mes comercial). Se quita la variante «meses de 30» de los casos y de las pruebas |
| 4 | Contador C-3 | Citas: vacaciones proporcionales al terminar = **CT art. 133, párrafo 2**; promedio = art. 134; reclamo hasta 5 años = art. 136. Aviso `vacaciones_pendientes_mayores_a_5_anios` si `dias_pendientes_iniciales` pasa de 5 × `vacaciones_dias_por_anio`; **sin tope** (pagar de más es legal) |
| 5 | Contador C-5 | **Sin redondeo intermedio:** días, factores y promedios se llevan con toda su precisión (racionales o `numeric` sin escala); solo el dinero final de cada línea se redondea, half up al centavo, una vez. `dias_de_derecho` (numeric(6,2)) es solo informativo: el motor no lo lee |
| 6 | Abogado C6 | **Art. 134 por empresa:** la ventana de 3 meses se decide por `planilla.vacaciones.empresa_agricola_art_134` (`si` / `no` / `segun_condicion`), no por la última condición. Con `segun_condicion` se conserva la regla anterior |
| 7 | Contador X-5 | **Interpretación escrita:** en el finiquito, la ventana del promedio de vacaciones son los 3 o 12 meses **antes de la fecha de fin** (el derecho a la compensación proporcional se adquiere al cesar; art. 134 «a partir del momento en que adquiera su derecho»). La ventana no empieza antes de `antiguedad_desde` |
| 8 | Contador D-4, P-39 | **Ya pagado por cadena:** Σ de las líneas `aguinaldo` / `bono_14` (y novedades de monto pagadas) con el mismo `periodo_de_prestacion` en los recibos de **todas las relaciones de la cadena** (§23.7.4), no solo de la vigente. La base ordinaria del período y la ventana de vacaciones también se toman de la cadena. Los finiquitos anteriores de la cadena abonan aguinaldo, Bono 14 y vacaciones de sus períodos, **nunca la indemnización** (condición 4; anotado para la fase 2) |
| 9 | Contador D-6 | **Saldos iniciales** (PL-13): además del período en curso, lo pendiente del período anterior de aguinaldo y Bono 14 (§23.7.5) |
| 10 | Abogado R1, P-30 | IGSS, IRTRA e INTECAP de las vacaciones compensadas: **no fijo en el motor**; sale de la afectación del concepto (editable, como las demás). La semilla la deja sin cotizar (Acuerdo 1421 art. 4, contador X-3) |
| 11 | P-32, abogado C15 | **Descuentos en el finiquito** (solo si PL-8 está programado): `anticipo` hasta el neto de lo que no es aguinaldo, Bono 14 ni indemnización; sobre esas tres, solo con la autorización escrita guardada (§23.7.5). `prestamo_de_tercero` y `otro_voluntario`: hasta el límite del art. 96 sobre la base embargable del recibo. `cuota_sindical`: no corre. Lo que no se cubre queda como saldo del descuento programado, con `saldo_de_deuda_sin_cubrir`. Embargos: las reglas de §23.3 PL-8 sin cambios |

#### 23.7.4 Continuidad de la antigüedad (cierra §22.13 punto 9)

El contador corrige su §22.12: los contratos sucesivos no son continuos «en general»; la continuidad se funda en el **art. 26**
(el contrato a plazo se tiene por indefinido si la actividad es permanente y subsiste la causa), el **art. 82 c) y d)** (las
suspensiones no interrumpen; la antigüedad corre desde el inicio de la relación «cualquiera que ésta sea») y el **art. 23**
(la sustitución patronal no corta). La regla del abogado (§22.13 punto 9) queda aceptada: el sistema **corta** la antigüedad
solo si se cumplen **las cuatro** condiciones:

| # | Condición para cortar | Cómo lo ve el sistema | Fundamento |
|---|---|---|---|
| 1 | La labor era realmente temporal | Puesto de la última condición de la relación anterior con `naturaleza_de_la_labor = 'temporal'` y la relación sin `posible_contrato_indefinido` | CT arts. 25 y 26 |
| 2 | Terminó por fin de plazo u obra **y su finiquito está pagado** | `causa_de_fin = 'fin_de_plazo_u_obra'` y recibo de finiquito vigente con `estado_de_pago in ('pagado','sin_pago')`. Si no hay finiquito o siguió en otra labor, no corta | CT arts. 86 a) y 87 |
| 3 | Mismo patrono | La misma empresa (la cadena solo mira relaciones de la empresa: RLS). Dos empresas de la cuenta son patronos distintos; la sustitución patronal (art. 23) o un grupo de empresas se registran editando `antiguedad_desde` con motivo | CT art. 23 |
| 4 | La nueva labor **no** es permanente | Puesto de la primera condición de la nueva relación con `naturaleza_de_la_labor = 'temporal'`. Si vuelve a una labor permanente, la antigüedad corre desde el primer contrato aunque haya habido finiquito | CT arts. 26 y 82 d) |
| (5) | Hueco | Solo cuando el abogado dé la cifra (P-40): un hueco menor que `dias_de_hueco_que_no_cortan` tampoco corta. Mientras sea nula, el hueco no se evalúa | P-40 |

Usos de `antiguedad_desde`: escala del art. 67 (sustituye «solo la relación vigente» de §23.2), aniversario y año de servicio
de las vacaciones, preaviso del art. 83 y la indemnización de la fase 2.

**Crítica del arquitecto (para el abogado, §23.7.7):** leída al pie de la letra, la condición 2 hace que una **renuncia** o un
despido justificado con finiquito pagado, seguido de una recontratación en labor temporal, **no** corte la antigüedad. Es lo
que protege al trabajador y no paga de menos, pero conviene que el abogado lo confirme.

#### 23.7.5 Datos (tablas y columnas)

**`planilla.relaciones_laborales`** (PL-CR, migración nueva; no hay datos en producción: en las bases de las ramas se llena y
luego se pone `not null`)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `antiguedad_desde` [D-1] | date | no | Check `antiguedad_desde <= fecha_de_inicio`. La migración la llena con `fecha_de_inicio`. Al crear la relación la **propone** el dominio con §23.7.4 (hereda la de la relación anterior de la cadena si no se cumplen las cuatro condiciones). Cambiarla después: caso de uso `CorregirAntiguedad` (permiso `planilla.trabajadores.editar`, motivo 10–300 obligatorio, auditoría permanente `corregir` en `planilla.trabajadores` con el valor anterior). Si `restricciones-de-planilla.ts` lista columnas actualizables de relaciones, se suma. El disparador hermano de §23.4.4 la suma a lo que no cambia con finiquito vigente |
| `fecha_de_celebracion` [abogado C7] | date | sí | Obligatoria con `contrato_escrito`, nula sin él (check). La migración la llena con `fecha_de_inicio` donde haya contrato escrito. El aviso `contrato_sin_enviar_a_dgt` corre a los **15 días calendario de la celebración** (no del inicio), sin `fecha_de_envio_a_dgt` |

Índice nuevo `(trabajador_id, fecha_de_inicio)` para recorrer la cadena (la exclusión gist sirve para `=` y `&&`, no para
ordenar). Excel de relaciones o trabajadores (Administración): columnas «Antigüedad desde» (la usa la carga inicial, D-6) y
«Fecha de celebración»; importar la antigüedad distinta de la propuesta exige la columna «Motivo de la antigüedad».

**`planilla.condiciones`** — **propuesta del arquitecto** para el reenvío a la DGT por modificación (abogado C7):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `fecha_de_envio_a_dgt` | date | sí | Solo tiene sentido si la relación tiene `contrato_escrito` y la condición cambia salario, puesto o jornada respecto de la anterior (dominio). Aviso `modificacion_sin_enviar_a_dgt` a los 15 días calendario de su vigencia. Es la única columna que se actualiza en una condición ya usada: se suma a la lista de actualizables de `restricciones-de-planilla.ts` |

**`planilla.computos_de_finiquito`** (cambia §23.4.4)

| Columna | Cambio | Tipo | Nulo | Regla |
|---|---|---|---|---|
| `periodo_de_prestacion` [C-1] | Nueva | date | sí | Check `(prestacion in ('aguinaldo','bono_14')) = (periodo_de_prestacion is not null)`; día 1 de diciembre (aguinaldo) o de julio (Bono 14) |
| único | Cambia | — | — | `unique nulls not distinct (recibo_id, prestacion, periodo_de_prestacion)` (PostgreSQL 16; equivale al `coalesce` que propone el abogado y Drizzle lo declara con `.nullsNotDistinct()`). Reemplaza `(recibo_id, prestacion)` |
| `metodo` | Cambia | text | no | `in ('salario_vigente','promedio','doceava')`: guarda el que **ganó** el `max` (C-2) |
| `salario_alternativo` | Nueva | numeric(14,2) | sí | El que perdió el `max` (solo sueldo fijo); la pestaña Cómputo muestra los dos |
| `dias_de_derecho` | Sin cambio de tipo | numeric(6,2) | sí | Informativo (C-5) |

`lineas_de_recibo` **no** tiene una restricción de una línea por naturaleza (§5.16): D-5 no exige cambios ahí; dos líneas
`aguinaldo` en el mismo recibo se distinguen por `periodo_de_prestacion`.

**`planilla.recibos`** (PL-FT; abogado C12, P-43)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `constancia_firmada_archivo_id` | uuid → `core.archivos` | sí | `no action`, `unique` (sirve de índice); check: solo con `tipo_de_planilla = 'finiquito'`. PDF o imagen revisados como todo archivo subido (qpdf; revisión de `seguridad` del paso). Se adjunta con la planilla aprobada o pagada: `proteger_planilla_cerrada` deja cambiar **solo** esta columna, y solo de nula a un valor (reemplazar exige anular y volver a adjuntar, con auditoría). Columna actualizable en `restricciones-de-planilla.ts`. Sin adjunto pasados `dias_para_pagar`: aviso `constancia_firmada_sin_adjuntar` (la firma o huella de PL-9 sigue siendo la evidencia mínima) |

**`planilla.relaciones_laborales`**, autorización del P-32 — **propuesta del arquitecto**:
`autorizacion_de_descuento_archivo_id uuid null → core.archivos` (`no action`, `unique`): el escrito firmado en el que el
trabajador autoriza descontar el anticipo de aguinaldo, Bono 14 o indemnización. Va en la relación y no en el recibo porque el
recibo se rehace al recalcular. Solo con `fecha_de_fin` puesta (check); se registra con `planilla.trabajadores.editar` y
auditoría permanente (`corregir`); el disparador hermano la congela con finiquito vigente.

**`planilla.saldos_iniciales`** (PL-13; D-6): columnas nuevas `aguinaldo_pendiente_periodo_anterior` y
`bono_14_pendiente_periodo_anterior` (numeric(14,2), no nulas, default 0, `>= 0`), junto a las de §23.5 (PL-13). La
`antiguedad_desde` de las relaciones anteriores al sistema **no** va en `saldos_iniciales`: se escribe en la relación (columna
de Excel de arriba), que es donde la leen todos.

**`planilla.parametros_legales`** (PL-CR, en el mismo cambio del check de §23.2): claves nuevas `contrato_verbal_dias_max`
(60, CT art. 27) y `contrato_verbal_obra_monto_max` (monto del art. 27 para obra, **por cotejar** con el DCA antes de
sembrarlo; sin fila hasta entonces y el aviso de C8 solo mira los días). `vacaciones_dias_minimos_trabajados` (150) se siembra
igual y **se conserva en el catálogo** (es el texto del art. 131) aunque el finiquito ya no la lee (§26.7).

**Sin tablas nuevas.** La confirmación de inamovilidad (P-44) no se guarda en columna: el caso de uso exige
`confirmoSinInamovilidad: true` (Zod literal) y lo deja en el detalle de la auditoría `cerrar` de cada relación; sin ella,
error `confirmacion_de_inamovilidad_requerida`. El «dato registrado» de embarazo o lactancia no existe hoy (§23.7.7).

#### 23.7.6 Configuración, avisos, errores, reportes y permisos

**Configuración** (reemplaza las filas de §23.4.6 y la de `combinaciones_permitidas` de §23.3 PL-8)

| Clave | Nivel | Predeterminado | Qué hace |
|---|---|---|---|
| `planilla.finiquito.base_de_aguinaldo_y_bono14` | empresa, instalación | `max_vigente_o_promedio` | O `promedio_para_todos`. **Se quita** `salario_vigente_para_sueldo_fijo`. **Auditada** |
| `planilla.finiquito.periodo_anterior` | empresa, instalación | `ventana_o_historial` | **[§26.2]** Qué se presume del período anterior de aguinaldo y Bono 14 sin prueba de pago: `ventana_o_historial`, `siempre` o `solo_ventana`; siempre con aviso. **Auditada** |
| `planilla.finiquito.divisor_anual` | empresa, instalación | `365` | `365` o `360`; los dos con días calendario. **Auditada** |
| `planilla.finiquito.prestaciones` | empresa, instalación | sin cambio | Lo excluido sale en la constancia como «**se liquida fuera de este documento**» (abogado C14), y la contingencia lista a quienes tienen alguna prestación excluida |
| `planilla.finiquito.dias_para_pagar` | empresa, instalación | `0` | Entero 0–30. Días después de la fecha de fin antes de `finiquito_sin_pagar`. No auditada |
| `planilla.vacaciones.empresa_agricola_art_134` | empresa, instalación | instalación `segun_condicion`; la pantalla de configuración propone `si` cuando `datos_patronales.actividad_predeterminada = 'agricola'` | `si` / `no` / `segun_condicion`. **Auditada** |
| `planilla.antiguedad.dias_de_hueco_que_no_cortan` | empresa | nulo (= el hueco no se evalúa) | Entero ≥ 0. **Auditada**. La cifra la propone el abogado (P-40) |
| `planilla.antiguedad.dias_de_hueco_minimo` | instalación | nulo | El tope de instalación: la empresa puede subir `dias_de_hueco_que_no_cortan`, nunca bajarlo de aquí (un hueco mayor que no corta favorece al trabajador). Lectura como la de embargos: si la empresa queda bajo el tope, se usa el tope y se avisa |
| `planilla.provisiones.indemnizacion_en_contratos_a_plazo` | empresa, instalación | `false` | Con `false`, el paso 8 del motor no provisiona indemnización a `plazo_fijo` ni `obra_determinada`. Rige para provisiones nuevas. **Auditada**. Va en PL-5 (o PL-5b) |
| `planilla.embargos.combinaciones_permitidas` | instalación | **`['adicional']`** | Cambia el predeterminado de §23.3 PL-8 (P-29) |

**Avisos nuevos** (sin cifras; en la ficha que corresponda y, los marcados con *, en la contingencia de PL-12):
`antiguedad_por_revisar`* (hay una relación anterior en la empresa y la propuesta no hereda la antigüedad, o el hueco no se
evaluó), `vacaciones_pendientes_mayores_a_5_anios`, `contrato_verbal_no_permitido`* (sin contrato escrito, puesto con
`clase_de_trabajo` distinta de `domestico` y condición con actividad distinta de `agricola`, y la relación pasa de
`contrato_verbal_dias_max`), `modificacion_sin_enviar_a_dgt`, `terminacion_antes_del_plazo`* (despido injustificado de un contrato
a plazo fijo o de obra; art. 84, §26.5), `prestacion_post_mortem_fuera_del_sistema`* (causa muerte;
Constitución art. 102 p y CT art. 85), `terminacion_con_posible_inamovilidad`* (por persona con `es_madre`),
`finiquito_sin_pagar`* (relación terminada sin finiquito pagado pasados `dias_para_pagar`; también con
`finiquito.habilitado = false`, con el texto de §23.4.6), `embargo_activo_en_terminacion` («informe al juzgado la terminación
y retenga solo lo que la orden alcanza»), `saldo_de_deuda_sin_cubrir`*, `constancia_firmada_sin_adjuntar`.
`indemnizacion_fuera_del_sistema`* se amplía a: despido injustificado o **indirecto** de un indefinido; terminación antes del
plazo (art. 84); «fin de plazo» de una relación con `posible_contrato_indefinido`.

**Errores nuevos:** `causa_no_corresponde_al_contrato` (relación `indefinido` con causa `fin_de_plazo_u_obra`, en
`TerminarRelacion` y en el lote: se quita del lote o se le pone otra causa), `confirmacion_de_inamovilidad_requerida`.

**Reportes** (sección Reportes: imprime y exporta):
- «Certificado de trabajo (art. 87)», PDF por relación: entrada (`antiguedad_desde` y `fecha_de_inicio`), salida, clase de
  trabajo (puesto) y salario ordinario del último período; eficiencia, comportamiento y causa **solo si el trabajador lo pide**
  (casillas y texto al imprimir; no se guardan). Permisos `planilla.trabajadores.ver` y `planilla.montos.ver`.
- «Constancia de liquidación»: deja de decir «no incluido» (abogado C14); **sin** cláusulas de renuncia ni «nada se me
  adeuda» (CT art. 12, Constitución art. 106). Se vuelve a imprimir igual desde los datos congelados del recibo y de
  `computos_de_finiquito` (§23.7.7, punto de la versión de la plantilla).
- Contingencia (PL-12): suma los avisos con * y a quienes tienen alguna prestación excluida.

**Permisos:** adjuntar la constancia firmada, acción especial nueva `planilla.planillas.adjuntar-constancia` (no lo cubre
`.crear` ni `.aprobar`; se asigna como cualquier otro permiso). Lo demás usa los de §23.4.7.

**Auditoría:** `CorregirAntiguedad` y la autorización de descuento (`corregir`, permanente en `planilla.trabajadores`, con el
motivo); adjuntar o anular la constancia firmada (`corregir`/`anular` en `planilla.planillas`); la confirmación de
inamovilidad en el detalle de cada `cerrar`; los cambios de las configuraciones auditadas los registra el core.

**Casos de referencia (§23.4.8), ajustes** (los recalcula el contador antes de programar):
- Caso 1: se quita la variante «meses de 30» (Q1,311.78). Con divisor 360 las vacaciones eran Q665.00 (con §26.6 son Q672.31) (ya usaban días
  calendario). La variante de P-31 se borró (§26.7).
- Caso 2: supuesto escrito: **el aguinaldo 2025 se pagó el 50 % en diciembre** y el Bono 2025 completo en julio. Se agrega la
  línea de aguinaldo del período 2024-12-01 (relación desde 2025-03-01 a 2025-11-30: 275 días; 4,200 × 275 ÷ 365 = Q3,164.38;
  ya pagado Q1,582.19; **Q1,582.19**). Total con 365: Q3,966.03 + Q1,582.19 = **Q5,548.22**. Variante 360 con días calendario:
  aguinaldo 4,200 × 46 ÷ 360 = Q536.67; Bono 14 4,200 × 199 ÷ 360 = Q2,321.67; vacaciones 140 × (15 × 321 ÷ 360 − 5) =
  Q1,172.50; período anterior: 4,200 × 275 ÷ 360 = Q3,208.33 menos lo que la prueba fije como pagado en diciembre. La
  empresa del caso 2 tiene `empresa_agricola_art_134 = no`.
- Pruebas obligatorias nuevas: baja el 15 de enero con el 50 % del aguinaldo anterior pendiente; baja el 10 de julio con el
  Bono 14 anterior sin pagar; sueldo fijo con aumento y con rebaja a mitad del período (`max`); vacaciones del caso 2 sin
  redondear los días (Q1,146.85 y no Q1,146.60); recontratación en labor permanente después de un finiquito de temporada
  (hereda la antigüedad y lo pagado de la cadena abona); recontratación temporal con las cuatro condiciones (corta, sin aviso
  de hueco); `causa_no_corresponde_al_contrato` en el lote; lote sin la confirmación de inamovilidad (error); secretaria de una
  finca con `empresa_agricola_art_134 = si` (ventana de 3 meses).

**Pasos (§23.5), cambios:** PL-CR suma `antiguedad_desde`, `fecha_de_celebracion`, `condiciones.fecha_de_envio_a_dgt`, las
claves `contrato_verbal_*`, la escala del art. 67 con `antiguedad_desde`, `CorregirAntiguedad`, los avisos de contrato (C7,
C8) y el renombre por migración nueva (un commit propio). PL-5 (o PL-5b) suma
`planilla.provisiones.indemnizacion_en_contratos_a_plazo`. PL-8 cambia `combinaciones_permitidas` y las reglas del finiquito
de P-32. PL-FT suma §23.7.3, §23.7.5 (cómputos, recibos, autorización) y §23.7.6; ya no espera al contador en P-31, P-33 y
P-34, sí el cotejo de X-1, X-2, X-6 y R5 con el DCA. PL-FTc suma el adjunto de la constancia, el certificado del art. 87, la
casilla de inamovilidad y la pestaña Cómputo con `salario_alternativo`. PL-10 toma la `fecha_de_fin` del finiquito y de la
ordinaria para la baja en la planilla electrónica del IGSS (abogado R8). PL-13 suma las columnas de saldos iniciales. PL-12
suma los avisos con *.

**Anotado para la fase 2 (indemnización):** la bonificación incentivo entra en el cálculo de la indemnización (Decreto 78-89
reformado por el Decreto 37-2001; abogado R7); el Bono 14 cuenta para el art. 82 (Decreto 42-92 art. 4; contador 10); los
finiquitos anteriores de la cadena no abonan indemnización (§23.7.4, condición 4).

**Anotado para PL-1b:** un asueto anual de empresa usado más de un año puede ser condición adquirida (art. 20): aviso al
inactivarlo (abogado R9).

#### 23.7.7 Pendientes

| # | Para | Qué | Mientras tanto |
|---|---|---|---|
| 1 | **Dueño** | P-29: ¿quitar `excluyentes` del todo, como pide el abogado, en vez de dejarla solo para Soporte? | Conservada, cerrada en la instalación (`['adicional']`) |
| 2 | **Dueño** | P-31: ¿debe desaparecer por completo la opción de los 150 días? | **Cerrada: BORRADA del todo.** Respuesta del dueño (2026-12-15), §26.7 |
| 3 | Abogado | P-40: días de hueco que no cortan la antigüedad y, en una empresa de actividad permanente, cuándo deja de subsistir la causa de un contrato de temporada | El hueco no se evalúa y se avisa siempre |
| 4 | Abogado | ¿Corta la antigüedad una renuncia o despido justificado con finiquito pagado seguida de recontratación temporal? (crítica de §23.7.4) | No corta (lectura literal de la condición 2) |
| 5 | Abogado y contador | ¿Cuántos períodos atrás de aguinaldo y Bono 14 se consideran «no prescritos» en el finiquito? | El inmediato anterior siempre; los más antiguos solo con historial o saldo inicial |
| 6 | Abogado | Límite de los descuentos voluntarios en el finiquito (art. 96): ¿el mismo porcentaje que el embargo común (`embargo_comun_max_pct`) o uno propio? | El de `embargo_comun_max_pct` |
| 7 | Abogado | Contrato verbal: monto del art. 27 para obra (`contrato_verbal_obra_monto_max`) | El aviso solo mira los días |
| 8 | Dueño y `seguridad` | ¿Se registra el embarazo o la lactancia (dato sensible de salud) para el aviso de inamovilidad? | **Sí, en el paso nuevo PL-EL** (respuesta del dueño, 2026-12-15, §26.7). Mientras tanto, la casilla de confirmación al terminar y el aviso por `es_madre` |
| 9 | Contador | X-1, X-2, X-6 y R5: artículos de los Decretos 76-78, 10-2012 y 42-92, y de la inembargabilidad, contra el DCA | Antes de programar PL-FT |
| 10 | Contador | X-3: la recaudación del IGSS la regula el **Acuerdo 1421** (art. 4, exclusiones). §22 cita el Acuerdo 1118 en el riesgo «No se puede reportar al IGSS» y en las fuentes: cotejar si allí sigue vigente (inscripción) o se cambia | Se cita el 1421 en lo de bases |
| 11 | Abogado | X-4: el diario de vacaciones es promedio por día calendario × 15 días hábiles (práctica); R4 dice que no cambia el resultado | Práctica del MINTRAB |
| 12 | Abogado | C7: ¿los 15 días del art. 28 son hábiles o calendario? | Calendario (lo prudente) |
| 13 | `seguridad` | Revisión de los adjuntos nuevos (constancia firmada, autorización de descuento) y de la columna actualizable de `recibos` en planilla cerrada | En la revisión del paso PL-FT |
| 14 | Dueño | Reimpresión «igual» de la constancia: (a) desde los datos congelados o (b) guardar el PDF emitido al aprobar en `core.archivos` | **a, con condiciones** (respuesta del representante, 2026-12-15, §26.7 punto 7): cifras solo de lo congelado, cada impresión en la auditoría con la leyenda «Reimpresión, copia de la constancia emitida el dd-mm-aaaa» y versión congelada del texto. Se programa en PL-FTc (corregido el 2026-12-15, §34) |
**Respuesta del dueño (2026-12-15)** (texto completo en §26.7): **nº 2** (P-31) se **borra del todo**: salen la clave `planilla.finiquito.vacaciones_con_minimo_de_dias`, el aviso `vacaciones_bajo_minimo_de_dias` y la rama de `vacaciones.ts`, y las entradas de auditoría que ya existen se conservan; P-31 queda cerrada. **nº 8**: **sí** se registrarán el embarazo y la lactancia, en el paso nuevo **PL-EL** (servidor y cliente, revisado por `seguridad`, con permiso propio), solo la fecha del aviso a la empresa, la fecha probable o real del parto y la fecha de fin de la lactancia, nunca el diagnóstico; mientras PL-EL no exista sigue la casilla de confirmación al terminar. **nº 14**: pasó al especialista y al representante (§26.7 punto 7).

### 22.12 PL-0a programado (2026-12-08)

Lo que quedó en código y lo que se decidió al programar (el contador cotejará la columna `fuente` de la semilla en la
revisión del paso):

- **Módulo** `planilla` (`dependeDe: ['terceros']`, `usaTablasDe: ['bancos']`; `cultivos` y `ganaderia` se suman cuando
  existan sus módulos, porque el registro exige que estén instalados). Permisos `planilla.parametros.ver` y
  `planilla.parametros.gestionar` (`soloSuperacceso`).
- **Migraciones** del módulo: `0000_cifras_de_la_ley` (las cinco tablas) y `0001_semilla_de_cifras_2026` (`--custom`);
  Drizzle numera desde 0, así que no son `0001`/`0002`. En el core, `0039_superacceso_de_la_transaccion` crea
  `core.es_superacceso_de_la_transaccion()` y `politicasDeSoloAgregarPorSoporte()` (`core/base-datos/politicas-de-soporte.ts`)
  arma la política de `insert`.
- **Semilla no sembrada** por no tener cifra acordada: `embargo_adicional_con_alimentos_pct` (PL-8, abogado laboralista),
  `provision_indemnizacion_fiscal_pct` y `umbral_bancarizacion` (§18). La clave existe y soporte la carga cuando el contador
  la confirme. Las demás van con vigencia `2026-01-01`.
- **Versión asignada por el sistema**: soporte no escribe la versión; la base calcula 1 o la siguiente de la misma cifra y
  vigencia, y la bitácora de superacceso guarda lo que valía antes.
- **Quita de asueto**: un `quita` sobre un asueto **fijo** rige desde su fecha en adelante (se repite cada año) y uno de
  Semana Santa solo en su propia fecha; un `agrega` rige solo en su día. Para cada fecha manda la versión mayor.
- **API**: `GET/POST /planilla/parametros`, `…/salarios-minimos`, `…/circunscripciones`, `…/suspension`, `…/asuetos`
  (GET con `?fecha=` da lo vigente ese día; sin fecha, el historial) y `GET …/asuetos/calendario?anio=`.
- **Para PL-5**: `LectorDeCifras` (parámetro, salario mínimo, circunscripción y escala por fecha y versión) y
  `CalendarioLaboralDePlanilla` salen de `composicion/cifras.ts`.

### 22.13 PL-1 programado (servidor)

- Datos patronales (una fila por empresa, aviso de empresa no inscrita en el IGSS), fiestas locales (por localidad con alcance; una fiesta anual por localidad y una por fecha), conceptos con la matriz de naturalezas corregida, siembra perezosa de los de ley, ciclos entre bases, ajuste de afectaciones con permiso y motivo y Excel sin afectaciones. La auditoría de los tres recursos es permanente (migración 0003).
- La forma `formula` se rechaza hasta PL-2; las dos naturalezas de especie se siembran inactivas.
- Pendiente: aviso `localidad_sin_fiesta_local`, aviso de no inscrita según trabajadores activos (PL-3), uso del concepto en condiciones (PL-3) y pantallas (PL-1c).

### 22.14b PL-2 programado (servidor)

- `dominio/formula/`: analizador a mano (fichas y descenso recursivo, corta por 300 caracteres, 64 nodos y 8 niveles mientras analiza), evaluador en enteros escalados a cuatro decimales (`bigint`; la mitad se aleja del cero; resultado en centavos, negativo o fuera de `numeric(14,2)` da `formula_resultado_invalido`), `usos`, referencias entre conceptos por código y orden de cálculo topológico (`ordenDeCalculo`, para PL-5). El árbol de la base se lee con un esquema Zod de profundidad acotada en `infraestructura/persistencia/arbol-de-formula.esquema.ts` (el dominio no importa Zod).
- `CrearConcepto` y `EditarConcepto` aceptan la forma `formula` (`formulaTexto`; el árbol y `usa_afiliacion` se derivan): la fórmula nombra conceptos por código, deben existir y no cerrar un ciclo con las bases ni con otras fórmulas (`formula_con_ciclo`); no se cambia el código de un concepto que una fórmula nombra ni se elimina (`concepto_en_uso`). Excel lleva la columna «Fórmula».
- `POST /planilla/conceptos/probar-formula` (permiso `planilla.conceptos.ver`, 30 por minuto y usuario, 429 `demasiadas_pruebas_de_formula`): evalúa solo con los datos de ejemplo del cuerpo; si faltan, devuelve `faltantes` y `resultado: null`. Sin migración (las columnas ya existían).
- La profundidad 8 cuenta el árbol: una suma de más de 8 sumandos seguidos (`a+b+c+…`) la excede; se agrupa con `max`/`min` o con conceptos intermedios.

### 22.14 PL-PU programado (servidor)

- **Tablas** `planilla.puestos` y `planilla.conceptos_de_puesto` (migración 0004; la 0005 pone `planilla.puestos` en la auditoría permanente). El nombre es único por empresa sin importar mayúsculas ni tildes (`puestos_nombre_unico`); el departamento (FK compuesta a `empresas.departamentos`, que además debe estar activo) es opcional. Los `check` de la base repiten las reglas de unidad por tipo de pago, destajo sin salario y horas con jornada parcial.
- **Casos de uso**: `CrearPuesto`, `EditarPuesto`, `InactivarPuesto`, `ReactivarPuesto`, `EliminarPuesto`, `ListarPuestos`, `ObtenerPuesto` y `ProponerPuesto` (clase de trabajo, contrato y conceptos de oficio según el tipo de pago; con sueldo no se propone clase). Sin `conceptos` en la solicitud, al crear se proponen los de oficio (sueldo: sueldo ordinario; jornal: jornal; destajo: destajo; mixto: jornal y destajo) y al editar se dejan los que tiene. `EditarPuesto` no cambia si está activo: eso es de inactivar y reactivar (cada uno deja su rastro). Eliminar queda auditado con el puesto completo; el rechazo por condiciones (`puesto_en_uso`) llega con PL-3 por la llave `no action`, que la base traduce a «en uso» (hay que sumar su mensaje en `errores-de-postgres.ts`).
- **Conceptos admitidos** (`dominio/conceptos-de-puesto.ts`): solo ingresos; no el ISR, ni la especie (comida y vivienda), ni los de forma `sistema` (bonificación, séptimo, asueto, suspensión sin IGSS); uno inactivo solo si el puesto ya lo tenía. Los de sistema salen en el DTO como `conceptosDeSistema`, de solo lectura y calculados (`dominio/conceptos-de-sistema-del-puesto.ts`): la bonificación siempre, el séptimo salvo con sueldo, y el asueto salvo con sueldo por mes o quincena (con sueldo sin unidad, solo la bonificación: no se adivina).
- **Avisos** (no bloquean; vienen en la respuesta de crear, editar y la ficha): `periodo_de_pago_mayor_al_legal` (manual con pago mensual) y `puesto_bajo_minimo` (el salario de la unidad en que se paga, comparado en centavos con el mínimo vigente hoy de la actividad en cada circunscripción; con jornada parcial se prorratea por las horas contra las 44 de la diurna; por hora se divide el diario entre 8, 7 o 6 según la jornada; si no hay mínimo cargado, no se avisa). El segundo habla del salario: solo lo ve quien tiene `montos.ver`.
- **Montos** (`planilla.montos.ver`, permiso nuevo del módulo): el proyector único `proyectarMontosDelPuesto` deja en `null` el salario, su unidad y los valores y cantidades. Escribirlos sin el permiso da `montos_sin_permiso` (400); editar sin ver montos conserva los del puesto.
- **Excel**: plantilla, exportar e importar piden además `planilla.montos.ver` (decisión de PL-PU: el Excel siempre lleva montos y la exportación no puede filtrarse por quien la pide). Los conceptos no se importan (se proponen los de oficio); al exportar salen en una columna de texto informativa.
- **Rutas** `/planilla/puestos`: lista, `GET /propuesta?tipoDePago=`, ficha, `POST`, `PUT`, `POST /:id/inactivar`, `POST /:id/reactivar`, `DELETE` y el intercambio. Pendiente: pantallas (PL-PUc), `AplicarPuestoACondiciones` y `CondicionesVigentesDelPuesto` (PL-3), el aviso `puesto_inactivo` al crear condiciones (PL-3).

### 22.15 PL-3: correcciones tras la revisión de Opus

- **Excel de trabajadores** (S9): `GET/POST /planilla/trabajadores/{plantilla,exportar,importar}`. Cada fila importada pasa por el alta rápida de una persona (con DPI reutiliza a la de Terceros; sin DPI o nueva, la crea): puesto, grupo y localidad por nombre, sexo, municipio de vecindad y fecha de nacimiento obligatoria (P-24); los montos salen del puesto. No trae cuenta bancaria, afiliación ni declaración de mayoría de edad: se hacen en pantalla. Exportar pide además `planilla.montos.ver` (lleva el salario de la condición actual), saca la cuenta siempre enmascarada y nunca el DPI.
- **Contrato de `montos.ver`**: `planilla-montos-contrato.api.prueba.ts` toma las rutas GET del propio módulo y falla si a quien no tiene el permiso le llega un salario.
- **Especie de alimentos** (C1): `consentimientoEn` es una fecha AAAA-MM-DD y solo se admite en condiciones de actividad `agricola` (`especie_no_admitida`).
- **Ajustar exige `montos.ver`** (§21.2): sin él no se cambia el tipo de pago, la jornada ni la lista de conceptos del puesto.
- **Auditoría de trabajadores**: `planilla.trabajadores` pasa a recurso sensible con `planilla.montos.ver` (su rastro lleva las condiciones con salario); la cuenta ya va enmascarada.
- **Idempotencia**: el alta rápida y `POST /planilla/puestos/:id/aplicar` llevan `claveDeIdempotencia` (uuid, obligatoria). La respuesta se guarda en `planilla.operaciones_idempotentes` (migración 0008, solo agregar) y un reintento recibe lo mismo; la clave de otra operación da 409.
- **Avisos de la condición** (`avisosDeCondicion` al crear el trabajador, crear o corregir una condición): `periodo_de_pago_mayor_al_legal`, `salario_bajo_el_minimo` (solo con `montos.ver`; `localidad_sin_departamento` si no hay circunscripción) y los de inscripción en el IGSS. El aviso de Datos patronales solo sale si hay al menos un trabajador activo que el usuario ve.
- **Editar la ficha** (`PUT /planilla/trabajadores/:id`) ya no cambia la afiliación al IGSS: sigue por `…/afiliacion`, con motivo.

### 22.16 PL-3 programado

Decisiones del paso, tras la segunda revisión de Opus:

- **Eliminar una condición** (`EliminarCondicion`): la anterior vuelve a regir hasta el fin de **la relación de la condición eliminada** (no de la última de la persona). La localidad y el grupo de la ficha y de sus relaciones solo se reubican si esa es la última relación; en una relación ya terminada no se toca lo que rige la vigente.
- **Localidad de un grupo de pago** (§5.10): la revisión «¿hay condiciones de otra localidad?» no puede depender del alcance de quien edita. Es la función `planilla.grupo_con_condiciones_de_otra_localidad(grupo, localidad)` (migración 0009, `security definer`, empresa de `app.empresa_id`, solo un booleano, sin `execute` para `public`).
- **Funciones `security definer`** de PL-3: `posibles_duplicados`, `tercero_con_trabajador_activo` (la usará Terceros para avisar antes de inactivar a quien cobra; hoy solo la prueba la llama) y la anterior. Cada una tiene su prueba con dos cuentas (`planilla-funciones-de-alcance.api.prueba.ts`): aislamiento por cuenta y empresa, alcance de localidad de quien consulta y privilegios.
- **Reingreso y montos**: `IniciarRelacion` y `CrearCondicion` exigen `planilla.montos.ver` (`montos_sin_permiso`), porque la condición copia el salario del puesto y permite ajustarlo. Alternativa pendiente (P-25): permitir el reingreso a quien no ve montos copiando el puesto sin ajustes, como dice §21.2; se hará si algún cliente separa ambos permisos.

### 22.17 PL-4 programado

Decisiones del paso:

- **Migraciones**: 0010 (generada: planillas, intervinientes, novedades, recibos, líneas y costos) y 0011 (a mano: exclusiones `planillas_sin_traslape` y `recibos_sin_traslape`, disparadores `security definer` con SQLSTATE `AR010` y alta de `planilla.planillas` y `planilla.novedades` en la auditoría permanente). El período del recibo se guarda como dos fechas y la exclusión usa un `daterange`.
- **Períodos**: una planilla ordinaria es siempre un período completo del grupo (semanal y catorcenal desde el ancla; quincenal 1-15 y 16-fin; mensual). Las complementarias llevan fechas propias.
- **Novedades**: `dias` valen 0.5 o 1 y a lo más un día por persona y fecha; las horas suman la jornada ordinaria y las extra hasta `jornada_total_max_horas`; las de monto exigen `planilla.montos.ver`. Se anotan intervinientes solo desde la ruta de la planilla; la del celular (`/campo`) no los crea.
- **Descartar**: el caso de uso solo borra borradores; el disparador también deja borrar calculadas para el descarte de PL-6. Anular una novedad ya tomada por una planilla se rechaza (`novedad_tomada`).
- **Pendiente de otros pasos**: agregar o quitar trabajadores (PL-5/PL-6), `origen` cuadrilla y `asistente_id` (PL-CU), llaves de `descuento_programado_id` (PL-7) y de `labor_id` (PL-CU).

### 22.18 PL-5 programado (motor de cálculo, dominio puro)

El motor vive en `servidor/src/modulos/planilla/dominio/calculo/` y **no consulta nada**: `calcularRecibo(entrada)` recibe datos
planos (`EntradaDeCalculo`: tramos de condición, conceptos, novedades, asuetos, cifras de la ley, configuración, acumulados del
mes) y devuelve un recibo o «sin recibo». `CalcularPlanilla` (PL-6) arma la entrada con `LectorDeCifras`, el calendario laboral y
la configuración, y guarda el resultado. Dinero en centavos enteros; días, horas y cocientes como **fracciones exactas**
(`fraccion.ts`, `bigint`) que se redondean una sola vez por línea (half up): así `(4 + 4/6) × Q250/30 = Q38.89`.

Decisiones del paso:

- **Días** (`calendario-de-calculo.ts`, `dias.ts`): mensuales y quincenales con el mes comercial de 30 días (el 31 no cuenta y el
  último día de febrero cuenta hasta el 30; las partes de un mes suman siempre 30); semanales y catorcenales con días reales;
  `planilla.calculo.dias_por_mes = reales` usa los reales en todos. Sueldo: días pagados = días en la relación − ausencias que bajan
  (injustificada, sin goce, suspensión). La suspensión del IGSS no baja su primer día (Acuerdo 410). Jornal, destajo y mixto: días
  laborados de las novedades (por fecha, jornal más un día si hubo tarea, máximo uno) más permisos con goce; sin nada devengado no
  hay recibo (`jornalero_sin_dias`).
- **Séptimo** (`septimo.ts`): por semana de trabajo cuyo último día cae en el período; `min(base ÷ divisor, base ÷ días laborados)`,
  proporcional. La base es lo devengado en la semana por días, tareas y horas (salario ordinario y extraordinario; sin asuetos, sin
  montos únicos ni la bonificación). Las novedades de antes del período (`novedadesPrevias`) completan la semana que cruza dos
  planillas y el recibo avisa `septimo_entre_periodos` (quincenal o mensual con jornaleros). No aplica a sueldo por mes, quincena o
  semana (D22-4).
- **Asuetos** (`asuetos.ts`): una línea por asueto del período dentro de la relación, con el promedio diario de la semana anterior
  (si no trabajó, el salario diario de la condición; sin salario, cero); medio día paga la mitad. `novedadesPrevias` debe traer las
  de **la semana de trabajo anterior a la de cada asueto**. Quien llama arma la lista `asuetos` con el calendario de ley y la fiesta
  de la localidad de la persona.
- **Bonificación** (`bonificacion.ts`): parámetro mensual ÷ 30 por día pagado de cada tramo (laborado, séptimo, asueto, permiso con
  goce; en sueldo, los pagados), jornada parcial completa o proporcional a las horas contra 44, tope del mes: mensual menos
  `aplicadoEnElMes` de la bonificación. El motor la crea siempre (concepto de sistema), sin asignarla.
- **`monto_mensual`** (C10, el ISR): valor × días del tramo en la relación ÷ divisor mensual, con el mismo tope del mes
  (`tope-mensual.ts`; no se reduce por ausencias).
- **Suspensión sin IGSS** (`suspension.ts`): salario diario × días × porcentaje del escalón de la antigüedad (meses cumplidos a la
  fecha de la novedad), hasta `meses cubiertos × 30` días menos `diasYaCubiertos` de la misma suspensión; sin escalón o sin salario
  no hay línea; el recibo avisa `suspension_sin_cobertura_igss`.
- **Cuotas** (`cuotas.ts`): IGSS laboral, IGSS patronal, IRTRA e INTECAP solo si `cotiza_igss` (afiliado y empresa `inscrita` o
  `en_tramite`); con empresa `no_inscrita` no se retiene (D22-19). C16: con `planilla.contingencia.cuotas_omitidas = provisionar` y
  sin cotizar, la línea `provision_cuotas_omitidas` suma las cuatro cuotas (naturaleza nueva `provision_cuotas_omitidas`, concepto
  de sistema `PROV_CUOTAS_OM`; migración 0012 del check de naturalezas).
- **Provisiones** (`provisiones.ts`): aguinaldo y bono 14 a 1/12 de la base ordinaria, vacaciones 15/360, indemnización fiscal
  (`ninguna` o `fiscal`). **Bases** (`bases.ts`) sumando según la foto de afectaciones de cada línea; la del ISR resta el IGSS laboral.
- **Porcentajes y fórmulas** (`dependientes.ts`): en el orden topológico del catálogo, con lo ya calculado; las variables
  `base_*` y `devengado` son «lo calculado hasta ese concepto».
- **Descuentos** (`neto.ts`): IGSS, ISR y luego los de la condición por su orden en el recibo; el neto nunca queda negativo y lo que
  no cupo va a `pendienteNoDescontado`. Los embargos y la prelación completa son de PL-8.
- **Avisos** (`avisos.ts`, sin cifras): `sin_igss`, `afiliado_sin_numero`, `empresa_no_inscrita_en_igss`, `inscripcion_en_tramite`,
  `salario_bajo_el_minimo` (promedio por día laborado contra el mínimo de la jornada, con especie hasta el 30 % solo con actividad
  agrícola y nunca la ventaja económica), `localidad_sin_departamento`, `septimo_entre_periodos`, `suspension_sin_cobertura_igss`,
  `dias_sin_dpi_excedidos` (P-15: días previos del año + días pagados > `planilla.sin_dpi.dias_por_anio`) y
  `novedad_fuera_de_la_relacion`. Los de la ficha (datos incompletos, permiso de trabajo, menor, plazo de pago) los suma PL-6.
- **Configuración** nueva en `configuracion.ts`: `dias_por_mes`, `provisiones.indemnizacion`, `contingencia.cuotas_omitidas`,
  `septimo.dias_de_la_semana`, `bonificacion.jornada_parcial` y `sin_dpi.dias_por_anio` (empresa e instalación; las que cambian un
  cálculo legal, auditadas).
- **Contrato para PL-6**: `aplicadoEnElMes` suma lo de las otras planillas del mismo mes calculadas o aprobadas (no anuladas),
  no solo las aprobadas; si no, la planilla de cierre retiene de más. El séptimo de la semana que acaba después del período
  se paga en la planilla donde termina la relación (último tramo antes del fin del período), proporcional a lo laborado.
- **Pendiente de otros pasos**: calcular y guardar (PL-6, con la lectura de cifras y el cálculo de `aplicadoEnElMes`,
  `diasYaCubiertos` y `diasSinDocumentoPrevios`), prelación y embargos (PL-8), reparto del costo (`reparto-de-costo`, PL-11),
  vacaciones gozadas del jornalero y C6 (vacaciones en el promedio). El permiso con goce del jornalero ya se paga en PL-5
  (`permisos-con-goce.ts`: línea de sistema con la tarifa por día; sin tarifa, aviso `permiso_con_goce_sin_tarifa`).
- **Correcciones de la revisión de PL-5**: el monto mensual (ISR, C10) se reparte con los días reales del mes cuando no hay mes
  comercial y la última planilla del mes retiene lo que falte (la suma del mes da el monto exacto); el sueldo de mes o quincena
  se compara con el mínimo diario × 365/12; el asueto del sueldo semanal no suma días pagados; una incapacidad del IGSS en
  varias novedades seguidas cuenta un solo inicio (se mira si otra novedad cubre el día anterior).

## 24. PL-6 programado (2026-12-09)

Calcular, ajustar línea, aprobar, anular y complementaria, con lo decidido al programar (todo lo de negocio es configurable
y el valor del diseño es el predeterminado).

- **Rutas** (cada una con el permiso de su acción): `POST planillas/:id/calcular` y `/volver-a-borrador`
  (`planilla.planillas.calcular`), `PATCH planillas/:id/recibos/:reciboId/lineas/:lineaId` (`planilla.planillas.ajustar-linea`),
  `POST /aprobar` (`planilla.planillas.aprobar`), `POST /anular` (`planilla.planillas.anular`), `POST /complementaria`
  (`planilla.planillas.crear`), `GET /recibos` y `GET /cambios-desde-la-ultima` (`planilla.planillas.ver`). Calcular, ajustar y
  aprobar exigen además `planilla.montos.ver` (código `montos_sin_permiso`); quien no ve todas las localidades y grupos de la
  planilla no puede calcular, aprobar ni anular (`planilla_fuera_de_alcance`, función `planilla.recibos_de_la_planilla`).
- **Calcular** lee las personas con relación y condición en el período (en una complementaria, solo las que tienen novedades
  pendientes y sin conceptos asignados), arma la `EntradaDeCalculo` con la ley vigente a la fecha de devengo, corre el motor y
  reemplaza los recibos, líneas, bases, avisos y el costo por destino y localidad. Recalcular conserva el número de cada recibo.
  Los jornaleros sin recibo se informan aparte y la planilla sin ningún recibo responde `planilla_sin_recibos`. La cifra
  `provision_indemnizacion_fiscal_pct` solo se pide cuando `planilla.provisiones.indemnizacion` es `fiscal` (soporte la carga
  cuando el contador la confirme, §18).
- **Intervinientes (S1)**: quien calcula, quien ajusta y los autores de los cambios desde la última planilla aprobada del grupo
  (altas, cuenta, salario, novedades de monto, ajustes) quedan anotados; la ficha de cambios los lista con su fecha.
- **Aprobar**: no aprueba quien calculó ni intervino, salvo `planilla.aprobacion.misma_persona` (queda marcado en la planilla);
  con recibos bajo el mínimo pide un motivo de 10 a 300 caracteres (`planilla.aprobacion.exigir_motivo_bajo_minimo`) y con
  días sin DPI pasados del plazo, otro (`exigir_motivo_sin_documento`); la fecha de devengo debe caer en un período contable
  abierto (`exigir_periodo_abierto`, pregunta a Contabilidad por el mediador). Auditoría `autorizar` y evento
  `planilla.planilla_aprobada` en la misma transacción.
- **Anular** una aprobada: motivo, fecha contable (hoy por omisión) en período abierto, recibos invalidados, novedades libres,
  auditoría `anular` y evento `planilla.planilla_anulada`. Una planilla pagada no se anula (`planilla_con_pagos`). Descartar
  ahora también sirve para una calculada (con auditoría `eliminar`); volver a borrador deja la auditoría `corregir`.
- **Eventos**: líneas agregadas por concepto, destino y localidad (las de provisión y las que cancelan una provisión, por
  trabajador, C2) y totales en centavos; `moduloDeRubro` queda en `null` hasta el reparto por labor (PL-11).
- **Complementaria de un jornalero (corrección, 2026-12-09)**: el séptimo y el asueto dependen de toda la semana, así que la
  complementaria los **recalcula con la semana completa** (novedades que ya tomó la ordinaria aprobada más las olvidadas) y paga
  solo la **diferencia contra lo que ya pagaron las planillas aprobadas o pagadas** de esa semana (función
  `planilla.septimo_y_asueto_ya_pagados`, sin alcance de localidad). Nunca paga menos que la ley: la diferencia no baja de cero y,
  si el séptimo ya estaba completo, no hay línea. La bonificación sigue a los días que se pagan: el día olvidado más los días
  de séptimo que faltaban (el asueto no suma días otra vez). Caso: ordinaria de 5 días (jornal Q550, séptimo Q91.67, bonificación
  Q48.61); la complementaria del 6.º día paga jornal Q110, séptimo Q18.33 (660 ÷ 6 = 110 menos 91.67) y bonificación Q9.72 (1.17
  días); entre las dos, 7 días de bonificación (Q58.33). Si el séptimo ya pagado fue ajustado a mano, la diferencia es contra lo
  pagado. El divisor y la bonificación siguen siendo los configurados (5 o 6 días; `septimoDiasDeLaSemana`). Pendiente de
  confirmar con el contador: que el séptimo de una semana se complete con una complementaria y no se deje a cuenta de la planilla
  siguiente.
- **Ajustar una línea recalcula lo que depende de ella (corrección, 2026-12-09)**: después de cambiar el monto se recalculan la
  cuota laboral del IGSS, el IGSS patronal, IRTRA, INTECAP, la cuota omitida, las provisiones y los porcentajes y fórmulas de la
  condición (el ISR de la fase 1 es `monto_mensual` y no depende de las líneas), con el motor y la entrada de esa persona. Las
  líneas ajustadas antes siguen fijas; los descuentos se aplican otra vez al neto y un ajuste que dejaría el neto negativo se
  rechaza. El aviso `salario_bajo_el_minimo` se decide otra vez con las líneas nuevas. **Recalcular la planilla descarta los
  ajustes** y la respuesta de calcular trae `ajustesDescartados` (cuántas líneas ajustadas había) para avisarlo. Si la empresa
  provisiona la indemnización y falta `provision_indemnizacion_fiscal_pct`, calcular responde
  `planilla_provision_indemnizacion_sin_cifra`, que dice qué cifra cargar o que se puede poner la configuración en «ninguna».
- **Aún no**: agregar o quitar trabajadores a mano de una planilla, `jornadas_sin_repartir` (PL-CU), la revisión del mes
  declarado al IGSS (PL-10) y validar con el contador la ventana de días de la misma suspensión.

### 22.19 PL-0ac programado (pantalla de Soporte → Parámetros legales, 2026-12-14)

Solo cliente; no cambia el servidor ni agrega migraciones. Ruta `/plataforma/parametros-legales` (solo superacceso y sin empresa
activa), con su entrada en el grupo Soporte del menú del core (como Plantillas de cheque de Bancos); la página y las rutas viven
en `cliente/src/modulos/planilla/` (`soporte-del-modulo.ts`).

- **Una página con cinco pestañas** (Cifras, Salarios mínimos, Circunscripciones, Suspensión sin IGSS, Asuetos), con flechas,
  Inicio y Fin. Cada una muestra **lo que rige en una fecha** (hoy por omisión; la consulta es del servidor, `?fecha=`) o el
  **historial completo**; los asuetos solo tienen historial (la ruta no filtra por fecha). En celular, tarjetas de una columna,
  sin tabla ancha. Lo corregido lleva la marca «Corrección» (versión mayor que 1).
- **Las cifras se leen por su nombre** («IGSS, cuota laboral», no `igss_laboral_pct`), con su unidad (%, quetzales, horas, días,
  meses) y sin ceros de sobra; los selectores van por nombre. Departamentos con nombre desde un catálogo del cliente (22 códigos
  del INE) porque `/geografia` pide empresa y Soporte no la tiene.
- **Agregar** abre una ventana por tabla. Valida lo que falta o tiene mal formato (acepta la coma decimal) antes de molestar al
  servidor, y mientras se escribe avisa **qué rige hoy** para esa misma cifra y si **ya existe con la misma vigencia** (entonces
  la nueva la corrige). Al enviar pide una **confirmación con resumen** (qué, valor, desde cuándo, qué corrige, que aplica a todas
  las cuentas y que no se borra). La versión nunca se escribe: la asigna el servidor.
- **Escala de suspensión**: una vigencia nueva trae la escala completa, así que la ventana tiene una fila por escalón, un botón
  «Partir de la escala que rige» y rechaza una antigüedad repetida (sería una corrección escondida). Se envía **un escalón por
  solicitud** (el servidor no tiene lote).
- **Lógica pura con pruebas**: `edicion-de-cifra.ts`, `tarjetas-de-cifras.ts`, `contexto-de-alta.ts`, `fecha-de-hoy.ts`
  (`*.prueba.ts`, 17 casos).

**Pendientes que deja**
- **Lote atómico para la escala**: si falla el escalón 3 de 5 la escala queda incompleta y, como la lectura toma la vigencia más
  reciente entera, puede regir incompleta. La pantalla lo dice y explica cómo completarla, pero lo correcto es un `POST` de la
  escala completa en una transacción (servidor).
- **Calendario de asuetos del año para Soporte**: `/planilla/parametros/asuetos/calendario` pide empresa activa; con una ruta
  `/plataforma/…` la pestaña Asuetos mostraría también los que ya calcula el core y el efecto de lo cargado.
- **Catálogo de departamentos para Soporte** en el servidor (hoy copiado en el cliente) y que `circunscripciones` devuelva el
  nombre.
- No se probó en el navegador (sin `npm run dev` por regla); `pruebas-qa` debe recorrer las cinco pestañas en celular, modo
  oscuro y teclado.

## 25. PL-1c programado (2026-12-14)

Pantallas de Conceptos, Datos patronales y Fiestas locales (cliente, sin cambios en el servidor).

- **Menú** (sección Administración, cada una con su permiso `.ver`): «Conceptos» y «Datos patronales». Las fiestas locales no tienen
  entrada propia: son una sección de Datos patronales, visible solo con `planilla.fiestas-locales.ver` (así el usuario sin ese permiso
  no dispara una consulta que el servidor rechaza). Excel de conceptos y de fiestas con `AccionesDeIntercambio`.
- **Conceptos, lista**: tarjetas ordenadas como el recibo (ingresos, descuentos, aportes patronales, provisiones; luego «lugar en el
  recibo» y nombre), con buscador (código, nombre y nombre del recibo, sin importar tildes), filtro por tipo y «Ver inactivos».
  Marcas: «De ley» (concepto de sistema), «Afectaciones ajustadas» y «Depende del IGSS» (la fórmula usa `afiliado_igss`, S8.8). Los de
  sistema no se eliminan (sin botón); eliminar pide confirmación y, si el servidor lo rechaza por uso, el aviso indica inactivarlo.
- **Conceptos, formulario en página** (`FormularioDeConcepto`, `CamposDeConcepto`, `CamposDeCalculoDeConcepto`): la **naturaleza** se
  elige en un selector agrupado por tipo y el **tipo se deduce** de ella (menos clics y sin combinaciones incoherentes; el servidor
  valida igual). No se ofrecen las naturalezas que solo pone el motor. Solo se piden los datos que la forma de calcular necesita
  (`camposQueAplican`); lo demás se manda vacío. La base «suma de conceptos» es una lista de casillas con los otros conceptos (por
  nombre). Un concepto de sistema muestra un aviso y solo deja cambiar nombre, código, lugar en el recibo, impresión y activo.
  El orden en el recibo se propone de diez en diez después del último.
- **Editor de fórmula** (`EditorDeFormula`, `PanelDePruebaDeFormula`; lógica en `edicion-de-formula.ts`): texto con contador de 300
  caracteres, botones de funciones (`min`, `max`, `redondear`, `si`) y tres selectores que agregan un dato del motor, una cifra de ley
  (`param.*`) o el código de otro concepto. «Probar fórmula» (también con Enter) manda la fórmula sin datos: el servidor responde qué
  datos usa y la pantalla los pide uno por uno (con su explicación); la siguiente prueba da el resultado en quetzales. Los errores del
  analizador (con su posición), de división entre cero, de resultado inválido y del límite de 30 pruebas por minuto se muestran tal
  cual bajo el editor. Nunca se prueba con un trabajador real. Si la fórmula usa `afiliado_igss`, se sugiere probar con 1 y con 0.
  Enter dentro del editor no envía el formulario del concepto.
- **Afectaciones**: la tarjeta «Qué afecta este concepto» (solo en edición) lista las seis bases con Sí/No, el motivo del ajuste y las
  `advertencias` fijas que manda el servidor. «Ajustar» (permiso `planilla.conceptos.ajustar-afectaciones`, oculto en los de sistema)
  abre una ventana con seis interruptores y el motivo (10 a 300, con contador); quitar la cuota del IGSS muestra el texto del
  Reglamento (Acuerdo 1421, art. 4); antes de enviar se confirma con un resumen de lo que pasa a contar o deja de contar y que queda en
  la bitácora. Al ajustar, solo se reemplaza el concepto de la tarjeta: lo escrito en el formulario no se pierde.
- **Datos patronales**: formulario de una sola tarjeta. Según el estado de la inscripción pide el número patronal y la fecha de
  inscripción (inscrita), la fecha de trámite (en trámite) o nada (no inscrita); sin INTECAP pide el motivo. Los avisos de la empresa
  que manda el servidor (`avisos`) salen arriba, en un recuadro amarillo. Al pasar de inscrita o en trámite a **no inscrita** se pide
  confirmar, porque desaparece el IGSS laboral de los recibos y hay que recalcular las planillas sin aprobar. Sin el permiso de editar,
  el formulario queda desactivado y sin botón.
- **Fiestas locales** (`SeccionDeFiestasLocales`): tarjetas por localidad y nombre; la ventana pide la localidad (selector por nombre
  con las localidades de Empresas, solo si el usuario tiene `empresas.localidades.ver`; si no, conserva la de la fiesta), el nombre, si
  se repite cada año (mes y día) o es de una sola fecha, y «solo medio día». El mes se ofrece en orden de calendario, no alfabético.
- **Pruebas** (`*.prueba.ts`, 41 en Planilla del cliente): edición de conceptos, filtros y orden, edición y prueba de fórmulas,
  datos patronales, fiestas locales y una prueba de contrato que compara el catálogo de naturalezas del cliente con la matriz de
  `servidor/.../dominio/naturalezas.ts` (mismas claves, mismo tipo, mismas «solo de sistema»).
- **Pendiente**:
  - Un endpoint `GET /planilla/conceptos/naturalezas` que entregue el catálogo (clave, tipo, nombre, si es de sistema) quitaría la
    copia del cliente; mientras tanto la prueba de contrato avisa si se separan.
  - La lista de variables y cifras de ley del editor de fórmula también está copiada (`vocabulario-de-formula.ts`); si soporte agrega
    una clave de parámetro, hay que sumarla ahí (el servidor la acepta igual).
  - Datos patronales no muestra el aviso «no inscrita con trabajadores activos» más allá del que ya manda el servidor (PL-3 lo afina).
  - Falta el aviso `localidad_sin_fiesta_local` (lo trae el servidor cuando exista) y el uso del concepto en condiciones (PL-3c).
  - Probar en el navegador de punta a punta (`pruebas-qa`): editor de fórmula en el celular, el selector agrupado de naturalezas y la
    ventana de ajuste.

## 26. PL-PUc programado (2026-12-14)

Pantallas de Puestos en `cliente/src/modulos/planilla/` (servicio `puestos.api.ts`; carpetas `puestos/` en `componentes` y `composables`). Se escribieron a mano, como las de Conceptos, porque el servidor ya existía y el formulario es propio; el generador de recursos no cubre «solo cliente».

- **Rutas** (menú Planilla, sección administración): `/planilla/puestos` (lista), `/nuevo`, `/:puestoId` (ficha) y `/:puestoId/editar`.
- **Lista**: tarjetas por nombre con insignia del tipo de pago, cada cuánto se paga, departamento y (con `montos.ver`) el salario; filtros de texto (nombre o departamento, sin tildes), tipo de pago e inactivos; estados vacíos distintos para «no hay puestos» y «ninguno coincide». Excel (importar y exportar) solo se ofrece con `planilla.montos.ver` además del permiso propio, porque el servidor lo exige y el archivo lleva salarios.
- **Formulario** (tres tarjetas): datos del puesto (nombre, funciones con contador, departamento si el usuario ve Empresas, actividad —propuesta desde los datos patronales si puede verlos—, clase de trabajo, naturaleza de la labor, destino del costo), cómo se paga (tipo de pago, periodicidad, salario y unidad solo con `montos.ver` y sin destajo, jornada y horas semanales con la parcial) y conceptos por omisión. Clase de trabajo y naturaleza de la labor empiezan sin elegir y son obligatorias (§22.13: el formulario las pide siempre). En un puesto nuevo, al elegir el tipo de pago se pide `GET /propuesta` y se llenan la clase (si la hay) y los conceptos de oficio, conservando valores ya escritos; al editar no se reemplazan los conceptos. La unidad del salario se ajusta al tipo (solo ofrece las que el servidor admite). Los conceptos que suma el usuario salen del catálogo de ingresos activos que no calcula el motor ni son especie (ayuda; el servidor decide); los de sistema (bonificación, séptimo, asueto) se ven de solo lectura con la nota de que la lista exacta se confirma al guardar. Sin `montos.ver` se mandan montos en `null` y el servidor conserva los del puesto.
- **Ficha**: avisos del servidor (`avisos`, en recuadro ámbar), datos, conceptos por omisión y los de sistema, y «Quiénes lo ocupan» (condiciones vigentes con su salario, y «Ajustada» o «Igual al puesto»; resumen «N personas ocupan este puesto; M con condiciones ajustadas»). Esa tarjeta solo se pide y se muestra con `planilla.puestos.aplicar` (es el permiso de la ruta `condiciones-vigentes`). Acciones: Editar, Inactivar (confirma diciendo que quienes lo ocupan siguen igual), Reactivar y Eliminar (confirma; si lo usa alguna condición el servidor lo rechaza y el mensaje dice que lo inactive).
- **Selectores**: por nombre, salvo periodicidad, unidad del salario y jornada, que llevan su orden natural.
- **Pruebas** (`*.prueba.ts`, 21 nuevas): edición de puestos (ida y vuelta, destajo sin salario, coma decimal, sin montos, propuesta, conceptos que se pueden sumar, unidades) y detalles, ocupantes y filtros.
- **Pendiente**:
  - «Aplicar a condiciones vigentes» (ventana con las condiciones, fecha, qué llevar y resumen) queda en PL-3c, junto con el enlace de cada ocupante a la ficha del trabajador (hoy es solo texto).
  - Los departamentos se leen de `/empresas/departamentos` con un tipo propio del servicio de Planilla (los módulos del cliente no se importan entre sí); si Empresas agrega un campo que Planilla necesite, hay que sumarlo.
  - Un puesto nuevo no ofrece cambiar los conceptos de sistema por unidad (con sueldo por semana el asueto aparece al guardar); un endpoint de propuesta que reciba la unidad lo afinaría.
  - Probar en el navegador de punta a punta (`pruebas-qa`): el formulario en el celular, el cambio de tipo de pago con la propuesta, y un usuario sin `montos.ver`.

## 25. PL-7 programado, servidor (2026-12-14)

Recibos en PDF y la planilla del período, con lo decidido al programar (todo lo de negocio es configurable y el valor del
diseño es el predeterminado). Sin migración: no hay tablas nuevas, solo lectura de los recibos que ya guarda PL-6.

- **Rutas** (todas con `proteger({ permiso })`, `Cache-Control: private, no-store` y límite de 10 solicitudes por minuto por
  usuario en el PDF y en el Excel, error 429 `demasiados_impresos_de_planilla`, S17):
  - `GET /planilla/planillas/:planillaId/recibos.pdf[?trabajadorId=]` (`planilla.planillas.ver` **y** `planilla.montos.ver`, código
    `montos_sin_permiso`): un PDF carta, un recibo por hoja, con la fuente Noto Sans y `pdfkit` (sin enlaces, imágenes ni
    archivos incrustados; los textos pasan por `textoParaElPdf`). Sale solo con los recibos que el usuario ve por su localidad y
    su grupo (la base los limita). No se guarda: se dibuja al pedirlo, **fuera de la transacción**, de a uno por vez.
  - `GET /planilla/reportes/planilla-del-periodo/:planillaId` (`planilla.reportes.ver` y `montos.ver`) y `…/exportar`
    (`planilla.reportes.exportar` y `montos.ver`; Excel de dos hojas: «Planilla» con una fila por recibo, un concepto por
    columna y la fila de totales, y «Datos» con la empresa, el grupo y el período). La ruta del reporte es esta y no
    `/planilla/reportes/*` genérica: PL-12 agrega los demás reportes de §13 bajo `/planilla/reportes/<nombre>`.
- **Permisos nuevos**: `planilla.reportes.ver` y `planilla.reportes.exportar` (§10.1). Sin `montos.ver` el reporte y el PDF
  responden 400 en vez de salir en blanco: son todo dinero. La prueba de contrato de montos lo espera así.
- **Contenido del recibo**: encabezado con la razón social (o el nombre) y el NIT de la empresa (orden del mediador
  `empresas.obtener_datos_de_empresa`), número `<recibo>-<año>`, trabajador con su código y su puesto, período, grupo, fecha de
  pago y días pagados; ingresos y descuentos con cantidad × valor y monto; totales con **neto a recibir**; firma o huella con la
  leyenda de conformidad. Solo líneas de conceptos con `imprimir` y de monto distinto de cero; las provisiones nunca salen; los
  aportes de la empresa solo si la configuración lo pide. Avisa «no afiliado al IGSS: no se descontó la cuota laboral» (columna
  `afiliado_igss`) o «la empresa no cotizó…» (`cotiza_igss` falso). Los avisos internos del cálculo (`avisos`) no se imprimen.
  Un recibo largo sigue en otra página con el encabezado repetido.
- **Estados**: una planilla anulada nunca se imprime (`planilla_no_imprimible`); en borrador o calculada sale con la leyenda roja
  «VISTA PREVIA: la planilla todavía no está aprobada…» y la empresa puede prohibirlo.
- **Tope**: más recibos que `maximo_por_solicitud` responde `demasiados_recibos_para_el_pdf`; el recibo de una sola persona
  (`trabajadorId`) siempre se puede pedir. Un trabajador sin recibo en la planilla es 404.
- **Configuración** (empresa e instalación, no auditada porque no cambia un cálculo ni apaga un control):
  `planilla.recibos_pdf.maximo_por_solicitud` (200; 1 a 500), `.permitir_sin_aprobar` (verdadero), `.copias` (1 o 2: original
  y copia de la empresa), `.mostrar_aportes_patronales` (falso) y `.leyenda_de_conformidad` (texto de hasta 300).
- **Reporte**: las columnas son los conceptos que aparecen en algún recibo, primero ingresos, luego descuentos, aportes y
  provisiones, cada grupo por `orden_en_recibo`; las sumas se hacen en centavos enteros (nunca `parseFloat`). A diferencia del
  recibo, el reporte incluye aportes y provisiones y los conceptos que no se imprimen.
- **Código**: casos de uso en `aplicacion/casos-uso/impresion/` (`GenerarRecibosEnPdf`, `ConsultarReporteDePlanilla`,
  `ExportarReporteDePlanilla`); contenido puro en `aplicacion/impresion/` (`boleta-de-pago.ts`, `reporte-de-planilla.ts`,
  `hojas-del-reporte.ts`); dibujo en `infraestructura/pdf/`; consulta `ConsultasParaImprimirDrizzle` (suma al recibo el código,
  el puesto y el nombre de cada concepto); composición en `composicion/impresion.ts`.
- **Para el cliente (PL-7c)**: botón «Imprimir recibos» en la ficha de la planilla y «Recibo» en la ficha del trabajador (abrir
  `recibos.pdf` en otra pestaña; manejar 400, 422 y 429 con su mensaje), y el reporte (tabla con conceptos en columnas, totales y
  «Exportar a Excel»). Permisos del cliente: `planilla.planillas.ver`, `planilla.reportes.ver` y `.exportar`; los botones también piden `montos.ver`.
- **Pendiente**: imprimir el reporte en PDF (hoy la pantalla se imprime desde el navegador); «Recibos para firmar» del celular y
  el retiro con reparto son de PL-9; el libro de salarios y los demás reportes de §13 son de PL-12; si la empresa quiere dos
  recibos por hoja (ahorro de papel) se agrega como configuración cuando lo pida; el contador debe confirmar que la leyenda de
  conformidad por omisión sirve como constancia de pago (no hay validación fiscal de este texto).

### 25.1 PL-7 programado, cliente (2026-12-14)

- **Pantalla**: Reportes → «Planilla del período» (`/planilla/reportes/planilla-del-periodo?planilla=<id>`; la ruta y el menú piden `planilla.planillas.ver`, porque el selector usa la lista de planillas, y la pantalla además `planilla.reportes.ver` y `montos.ver`). Selector de planilla (la más reciente primero, con número, grupo, período y estado; la elegida queda en la dirección), cifras de arriba (recibos, devengado, descuentos, neto, aportes), tabla con conceptos en columnas agrupadas por tipo, columna del trabajador fija y totales al pie. Se desliza dentro de su tarjeta, no la página; «Imprimir» usa el navegador con encabezado de empresa.
- **Botones**: «Exportar» (con `planilla.reportes.exportar`) y «Imprimir recibos» (con `planilla.planillas.ver` y `montos.ver`; abre el PDF en otra pestaña y, si el navegador la bloquea, lo descarga). Se bloquean mientras se genera para no gastar el límite de 10 por minuto. Sin `montos.ver` la pantalla explica qué permiso falta. Las planillas en borrador o calculadas muestran un aviso de «vista previa» y las anuladas no ofrecen imprimir.
- **Reutilizable**: `usarImpresionDePlanilla().imprimirRecibos(planillaId, trabajadorId?)` queda listo para el botón de la ficha de la planilla y el «Recibo» de la ficha del trabajador, que se agregan cuando existan esas fichas (PL-6c y PL-3c todavía no están en esta rama).

## 26. PL-FT programado, servidor (2026-12-14)

- **Dominio** (`dominio/calculo/finiquito/`): cálculo puro con `Fraccion` y un solo redondeo por línea. Aguinaldo y Bono 14 por
  período (el en curso, el anterior y los anteriores mientras haya historial), con «ya pagado» del mismo
  `periodo_de_prestacion` a lo largo de toda la cadena de antigüedad; base `max(vigente, Σ ÷ 12)` con sueldo y doceava con
  jornal, destajo y mixto; vacaciones proporcionales menos las gozadas. Los recibos que cruzan el borde de la ventana se
  prorratean por días calendario (P-36). Pruebas con los casos 1 y 2 del diseño (14 pruebas).
- **Datos** (migraciones `0036_finiquitos`, `0037_proteccion_de_finiquitos` y `0038_vacaciones_compensadas_en_la_cadena`): tabla `computos_de_finiquito` (RLS por empresa,
  localidad y grupo; sin `update`), `periodo_de_prestacion` en novedades y líneas, único recibo de finiquito vigente por relación,
  recibo de un solo día, disparador hermano `proteger_relacion_con_finiquito` (`relacion_con_finiquito`) y cuatro funciones
  `security definer` que ven el historial de la persona sin el alcance de localidad y grupo.
- **Flujo**: `POST /planilla/planillas/finiquito` (`planilla.planillas.crear`) crea el borrador con el rango de fechas de fin
  (hasta 31 días); calcular, aprobar y anular usan las rutas de siempre. Un finiquito exige la ordinaria del grupo aprobada
  (P-35, opción a): quien aún tiene salarios, séptimos o novedades pendientes queda «sin recibo»
  (`finiquito_con_salarios_pendientes`); si nadie se puede liquidar, `422`. Las novedades de monto pendientes entran al recibo.
- **Terminar en lote**: `POST /planilla/trabajadores/terminar-en-lote` (`planilla.trabajadores.editar`), hasta 500 personas,
  una transacción, idempotente; pasa por `TerminarRelacion` y deja `cerrar` en la auditoría con `confirmoSinInamovilidad`
  (obligatorio, P-44). Errores `causa_no_corresponde_al_contrato` y `novedades_despues_del_fin`.
- **Evento**: `PlanillaAprobada` y `PlanillaAnulada` traen `tipo: 'finiquito'` y `relacionesLiquidadas` (trabajador, relación,
  causa y tipo de contrato).
- **Configuración**: `planilla.finiquito.{habilitado,prestaciones,base_de_aguinaldo_y_bono14,divisor_anual}` y
  `planilla.vacaciones.empresa_agricola_art_134` (empresa e instalación); (la opción `vacaciones_con_minimo_de_dias` se borró en §26.7). Todas auditadas (con `planilla.configuracion` como recurso de auditoría permanente).
- **Decisiones**: (1) la restricción de `lineas_de_recibo.periodo_de_prestacion` es más débil que la del diseño
  («naturaleza aguinaldo o Bono 14» equivale a «lleva período») para no romper líneas ordinarias con conceptos asignados por
  condición; el dominio sí exige el período en novedades y finiquito. (2) `salario_usado` guarda el monto del período antes del
  porcentaje con aguinaldo y Bono 14, y el salario diario con vacaciones. (3) `AnularTerminacion` rechaza con un error propio si
  la relación tiene finiquito vigente (el disparador queda de respaldo para la ruta directa).

### 26.1 Correcciones de la revisión de PL-FT (2026-12-14)

- **Ajustar una línea del finiquito sí se admite** (§23.4.7). Quien tiene historia anterior al sistema, o pagó un aguinaldo o un
  Bono 14 fuera de él, corrige la línea con motivo (`corregir` en la auditoría); se recalculan las cuotas del IGSS sobre lo que
  quedó. El cómputo (`computos_de_finiquito`) conserva lo que el sistema calculó y la constancia lo muestra con lo calculado,
  lo ya pagado y lo que se paga; la línea ajustada lleva el motivo. Se quitó `ajuste_no_admitido_en_finiquito`. (Sustituye la
  decisión (3) anterior, que había tomado quien programó sin respuesta del representante.)
- **IGSS en el finiquito.** Lo que cotiza (una novedad de monto o las vacaciones compensadas si la empresa cambió su
  afectación) lleva cuota laboral, IGSS patronal, IRTRA e INTECAP con el mismo paso del motor ordinario (`ContextoDeCuotas`);
  `cotiza_igss` ya no es `afiliado_igss` sino «afiliado y empresa inscrita». Se quitó el aviso
  `cuotas_del_igss_del_finiquito_por_revisar`.
- **Vacaciones de los años completos anteriores** (CT arts. 130, 133 y 136). El derecho nace al cumplir cada año y se goza
  después, así que los goces se cargan contra el saldo **más antiguo** que aún se reclama (primero en entrar, primero en
  salir): pagables = `max(Σ 15 días de los años completos (hasta 5) + derecho proporcional del año en curso − Σ goces desde el
  inicio de ese tramo, 0)`. `dias_pendientes_iniciales` guarda lo que queda de los años anteriores y `dias_gozados`, los goces
  que ya cayeron en el año en curso. Las vacaciones que un finiquito anterior de la cadena ya compensó abonan igual que un
  goce (`parametros.diasPagados` del cómputo, leído por `prestaciones_para_finiquito`, migración `0037`). Más
  antiguos que 5 años: aviso `vacaciones_pendientes_mayores_a_5_anios`. **Sin recibos desde el inicio de la antigüedad no se
  calcula ningún año anterior** (se evita pagar de más lo ya gozado fuera del sistema) y sale
  `vacaciones_de_anios_anteriores_por_revisar`; hasta que exista PL-13 (saldos iniciales) se corrige con el ajuste de línea.
  También `vacaciones_gozadas_sin_dias`.
- **Terminación individual** (`POST /trabajadores/:id/terminar`): exige `confirmoSinInamovilidad` (error propio
  `confirmacion_de_inamovilidad_requerida`; el esquema ya no usa `z.literal(true)`, que daba un 400 genérico, también en el
  lote) y rechaza `fin_de_plazo_u_obra` con un contrato indefinido (`causa_no_corresponde_al_contrato`).
- **Avisos del recibo de finiquito**: `indemnizacion_fuera_del_sistema` se amplía al despido injustificado de un contrato que
  se tiene por indefinido (`posible_contrato_indefinido`), al fin de plazo de un contrato que se tiene por indefinido (CT
  art. 26) y a la terminación del patrono antes del plazo; `terminacion_antes_del_plazo` (CT art. 84),
  `prestacion_post_mortem_fuera_del_sistema` (causa `fallecimiento`) y `relacion_anterior_sin_finiquito`.
- **Configuración y ficha**: `planilla.finiquito.dias_para_pagar` (0 a 30, empresa e instalación, no auditada) y aviso
  `finiquito_sin_pagar` en la ficha de la persona terminada cuya relación no tiene finiquito vigente pagado pasados esos días.
- **Novedades**: en una planilla de finiquito solo entran las de monto (`novedad_no_admitida_en_finiquito`).
  Una novedad de monto de aguinaldo o Bono 14 con su `periodo_de_prestacion` cuenta como pago a cuenta de ese período: el
  cómputo paga solo lo que falte (no se paga dos veces). Los descuentos que la empresa agrega en el finiquito se limitan: el
  neto nunca queda negativo y no se cobran contra aguinaldo ni Bono 14 (CT arts. 96, 99 y 100); lo que no cabe queda en
  `pendiente_no_descontado`. La prelación completa de embargos y préstamos sigue siendo de PL-8.
- **Terminación con `es_madre`** (P-44): la terminación individual (`avisosDeLaTerminacion`), la de lote (`avisos` por persona) y
  el recibo de finiquito llevan el aviso `terminacion_con_posible_inamovilidad`.
- **Constancia**: la fecha «hasta el» es la fecha de fin de cada persona y nombra la ordinaria aprobada que pagó esos
  salarios (`planilla ordinaria N/año`).
- **Cómputos por API**: `GET /planilla/planillas/:id/computos-de-finiquito` (`planilla.planillas.ver`): sin `montos.ver` el
  dinero va en `null` (prueba de contrato). PL-FTc saca de ahí la pestaña «Cómputo» con `salario_alternativo`.
- **Constancia de liquidación en PDF**: `GET /planilla/planillas/:id/constancias.pdf` (`planilla.planillas.ver` y
  `montos.ver`, como los recibos, con el mismo límite de solicitudes). Sale de los datos congelados del recibo y de los
  cómputos; no guarda nada, no lleva cláusulas de renuncia ni «nada se me adeuda». Solo para planillas de finiquito
  (`constancia_solo_de_finiquito`).
- **Pendiente, partido de PL-FT en el paso PL-FTa** (**confirmado por el representante del usuario el 2026-12-14**, §26.2; la
  revisión de `seguridad` de §25 fila 13 se hace con PL-FTa, que es donde entran los archivos subidos):
  1. Constancia firmada adjunta (`recibos.constancia_firmada_archivo_id`, permiso `planilla.planillas.adjuntar-constancia`,
     aviso `constancia_firmada_sin_adjuntar`) y `relaciones.autorizacion_de_descuento_archivo_id`: tocan archivos subidos
     (qpdf, `core.archivos`) y el disparador `proteger_planilla_cerrada`; piden la revisión de `seguridad` (§25 fila 13).
  2. Lista opcional de relaciones al crear la planilla de finiquito, con los errores `relacion_no_terminada` y
     `relacion_ya_finiquitada`: hay que guardar la lista (tabla o columna nueva, con RLS y clasificación de privilegios) para
     que el cálculo la respete; sin ella los dos errores no tendrían dónde lanzarse.
  3. `embargo_activo_en_terminacion`: depende de PL-8 (embargos). `isr_de_finiquito_por_revisar` volvió a PL-FT y está hecho (§26.2).
  4. Saldos iniciales de vacaciones y de aguinaldo/Bono 14 (PL-13); liberación de provisiones con `relacionesLiquidadas`
     (PL-CT); pantallas (PL-FTc); reportes (PL-12); pago (PL-9); validaciones X-1, X-2, X-6 (contador) y R5 (abogado).

### 26.2 Respuesta del representante: partición PL-FT / PL-FTa, período anterior y base de períodos cerrados (2026-12-14)

> **Corregido el 2026-12-15 (respuesta del representante, §35):** PL-FTc ya **no espera a todo PL-FTa**. Se une si cumple las condiciones **(a)** marca de proyecto, **(b)** reimpresiones con auditoría y leyenda de copia y **(c)** versión del texto congelada, que pasaron de PL-FTa a PL-FTc; el adjunto firmado, la autorización de descuento, la lista de relaciones y el aviso de embargo siguen en PL-FTa. Donde esta sección dice «PL-FTc depende de PL-FTa», léase «PL-FTc depende de PL-FT, PL-6c y las condiciones (a) a (c) de §26.2». El certificado del art. 87 se programa también en PL-FTc.

**Respuesta del representante del usuario (2026-12-14), PL-FT: partición PL-FT / PL-FTa, y aguinaldo y Bono 14 del finiquito**

*Resumen del dictamen del abogado laboral (2026-12-14):*
- **Veredicto: correcto con ajustes.** PL-FTa se puede separar mientras no haya pantalla (PL-FTc). Hoy nadie liquida con PL-FT, así que el riesgo legal es nulo.
- **Pueden esperar a PL-FTa** (riesgo bajo o ninguno):
  - **La constancia firmada adjunta.** Ningún artículo obliga a guardarla en digital; la prueba del pago es el original firmado (CT art. 30, Constitución art. 106).
  - **La autorización de descuento.** Hoy nunca se descuenta contra aguinaldo ni Bono 14 (CT arts. 96, 99 y 100; P-32).
  - **La lista de relaciones.**
  - **El aviso de embargo.** No hay tabla de embargos hasta PL-8.
- **No pueden esperar:**
  - **El aviso `isr_de_finiquito_por_revisar`.** Las vacaciones compensadas están gravadas y, si el patrono es agente de retención, responde solidariamente (Decreto 10-2012; el artículo lo coteja el contador).
  - **El certificado de trabajo del CT art. 87.** Es obligación en toda terminación, aunque la empresa no use el finiquito, y P-43 lo puso en PL-FT.
  - **Corrección al diseño:** el certificado lleva el salario ordinario **y extraordinario** del último período de pago, y «únicamente» lo que lista el artículo.
- **Defectos que el abogado confirmó (certeza alta):**
  1. **Período inmediato anterior.** Calcularlo siempre presume, sin prueba, que no se pagó fuera del sistema, y eso hace pagar dos veces.
  2. **Base con el salario de hoy.** El Bono 14 se mide con el promedio del año que termina en junio (Decreto 42-92 art. 2). El aguinaldo se mide con el período del 1 de diciembre al 30 de noviembre. Un aumento posterior no toca un período cerrado.
  3. **Más del 100 %.** Con divisor 360, un año completo da 365/360 (Q4,200 → Q4,258.33). Con 365 pasa lo mismo en los años bisiestos.
- **Prescripción:** dos años (CT art. 264). Mirar dos períodos atrás cubre lo exigible.

*Decisión:*

1. **Qué va en cada paso:**
   - **PL-FTa:** `constancia_firmada_archivo_id` con el permiso `adjuntar-constancia` y su aviso; `autorizacion_de_descuento_archivo_id`; la lista opcional de relaciones (`relacion_no_terminada`, `relacion_ya_finiquitada`); y el aviso `embargo_activo_en_terminacion`, junto con PL-8.
   - **Vuelven a PL-FT:**
     - el aviso `isr_de_finiquito_por_revisar`, que se activa si la condición tiene concepto ISR y hay vacaciones compensadas;
     - el certificado de trabajo del art. 87, en PDF con salario ordinario y extraordinario del último período de pago y nada fuera de lo que lista el artículo. Eficiencia, conducta y causa van solo si el trabajador las pide.
   - **Mientras PL-FTa no esté:** la constancia y la creación del finiquito muestran una línea fija: «Si la persona tiene embargo judicial, retenga lo que ordena el juzgado e infórmele la terminación».
   - **En la tabla de pasos:** PL-FTc depende de PL-FTa (corregido el 2026-12-15: de las condiciones (a) a (c) de este apartado, §34), y PL-8 depende de PL-FTa. No se abre el descuento sobre prestaciones sin el escrito guardado.
   - Esto ajusta P-43, que fue respuesta de este representante. No cambia ninguna decisión del dueño.
2. **Período anterior de aguinaldo y Bono 14.** P-37 sigue igual: lo no pagado se debe. Lo que se configura es qué se presume cuando falta prueba.
   - **Nueva clave `planilla.finiquito.periodo_anterior`** (empresa e instalación, auditada):
     - `ventana_o_historial` (**predeterminado**): el período se calcula si la fecha de fin cae en su ventana legal de pago, o si hay historial. Ventana del aguinaldo: 1 de diciembre a 31 de enero. Ventana del Bono 14: 1 a 15 de julio. Historial: recibos de la cadena desde el inicio de la parte liquidada, o saldo inicial de PL-13.
     - `siempre`: lo calcula siempre.
     - `solo_ventana`: lo calcula solo dentro de la ventana.
   - **Con historial y sin pago registrado:** se calcula y sale el aviso `prestacion_anterior_sin_pago_registrado`.
   - **Sin ventana ni historial:** no se calcula. Sale el aviso `periodo_anterior_sin_historial`, un aviso por período, que entra en la contingencia. La constancia dice «se liquida fuera de este documento» y se corrige con el ajuste de línea o con PL-13.
   - **Ninguna opción deja de avisar.**
   - `computoDelPeriodo` usa la misma prueba de historial que `faltaHistorial` usa para las vacaciones.
   - **Hasta dónde se mira hacia atrás:** es un parámetro de ley por vigencia que actualiza Soporte, con 2 períodos por omisión (CT art. 264). Pagar más atrás no es ilegal, pero no se presume.
3. **Base de los períodos ya cerrados a la fecha de fin:** `max(salario mensual de la condición vigente al último día del período × factor, Σ base ordinaria del período ÷ 12)`.
   - El período en curso usa el salario a la fecha de fin, como hoy.
   - Se mantiene `planilla.finiquito.base_de_aguinaldo_y_bono14` (`max_vigente_o_promedio` por omisión, o `promedio_para_todos`).
   - No se ofrece «salario de hoy para períodos cerrados».
   - **Para el arquitecto de datos:** el armador recibe las condiciones con su vigencia, no un único `salarioMensualVigente`.
4. **Tope del 100 %:** si la relación cubre el período completo, el factor es 1; si no, es `min(días ÷ divisor, 1)`.
   - Queda fijo porque las dos leyes dicen «100 %» (Decretos 42-92 y 76-78) y no hay nada que elegir.
   - P-34 se respeta igual: el divisor 360 nunca paga menos.
5. **Pruebas nuevas:**
   - baja el 15 de octubre con sueldo fijo y sin historial del período anterior: no lo paga y avisa;
   - baja el 10 de diciembre sin historial: lo paga, porque está en ventana;
   - baja el 10 de julio con el Bono 14 anterior sin pagar;
   - aumento en enero con baja en febrero: el Bono 14 del período anterior da 0 de residuo;
   - período completo con divisor 360 y con año bisiesto: exactamente el 100 %;
   - las tres opciones de `periodo_anterior`.

*Por qué:*
- Es la recomendación del especialista, con argumentos.
- Es lo conservador con el dinero: no paga dos veces lo que no se recupera.
- No cambia la deuda de ley (P-37) ni reportes ya cerrados.
- Las dos prácticas existen (empresas que pagan todo en Arrancar y las que pagan prestaciones fuera), así que queda configurable con aviso siempre.
- El certificado del art. 87 y el aviso del ISR son obligaciones legales baratas que P-43 ya ubicaba en PL-FT.

*Pendientes:*
- **Contador:** artículo del Decreto 10-2012 para el aviso del ISR, y cotejo X-1/X-2 (numeración del Decreto 76-78).
- **Arquitecto de datos:** condiciones por fecha para el armador, y la clave nueva.
- **Cotejo con el DCA:** CT arts. 87 y 264.

**Lo programado en PL-FT con esta respuesta (servidor):**
- **Períodos** (`dominio/calculo/finiquito/periodos-de-prestacion.ts`): el en curso siempre; el inmediato anterior según
  `planilla.finiquito.periodo_anterior` (ventana de pago o prueba de historial con `faltaHistorial`); los anteriores a ese solo con
  recibos de la cadena; ninguno más allá del parámetro de ley `finiquito_periodos_anteriores_max` (2 por omisión, migración
  `0039_periodo_anterior_del_finiquito`, fuente CT art. 264). Cada período sin calcular da `periodo_anterior_sin_historial`
  (con `aguinaldo` o `bono_14` y el inicio del período en el detalle); cada período anterior calculado sin pago registrado da
  `prestacion_anterior_sin_pago_registrado`. La constancia dice «se liquida fuera de este documento».
  El historial de relaciones y condiciones de la persona (salario por fecha de la cadena, aviso `relacion_anterior_sin_finiquito`) se
  lee con la función `security definer` `planilla.cadena_para_finiquito` (migración `0040`), sin alcance de localidad o grupo. La
  constancia toma lo que se paga de la línea del recibo: si se ajustó, muestra el monto ajustado, el calculado y el motivo.
- **Base por fecha** (`salario-por-fecha.ts`): `RelacionPorLiquidar.condiciones` trae todas las condiciones de la relación con
  su `vigenteDesde`; el período ya cerrado usa el salario de la condición que regía a su último día, el en curso el de la fecha
  de fin. Las vacaciones siguen con el de la fecha de fin.
- **Tope del 100 %**: factor 1 con el período completo; `min(días ÷ divisor, 1)` si no.
- **Aviso `isr_de_finiquito_por_revisar`**: la última condición tiene el concepto ISR y se pagan vacaciones compensadas.
  Todavía sin el artículo del Decreto 10-2012 (lo coteja el contador).
- **Certificado de trabajo (CT art. 87)**: `GET /planilla/relaciones/:relacionId/certificado-de-trabajo.pdf`
  (`planilla.trabajadores.ver` y `planilla.montos.ver`, mismo límite de solicitudes que los recibos) con `?eficiencia=`,
  `?conducta=` (hasta 300 letras) y `?causa=true`; solo relaciones terminadas (`certificado_de_relacion_vigente`); lleva entrada,
  salida, clase de trabajo (puesto) y salario ordinario y extraordinario del último período de pago de una planilla aprobada o
  pagada; no se guarda nada. Pantalla y botón: PL-FTc.
- **Línea fija del embargo**: la constancia y la respuesta de `POST /planilla/planillas/finiquito` (campo `advertencia`).
- **Anotado para otros pasos**: PL-FTa (lo de la fila de la tabla de pasos); PL-FTc muestra la `advertencia` al crear el
  finiquito y pone el botón del certificado; el cotejo del contador y del DCA sigue pendiente; la contingencia de PL-12 debe
  listar `periodo_anterior_sin_historial`; PL-13 (saldos iniciales) cuenta también como «historial» del período anterior.

### 26.x PL-FT: correcciones de la revisión (2026-12-14)

- Aguinaldo y Bono 14 (naturalezas `aguinaldo` y `bono_14`) ya no se asignan a una condición (`motivoDeNoAsignar`): se pagan con novedades de monto que llevan su `periodo_de_prestacion`, así el finiquito siempre las cuenta como pagadas.
- El salario de un período cerrado que cae en una relación anterior de la cadena de antigüedad se mide con las condiciones de esa relación (`RelacionPorLiquidar.condicionesDeLaCadena`, leídas por `condiciones-de-la-cadena.drizzle.ts`), no con el de hoy.

### 26.y PL-FT: segunda ronda de correcciones de la revisión (2026-12-14)

- **Cobertura por período** (`historialCubreDesde`): un período anterior de Aguinaldo o Bono 14 se calcula con `ventana_o_historial` solo si el historial empieza a más tardar en `max(inicio del período, antigüedad)`; el segundo anterior solo se calcula si el primero se calculó y está cubierto igual (que un recibo lo toque ya no basta). Lo que no se calcula sigue en `omitidos` y avisa `periodo_anterior_sin_historial`.
- **Vacaciones con más de 5 años** (`repartirGoces`): el derecho es el de todos los años completos desde la antigüedad y los goces son todos los de la cadena; lo que sobra del derecho son los pendientes (tope de 5 años, CT art. 136) y lo que sobra de los goces se carga al año en curso. Con historial incompleto, el goce del año en curso abona primero el derecho del año completo anterior y solo el resto se carga al proporcional en curso.
- **Certificado del art. 87**: el «último período» es el de la planilla ordinaria aprobada o pagada más reciente (desempate por número de planilla) y suma sus complementarias (`complementa_a`); ya no toma finiquitos, aguinaldos ni complementarias sueltas.
- **Pruebas de seguridad**: `planilla-finiquito-seguridad.api.prueba.ts` cubre `finiquito_deshabilitado` (crear y calcular), `planilla_fuera_de_alcance` (ve la planilla pero no la localidad) y el aislamiento entre empresas y cuentas de las cuatro funciones `security definer` de la 0024.
- **Pendiente**: la consulta del certificado (`ConsultasDelCertificadoDrizzle`) se prueba por su función pura de suma; el PDF no permite leer el período desde una prueba de API.

### 26.z PL-FT: tercera ronda de correcciones de la revisión (2026-12-15)

- **Salarios de la relación que se liquida** (`lector-de-relaciones-por-liquidar.drizzle.ts`): las condiciones de salario de la
  relación propia salen, igual que las de la cadena, de `planilla.cadena_para_finiquito` (sin alcance de localidad ni de grupo).
  Antes salían con RLS y, si la persona cambió de localidad dentro de la misma relación y quien calcula solo ve la nueva,
  `salarioMensualEn` caía en el salario de hoy para medir un período cerrado. Prueba:
  `planilla-finiquito-cadena-de-condiciones.api.prueba.ts` (un usuario que solo ve la localidad nueva obtiene los mismos
  cómputos que quien ve todo, con el Bono 14 cerrado medido con el sueldo de entonces).
- **`planilla.calculo.dias_por_mes` en las vacaciones** (§23.4.3, tabla C-2): el diario del sueldo fijo divide entre esa clave:
  30, o con `reales` los días del mes de la fecha de fin (el mismo criterio de `convencionDe`). Antes el dominio dividía
  siempre entre 30. Decisión del programador, **pendiente del cotejo del contador** (si con `reales` corresponde otro divisor).
- **Aguinaldo y Bono 14 en la condición (§26.x, primer punto)**: se **conserva** la restricción como decisión provisional del
  programador, sin volverla configurable: una configuración que la quite haría que el finiquito no cuente como pagado lo
  que se paga por condición (no lleva `periodo_de_prestacion`) y pagaría dos veces. **Pendiente**: consulta al
  `contador-guatemala` y luego al `representante-del-usuario`; si permiten pagarlos por condición, hay que diseñar antes cómo
  el finiquito reconoce ese pago por período. No se pudo consultar a los agentes desde este paso.
- **Preguntas de §26.3** (P-31, reimpresión de la constancia y registro de embarazo o lactancia): este paso no puede invocar
  al `representante-del-usuario`; quedan **en su cola** (`docs/modulos/diseno-planilla.md` §23.7.7 nº 2, 8 y 14) y su respuesta o
  escalamiento al dueño debe anotarse aquí como «Respuesta del representante del usuario (fecha)» antes de unir. Lo
  programado es reversible en los tres casos (§26.3; el nº 8 solo tiene la casilla `es_madre` y su aviso). **Resuelto el 2026-12-15 en §26.7.**

### 26.3 Preguntas del dueño que no bloquean PL-FT (2026-12-14, corregida el 2026-12-15)

La revisión de PL-FT pidió una respuesta o dejar escrito que no bloquean el paso. No hay respuesta del dueño ni del
representante todavía, así que **se dejan abiertas y se anota por qué no bloquean** (los tres casos son reversibles y
ninguno cambia cifras ya congeladas):

- **§23.7.7 nº 2 (P-31, opción de los 150 días):** `planilla.finiquito.vacaciones_con_minimo_de_dias` existe solo en la
  instalación, en `false`, auditada y con el aviso `vacaciones_bajo_minimo_de_dias`. Nadie la activa por accidente (solo
  Soporte), así que el riesgo legal es nulo. Si el dueño decide quitarla, se borran la clave, su aviso y la rama de
  `vacaciones.ts`, sin migración de datos.
- **§23.7.7 nº 8 (registrar embarazo o lactancia):** **no se registra**. Solo existe la casilla `es_madre` (ya prevista por
  PL-CR) y su aviso de inamovilidad; no se guarda ningún dato de salud. Si el dueño y `seguridad` aprueban registrarlo, es
  una columna y un paso nuevos que no tocan lo programado.
- **§23.7.7 nº 14 (reimpresión de la constancia):** se programó (a), desde los datos congelados del recibo. Es reversible:
  pasar a (b) (guardar el PDF al aprobar en `core.archivos`) es un paso aparte que no cambia las cifras ya congeladas.
- Siguen en la tabla de pendientes del dueño, ya sin bloquear la unión de PL-FT. **Corrige §26.z**, que pedía su respuesta
  «antes de unir»: lo que sí bloquea la unión son los dos puntos de §26.4.

**Respuesta del dueño (2026-12-15), que cierra lo de arriba** (texto completo en §26.7): **nº 2 (P-31)**: borrar del todo la opción de los 150 días; **nº 8**: sí se registrarán el embarazo y la lactancia, en el paso nuevo PL-EL, con solo la fecha del aviso, la fecha probable o real del parto y la fecha de fin de la lactancia, y avisa antes de terminar la relación (CT arts. 151 c y 153); mientras tanto sigue la casilla de confirmación; **nº 14**: lo pasó al especialista y al representante, que recomendaron la opción (a) con condiciones (§26.7 punto 7). Ya no hay preguntas abiertas de §26.3.

### 26.4 Lo que bloqueaba la unión de PL-FT (2026-12-15; resuelto en §26.6)

**Resuelto el 2026-12-15: ver §26.6.** Lo que sigue es el texto original de las dos preguntas.

Quien programó este paso no puede invocar a `contador-guatemala` ni a `representante-del-usuario` (no tiene la herramienta de
agentes). Las respuestas no existen, así que **no se inventan**: el coordinador debe obtenerlas antes de unir y anotarlas aquí
como «Respuesta del representante del usuario (fecha)».

1. **Aguinaldo o Bono 14 por condición.** Hoy `motivoDeNoAsignar` (`dominio/conceptos-de-condicion.ts`) no los deja asignar a una
   condición: se pagan con novedades de monto que llevan su `periodo_de_prestacion`. Es una **decisión provisional del
   programador** y quita algo que PL-3 y PL-3c permitían. No se hizo configurable porque quitarla haría que el finiquito no
   cuente como pagado lo que se paga por condición (sin `periodo_de_prestacion`) y pague dos veces.
   Preguntas: al contador, ¿se paga alguna vez el Aguinaldo o el Bono 14 como concepto fijo de la condición (por ejemplo en
   mensualidades)? Al representante, ¿se mantiene la restricción? Si se permite, antes hay que diseñar cómo el finiquito
   reconoce ese pago por período. Mientras tanto la restricción **se conserva** (es lo seguro: nunca se paga dos veces) y hay
   pruebas en `conceptos-de-condicion.prueba.ts`.
   **Ajuste (2026-12-15):** la restricción ya no alcanza a lo ya asignado (`yaEstaba`): una condición que pagaba Aguinaldo o
   Bono 14 se puede volver a guardar, y cuando el finiquito paga una de esas prestaciones y la última condición la tiene fija
   sale el aviso `prestacion_por_condicion_por_revisar` (también en la constancia) para descontarla con el ajuste de línea.
   La respuesta del contador y del representante sigue pendiente: quien programó no puede invocarlos.
2. **Divisor de las vacaciones con `planilla.calculo.dias_por_mes = reales`.** Con `30` el diario del sueldo fijo es
   `sueldo ÷ 30` (sin duda). Con `reales`, `divisorDelMes` (`finiquito/vacaciones.ts`) usa los días del mes de la fecha de
   fin, el mismo criterio que la planilla ordinaria usa para cada período; así el mismo sueldo da un diario distinto si la
   baja cae en febrero o en un mes de 31 días. Pregunta al contador: con `reales`, ¿el divisor es el del mes de la baja, el del
   último período pagado, o debe ser `30` siempre en la liquidación? Cambiarlo es una línea de `divisorDelMes` y su prueba
   (`finiquito-vacaciones-dias-por-mes.prueba.ts`), sin migración. La configuración por omisión (`30`) no se ve afectada.

### 26.5 Revisión de PL-FT: aviso del art. 84 y despido indirecto (2026-12-15)

- **Art. 84 (cosecha y obra):** `terminacion_antes_del_plazo` e `indemnizacion_fuera_del_sistema` salen con
  `despido_injustificado` en cualquier contrato que no sea `indefinido` (plazo fijo por `fecha` o por `hecho`, y obra
  determinada): si la terminación no fuera anticipada la causa sería `fin_de_plazo_u_obra`. La fecha pactada solo va en el
  detalle del aviso cuando la modalidad es `fecha`.
- **Despido indirecto (CT arts. 79 y 82):** no existe una causa que lo exprese en `CAUSAS_DE_FIN`; una renuncia con justa causa
  imputable al patrono queda como `renuncia` u `otra` y sale sin aviso de indemnización. **Pasa a otro paso** (cambio de
  datos para `arquitecto-de-datos`: causa `despido_indirecto` en el check de `relaciones_laborales`, el cliente y el aviso),
  anotado en la tabla de pasos como PL-FTd.

### 26.6 PL-FT: respuesta del representante a §26.4 y a los hallazgos abiertos, programada (2026-12-15)

#### Respuesta del representante del usuario (2026-12-15) a §26.4 y a los hallazgos abiertos de PL-FT

Dictámenes consultados: `abogado-laboral-guatemala` y `contador-guatemala`, los dos del 2026-12-15. Con ellos queda cumplido el cotejo del contador que pedía §26.4. Las numeraciones que hay que cotejar con el texto oficial del DCA son estas: ISR en el Decreto 10-2012, art. 70 o 72; Decreto 76-78, art. 4; CT arts. 25, 26, 84, 87 y 134.

**1. Aguinaldo y Bono 14 como concepto fijo de la condición (§26.4 nº 1).** **Se mantiene la prohibición** de `motivoDeNoAsignar` en las condiciones nuevas, y **no es configurable**.

- El anticipo se registra con una novedad de monto que lleva su `periodo_de_prestacion`.
- No se ofrecerá la opción de empresa «anticipo mensual de aguinaldo y Bono 14»; se queda solo con novedades.
- Lo ya asignado (`yaEstaba`) se acepta solo como transición. Además del aviso del finiquito, la planilla **ordinaria** saca el aviso `prestacion_mensualizada_riesgo_salarial` al calcular una condición que paga esas prestaciones como monto fijo, para que la empresa la corrija antes de liquidar.
- Resumen de los dictámenes:
  - Abogado: la ley fija las fechas de pago (Decreto 76-78, art. 2; Decreto 42-92, art. 3) y los derechos son irrenunciables (Constitución, art. 106; CT art. 12). Un inspector o un juez trata lo mensualizado como salario: la prestación se vuelve a deber y la base sube. Certeza media.
  - Contador: lo mismo. Además, el IGSS y la SAT pueden cobrar cuota y quitar la exención de ISR. Es correcto en lo legal, no solo prudente.
- Por qué: es lo correcto en lo legal y lo conservador con el dinero. No hay régimen ni rubro que obligue a pagarlas mensualizadas.

**2. Doble pago cuando una condición anterior de la cadena pagaba la prestación (hallazgo nº 3).** Se corrige la causa, sin tocar lo cerrado. Nada de esto es configurable.

- a) **Desde ahora**, al calcular, toda línea de naturaleza `aguinaldo` o `bono_14`, venga de donde venga, guarda su `periodo_de_prestacion`. El período se deduce de la fecha de fin del período de la planilla:
  - aguinaldo: del 1 de diciembre al 30 de noviembre;
  - Bono 14: del 1 de julio al 30 de junio.
- b) **No se migran** los recibos ya aprobados o pagados, porque están congelados. El lector del finiquito (`lector-de-relaciones-por-liquidar`) asigna el período **al leer** las líneas sin período, con la misma regla. `yaPagadoDelPeriodo` las cuenta, y la constancia las muestra como «pagado por condición».
- c) El aviso `prestacion_por_condicion_por_revisar` revisa **todas** las condiciones y líneas de la cadena de antigüedad que tocan los períodos calculados, no solo la última condición. El aviso sale siempre que haya una atribución así.
- Pruebas que se piden:
  - una condición anterior que pagaba Bono 14 fijo y la última que ya no lo paga: no se paga dos veces y sale el aviso;
  - lo mismo con una relación anterior de la cadena.
- Por qué: el contador pide corregir la causa y el abogado pide no migrar las líneas cerradas. Se toman las dos cosas: no se cambian registros ya hechos y no se pierde dinero que no se recupera (CT arts. 96, 99 y 100).
- `arquitecto-de-datos` revisa si a) necesita cambiar alguna columna o índice.

**3. «Fin de plazo u obra» antes de la fecha pactada (hallazgo nº 4).** **Se rechaza**, no solo se avisa. **No es configurable**: es un hecho jurídico.

- Con modalidad `fecha`, causa `fin_de_plazo_u_obra` y `fechaDeFin < fechaDeFinEstimada`, el sistema responde `causa_no_corresponde_al_contrato`. Esto vale en `TerminarRelacion` y en `TerminarRelacionesEnLote`.
- En el lote:
  - se lista a las personas que no calzan, igual que con los indefinidos;
  - se les puede poner otra causa a cada una (`mutuo_acuerdo` por escrito, `renuncia`, despido justificado, `despido_injustificado`) o quitarlas del lote;
  - los demás no se rechazan.
- Con `despido_injustificado` ya salen `terminacion_antes_del_plazo` e `indemnizacion_fuera_del_sistema`.
- Con modalidad `hecho` u obra no se compara la fecha. Es el caso de la cosecha que termina antes.
- En el caso inverso (`fechaDeFin > fechaDeFinEstimada`) sale el aviso `posible_contrato_indefinido` (CT art. 26), si todavía no sale.
- La ayuda de la pantalla (PL-FTc) recomienda pactar los contratos de temporada «por hecho» («hasta concluir la cosecha de …»).
- Prueba de lote: una fecha anterior a la pactada se rechaza, y la persona con contrato por hecho pasa.
- Resumen de los dictámenes:
  - Abogado: CT arts. 25 b) y 84. La constancia y el certificado del art. 87 dirían algo falso que el trabajador usa como prueba. Certeza alta.
  - Contador: llamarlo «vencimiento» esconde una contingencia que la NIIF para las Pymes (sección 21) obliga a revelar.
- Por qué: los dos especialistas coinciden. El dictamen del 2026-12-09 (C10 del finiquito) solo pedía un aviso, pero no era una decisión del dueño. Aquí se rompe un control y hay riesgo de demanda, así que corresponde bloquear.

**4. Divisor de las vacaciones compensadas (§26.4 nº 2, hallazgos nº 2 y nº 5).** En la liquidación, el salario diario es **siempre el mensual ÷ 30**, cualquiera que sea `planilla.calculo.dias_por_mes`. **No es configurable**: quien quiera pagar más usa el ajuste de línea con motivo.

- `dias_por_mes = reales` sigue rigiendo solo los períodos ordinarios.
- Se corrige también el promedio de la ventana del art. 134 (tres meses en lo agrícola y ganadero, un año en lo demás): (Σ de remuneraciones ordinarias y extraordinarias ÷ número de meses de la ventana, con los incompletos prorrateados) ÷ 30. Ya no se divide entre días calendario, que da ≈ ÷ 30.42.
- P-34 no cambia: divisor anual 365/360 y salario vigente o promedio.
- Pruebas:
  - bajas el 28 de febrero, el 31 de marzo y el 30 de abril con el mismo sueldo dan el mismo diario;
  - una ventana de 3 meses con sueldo constante da exactamente sueldo ÷ 30.
- Resumen de los dictámenes:
  - Abogado: los días del mes de la baja dan ÷ 31 en siete meses del año, una diferencia reclamable; `min(30, días)` es aceptable pero inconsistente.
  - Contador: ÷ 30 es la práctica del MINTRAB y de las firmas. Certeza media: es criterio administrativo, no un artículo expreso.
- Por qué: cualquier otro divisor paga de menos en algún mes o depende de la fecha. Nunca debe pagarse menos que con ÷ 30.

**Estado:** con estas cuatro respuestas quedan resueltos los dos bloqueos de §26.4 y los hallazgos de la revisión. No se escala nada al dueño. Él puede revisar en especial el punto 1: PL-3 y PL-3c permitían pagar estas prestaciones por condición, aunque no era una decisión suya.

#### Lo programado

- **Divisor** (`finiquito/vacaciones.ts`, `fechas.ts`): `DIAS_DEL_MES_EN_LA_LIQUIDACION = 30`; el promedio es `(Σ ÷ mesesDelRango(ventana)) ÷ 30`, con los meses contados por meses aniversario hacia atrás desde la fecha de fin (corregido en §26.7: antes contaba el mes calendario completo como 1 y daba 3.033 meses con un fin a mitad de mes), para que un sueldo constante dé exactamente sueldo ÷ 30. El caso 1 de §23.4.8 pasa de Q655.89 a Q670.47 en vacaciones (§26.7); el caso 2 no cambia. `diasPorMes` salió de `ConfiguracionDeFiniquito`, de `PoliticaDeFiniquito` y de su lector. Prueba: `finiquito-vacaciones-dias-por-mes.prueba.ts`.
- **Período de la prestación** (`dominio/calculo/periodo-de-prestacion.ts`, usado al final de `lineasConDependientes`, así también en el ajuste de línea): la línea sin período toma el que ya había empezado en la fecha de fin del período de la planilla (`inicioDelPeriodoDeLaPrestacion`). Un pago hecho en diciembre o en la primera quincena de julio por condición cae en el período que **empieza** ahí, no en el recién cerrado; quien lo quiera en el cerrado usa una novedad de monto con su período. No hay columna ni índice nuevo.
- **Lectura del finiquito**: `prestaciones_para_finiquito` devuelve también `origen` (migración `0041`, la función se reemplaza entera con sus permisos); el lector (`lector-de-historial-de-finiquito.drizzle.ts`) asigna el período a la línea sin él y marca `porCondicion` si su origen es `condicion`. El cómputo guarda `parametros.pagadoPorCondicion` y la constancia lo muestra («de ello Q X pagado por condición»; campo `yaPagadoPorCondicion` del DTO).
- **Avisos**: `prestacion_mensualizada_riesgo_salarial` (ordinaria, `dominio/calculo/avisos.ts`); `prestacion_por_condicion_por_revisar` sale si algún cómputo atribuye lo pagado por condición a su período (cualquier relación de la cadena) o si alguna condición de la relación tiene el concepto y se paga algo; `posible_contrato_indefinido` en la terminación (`avisosDeLaTerminacion` y avisos del lote) y en el recibo de finiquito cuando la fecha de fin pasó la pactada; además cuenta para `indemnizacion_fuera_del_sistema`.
- **Terminación** (`dominio/plazo-del-contrato.ts`, `causaNoCorrespondeAlContrato`): rechazo individual y en lote con la lista de personas; el lote acepta `causasPorTrabajador` (identificador de la persona → causa).
- **Pruebas**: `finiquito-vacaciones-dias-por-mes.prueba.ts`, `periodo-de-prestacion.prueba.ts`, `liquidacion-de-la-relacion.prueba.ts` (condición anterior y relación anterior), `planilla-terminacion-del-plazo.api.prueba.ts` y `planilla-finiquito-prestacion-por-condicion.api.prueba.ts`.

### 26.7 PL-FT: respuesta del dueño y del representante a los hallazgos abiertos de la revisión de Opus, programada (2026-12-15)

#### Respuesta del dueño (2026-12-15), para anotar en §23.7.7 y en §26.3

- **§23.7.7 nº 2 (P-31, opción de los 150 días): BORRAR del todo.**
  - Se quitan la clave `planilla.finiquito.vacaciones_con_minimo_de_dias`, el aviso `vacaciones_bajo_minimo_de_dias`, la rama de `finiquito/vacaciones.ts` y sus pruebas (`finiquito.prueba.ts`, `configuracion.prueba.ts`).
  - En el diseño se quitan la variante «Con la regla de 150 días: Q0.00» del caso 1 (§23.4.8), su fila en §23.4.6 y en §23.7.6, el aviso de §23.4.2 y la mención de §23.7.5. P-31 queda cerrada.
  - Las entradas de auditoría que ya existen de esa clave se conservan, porque son permanentes.
- **§23.7.7 nº 8 (embarazo y lactancia): SÍ se registrarán, en el paso nuevo PL-EL.** Es un paso de servidor y cliente, revisado por `seguridad`, con un permiso propio para ver los datos. Guarda solo lo mínimo y nunca el diagnóstico:
  - la fecha del aviso a la empresa;
  - la fecha probable o real del parto;
  - la fecha de fin de la lactancia.

  Avisa antes de terminar la relación por la inamovilidad (CT arts. 151 c y 153). Mientras PL-EL no exista, sigue la casilla de confirmación al terminar.
- **§23.7.7 nº 14:** el dueño la pasó al especialista y al representante. Ver más abajo.

#### Respuesta del representante del usuario (2026-12-15) a los hallazgos abiertos de PL-FT (§26.7)

Dictámenes consultados: `abogado-laboral-guatemala` y `contador-guatemala`, ambos del 2026-12-15. Los dos dan el veredicto «correcto con ajustes». La numeración de los artículos sigue pendiente del cotejo con el DCA (§23.7.7 nº 9). Nada de lo que sigue se escala al dueño.

**1. Prueba en rojo y ESLint (hallazgo 1).** Se corrige en PL-FT, antes de unir.
- `planilla-saldos-iniciales-personas.api.prueba.ts` manda `confirmoSinInamovilidad: true`. La regla no se quita.
- El error de `liquidacion-de-la-relacion.prueba.ts:138` se corrige con una comprobación explícita en lugar de `?.…!`.

**2. El cliente no manda la casilla ni el período (hallazgo 2).** Se resuelve **en este paso**, no en PL-FTc. PL-FTc espera a PL-FTa, y hoy no queda ningún camino en la app para pagar el aguinaldo de diciembre. Si no se paga, la empresa cae en mora (Decreto 76-78, art. 2; CT arts. 12, 271 y 272).

- a) **Casilla de inamovilidad.** Va en «Terminar relación», en la terminación individual y en la de lote (una casilla por lote). Es una sola casilla para cualquier causa, como pidió el dueño mientras tanto, con el texto del abogado: «Confirmo que la persona no está embarazada ni en período de lactancia (CT arts. 151 c y 153), no es directivo ni fundador de un sindicato protegido (CT arts. 209 y 223), no está protegida por un emplazamiento en conflicto colectivo (CT art. 380) y no está suspendida por enfermedad, accidente o maternidad (CT arts. 66 a 68).» Si `es_madre` está marcada, se mantiene su aviso. **No es configurable**: es un control. Una casilla distinta para renuncia y mutuo acuerdo («la renuncia o el acuerdo constan por escrito y son voluntarios») se decide al diseñar PL-EL.
- b) **Período de la prestación en las novedades.** La captura de novedades de monto de aguinaldo o Bono 14 lleva el campo «Período de la prestación», y la plantilla de Excel de novedades lleva la misma columna. La pantalla lo propone según la fecha de la novedad y la persona lo puede cambiar:

  | Prestación | Mes de la novedad (año A) | Período propuesto |
  |---|---|---|
  | Aguinaldo | Diciembre | el que empezó el 1-dic de A−1 (cerró el 30-nov de A) |
  | Aguinaldo | Enero | el que empezó el 1-dic de A−2 (segundo 50 % del período cerrado) |
  | Aguinaldo | Febrero a noviembre | el que empezó el 1-dic de A−1 (anticipo del período en curso) |
  | Bono 14 | Julio | el que empezó el 1-jul de A−1 (cerró el 30-jun de A) |
  | Bono 14 | Agosto a diciembre | el que empezó el 1-jul de A (en curso) |
  | Bono 14 | Enero a junio | el que empezó el 1-jul de A−1 (en curso) |

  - En anticipos y pagos tardíos sale un aviso.
  - Si se elige un período más viejo que el inmediato anterior, sale el aviso `periodo_de_prestacion_antiguo` (la prescripción sigue abierta en §23.7.7 nº 5).
  - La regla de la propuesta no es configurable, porque las fechas las fija la ley (Decreto 76-78, art. 2; Decreto 42-92, art. 3). El valor de cada novedad sí se puede cambiar.
- c) **Las líneas por condición (§26.6, «Lo programado») no cambian.** El abogado señaló la inconsistencia, pero esas líneas son anticipos mensualizados que solo quedan por transición (la condición nueva ya no puede pagar estas prestaciones, §26.6 nº 1). Para ellas sirve la regla «el período que empieza», como dice el contador. Cambiarla alteraría cómo se leen recibos ya cerrados. La regla de §26.6 **no se usa** para proponer el período de una novedad; si se usara, el aguinaldo de diciembre caería en el período nuevo y el finiquito lo volvería a pagar.
- Pruebas que se piden:
  - una terminación desde el cliente con la casilla;
  - la propuesta del período en diciembre, enero y julio (prueba de la lógica pura del cliente);
  - la importación de novedades con la columna del período.

**3. El finiquito lee `planilla.saldos_iniciales` (hallazgo 3).** Se corrige en PL-FT, antes de unir. **No es configurable**: ya estaba acordado en §23.4.3, §23.4.4 y §29, pendiente (1).

| Dato del saldo inicial | Uso en el finiquito |
|---|---|
| `dias_de_vacaciones_pendientes` | Se suman a los días pendientes y a los días de derecho |
| `aguinaldo_pagado_del_periodo`, `bono14_pagado_del_periodo` | Cuentan como ya pagado del período en curso; si no se leen, se paga dos veces |
| `aguinaldo_pendiente_periodo_anterior`, `bono14_pendiente_periodo_anterior` | Se liquidan como período anterior, en vez de dar solo el aviso |
| `ordinario_desde_dic`, `ordinario_desde_jul`, `promedio_diario_de_vacaciones` | Base de la parte anterior al corte |
| `provision_aguinaldo`, `provision_bono14`, `provision_vacaciones` | Se suman a `computos_de_finiquito.provisionado` |

- La constancia muestra aparte lo que viene del saldo inicial: «según saldo inicial declarado al dd-mm-aaaa».
- Si la antigüedad es anterior al corte y no hay saldo inicial, sale un aviso **destacado** (`sin_historial_completo`) en el cálculo y en la constancia.
- Se recupera en la fila PL-FT el texto que se perdió en a01e8a95: «Corrección (§29): `computos_de_finiquito.provisionado` debe incluir el saldo inicial».
- Pruebas: una relación anterior al corte con saldo inicial (vacaciones pendientes, aguinaldo ya pagado y provisión) y otra sin saldo.
- Resumen de los dictámenes:
  - Abogado: ignorar un saldo que la empresa misma declaró es pagar de menos y dejar la prueba en el sistema (CT arts. 133 y 136). Certeza alta.
  - Contador: sin el saldo de apertura, PL-CT carga al gasto lo que ya estaba provisionado y deja la provisión sin cancelar (NIIF para las Pymes 28.8).

**4. Meses de la ventana del art. 134 (`mesesDelRango`, hallazgo 5).** Se corrige en PL-FT. **No es configurable**: es cálculo legal.

- Los meses se cuentan hacia atrás desde la fecha de fin, por meses aniversario. Con fin el 15-03, la ventana va del 16-12 al 15-03.
- Si la antigüedad no recorta la ventana, son exactamente 3 o 12 meses.
- Si la recorta, cada mes aniversario completo cuenta 1, y el mes en que entró vale los días ÷ 30 (como máximo 1). Ejemplo: entró el 10-01 y sale el 15-03, así que son 2.2 meses.
- La Σ se sigue prorrateando por días calendario en las orillas (§23.4.3).
- Se corrige el texto de §26.6 «Lo programado» («mes calendario completo contado como 1»).
- Se rehace el caso 1 de §23.4.8:
  - diario: 11,040 ÷ 3 ÷ 30 = Q122.67;
  - vacaciones con 365: Q670.47 (con 360: Q679.78);
  - total del finiquito: Q3,330.47;
  - faltante de provisión: Q5.47, que va al gasto.
- **No se agrega el piso del jornal para el jornalero** que sugirió el abogado. Pagaría vacaciones de jornada completa a quien trabaja pocos días, y el error de redondeo ya desaparece con esta corrección. En el sueldo fijo el piso ya existe (P-34, `max_vigente_o_promedio` por omisión). Quien quiera pagar más usa el ajuste de línea con motivo.
- Pruebas:
  - fin el 15-03 con un jornalero de pago semanal y con otro quincenal (exactamente 3 meses);
  - la ventana recortada del ejemplo (2.2 meses);
  - una ventana de 12 meses con fin a mitad de mes;
  - las bajas a fin de mes siguen igual.
- Resumen de los dictámenes:
  - Abogado: los meses se cuentan de fecha a fecha (LOJ art. 45). Contar 3.033 meses paga ≈ 1.1 % de menos, y eso se puede reclamar.
  - Contador: lo mismo. Además, el caso 1 tenía el mismo error.

**5. §23.7.7 nº 2: lo que falta además de lo que decidió el dueño.**
- La cifra `vacaciones_dias_minimos_trabajados`, sembrada en la migración 0017 (ya aplicada), **se conserva** en el catálogo: es el texto del art. 131 y quitarla exigiría una migración sin ningún beneficio.
- El cálculo del finiquito deja de leerla.
- `arquitecto-de-datos` revisa que ninguna fórmula de empresa dependa del uso que se borra.
- Si el JSON de la instalación todavía tiene la clave borrada, el lector de configuración la ignora sin fallar al arrancar, y una prueba lo comprueba.
- Resumen de los dictámenes:
  - Abogado y contador están de acuerdo con borrar la opción: el art. 131 rige el goce, y al terminar la relación el art. 133 manda pagar lo proporcional.

**6. §23.7.7 nº 8: recomendación para cuando se diseñe PL-EL** (no se programa ahora; la decisión final se toma con `seguridad` al diseñarla):
- Si hay una protección vigente y la causa es un **despido**, se rechaza salvo que se anote la autorización judicial (juzgado, expediente y fecha) o el juicio en curso (CT art. 151 c).
  - Es el valor predeterminado. Será configurable por empresa (`planilla.terminacion.inamovilidad_sin_autorizacion` = `rechazar` o `avisar`).
  - El dueño dijo «avisa». Aquí se propone rechazar porque el despido de una persona protegida es nulo y obliga a reinstalarla y pagarle los salarios caídos: se pierde dinero. **El dueño puede pedir que el valor predeterminado sea `avisar`.**
- Renuncia y mutuo acuerdo: pasan con un aviso, más la casilla «consta por escrito y es voluntario».
- Fin de plazo: pasa con un aviso destacado, porque hay criterios de tribunales que protegen a la embarazada (certeza baja).
- Mientras tanto se queda la casilla del punto 2 a).

**7. §23.7.7 nº 14 (reimpresión de la constancia): opción (a), desde los datos congelados.** **No es configurable.**

- **Condiciones:**
  1. Las cifras salen **solo** de lo congelado (`recibos`, `lineas_de_recibo`, `computos_de_finiquito`), nunca de la configuración ni de los parámetros vigentes.
  2. Cada impresión queda en la auditoría. A partir de la segunda, la constancia dice «Reimpresión, copia de la constancia emitida el dd-mm-aaaa», con el mismo número y la fecha de aprobación.
  3. Se congela también la **versión del texto** de la constancia: las declaraciones, la causa y las leyendas. La plantilla lleva una versión, el cómputo guarda la versión con que se emitió y la reimpresión usa esa misma.
- La leyenda de copia y la versión del texto se programan en **PL-FTc** (corregido el 2026-12-15, §35; antes decía PL-FTa). `arquitecto-de-datos` decide la columna. El adjunto de la constancia firmada es el documento que prueba el pago, así que hace el papel de la opción (b) sin su costo.
- La constancia se conserva permanentemente, como la auditoría (CT arts. 102 y 258 y siguientes; Código Tributario, arts. 47 y 112).
- Se pasa a la opción (b) solo si algún día llega la firma electrónica.
- Resumen de los dictámenes:
  - Abogado: recomienda (a) con la leyenda y el texto congelado. Si el texto cambia, en un juicio se pierde credibilidad.
  - Contador: recomienda (a). Es la práctica de los sistemas de nómina, y guardar 500 PDF dentro de la aprobación es caro sin aportar valor probatorio.

**Estado:** antes de unir PL-FT faltan los puntos 1 a 5. El punto 6 queda en la fila PL-EL y las condiciones del punto 7 en la fila PL-FTa. No se escala nada al dueño. Él puede revisar en especial el valor predeterminado `rechazar` del punto 6 y la decisión de no poner el piso del jornal en el punto 4.

#### Lo programado (2026-12-15)

- **Prueba y ESLint (punto 1):** `planilla-saldos-iniciales-personas.api.prueba.ts` manda `confirmoSinInamovilidad: true`; `liquidacion-de-la-relacion.prueba.ts` comprueba el cómputo con un `if` y un error claro.
- **Casilla de inamovilidad (punto 2 a):** `VentanaDeTerminacion.vue` lleva el interruptor «Confirmo que no hay inamovilidad» con el texto del abogado (`TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD`, no configurable) y el aviso de «Madre trabajadora» si la ficha la tiene marcada; el botón no se activa sin marcarla, y `datosDeTerminacion` manda `confirmoSinInamovilidad`. Prueba: `edicion-de-cambios-de-ficha.prueba.ts`. **La casilla del lote** (una por lote) va con la pantalla «Terminar temporada» de **PL-FTc**: hoy el cliente no tiene esa pantalla, solo la ruta del servidor (que ya la exige).
- **Período de la prestación (punto 2 b):** la lógica pura está en `composables/novedades/periodo-de-prestacion.ts` (`periodoPropuesto` con la tabla de arriba, `avisosDelPeriodo` con `anticipo_de_prestacion`, `pago_tardio_de_prestacion` y `periodo_de_prestacion_antiguo`) con pruebas de diciembre, enero y julio. **Hallazgo al programar:** el cliente no tenía ninguna captura de novedades de **monto** (la grilla solo captura días, horas, unidades y faltas), así que se agregó la ventana «Pago de aguinaldo o Bono 14» (`VentanaDePagoDePrestacion.vue`, `usarPagoDePrestacion`, `edicion-de-pago-de-prestacion.ts`) en la pestaña Novedades de la ficha de la planilla en borrador, con el período propuesto y editable y los avisos; pide `planilla.novedades.crear` y `planilla.montos.ver`. El servidor ya aceptaba `periodoDePrestacion`. **No existe un Excel de novedades** (ni ruta ni permiso `planilla.novedades.importar`): la columna «Período de la prestación» y su prueba de importación quedan como pendiente de una fila nueva (**PL-NX**, abajo), porque crear ese Excel es un recurso nuevo que el plan no aprobó.
- **Saldo inicial (punto 3):** la función `security definer` `planilla.saldos_para_finiquito` (migración `0042`) lee los saldos de la persona sin el alcance de localidad y grupo; el lector del finiquito suma las provisiones del saldo al `provisionado` antes de restar lo pagado y pone el saldo en `HistorialDeLaPersona.saldoInicial` (el armador lo descarta si el corte es anterior a la `antiguedad_desde`). El dominio (`finiquito/saldo-inicial.ts`) lo usa **solo cuando no hay recibos desde la antigüedad**: el pagado del período que corría al corte entra a `pagos`; lo ordinario desde el 1-dic o el 1-jul se suma a la base de ese período; lo pendiente del período anterior al del corte se liquida como cómputo (calculado = pendiente al corte; ya pagado = lo pagado después del corte con ese período; monto = max(pendiente − ya pagado, 0); **corregido el 2026-12-15, ver «Respuesta del representante» más abajo**); los días pendientes se suman a `dias_pendientes_iniciales` junto con el derecho de los años que se completaron tras el corte, menos los goces posteriores; y el promedio diario declarado completa la parte de la ventana del art. 134 anterior al corte (promedio × 30 × los meses de esa parte). Con saldo desaparecen `sin_historial_completo` y `vacaciones_de_anios_anteriores_por_revisar`; sin saldo se mantienen. Los cómputos guardan `saldoInicialAl`, `pagadoPorSaldoInicial`, `pendienteDelSaldoInicial` y `diasDelSaldoInicial` en `parametros` (el DTO los expone) y la constancia dice «Según saldo inicial declarado al dd-mm-aaaa: …»; `sin_historial_completo` sale destacado («ATENCIÓN», al principio). Pruebas: `finiquito-saldo-inicial.prueba.ts`, `constancia-con-saldo-inicial.prueba.ts` y `planilla-finiquito-saldo-inicial.api.prueba.ts`. Decisión del programador: «se suman a los días de derecho» se hizo sumando a los pendientes (lo que paga); la columna `dias_de_derecho` sigue siendo solo el derecho del año en curso.
- **Meses de la ventana (punto 4):** `mesesDelRango` cuenta hacia atrás por meses aniversario (el mes que termina un último día de mes empieza el día 1) y `vacaciones.ts` usa exactamente los meses configurados cuando la antigüedad no recorta la ventana. Caso 1: Q122.67, Q670.47 con 365 y Q679.78 con 360. Pruebas: `finiquito-meses-de-la-ventana.prueba.ts` (semanal y quincenal con fin el 15-03, 2.2 meses, 12 meses con fin a mitad de mes, baja a fin de mes) y las de `finiquito.prueba.ts`.
- **Opción de los 150 días (punto 5):** borradas la clave, el aviso, la rama de `vacaciones.ts`, `vacacionesConMinimoDeDias` y `vacacionesDiasMinimos` de los tipos, el armador y el calculador, y sus pruebas. `vacaciones_dias_minimos_trabajados` sigue en el catálogo de cifras. `ArchivoDeInstalacion` ignora las claves retiradas (`CLAVES_RETIRADAS`) en vez de fallar al arrancar; prueba `archivo-de-instalacion.prueba.ts`. Falta la revisión del `arquitecto-de-datos` de que ninguna fórmula de empresa use el valor (ya no hay forma de leer la opción: las fórmulas leen cifras por `param.*`).
- **Migraciones:** al traer la base 10462657 (PL-10 usó 0031 a 0035) las de PL-FT se regeneraron como `0036_finiquitos`, `0037_proteccion_de_finiquitos`, `0038_vacaciones_compensadas_en_la_cadena`, `0039_periodo_anterior_del_finiquito`, `0040_funcion_de_la_cadena_de_finiquito` y `0041_origen_de_las_prestaciones_para_finiquito` (SQL idéntico), y se sumó la `0042_saldos_para_finiquito`.


#### Respuesta del representante del usuario (2026-12-15) a los hallazgos de la revisión de PL-FT (saldo inicial en el finiquito)

Dictámenes consultados: `abogado-laboral-guatemala` y `contador-guatemala`, ambos del 2026-12-15. Los dos dicen «correcto con ajustes» y coinciden en todo lo de fondo. La numeración de los artículos sigue pendiente del cotejo con el DCA (§23.7.7 nº 9). **No se escala nada al dueño**: esto no cambia ninguna decisión suya, solo corrige la forma de cumplir lo que ya estaba acordado en §26.7 punto 3. Las confirmaciones que el diseño pedía al contador y al abogado quedan cumplidas con estos dictámenes. Todo se corrige en PL-FT, antes de unir.

**1. El pendiente del período anterior se pagaba dos veces (hallazgos 1 y 4).** **No es configurable**: es pagar lo que se debe.
- `aguinaldo_pendiente_periodo_anterior` y `bono14_pendiente_periodo_anterior` son lo que se debía **en la fecha del corte**. Ya tienen descontado lo pagado antes del corte.
- **calculado = pendiente al corte.** No se le suma nada.
- **ya pagado = Σ de las líneas de aguinaldo o Bono 14 con ese mismo período de la prestación y fecha de pago posterior al corte.** Lo pagado en la fecha del corte o antes no se resta, porque el saldo ya lo descontó.
- **monto = max(calculado − ya pagado, 0).**
- Si lo pagado después del corte supera el pendiente, el monto queda en 0 y sale el aviso `pago_mayor_que_el_pendiente_del_saldo` con la diferencia.
  - El exceso **no se compensa solo** contra otros rubros del finiquito, por los límites de los CT arts. 99 y 100.
  - Si la empresa quiere recuperarlo, usa una deducción manual con motivo, que queda a la vista en la constancia firmada.
  - **No es configurable**: descontar automáticamente al trabajador es un riesgo legal y aquí no se gana nada con hacerlo opcional.
- Se respeta el período que trae la novedad. La propuesta de enero (el período que empezó el 1-dic de A−2) sigue igual.
- La constancia dice: «Pendiente según saldo inicial declarado al dd-mm-aaaa: Q…; pagado después: Q…; a pagar: Q…».
- Se corrige §26.7, «Lo programado», punto del saldo inicial. Donde dice «`calculado = pendiente + lo pagado después`» debe decir «calculado = pendiente al corte; ya pagado = lo pagado después del corte con ese período; monto = max(pendiente − ya pagado, 0)».
- Pruebas (corte el 31-12-2024, pendiente Q1,500, baja en marzo):
  - un pago en enero de Q1,500 con período 2023-12-01 da monto Q0;
  - un pago parcial de Q1,000 da monto Q500;
  - un pago de Q1,800 da monto Q0 y el aviso;
  - un pago con fecha anterior al corte no se resta.
- Resumen de los dictámenes:
  - Abogado: el pendiente es una deuda fija, no una base para volver a calcular. Pagarlo dos veces no se recupera (CT arts. 99 y 100; Decreto 76-78, art. 2). Certeza alta.
  - Contador: lo mismo. Además, un pago doble no tiene provisión que lo respalde y va al gasto (NIIF para las Pymes 28.4 y 28.8).

**2. Un período cerrado al corte nunca se calcula (hallazgo 3).** **No es configurable.**
- Regla: si hay saldo inicial, el sistema **nunca** calcula con base × porcentaje el período anterior al del corte ni los más viejos. Solo liquida lo que la empresa declaró. La base × porcentaje se usa solo en los períodos que corren después del corte. El período que corría en la fecha del corte se calcula con lo ordinario declarado desde el 1-dic o el 1-jul y con lo pagado declarado.
- **Pendiente 0 declarado:**
  - se guarda un cómputo con calculado 0 y monto 0, con el dato congelado en `parametros` (`saldoInicialAl`, `pendienteDelSaldoInicial` = 0), para que conste y se pueda auditar;
  - en el recibo y en la constancia **no aparece como línea de pago**, sino como leyenda: «Aguinaldo [período]: saldado según saldo inicial declarado al dd-mm-aaaa», y lo mismo para el Bono 14.
  - Así se cumplen las dos recomendaciones: el contador quiere que el trabajador vea cada período cerrado y el abogado no quiere una línea de Q0 que se lea como pago.
- Sin saldo inicial y con la antigüedad anterior al corte, no se inventa nada: sigue el aviso destacado `sin_historial_completo` (§26.7).
- Prueba: sueldo fijo (no jornalero), corte el 30-06-2025, pendiente 0 de aguinaldo y de Bono 14, baja el 15-10-2025. El aguinaldo 2023-2024 y el Bono 14 2023-2024 dan Q0, cada uno con su leyenda.
- Resumen de los dictámenes:
  - Abogado: la irrenunciabilidad protege lo que se debe, no obliga a pagar dos veces (CT art. 12; Constitución art. 106). Lo que prueba el pago es el recibo que la empresa tiene fuera del sistema (CT art. 102).
  - Contador: lo declarado en el saldo es lo que consta para todos los períodos cerrados; si se declaró 0, no se debía nada.

**3. Distinguir «declaró 0» de «no lo llenó»: opción b.**
- La columna sigue `not null default 0`. No se hace una migración para volverla nullable.
- El formulario del saldo inicial (PL-13) pide, cuando el pendiente del período anterior queda en Q0, confirmar «Pendiente del período anterior: Q0.00, pagado en su totalidad», una vez para el aguinaldo y otra para el Bono 14.
- Además avisa, sin bloquear, si se declara 0 con el corte entre el 1-dic y el 31-ene (aguinaldo) o en julio (Bono 14), porque en esas fechas lo normal es que quede algo pendiente.
- La importación por Excel del saldo lleva la misma confirmación, como columna obligatoria cuando el pendiente es 0.
- **No es configurable**: es un control para no pagar de menos.
- Por qué b: obliga a confirmar sin cambiar datos ya guardados ni una migración ya hecha. Es lo que recomendó el abogado y sigue el criterio del dueño de avisar cuando el riesgo es bajo y pedir confirmación cuando hay dinero de por medio.

**4. `provisionado` (hallazgo 2).** **No es configurable**: es la definición contable del saldo.
- Por concepto: provisión = saldo inicial de ese concepto + Σ de provisiones − Σ de lo que la cancela según C2 − liberaciones.
  - Vacaciones: se restan `vacaciones_gozadas` y `vacaciones_compensadas`.
  - Aguinaldo: se resta `aguinaldo`.
  - Bono 14: se resta `bono_14`.
  - Indemnización, si la empresa la provisiona: se resta `indemnizacion`.
- **Por cadena de relaciones**, no por persona: solo entran las relaciones unidas por antigüedad que aún no tienen finiquito pagado (CT art. 26). Una relación ya finiquitada queda cerrada y la nueva empieza en 0.
- Si el armador descarta el saldo inicial porque el corte es anterior a `antiguedad_desde`, también se descartan sus tres provisiones.
- Se guarda **desglosado por concepto**, para que PL-CT cancele cada provisión contra su propia cuenta. Si el cómputo ya es por prestación, cada cómputo guarda la provisión de su propio concepto. `arquitecto-de-datos` decide si va en `parametros` o en una columna.
- Pruebas:
  - una persona que gozó vacaciones dos años: la provisión baja con cada goce;
  - una recontratación después de un finiquito pagado: no se cuelan las provisiones anteriores;
  - un saldo descartado: sus provisiones no suman.
- Resumen de los dictámenes:
  - Contador: un `provisionado` de más lleva a doble cargo o a saldos sin cancelar en PL-CT (NIIF para las Pymes 28.4, 28.6 y 28.8).
  - Abogado: al trabajador no le afecta directamente. El alcance tiene que ser el mismo que el del cálculo, y un mismo dato del saldo no puede valer para la provisión y no para el pago.

**Estado:** antes de unir PL-FT faltan los puntos 1, 2 y 4 (código, texto de §26.7 y pruebas). El punto 3 corrige el formulario y la importación del saldo inicial de PL-13 y se hace en este mismo paso. Lo que el dueño puede querer revisar: que la constancia muestre los períodos saldados como leyenda y no como línea, y que el exceso pagado no se descuente solo.

#### Lo programado (2026-12-15, tras los hallazgos del saldo inicial)

- **Puntos 1 y 2:** `saldo-inicial.ts` marca el aporte del período anterior al del corte como `cerrado`; `aguinaldo-y-bono-14.ts` lo calcula con `calculado = pendiente` (nunca base × porcentaje) y resta solo los pagos con ese período y `hasta` posterior al corte (`pagosDespuesDelCorte`; los de la propia liquidación no traen `hasta` y cuentan como posteriores). Con pendiente 0 queda el cómputo con calculado 0 y monto 0 y `parametros.cerradoAlCorte = true` (ya no se descarta); no genera línea de recibo (solo se crean líneas de cómputos con monto) y la constancia lo dice como leyenda «saldado según saldo inicial declarado al dd-mm-aaaa». El aviso `pago_mayor_que_el_pendiente_del_saldo` lleva `prestación período diferencia` en el detalle y sale en la constancia; el exceso no se descuenta. Los períodos cerrados no disparan `prestacion_anterior_sin_pago_registrado`. El DTO del cómputo trae `cerradoAlCorte`. Pruebas: `finiquito-saldo-inicial-cerrado.prueba.ts` y `constancia-con-saldo-inicial.prueba.ts`.
- **Punto 3:** la solicitud de crear y de corregir un saldo lleva `aguinaldoPendienteEnCeroConfirmado` y `bono14PendienteEnCeroConfirmado` (no se guardan, sin migración). El dominio (`confirmacion-de-pendientes-en-cero.ts`) rechaza con `saldo_inicial_pendiente_en_cero_sin_confirmar` si un pendiente está en Q0 sin confirmar; el esquema HTTP lo marca en el campo de la confirmación (así sale por fila y columna en la importación) y el Excel lleva dos columnas Sí/No, «Confirmo aguinaldo pendiente en Q0 (pagado en su totalidad)» y la del Bono 14. El cliente muestra los interruptores de confirmación cuando el pendiente está vacío o en cero, y avisa sin bloquear si el corte cae entre el 1-dic y el 31-ene (aguinaldo) o en julio (Bono 14) (`pendientes-en-cero.ts`). Al corregir un saldo con pendiente en Q0 se vuelve a pedir la confirmación.
- **Punto 4:** `HistorialDeLaPersona` ya no trae `provisionado` sino `provisiones` (líneas con concepto, efecto y `hasta`) y `provisionesDelSaldo`. `provisionado.ts` suma las provisiones de la cadena y resta lo que cada una cancela (vacaciones: `vacaciones_gozadas` y `vacaciones_compensadas`; aguinaldo y Bono 14: sus pagos); el armador lo calcula sobre la cadena de antigüedad (`hasta >= antiguedad_desde`) y suma las provisiones del saldo solo si el saldo entra a la cadena. Cada cómputo guarda en la columna `provisionado` la de su propio concepto (sin cambio de columnas). Pruebas: `provisionado.prueba.ts` y `armador-de-finiquito-provisionado.prueba.ts`.
- **Pendiente de otros pasos:** la indemnización no se calcula en el finiquito, así que su provisión (`provision_indemnizacion`) y su cancelación quedan para PL-CT, que cancela cada una contra su cuenta; las liberaciones de provisión no existen todavía como línea. PL-FTc muestra `cerradoAlCorte` en la pestaña Cómputo y la leyenda de los períodos saldados. `arquitecto-de-datos` confirma que `provisionado` por concepto en la columna existente basta.

## 27. PL-9 programado (servidor, 2026-12-14)

**Hecho (servidor):** tablas `pagos`, `pagos_de_recibos` y `retiros_de_efectivo` (migraciones 0023 y 0024), con RLS por empresa
y el alcance de localidad y grupo del recibo; casos de uso de pagos y retiros; rutas bajo `/planilla/pagos` y
`/planilla/retiros`; permisos `planilla.pagos.ver`, `.pagar` y `.anular`; configuración
`planilla.pagos.dias_de_cuenta_reciente` (30 días por omisión, empresa e instalación); eventos `planilla.pago_registrado`,
`pago_anulado`, `retiro_abierto`, `retiro_liquidado` y `retiro_anulado`; y el aviso de Bancos
`bancos.movimiento_por_cambiar`, que rechaza el cambio de un movimiento que respalda un pago o un retiro.

**Decisiones:**

- **Pagar exige `planilla.montos.ver`**, además del permiso de la acción; el servidor calcula siempre el monto (suma de los
  netos de los recibos) y la solicitud nunca lo trae (S16). Un disparador y restricciones diferidas lo vuelven a verificar:
  el monto del pago es la suma de sus recibos vigentes, un recibo no se paga dos veces (índice único parcial) y lo repartido
  de un retiro no pasa de lo retirado.
- **Transferencia**: una sola nota de débito por lote, a nombre `Planilla - pago N/AAAA`. **Cheque**: un cheque, no
  negociable, por recibo y un pago por cheque. **Efectivo sin banco**: solo si Bancos no está activo; quien paga se escribe y
  cada recibo lleva la constancia de la persona (`firma` o `huella`).
- **Retiro**: el monto es explícito (cheque a nombre del custodio o nota de débito, con el concepto «Efectivo para planilla»).
  Repartir crea un pago de forma `efectivo` con el neto de cada recibo; marca el recibo `pagado` y deja la planilla `pagada`.
  La entrega la marca solo el custodio (S14) y no se revierte sin anular el pago. Liquidar exige todas las entregas hechas y que
  lo devuelto más el faltante sea el sobrante; el faltante lleva motivo. El reparto por concepto del movimiento se vuelve a
  fijar en Bancos al repartir, anular un pago y liquidar. Anular un pago de un retiro ya liquidado se rechaza.
- **Anular un pago** ordena a Bancos anular el movimiento (con la fecha del inverso si lo hubo), deja los recibos pendientes y
  la planilla `aprobada`. **Anular una planilla con pagos vigentes** se rechaza (`planilla_con_pagos`).
- **Avisos** (no bloquean): cuenta cambiada hace menos de `dias_de_cuenta_reciente` o repetida en otro trabajador (S1, solo en
  transferencias); bancarización por recibo en efectivo (C8), solo si soporte cargó `umbral_bancarizacion`. La semilla de 2026 no
  trae esa cifra y no se adivina: sin ella no hay aviso.
- **Archivo para la banca** (fase 1): una lista con las cuentas completas, que exige `planilla.pagos.pagar` y
  `planilla.trabajadores.cuenta-bancaria`, sin caché y con una entrada de auditoría cada vez que se pide.
- La auditoría de `planilla.pagos` y `planilla.retiros` es permanente y sus entradas son sensibles (`planilla.montos.ver`).
  Las acciones nuevas son `pagar` y `entregar`.
- **Se evitó un error**: drizzle no admite `for update of` con la tabla calificada con su esquema; los recibos se bloquean con
  una consulta propia antes de leerlos.

**Corregido tras la revisión (2026-12-14):**

- **Pagos que mezclan localidades o grupos**: la migración 0025 agrega `planilla.recibos_de_los_pagos` y
  `planilla.entregas_pendientes_del_retiro` (`security definer`, empresa de `app.empresa_id`, solo números). Anular un pago y
  generar su archivo para la banca exigen ver todos sus recibos (`pago_fuera_de_alcance`); quien no los ve todos recibe el
  detalle y la lista sin dinero; liquidar cuenta las entregas pendientes de todo el retiro. Un disparador diferido rechaza
  un pago anulado que conserve recibos vigentes.
- **Custodio**: abrir un retiro exige un usuario como custodio (`custodio_invalido`); marcar la entrega ya no pide
  `planilla.montos.ver` (la respuesta sale sin dinero).
- **«Quien aprobó no paga»** (S16): si `bancos.evaluar_aprobacion` dice que aplica, quien aprobó alguna de las planillas de los
  recibos no transfiere, no emite cheques ni reparte un retiro (`quien_aprobo_no_paga`). Abrir el retiro no se bloquea: no
  tiene planilla; el control va al repartir, con los datos del retiro. Decisión simple tomada al programar, sin consulta
  al representante del usuario: confirmar en la revisión del paso.

**Pendiente (anotado, no hecho):**

- **Pagar la retención a un tercero** y **pagar el ISR retenido** no están en la fila de PL-9: quedan para PL-8 (anticipos y
  descuentos con pago) y PL-10 (ISR retenido).
- **Formato del archivo de cada banco** (fase 2 de §3.12) y la carga de `umbral_bancarizacion` por soporte con la cifra del
  contador.
- **Revisión de `seguridad`** del paso, **PL-9c** (pantallas de pagos y retiros, «Recibos para firmar» en el celular) y los
  eventos para Contabilidad (PL-CT), que todavía no escucha a nadie.
- Pruebas de concurrencia (dos pagos del mismo recibo a la vez): las llaves y las políticas están, falta un caso de API que las ejerza.

### 27.1 PL-9: correcciones tras la revisión de Opus (2026-12-14)

- **Archivo para la banca con la cuenta de hoy**: se arma con la cuenta que el trabajador tiene al pedirlo, así que ahora
  devuelve `avisos` calculados en ese momento (`avisosDeArchivoDeBanca`): `cuenta_cambiada_despues_del_pago` (la cuenta se
  cambió desde el día del pago, de modo que el dinero iría a una cuenta que nadie vio al pagar) y `cuenta_repetida`. No bloquea:
  quien carga el archivo decide. La auditoría del archivo cuenta los avisos. No se guarda la cuenta al pagar: se prefirió
  avisar con lo que ya hay antes que agregar columnas.
- **Idempotencia (§11)**: la transferencia, los cheques, el pago sin banco, abrir un retiro y repartirlo aceptan
  `claveDeIdempotencia` (uuid, opcional) y la guardan en `planilla.operaciones_idempotentes` (operaciones `pagar_transferencia`,
  `pagar_cheques`, `pagar_sin_banco`, `abrir_retiro` y `repartir_retiro:<retiro>`): con la misma clave un reintento devuelve lo ya
  hecho y no ordena nada más a Bancos. Es opcional para no romper a quien ya llama; **PL-9c debe mandarla siempre**.
- **Pendiente**: la clave de idempotencia de calcular y aprobar la planilla (§11) no es de PL-9; queda para un paso propio.

### 27.2 PL-9: segunda revisión de Opus (2026-12-14)

- **El acumulado de Bancos no cuenta dos veces el retiro**: al repartir, `evaluar_aprobacion` recibe
  `excluirMovimientoId` con el cheque o la nota del retiro (ya registrado desde que se abrió). Así `quien_aprobo_no_paga` solo
  salta cuando el retiro mismo llega al umbral, y no cuando se suma a sí mismo.
- **Una sola persona no saca el efectivo y lo da por perdido** (S1, S16, CWE-654): liquidar un retiro **con faltante** exige
  `planilla.pagos.anular` (`faltante_sin_permiso`) y que quien liquida no sea el custodio (`custodio_no_liquida_faltante`).
  Liquidar devolviendo todo el sobrante no cambia: el custodio puede hacerlo. Es la opción (a) y (b) de la revisión, sin
  depender de que Bancos pida aprobación.
- **Respuesta del representante del usuario**: ya llegó, en §27.3 (queda en pie lo que sigue como historia). El paso se programó en un entorno sin acceso a ese agente. Quedan por
  confirmar con él antes de unir: (1) «quien aprobó no paga» (`quien_aprobo_no_paga`) cuando Bancos tiene aprobaciones
  activas, aun si el dueño de una finca pequeña aprueba y paga; (2) que **abrir un retiro no tenga doble control** (hoy
  no lo tiene: el control va al repartir y al liquidar con faltante); (3) que el custodio no pueda liquidar con faltante, lo
  que en una finca de una sola persona obliga a nombrar a otro custodio.
- **Hecho en §27.4**: el destino del faltante (pérdida o cuenta por cobrar al custodio, como en Cuentas por pagar). **Pendiente**:
  el aviso cuando el custodio liquida su propio retiro, para PL-9c, y la regla contable del destino, para PL-CT.
- **Anular un retiro tampoco lo hace el custodio** (tercera revisión de Opus, CWE-654): `AnularRetiro` rechaza con
  `custodio_no_anula_retiro` (422) si quien anula es el custodio; si no, anular devolvía el efectivo al libro de bancos sin
  dejar faltante. Decisión simple tomada al programar: **no** se rechaza a quien abrió el retiro (`creado_por`) cuando no es
  el custodio, para que un dueño que abre y nombra a otro custodio pueda anular. Pendiente de confirmar con el
  representante. El aviso de «el custodio liquida su propio retiro» (PL-9c) debe cubrir también la anulación.
- **Pendiente, sin respuesta (sin acceso al agente en este entorno)**: las tres preguntas de arriba al
  `representante-del-usuario` (`quien_aprobo_no_paga` con aprobaciones activas, abrir un retiro sin `evaluar_aprobacion` ni
  doble control, y custodio que no liquida con faltante ni anula). Las reglas siguen fijas en el código; si él pide
  elegirlas, se vuelven configuración de empresa (p. ej. `planilla.pagos.custodio_liquida_faltante`) con su
  predeterminado actual. También sigue pendiente la **revisión de `seguridad` del paso** (dinero, cuentas completas del
  archivo para la banca, funciones `security definer` 0024 y 0025, privilegios por columna). Ambas son condición para unir.

### 27.3 PL-9: decisión del representante y su programación (2026-12-14)

**Respuesta del representante del usuario (2026-12-14), PL-9: pagos y retiros de efectivo (confirmación)**

*Resumen del dictamen de seguridad*

Dos hallazgos de gravedad media:
- **H1.** Quien abre un retiro por nota de débito puede sacar el efectivo y después liquidarlo con faltante, porque la regla solo excluía al custodio.
- **H2.** El cheque del retiro podía salir a nombre de un texto libre distinto del usuario custodio, lo que anula el control S14.

Lo que propone el dictamen:
- dejar `quien_aprobo_no_paga` atado a Bancos (Q-A3), con un aviso cuando Bancos no tenga aprobaciones;
- poner un tope al retiro en vez de crear un flujo de aprobación (ASVS 5.0 §2.3.2);
- volver configurable la separación de funciones del faltante y de la anulación, con `bloquear` por omisión.

Observaciones:
- **O1.** Las entregas solo las atestigua el custodio.
- **O2.** Cuentas por pagar tiene el mismo hueco.

Hecho clave: las aprobaciones de Bancos vienen apagadas y Bancos no deja autoaprobar. Por eso nada que dependa de `evaluar_aprobacion` afecta a una empresa de una sola persona.

*Decisión (decidida, sin escalar; confirma §27.3)*

1. **`quien_aprobo_no_paga`**
   - Queda fija y activa solo cuando `bancos.evaluar_aprobacion` responde que aplica. No tiene variable propia de Planilla.
   - Cuando no aplica, sale el aviso `aprobo_y_paga` («Usted aprobó esta planilla y también la paga»). No bloquea y queda en la auditoría.
   - Por qué: Q-A3 = (a).

2. **Abrir un retiro**
   - No hay flujo de aprobación nuevo: sería la «solicitud de origen» que Q-A6 dejó para más adelante.
   - Variable `planilla.retiros.tope` (empresa e instalación, `auditada: true`):
     - `por_pagar` (predeterminado): lo retirado no pasa de los netos aprobados y pendientes, menos lo que falta repartir en otros retiros abiertos. Se calcula con los recibos bloqueados y cuenta los anticipos de PL-8.
     - `sin_tope`: para la finca que paga el jornal del día antes de aprobar la planilla.
   - Si `evaluar_aprobacion` aplica al retiro, ese retiro queda en `bloquear`.

3. **`planilla.retiros.separacion_de_funciones`** (`bloquear` o `avisar`; empresa e instalación; `auditada: true`)
   - **`bloquear` (predeterminado)**, para liquidar con faltante y para anular:
     - se exige `planilla.pagos.anular`;
     - no puede hacerlo el custodio;
     - con nota de débito, tampoco quien abrió el retiro (`quien_abrio_no_liquida_faltante` o `quien_abrio_no_anula_retiro`, 422);
     - con cheque, quien lo abrió sí puede, porque no pudo cobrarlo. Así funciona «A abre, B cobra, A revisa» sin necesitar una tercera persona.
   - **`avisar`**: se permite con aviso, motivo obligatorio y auditoría permanente.
   - Liquidar devolviendo todo el sobrante siempre lo puede hacer el custodio.
   - La empresa de una sola persona cambia la variable a `avisar` una vez, con motivo.
   - Por qué `bloquear` por omisión, aunque Caja chica y CP usan aviso: el dueño quiere bloqueos donde se pierde dinero. Un faltante es definitivo, pasa pocas veces y un retiro de planilla mueve montos grandes.

4. **Beneficiario del cheque (H2), regla fija**
   - El cheque sale siempre a nombre (nombres y apellidos) del usuario custodio; un texto distinto se rechaza (`custodio_invalido`).
   - Es fija porque protege la integridad del documento y del control S14.
   - El nombre legal según el DPI, como dato auditado de la ficha del usuario, va en la fase 2.

5. **O1:** el control es la hoja «Recibos para firmar» (PL-9c) más el reclamo del trabajador, y se explica en la ayuda. El arqueo por muestreo hecho por otra persona va en la fase 2.

6. **O2:** se abre una tarea aparte en Cuentas por pagar. Pasar allí del aviso al bloqueo cambiaría la decisión CP4-E-h/E-8 del dueño, así que esa parte se le consulta a él cuando se revise ese módulo. Planilla no espera por eso.

**Programado (servidor):**
- Variables `planilla.retiros.tope` y `planilla.retiros.separacion_de_funciones` (`configuracion-de-pagos.ts`); `planilla.configuracion` se hizo de auditoría permanente en la migración 0030 (antes no lo era, aunque este texto lo decía).
- `RetiroDePlanilla.creadoPor` (de `creado_por`, sin migración; no sale en el DTO). Reglas en `dominio/pagos/reglas-de-separacion.ts`; errores `quien_abrio_no_liquida_faltante` y `quien_abrio_no_anula_retiro` (422), `retiro_pasa_del_tope` (422).
- **Decisión simple tomada al programar:** que Bancos aplique su aprobación al retiro no se guarda en una columna: se vuelve a preguntar a `evaluar_aprobacion` al liquidar o anular (con el movimiento del retiro excluido, como al repartir) y, si aplica, manda `bloquear`. Al abrir se hace la misma pregunta solo para avisar (`retiro_con_separacion_estricta`).
- Con `avisar`, la respuesta lleva el aviso `retiro_sin_separacion_de_funciones` y la auditoría `autorizar` de `planilla.retiros` con el motivo (el del faltante o el de la anulación).
- El tope se calcula con los recibos que el usuario ve (RLS por localidad y grupo) y bloqueados (`for update`); quien ve menos tiene un tope más estricto, nunca más flojo. El aviso `aprobo_y_paga` sale en transferir, cheques y repartir, con auditoría `autorizar` de `planilla.pagos`.
- `custodio` escrito distinto del nombre del usuario custodio se rechaza con `custodio_invalido` (vale en cheque y en nota de débito, porque el depósito del sobrante sale a ese nombre).
- **Pendiente:** la ayuda de usuario (entregas, O1), el nombre legal del DPI en la ficha del usuario y el arqueo por muestreo (fase 2), y la pantalla de PL-9c con los avisos y los dos ajustes; la tarea aparte de Cuentas por pagar (O2); el aviso del custodio en PL-9c ya lo trae la respuesta del servidor. Visto bueno de las funciones `security definer` 0024 y 0025: ver §27.4 (lo reemplaza la revisión de Opus).

### 27.4 PL-9: hallazgos de la tercera revisión de Opus (2026-12-15)

- **Destino del faltante decidido en el evento** (dictamen contable 2026-11-18, gravedad media): `retiros_de_efectivo` suma
  `destino_del_faltante` (`cuenta_por_cobrar_al_custodio` o `perdida`) con la migración 0026, igual que Cuentas por pagar
  (CT-0d): check `(faltante > 0) = (destino_del_faltante is not null)` y check de valores. Liquidar con faltante lo exige
  (`destino_del_faltante_obligatorio`, 400, campo `destinoDelFaltante`); sin faltante se ignora y queda nulo. Sale en el DTO
  del retiro y en el evento `planilla.retiro_liquidado` (`destinoDelFaltante`; nulo en la apertura y la anulación). Los
  retiros ya liquidados con faltante quedan como `perdida`, que es como se trataban (flujo `faltante_de_efectivo_de_planilla`).
  **Pendiente (PL-CT):** la regla contable que lee el destino (cuenta por cobrar al custodio o pérdida); **PL-9c:** el
  selector del destino al liquidar.
- **Funciones `security definer` 0024 y 0025**: la revisión de Opus no halló nada grave (la empresa sale de `app.empresa_id`,
  `search_path` fijo, `revoke` a `public`, `grant` solo a `arrancar_app`, devuelven números o los ids pedidos) y las pruebas
  de `planilla-funciones-de-pagos` y `planilla-funciones-de-alcance` cubren el aislamiento por empresa y que ninguna esté abierta
  a `public`. El resto: aceptan ids fuera de la localidad o grupo de quien llama, pero la aplicación solo se las pasa de registros que
  ya leyó con la RLS (la planilla de los recibos que paga, el retiro que cargó con bloqueo, los pagos de la lista, los trabajadores
  de los recibos que ve), y la API no ofrece ninguna ruta que reciba esos ids sueltos. **Visto bueno (2026-12-15):** una segunda
  revisión de Opus volvió a leer las funciones de las migraciones 0024 y 0025 y los disparadores `verificar_pago_de_recibo` y
  `verificar_totales_del_pago` y no halló fugas (la llave compuesta impide cruzar empresas y los errores son genéricos). Esa
  revisión **reemplaza** el visto bueno del agente `seguridad` para unir este paso, como permite esta sección; si `seguridad`
  revisa PL-9c, puede repasar de paso estas funciones.

## 29. PL-3c programado (2026-12-14)

- **Rutas del cliente**: `/planilla/trabajadores` (lista con filtro de datos incompletos), `/nuevo`, `/alta-rapida`, `/:id` (ficha) y `/:id/editar`. En Puestos, «Aplicar a condiciones vigentes» y el enlace de cada ocupante a su ficha. En Grupos de pago: localidad, eliminar y ventana de accesos.
- **Decisiones de interfaz**:
  - El puesto llena la condición; los campos que la persona cambia se marcan «Ajustada», con «Volver a lo del puesto». Al servidor solo viajan los ajustes y los conceptos que difieren del puesto, y solo con `montos.ver`.
  - Alta rápida: lo común del lote se escribe una vez; cada fila pide nombre, sexo y vecindad (copia la de la fila anterior). Las filas vacías no se mandan, con dos o más personas se confirma con resumen, y la clave de idempotencia se renueva solo al empezar otro lote. El resultado marca «Posible duplicado» y «Datos incompletos».
  - La ficha muestra relaciones y condiciones; terminar, anular la terminación, reingresar, nueva condición, corregir y eliminar piden confirmación o ventana y muestran el mensaje del servidor si no se puede.
  - Los avisos de la condición salen como avisos emergentes.
  - Al elegir un puesto temporal, el formulario propone plazo fijo con la modalidad de `planilla.contratos.modalidad_temporal_predeterminada` (ahora `publica: true`, `hecho` por omisión), igual que el alta rápida en el servidor.
- **Pendiente**:
  - Descuentos propios (anticipos, préstamos, embargos) como conceptos de la condición: van en la ficha de descuentos de PL-8c; el editor de la condición ya ofrece ingresos, especie y el ISR retenido.
  - Ver los usuarios de un grupo (`GET /:id/usuarios`) no tiene pantalla; la ventana de accesos es por usuario.
  - Descuentos y recibos en la ficha: PL-8c y PL-6c.
  - Pruebas de navegador de punta a punta (alta rápida en celular, ficha, aplicar puesto, usuario sin `montos.ver`).

### 29.1 Correcciones de la revisión de PL-3c (2026-12-14)

- **Conceptos de la condición**: el editor de la condición tiene su propio filtro (`conceptosParaSumarEnCondicion`): ingresos activos que no calcula el motor, **incluida la especie** (los alimentos del campo solo en actividad agrícola; la vivienda y otras ventajas, siempre) y el **ISR retenido**. Cada concepto en especie pide la fecha de consentimiento de la persona (C1) y cambiarla cuenta como ajuste respecto del puesto. El puesto sigue sin ofrecer especie ni ISR.
- **Contrato en la ficha** (servidor de PL-CR): «Corregir antigüedad» (fecha y motivo de 10 letras en adelante; queda en la auditoría), «Envío a la DGT» (contrato escrito) o «Constancia verbal» (art. 27) en la relación, y «Envío a la DGT» en las condiciones posteriores a la primera de un contrato escrito. Piden `planilla.trabajadores.editar`; el servidor valida y su mensaje se muestra. La relación y la condición muestran la fecha o «Sin enviar» / «Sin entregar».
- **Pendiente**: la fecha de celebración del contrato escrito se escribe al crear la relación; no hay pantalla para cambiarla después (el servidor tampoco lo ofrece).


## 30. PL-6c programado (2026-12-14)

Casi todo es cliente y depende de lo que ya devuelven las rutas de PL-4 y PL-6; la revisión de Opus (2026-12-14) pidió además tres cambios pequeños del servidor, sin migraciones (ver «Correcciones de la revisión»).

- **Rutas**: `/planilla/planillas` (lista), `/planilla/planillas/:id` (ficha), `/planilla/planillas/:id/novedades` (grilla) y `/planilla/asistencia` («Asistencia de la cuadrilla»). Las dos primeras y la última están en el menú de Operación; la grilla se abre desde la ficha. Operación no lleva Excel.
- **Lista**: tarjetas con número, tipo, grupo, período, fecha de pago, estado y (con `montos.ver`) el neto; filtros por grupo, estado y año (selectores por nombre); aviso con atajo «Ver solo esas» cuando hay planillas calculadas esperando aprobación. «Nueva planilla» pide el grupo y trae del servidor el período que sigue (con fecha de pago y mes del IGSS); si solo hay un grupo queda elegido.
- **Ficha**: datos, motivos escritos al aprobar o anular, totales (solo con `montos.ver`) y cuatro pestañas con flechas, Inicio y Fin: **Recibos** (buscador por nombre sin tildes; cada recibo se abre para ver sus líneas por tipo y sus avisos; en una planilla calculada y con `montos.ver` + `planilla.planillas.ajustar-linea`, cada línea tiene «Ajustar»), **Novedades** (las vigentes por fecha; anular una a una en borrador con `planilla.novedades.crear`), **Avisos** (los del cálculo agrupados por tipo con las personas que alcanzan, primero lo que hay que revisar) y **Costo** (devengado + aportes + provisiones = costo total, de los totales de la planilla).
- **Botones según estado y permiso**: Calcular o Volver a calcular (con `montos.ver`), Aprobar (con `montos.ver`), Volver a borrador, Anular, Descartar y Crear complementaria. Se ocultan los que el estado no permite o el permiso niega; el servidor vuelve a validar y su mensaje sale como aviso. Recalcular y descartar piden confirmación (recalcular avisa que se pierden los ajustes a mano; al terminar, el aviso dice cuántos se descartaron y cuántas personas quedaron sin recibo).
- **Aprobar** es la confirmación: la ventana resume período, fecha de pago, recibos y neto, lista los **cambios desde la última planilla aprobada** (los de dinero primero) y pide solo los motivos que la ficha de aprobación encontró (bajo el mínimo y/o sin DPI pasado el plazo, de 10 a 300 letras, validados antes de enviar). Explica que quien calculó o ajustó puede no tener permitido aprobar. **Anular** pide motivo y fecha contable opcional y dice qué pasa con los recibos y las novedades.
- **Grilla de novedades** (solo borrador, exige `planilla.planillas.calcular`): una fila por persona activa del grupo y una columna por día del período. Se elige un «pincel» (día completo, medio día, faltó, borrar) y cada toque marca la celda; con el teclado, las flechas se mueven y `1`, `2`, `F` y `Supr` marcan. Lo ya registrado se ve en gris con candado y no se toca. Horas extra y unidades se escriben por persona y van a una fecha elegida (por omisión el último día del período). Los conceptos con que se pagan días, horas y unidades se eligen arriba (si solo hay uno queda elegido) y el motivo de las faltas también. Se manda todo junto (todo o nada, máximo 200 por envío, con aviso claro si se pasa) y los problemas (concepto sin elegir, número mal escrito con el nombre de la persona) se dicen antes de enviar. La barra de guardar queda pegada abajo.
- **Asistencia de la cuadrilla** (celular, exige `planilla.novedades.crear`, manda `POST novedades/campo`): día (hoy por omisión), grupo (único queda elegido) y localidad si hay varias; una tarjeta por persona con tres botones grandes (día, medio día, faltó; tocar de nuevo quita la marca) y horas extra y unidades; «Todas vinieron el día completo»; lo ya registrado ese día se ve y se bloquea; confirmación con resumen («12 días completos, 1 falta») y barra de guardar pegada abajo.
- **Lógica pura con pruebas** (`*.prueba.ts`): acciones por estado, planilla nueva, motivos de aprobación y anulación, costo, avisos por código, filtros, ajuste de línea, buscador de recibos, cambios de la ficha, pestañas, detalles, texto de novedades, captura (día, horas, unidades, conceptos), grilla (días del período, pincel, ya registradas), teclas de la grilla y asistencia.
- **Decisiones**: los nombres de grupo, concepto y persona son ayuda de lectura (sin permiso para verlos, la pantalla sigue y muestra el código); el filtro de conceptos por forma de cálculo es solo una ayuda, el servidor decide si sirve; las acciones nunca adivinan reglas de negocio, solo el estado y los permisos.

**Correcciones de la revisión de Opus (2026-12-14)**
- **Días solo a quien cobra por día**: `GET trabajadores` suma `tipoDePagoActual` (tipo de pago de la condición que rige hoy; no se escribe) y `POST novedades` (de la planilla y del campo) rechaza `dias` a una persona con sueldo (`dias_no_aplican_al_sueldo`), porque el motor ya le paga sus días por el período y se los pagaría dos veces (§3.8: `dias` son los días laborados de un jornalero). En la grilla y en la asistencia, a quien tiene sueldo o no tiene tipo de pago conocido solo se le ofrece «Faltó» y los extras; «Todas vinieron el día completo» no lo marca y no cuenta como «por marcar». Quien no tiene tipo de pago no se adivina: el servidor decide.
- **Motivos de aprobación según la política**: `GET planillas/:id/cambios-desde-la-ultima` suma `exigeMotivoBajoMinimo` y `exigeMotivoSinDocumento` (de `planilla.aprobacion.exigir_motivo_*`); la ventana de aprobación pide el motivo solo si hay recibos con el aviso **y** la empresa lo exige. Los textos de los avisos ya no mandan escribir el motivo: dicen que se pedirá solo si la empresa lo exige.
- **Idempotencia del celular**: `POST novedades/campo` acepta `claveDeIdempotencia` (uuid, opcional; operación `novedades_de_campo` por usuario). La asistencia manda una clave por contenido: un reintento idéntico la reutiliza y no duplica horas ni unidades; si cambia algo, la clave es nueva. La grilla de la planilla no la lleva: es de una planilla en borrador y un reintento se ve en lo ya registrado.
- **Extras ya anotados**: la tarjeta de asistencia muestra «Ya anotado hoy: 2 horas extra y 3 unidades» y la grilla «Ya: N» bajo cada casilla de horas y unidades. No se bloquean (se puede anotar más ese día; el tope de jornada lo revisa el servidor).
- Texto del aviso `suspension_sin_cobertura_igss`: dice que la empresa debe pagar una parte del salario según la escala por antigüedad (C11, §3.8, CT art. 67), no que se descuenta.

**Pendientes que deja**
- **Idempotencia de la grilla**: el lote de la planilla (`POST planillas/:id/novedades`) no acepta clave; un reintento tras un corte se evita mirando lo ya registrado (se ve con candado). Pedirlo al servidor si hace falta.
- **Costo por destino y localidad**: la pestaña Costo muestra el costo total; el reparto por destino y localidad (`costos_de_recibo`) no tiene ruta de lectura todavía.
- **Pestaña Pagos y jornadas sin repartir**: PL-9c y PL-CUc las agregan a la ficha; los botones «Imprimir recibos» y reporte en la ficha, PL-7c.
- **Asistencia por cuadrilla**: hoy se elige grupo y localidad; la cuadrilla como tal llega con PL-CUc.
- **Novedad de monto único** y **fecha de pago propia de la complementaria** (se manda vacía: el servidor la pone) no tienen entrada en la pantalla.
- **Más de 200 novedades** hay que guardarlas en partes (el servidor las acepta todo o nada hasta 200).
- La lista no pagina (carga todas las planillas); con años de historial conviene filtrar por año desde el servidor (la ruta ya lo admite).
- No se probó en el navegador (sin `npm run dev`): `pruebas-qa` debe recorrer la lista, la ficha en cada estado, aprobar con motivos, la grilla con teclado y la asistencia en celular, en modo claro y oscuro.

## 31. PL-8 programado (servidor, 2026-12-14)

*Al integrar con PL-10 (2026-12-15) las migraciones de PL-8 se renumeraron detrás de las de PL-10: una sola generada `0036_descuentos_programados` (las tablas y el estado `por_pagar` con la clase `deuda_con_el_patrono`, `pagado_por` y sus restricciones) y las tres a mano, `0037_proteccion_de_descuentos`, `0038_ubicacion_y_movimiento_de_descuentos` y `0039_saldo_con_planillas_calculadas` (SQL idéntico). Los números de abajo, de 0031 a 0035, son los de antes de esa renumeración.*

*Al integrar con PL-FT (2026-12-16) se renumeraron otra vez, detrás de las de PL-FT (`0036` a `0042`): una sola generada `0043_descuentos_programados` (la antigua `0036` más el cambio de `0040_condonables_con_monto_total`, con el estado final de la tabla) y las tres a mano, `0044_proteccion_de_descuentos`, `0045_ubicacion_y_movimiento_de_descuentos` y `0046_saldo_con_planillas_calculadas` (SQL idéntico). Donde abajo se cite `0036` o `0040` de PL-8, hoy es `0043`.*

**Hecho (servidor):** tabla `planilla.descuentos_programados` (migración 0031, con RLS por empresa y el alcance de
localidad y grupo copiado de la condición de la persona al crear) y las funciones y el disparador de la migración 0032;
columna `afecta_base_embargable` en `conceptos` y `lineas_de_recibo` (la llevan salario, horas extra, comisión,
bonificación voluntaria y vacaciones; PE-3); llave de `lineas_de_recibo.descuento_programado_id`; motor con prelación
(§3.10) y embargos (§23.3); configuración `planilla.embargos.base`, `.combinacion`, `.bases_permitidas` y
`.combinaciones_permitidas` (las dos últimas solo de instalación, todas auditadas); casos de uso crear, editar, terminar,
anular, listar, obtener y `RegistrarAnticipo`; rutas `/planilla/descuentos` y `POST /planilla/anticipos`; permisos
`planilla.descuentos.ver|crear|editar|anular`, `planilla.embargos.ver` y `planilla.anticipos.pagar`; eventos
`planilla.anticipo_pagado` y `planilla.anticipo_anulado`; el aviso de Bancos `bancos.movimiento_por_cambiar` ahora
rechaza también el movimiento de un anticipo.

**Decisiones:**

- **Clases y formas.** Clases: `embargo_alimentos`, `embargo_comun`, `anticipo`, `prestamo_de_tercero`, `cuota_sindical` y
  `otro_voluntario`. Formas: `cuota` (fija por planilla), `porcentaje` (de la base embargable) y `monto_mensual` (tope por
  mes calendario). El concepto sale de la clase (su naturaleza); `otro_voluntario` no tiene concepto de sistema: se elige
  uno o se toma el activo de esa naturaleza. Los voluntarios exigen la autorización escrita (CT art. 61).
- **Base del embargo (PE-3).** Lo salarial que el concepto marca como embargable, más la bonificación incentivo si la
  orden la incluye, más aguinaldo y Bono 14 si la orden los alcanza, y la indemnización solo con alimentos; menos el IGSS y
  el ISR retenidos. Manda la orden: sin esas marcas, solo el salario.
- **Límites.** Alimentos hasta el 50 % de su base; comunes hasta el 35 %. Con alimentos y combinación `adicional`, los
  comunes solo toman el 10 % adicional y el total no pasa del 50 %; con `excluyentes`, los comunes quedan en cero y avisan
  `embargo_sin_margen`. Los comunes comparten una capacidad y la agotan por fecha de notificación. Alimentos atrasados de
  más de seis meses se tratan como un embargo común.
- **Base `total_con_piso`.** Solo recorta los embargos comunes (los alimentos no se limitan por piso) para que el neto no
  baje del piso. Con `literal` no hay piso, pero se avisa `neto_bajo_minimo_por_embargo`. El piso es el mínimo diario por los
  días del período; sin mínimo conocido es cero (no se adivina). Es una simplificación pendiente del contador.
- **Instalación manda.** Si la elección de la empresa no está en `bases_permitidas` o `combinaciones_permitidas`, rige la de
  la instalación y el recibo avisa `configuracion_de_embargos_no_permitida`. El predeterminado de las combinaciones es
  `['adicional']`.
- **Prelación.** IGSS, ISR, alimentos, otros embargos, anticipos y deudas con el patrono, préstamos de terceros, cuotas
  sindicales y otros voluntarios; lo que no cabe en el neto queda en `pendienteNoDescontado`. Los embargos programados se
  calculan antes que los descuentos de concepto de la condición. Los descuentos que no son embargo toman su porcentaje de la
  base salarial. Una planilla complementaria no vuelve a descontar. Un embargo ajustado a mano conserva su
  `descuentoProgramadoId` y no se recalcula desde el descuento.
- **Saldo y cierre.** El saldo es el monto total menos lo de planillas aprobadas o pagadas (desde §31.2, también las calculadas) (función
  `planilla.descontado_de_los_descuentos`, `security definer`, por empresa). Al aprobar, los descuentos con monto total
  cubierto pasan a `terminado` y guardan la planilla que los cubrió; al anular la planilla, vuelven a vigente. Ambos dejan su
  rastro (`cerrar` y `reabrir`) en la misma transacción.
- **Lo ya aplicado no cambia.** Un disparador (`AR010`, `descuento_con_aplicaciones`) impide editar o anular un descuento que
  una planilla aprobada ya descontó; solo se termina. La tabla no se borra (`delete` quitado a la aplicación).
- **Anticipos.** `RegistrarAnticipo` crea el descuento por el monto entregado y lo paga: nota de débito o cheque no
  negociable por Bancos (concepto `anticipo_de_salario`) o efectivo sin banco con el pagador anotado (solo si Bancos no
  está activo). Por omisión se descuenta en cinco cuotas (CT art. 99); un plazo menor exige la autorización escrita (§31.1). Acepta clave
  de idempotencia, audita `pagar` y publica `planilla.anticipo_pagado`. Anular el anticipo ordena la anulación a Bancos y
  publica `planilla.anticipo_anulado`.
- **Permisos.** Escribir un descuento exige `planilla.montos.ver` (como pagar); un embargo, además `planilla.embargos.ver`,
  sin el cual los embargos no se listan ni se obtienen. Sin ver montos, el dinero sale en blanco. El rastro de
  `planilla.descuentos` solo lo ve quien ve embargos y se conserva mientras exista la empresa.
- **Cliente.** Solo el cambio mínimo: `afectaBaseEmbargable` en las afectaciones del concepto (el servidor ahora exige el
  campo en el ajuste).

**Pendientes que deja**
- **Pagar la retención a un tercero** (`PagarRetencionATercero`) y pagar el ISR retenido: ver §31.1.
- **Reglas de descuentos en el finiquito** (§23.7.5): PL-FT todavía no existe en el código.
- **Piso exacto** del embargo `total_con_piso` con el contador (hoy, mínimo diario por los días del período).
- **Cotejo del abogado** de los arts. 96 y 97 con el DCA.
- **Pantallas PL-8c**: descuentos en la ficha del trabajador, embargos, anticipo con su pago y configuración de embargos.
- **Cuentas por cobrar a empleados:** el oyente de `planilla.anticipo_pagado` y `planilla.anticipo_anulado` lo escribió PL-CT
  (2026-12-16, §34, «Anticipos, beneficiario y monto legal»).

### 31.1 PL-8: correcciones tras la revisión de Opus (2026-12-15)

**Reglas del cálculo (todas con prueba en `embargos-correcciones.prueba.ts`)**

- **Alimentos con un solo tope.** Las órdenes de alimentos vigentes (en el orden de su notificación) comparten el 50 % de la
  base: cada una toma lo que dejaron las anteriores. Lo que no cabe queda pendiente con `embargo_excede_limite`.
- **Antigüedad de los alimentos atrasados** desde la fecha de notificación de la orden (CT art. 97), no desde el fin del
  período de la planilla: una orden válida no baja a «común» con el paso de las planillas.
- **Quien gana el mínimo o menos es inembargable salvo por alimentos** (CT art. 96 a; dictamen laboral PE-1). Con la base
  `literal`, si el salario ordinario por día no supera el mínimo (`noSuperaElMinimo`, que compara con `<=`), la capacidad de
  los comunes es cero y sale `embargo_sin_margen`. Sin mínimo conocido no se adivina: se retiene y sale
  `embargo_sin_minimo_conocido`. Con `total_con_piso` manda el piso.
- **Cada embargo común con su propia base** (PE-3): lo que retienen los comunes en total no pasa de la capacidad de la base
  de cada uno (35 %, o con alimentos el adicional y el tope total menos lo retenido por alimentos). Un común que no alcanza
  aguinaldo ni Bono 14 no toma capacidad calculada con ellos; si el que sí los alcanza va primero, el otro puede quedar sin margen.
- **Pasos 4 a 6** (§3.10): los **préstamos de terceros y los otros descuentos voluntarios** solo toman la parte embargable
  (`embargo_comun_max_pct` de la base salarial, menos lo que ya retuvieron los embargos), nada si gana el mínimo o menos y sin
  bajar del piso con `total_con_piso`; lo que no cabe queda en `pendienteNoDescontado`. **Anticipos y cuota sindical** solo
  se recortan para que el neto no quede negativo: el CT art. 99 exceptúa los anticipos de la proporción embargable y la cuota
  sindical es una autorización del trabajador (art. 61). Decisión tomada al programar.
- **Anticipo en cinco períodos** (CT art. 99): por omisión la cuota es el monto entre cinco. Una cuota mayor, cualquier
  porcentaje de la base o todo en la primera planilla exigen `autorizacionEscrita` (la constancia de que el trabajador lo
  pidió; queda guardada en el descuento). La regla vive en el dominio (§31.2). **Pendiente:** la excepción «el anticipo no pasa del salario devengado del período» no se
  evalúa al registrar (no se conoce el devengado): hoy se cubre con la autorización.

**Alcance y consistencia de los descuentos (migración 0033)**

- La localidad y el grupo del descuento siguen a la condición de la persona: `ubicarTodasDe` (que ya movía la ficha y las
  relaciones) también reubica los descuentos con la función `planilla.ubicar_descuentos_de` (`security definer`: quien cambia
  la condición puede no ver la localidad del descuento). La ubicación es libre en el disparador `AR010`.
- `ConsultasDeDescuentos.delMovimiento` pasa por `planilla.descuentos_del_movimiento` (`security definer`): quien anula el
  movimiento en Bancos puede no ver la localidad de la persona.
- **Aprobar exige los descuentos al día:** `planilla.descuentos_cambiados_tras_calcular` cuenta los descuentos que se crearon,
  editaron, terminaron o anularon después de calcular (de las personas de la planilla); si hay alguno, `AprobarPlanilla`
  responde `descuentos_cambiados_despues_de_calcular` y hay que volver a calcular. Una complementaria no descuenta. Cambiar la
  ubicación también cuenta (es una falsa alarma sin riesgo: se recalcula).

**Permisos**

- **Terminar y anular** piden `planilla.montos.ver`; un embargo sin `planilla.embargos.ver` responde «no encontrado»; anular
  un anticipo ya pagado pide `planilla.anticipos.pagar` (`anticipos_sin_permiso`).
- **Recibo y embargos (P-14 d):** sin `planilla.embargos.ver`, las líneas de embargo de alimentos salen como «Embargo
  judicial» (sin su concepto ni su descuento) y los avisos de embargos, sin el dato de cuál es. Decisión simple tomada al
  programar, **sin consulta al representante del usuario**: confirmar en la revisión del paso.
- **Aviso de «aprobó y paga» del anticipo:** el anticipo pasa por `evaluarAprobacion` de Bancos como los pagos de recibos; no
  se agregó el aviso en la respuesta. Decisión simple, **sin consulta a `seguridad`**: confirmar en la revisión del paso.

**Excel de descuentos:** `planilla.descuentos.importar` y `.exportar`. Columnas del formulario (la persona por nombre o
código, sin concepto ni beneficiario: el concepto es el de sistema de la clase), mismas reglas que el formulario. Porque lleva
montos y embargos, bajar la plantilla, exportar e importar piden además `planilla.montos.ver` y `planilla.embargos.ver`.

#### 31.1.1 Respuesta del representante del usuario (2026-12-15)

_Respuestas a lo que dejó abierto la revisión de PL-8, con el criterio del dueño. El dueño puede revisarlas y cambiarlas. Nada de esto crea una variable de configuración nueva: lo que se fija aquí es ley o una regla de integridad. Los porcentajes de embargo y `planilla.embargos.combinacion` siguen siendo los parámetros que ya existen. Antecedentes que mandan: §22.13 PE-1 y PE-2 (no retener menos de lo ordenado), §23.7.2 P-29 y P-32, §31.1 y §31.4._

**Resumen de los dictámenes (2026-12-15)**
- **abogado-laboral-guatemala:** correcto con ajustes. El tope de los arts. 96 y 97 se aplica a lo que se retiene en total, sin importar si la línea la calculó el sistema o la escribió alguien. Las órdenes de alimentos comparten un solo 50 %. Lo común fijado a mano gasta del 35 % (o del adicional) y deja sin margen a los comunes siguientes, a los préstamos de terceros, a las deudas con el patrono y a los voluntarios. Retener de más es retención indebida (arts. 99 y 100; art. 12 del CT; art. 106 de la Constitución). Recomienda bloquear la aprobación cuando lo fijado pasa el tope y respetar la prelación por fecha de notificación. Para `deuda_con_el_patrono` pide constancia y subtipo, y en daños solo la aceptación escrita o la sentencia (art. 61). Un descuento terminado no se anula. Pide distinguir en el evento la condonación de la devolución (puede ser remuneración ante el IGSS). Sigue pendiente su cotejo de los arts. 61, 62, 96, 97, 99 y 100 con el DCA.
- **seguridad:** un descuento terminado no se anula (estado de cierre). Anularlo duplicaría la auditoría `cerrar`, la reversión contable y la segunda autorización; se rechaza con un error propio. La pérdida de una actualización entre Editar o Terminar y Anular (CWE-362) deja eludir el control de condonar, y se corrige con `descuentoBloqueado` más un `guardar` que no reescriba el estado. El evento `anticipo_anulado` debe decir ya si fue reversión o condonación, mientras nadie lo consume. Nada de esto es configurable.

**Decisiones**
1. **Un embargo fijado a mano cuenta en los topes (corregir antes de unir; regla fija, es ley).** Las líneas de embargo con `descuentoProgramadoId` se suman antes de calcular. Las de alimentos van a `retenido.alimentos`, las comunes a `retenido.comunes`, y todas a `embargado` y a la capacidad de los pasos 4 a 6. Cada una se cuenta en su lugar según la fecha de notificación. Si lo fijado ya pasa el tope, el valor manual **se conserva, sin recortarlo en silencio**, y el recibo sale con `embargo_excede_limite`. Cuando ese aviso viene de una línea fijada, **impide aprobar** hasta que se corrija la línea, porque retenerlo es ilegal y se puede corregir. Cuando lo fijado de una orden más reciente le quita margen a una más antigua, sale `embargo_fijado_desplaza_prelacion`, que avisa y no bloquea. Pruebas: (a) dos órdenes de alimentos con una fijada al 50 %: la otra queda en 0 con `embargo_excede_limite`; (b) un embargo común fijado al 35 %: el préstamo de tercero y la deuda con el patrono quedan en 0 y pasan a pendiente; (c) una línea fijada por encima del tope: aprobar responde con el error.
2. **`deuda_con_el_patrono` lleva constancia y subtipo (PL-8c; regla fija).** Subtipo obligatorio: `prestamo`, `tienda_o_comisariato` o `danos`. Constancia obligatoria: número o fecha del vale, pagaré o documento, con el archivo opcional. En `danos` solo vale la aceptación escrita del trabajador o la sentencia (CT art. 61). En la finca, el vale firmado de la tienda ya sirve, así que el trabajo diario no se frena. **Desde ya**, la ayuda de la clase lo dice y recuerda que no se puede obligar al trabajador a comprar en la tienda.
3. **Un descuento terminado no se anula (regla fija de integridad).** `AnularDescuento` solo acepta `vigente` o `por_pagar`. Con `terminado` responde `descuento_ya_terminado` (familia `ReglaDeNegocioInfringida`) y no deja una auditoría ni un evento nuevos. Para corregir se anula la planilla (que lo reabre) o se registra un movimiento contrario en PL-8c (abono o descuento nuevo), con su permiso, motivo y auditoría. Respeta el principio de no reescribir registros cerrados.
4. **El evento `planilla.anticipo_anulado` distingue la condonación desde ya.** Se agregan `tipo: 'reversion' | 'condonacion'` y `saldoCondonadoCentavos`. El tratamiento contable, ante el IGSS y en el ISR de lo condonado lo define `contador-guatemala` antes de que Contabilidad lo consuma. Mientras tanto sigue el aviso `condonacion_puede_ser_salario`.
5. **Concurrencia.** `EditarDescuento` y `TerminarDescuento` leen con `descuentoBloqueado`, igual que `PagarAnticipo` y `AnularDescuento`. `guardar` no reescribe `estado` cuando el caso de uso no lo cambia.
6. **Auditoría de la edición:** se guarda el motivo recortado que devuelve `motivoValido`.
7. **`embargo_sin_minimo_conocido` con base `literal`:** sigue lo decidido en §31.1. En PL-8c el aviso sale destacado en la pantalla de cálculo y en la lista de avisos al aprobar (no bloquea), y ofrece completar la circunscripción o el mínimo de la persona.
8. **Saldo condonado contra lo aprobado:** es correcto. Se agrega una prueba con una planilla calculada sin aprobar.
9. **Saldo del anticipo en la liquidación:** primero se ofrece descontarlo de la liquidación definitiva (art. 99, dentro de los límites del art. 97) y solo después condonarlo. Va en la fila de la liquidación, no en PL-8.

**Siguen pendientes (no bloquean la unión):** el cotejo del abogado con el DCA; el dictamen del contador sobre la condonación; P-29 (`excluyentes`), que sigue pendiente del dueño; y las confirmaciones anotadas en §31.1 (recibo sin `planilla.embargos.ver` y el aviso de «aprobó y paga» del anticipo).

**Lo programado con esta respuesta (2026-12-15, servidor)**

- **Punto 1.** `calcularEmbargos` recibe las líneas fijadas (`embargos-fijados.ts`): las cuenta primero en `retenido.alimentos` o `retenido.comunes` (y en `embargado` y la capacidad de los pasos 4 a 6) y calcula las demás con lo que queda. La línea fijada no se recorta ni se vuelve a aplicar contra el neto. Los avisos salen de `avisos-de-lo-fijado.ts`: la línea fijada que pasa el tope lleva `embargo_excede_limite` y `embargo_fijado_excede_limite` (esta es la marca que impide aprobar: `AprobarPlanilla` cuenta los recibos que la traen y responde 422 `embargo_fijado_sobre_el_tope`); lo calculado que se quedó en 0 por lo fijado lleva `embargo_excede_limite`, y `embargo_fijado_desplaza_prelacion` si lo fijado es de una orden más reciente. Los avisos de los embargos se recalculan también al ajustar una línea. Ajustar una línea deja su `pendienteNoDescontado` en 0. Pruebas: `embargos-fijados.prueba.ts` (a, b y c), `aprobacion-de-planilla.prueba.ts` y `planilla-embargos-fijados.api.prueba.ts`.
- **Punto 3.** `DescuentoProgramado.anular` lanza `DescuentoYaTerminado` (422 `descuento_ya_terminado`) antes de revisar aplicaciones. Pruebas: `descuento-programado.prueba.ts` y `planilla-anticipos-terminado.api.prueba.ts`.
- **Punto 4.** `planilla.anticipo_anulado` lleva `tipo` (`condonacion` si no hubo movimiento de Bancos, `reversion` si lo hubo) y `saldoCondonadoCentavos`. Pruebas API en `planilla-anticipos-terminado` y `planilla-anticipos-bancos`.
- **Punto 5.** `EditarDescuento` y `TerminarDescuento` usan `descuentoBloqueado`; `DescuentoProgramado.cambioElEstado()` y `RepositorioDeDescuentosDrizzle.guardar` solo escriben `estado` y `motivo` si el caso de uso los cambió. Prueba: `bloqueo-de-descuentos.prueba.ts`.
- **Punto 6.** La auditoría de la edición guarda el motivo recortado (misma prueba).
- **Puntos 2, 7 y 8, para otro paso:** el punto 2 (subtipo y constancia de `deuda_con_el_patrono`) y el 7 (aviso destacado en pantalla) van en PL-8c; la ayuda de la clase `deuda_con_el_patrono` aún no se escribe porque la ayuda de usuario de Planilla es de PL-8c. El punto 9 va en la fila de la liquidación (PL-FT).
- **Cliente:** el campo nuevo `recibosConEmbargoFijadoSobreElTope` de la ficha de aprobación y los dos avisos nuevos se muestran en PL-8c.

### 31.2 PL-8: segunda ronda de correcciones (2026-12-15)

- **Un descuento no se descuenta dos veces.** El saldo del motor resta lo que tomaron las otras planillas **calculadas,
  aprobadas o pagadas** (columna `tomado` de `planilla.descontado_de_los_descuentos`, migración 0034); la primera planilla
  calculada «reserva» el saldo y la segunda ya no lo toma. La lista de descuentos sigue mostrando solo lo aprobado
  (`aprobado`). `terminar_descuentos_cubiertos`, `reabrir_descuentos_cubiertos` y `ubicar_descuentos_de` ahora ponen
  `actualizado_en = now()`: anular la planilla que cubrió un descuento obliga a recalcular las otras (cierra también la falsa
  promesa de §31.1: cambiar la ubicación sí cuenta).
- **Anticipo.** La regla de los cinco períodos (`validarPlazoDelAnticipo`, dominio) rige para todo descuento de clase
  `anticipo`: formulario, Excel, edición y `RegistrarAnticipo`: cuota máxima `ceil(monto / 5)`; cualquier porcentaje de la
  base y cualquier plazo menor exigen la autorización escrita (`anticipo_invalido`). Un anticipo con su pago registrado no
  se corrige (`anticipo_pagado_no_se_corrige`): solo se termina o se anula.
- **Deuda con el patrono** (clase nueva `deuda_con_el_patrono`, migración 0031; usa la naturaleza `anticipo`, sin cambio de
  conceptos): préstamos del patrono, tienda o comisariato y daños. Va en el paso 4 de la prelación pero, como los préstamos
  de terceros, solo toma la parte embargable (CT art. 99, último párrafo; arts. 96). `anticipo` queda solo para anticipos de
  salario y pagos en exceso.
- **Consultas de esta ronda:** respondidas el 2026-12-15 en §31.3 (rótulo del embargo, separación de funciones del anticipo y
  anticipos y cuota sindical frente a la parte embargable).

**Pendiente: `PagarRetencionATercero`** (y pagar el ISR retenido), paso **PL-8b** de la tabla de §16. Necesita un modelo propio que el diseño no tiene: una tabla
de pagos de retención (beneficiario, monto, movimiento de Bancos, estado y anulación), la consulta de lo retenido en
planillas aprobadas y todavía no pagado por beneficiario, y la orden a Bancos con el concepto `pago_de_retencion_a_tercero`.
Falta que `arquitecto-de-datos` lo planifique; mientras tanto, lo retenido no tiene cómo pagarse al beneficiario desde Arrancar.

#### 31.3 Respuesta del representante del usuario (2026-12-15)

_Responde las tres consultas de §31.2 y las preguntas de los dictámenes de `abogado-laboral-guatemala` y `seguridad` del 2026-12-15. El dueño puede revisarlas y cambiarlas. Son valores predeterminados configurables, salvo lo que la ley no deja elegir._

**Resumen de los dictámenes**
- **Abogado laboral: correcto con ajustes.** No limitar los anticipos de salario ni los pagos en exceso por la parte embargable es correcto (CT art. 99: se amortizan en al menos cinco períodos, sin intereses). Lo mismo con la cuota sindical, que es una retención para el sindicato y no una deuda ni un embargo (art. 61). En cambio, `deuda_con_el_patrono`, `prestamo_de_tercero` y `otro_voluntario` sí van con el tope embargable («en los demás casos», art. 99). La regla «el anticipo no pasa del devengado del período» no es ley. El rótulo «Embargo judicial» es legal (art. 102) y la regla debe valer en todas las salidas. Ajustes: la constancia del sindicato vale para la cuota sindical; daños solo con aceptación escrita o sentencia (art. 61); `excluyentes` contradice PE-2; la bonificación incentivo queda fuera de la base por omisión. Falta cotejar los arts. 61, 96, 97 y 99 con el DCA.
- **Seguridad: alta, fraude interno.** `PagadorDeAnticipos` descarta lo que devuelve `bancos.evaluarAprobacion`, y una sola persona crea la deuda y saca el dinero. Además, terminar un anticipo con saldo lo condona sin ningún control. Media: el embargo de alimentos se ve en el PDF y en el Excel (CWE-212 y CWE-359) sin `planilla.embargos.ver`. Media residual: no se puede impedir que alguien se adelante salario a sí mismo, porque no hay vínculo trabajador ↔ usuario.

**Decisiones**

1. **Rótulo del embargo (P-14 d).** Sin `planilla.embargos.ver`, **todos** los embargos (alimentos y comunes) salen como «Embargo judicial», sin porcentaje, base, beneficiario ni número de orden.
   - Es **una sola regla de proyección** en el dominio o el DTO, que usan el recibo de la API, el PDF de recibos (`boleta-de-pago.ts`), el Excel del reporte (`reporte-de-planilla.ts`: las columnas de embargo se juntan en una, «Embargos judiciales», con la suma por persona), el libro de salarios, los avisos del recibo y los eventos `planilla.*`.
   - Prueba: un usuario con `montos.ver` y sin `embargos.ver` no ve «alimentos» ni el `conceptoId` del embargo de alimentos en ninguna salida. Va con una lista de salidas obligadas, como `lectores-de-auditoria.prueba.ts`.
   - La **boleta que se entrega al trabajador y el libro de salarios** salen con el rótulo genérico para cualquiera que los imprima, así una reimpresión es igual a la anterior (dictamen del 2026-12-09, C12). Variable `planilla.embargos.rotulo_en_boleta` (empresa e instalación; `generico` por omisión | `concepto`; auditada).
   - Es solo presentación: no cambia registros ni recibos ya cerrados.
   - Por qué: P-14 d es del dueño, los dos especialistas coinciden y se protege el dato en todas las salidas.

2. **Separación de funciones del anticipo (consulta 2).**
   - a) **Si Bancos aplica su aprobación, se bloquea siempre (fijo).** `RegistrarAnticipo` deja el anticipo «por pagar» y lo paga otro usuario con `planilla.anticipos.pagar`. Sale `requiere_aprobacion_en_bancos`, como en `avisosDeBancos`. Por qué: Q-A3 = a, y es la misma regla que en los retiros (§27).
   - b) **Si Bancos no aplica:** variable nueva `planilla.anticipos.separacion_de_funciones` (`bloquear` | `avisar`; empresa e instalación; `auditada: true`). **Predeterminado `avisar`**: se permite con el aviso `registra_y_paga` y se deja el rastro `autorizar` de `planilla.anticipos` en la misma transacción; el motivo es opcional. `bloquear` aplica la regla de a).
   - Por qué `avisar` y no `bloquear`, como recomendó seguridad: el dueño ya aceptó en Q-A6 c que los anticipos de Cuentas por liquidar se entreguen sin una segunda persona. Además, el anticipo se recupera solo en la planilla y es frecuente en el trabajo diario de una finca (el administrador da el vale). La pérdida real está en condonarlo, y eso se bloquea (punto c). El dueño puede cambiar el predeterminado.
   - c) **Condonar.** Terminar un `anticipo` o una `deuda_con_el_patrono` que todavía tiene saldo pide el permiso nuevo **`planilla.anticipos.condonar`** (asignable) y un motivo. Se audita `cerrar` con el saldo condonado. Con `bloquear`, no lo puede hacer quien registró ni quien pagó; con `avisar`, sí, con el aviso `condona_quien_registro`. Sin el permiso responde 403 (`anticipos_sin_permiso`). Las pruebas cubren cada valor de la variable, con Bancos aplicando y sin aplicar.
   - **Consulta al contador (no bloquea la unión):** si condonar un anticipo es salario afecto a IGSS e ISR. Mientras tanto, solo un aviso.
   - d) **Reportes:** «Anticipos registrados y pagados por la misma persona» y «Anticipos terminados con saldo (condonados)». El cruce del nombre del beneficiario con el del usuario que lo registró solo avisa, nunca bloquea (los nombres se repiten).

3. **Anticipos, cuota sindical y la parte embargable (consulta 3).** Se confirma lo programado (CT arts. 99 y 61).
   - Cinco períodos mínimos, **fijo por ley**. La empresa solo puede subirlo: `planilla.anticipos.periodos_minimos` (empresa e instalación, 5 por omisión, la validación exige ≥ 5). Pagar antes o usar porcentaje exige la autorización escrita (fijo).
   - **Cuota sindical (L-1):** la constancia puede ser del trabajador **o la solicitud del sindicato** (número y fecha del oficio). Es fijo, porque así lo dice el art. 61.
   - **Cooperativa:** la cuota de socio va como `cuota_sindical`, y el abono a un préstamo de la cooperativa, como `prestamo_de_tercero` (con tope embargable). Se dice en la ayuda de la clase.
   - **Daños** en `deuda_con_el_patrono`: exigen la constancia de aceptación escrita del trabajador o de la sentencia (art. 61).
   - «El anticipo no pasa del devengado del período» no es ley, así que no se evalúa ni bloquea.
   - **Vale del período (L-2):** sí, en PL-8c o después. Es la forma `vale_del_periodo`, que se descuenta completa en la planilla del período de su fecha si al calcular no pasa del devengado neto de embargos. Lo que pase se va a cinco cuotas con el aviso `vale_excede_devengado`. Variable de empresa `planilla.anticipos.vales_del_periodo`, `false` por omisión. Las fincas con jornaleros la encienden (finca de referencia).

4. **`excluyentes` (L-3).** Ya lo respondió P-29 (§23.7.2): la clave se conserva por la nota del dueño en §22.13, con `planilla.embargos.combinacion` = `adicional` y `combinaciones_permitidas` = `['adicional']` en la instalación. **Quitarla del todo sigue [pendiente del dueño].** No se cambia nada en PL-8, salvo verificar con una prueba que esos son los predeterminados del código. La fila de §10.4 que decía `excluyentes` está reemplazada.

5. **Bonificación incentivo en la base del embargo:** apagada por omisión y solo se enciende cuando la orden la nombra (PE-3; Decreto 78-89, reformado por el 37-2001).

**Para unir PL-8:** antes hay que cumplir el punto 1 (regla única en todas las salidas, con su prueba) y los puntos 2 a) a c). Las consultas de §31.2 quedan cerradas con esta respuesta y los dictámenes cumplen las confirmaciones que pedía el diseño. Siguen pendientes, sin bloquear la unión: el cotejo de los arts. 61, 96, 97 y 99 con el DCA, la consulta al contador sobre la condonación, `vale_del_periodo` (PL-8c) y P-29 (dueño).

**Lo programado con esta respuesta (2026-12-15)**

- **Punto 1.** `aplicacion/dto/rotulo-de-embargos.ts` (`conEmbargosGenericos`, `recibosParaQuienMira`, `puedeVerEmbargos`: sin el permiso, o si la vista no lo dice, no se ve) lo usan `proyectarMontosDeRecibo`, el PDF (`GenerarRecibosEnPdf`: la boleta sale genérica para todos salvo con `rotulo_en_boleta` = `concepto` y permiso de ver embargos) y el reporte con su Excel (columna única «Embargos judiciales» con la suma por persona y total). Los eventos `planilla.*` informan la naturaleza del embargo de alimentos como `embargo_judicial` (`naturalezaSinDetalleDeEmbargo`); conservan el `conceptoId` porque lo lee Contabilidad (PL-CT), no una persona. Los avisos del recibo ya llevan códigos genéricos (`embargo_sin_margen`…) y su detalle se oculta. Pruebas: `rotulo-de-embargos.prueba.ts` (lista de salidas obligadas) y `planilla-embargos-rotulo.api.prueba.ts`. El **libro de salarios** aún no existe: cuando se programe usa la misma función.
- **Punto 2 a) y b).** Estado nuevo `por_pagar` del descuento (migración `0035_anticipos_por_pagar`: restricciones del estado y de `descuentos_por_pagar_sin_pago`, columna `pagado_por`). `RegistrarAnticipo` evalúa `bancos.evaluarAprobacion` antes de crear: si Bancos aplica o la variable es `bloquear`, lo deja por pagar (no se descuenta) con el aviso `requiere_aprobacion_en_bancos` y lo paga otra persona con `POST /planilla/anticipos/:descuentoId/pagar` (`PagarAnticipo`; quien lo registró recibe `quien_registro_no_paga_el_anticipo`); con `avisar` lo registra y paga a la vez con el aviso `registra_y_paga` y la entrada `autorizar`. Decisión: la entrada `autorizar` va en el recurso `planilla.descuentos` (el de auditoría permanente que ya existe) y no en uno nuevo `planilla.anticipos`. `PagadorDeAnticipos` ya no descarta la decisión de Bancos: avisa `requiere_aprobacion_en_bancos` al pagar. Un anticipo por pagar se puede anular (sin movimiento de Bancos).
- **Punto 2 c).** `TerminarDescuento` pide `planilla.anticipos.condonar` (403 `anticipos_sin_permiso`) cuando el anticipo o la deuda con el patrono tiene saldo; la entrada `cerrar` lleva `saldoCondonadoCentavos`; con `bloquear`, `quien_registro_o_pago_no_condona` (422); con `avisar`, el aviso `condona_quien_registro` en `advertencias`. Pruebas: `planilla-anticipos-separacion.api.prueba.ts` y `planilla-anticipos-condonar.api.prueba.ts`.
- **Punto 4.** `configuracion.prueba.ts` verifica los predeterminados `adicional` y `['adicional']`.
- **Para otro paso** (en la tabla de §16, fila PL-8): puntos 2 d) y 3 (`periodos_minimos`, constancias del sindicato y de daños, `vale_del_periodo`), el rótulo en el libro de salarios, la consulta al contador y el cotejo con el DCA.

#### 31.4 Respuesta del representante del usuario (2026-12-15): hallazgos de la revisión de PL-8

_Responde los tres hallazgos de la revisión de PL-8 y las preguntas de los dictámenes de `abogado-laboral-guatemala` y `seguridad` del 2026-12-15. Los dictámenes cumplen las confirmaciones que pedía el diseño. El dueño puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**
- **Abogado laboral: correcto con ajustes.**
  - Hallazgo 1: es un error de código, pero el pago doble no se puede recuperar con un descuento extra. El art. 99 del CT obliga a amortizar en al menos cinco períodos, sin intereses y dentro de los topes de los arts. 96 y 97. Por eso hay que prevenirlo.
  - Hallazgo 2: anular un anticipo ya entregado sin que el trabajador devuelva el dinero equivale a perdonar la deuda. Debe tener el mismo control que «terminar con saldo» (§31.3 c). Anular un anticipo que nunca se entregó está bien. Uno pagado por Bancos solo se puede anular si Bancos revierte el movimiento.
  - Hallazgo 3: no conoce una norma del IGSS sobre condonar anticipos (Acuerdo 1421, reformado por el 1520). En su opinión (certeza media), la condonación puede tratarse como remuneración afecta a IGSS y, para la SAT, como renta del trabajo; lo de ISR lo decide el contador. Pide ya el aviso provisional y, más adelante, una variable de tratamiento. Al terminar la relación, recomienda proponer primero descontar el saldo en la liquidación (art. 99).
- **Seguridad: hallazgo 2 alto, hallazgo 1 medio.**
  - Hallazgo 1: es una condición de carrera (CWE-362/367). Se corrige con bloqueo de fila, revisión del estado después del bloqueo e idempotencia, igual que en los pagos de recibos.
  - Hallazgo 2: es una autorización incorrecta y deja saltarse un paso del flujo (CWE-863/841). Una sola persona puede registrar, pagar en efectivo y anular. El control debe depender del efecto económico y no del nombre de la acción. No hace falta una variable nueva.
  - Hallazgo 3: no es de su materia.

**Decisiones**

1. **Pago doble de un anticipo (hallazgo 1). Es una corrección y no se configura nada.**
   - `PagarAnticipo` bloquea el descuento al leerlo (`for update`, como `repositorio-de-pagos`) y vuelve a revisar `por_pagar` después del bloqueo.
   - `esquemaPagoDeAnticipo` acepta `claveDeIdempotencia` (opcional, como en `RegistrarAnticipo`) y el pago corre con `ejecutarUnaVezEnPagos`.
   - Si el anticipo ya está pagado, la respuesta es 409, o la misma respuesta si la clave se repite.
   - Prueba: dos pagos a la vez dejan un solo movimiento en Bancos y ningún movimiento huérfano.
   - Por qué: aquí se pierde dinero, y en ese caso el dueño prefiere bloquear. Además repite la forma que ya tienen los pagos.

2. **Anular cuando el dinero ya salió es condonar (hallazgo 2).** El control depende del efecto económico y no del nombre de la acción:
   - a) **Anticipo `por_pagar`:** se anula como hoy, solo con `planilla.descuentos.anular`. No salió dinero; es corregir un error de captura.
   - b) **Anticipo pagado sin movimiento de Bancos, o `deuda_con_el_patrono` con saldo:** anular aplica las mismas reglas que condonar (§31.3 c), con la misma función de dominio (`exigirCondonacionPermitida`):
     - pide `planilla.anticipos.condonar` (si falta, 403 `anticipos_sin_permiso`) y un motivo obligatorio;
     - respeta `planilla.anticipos.separacion_de_funciones`: con `bloquear`, ni quien registró ni quien pagó pueden anular (422 `quien_registro_o_pago_no_condona`); con `avisar` (predeterminado), sí pueden, con el aviso `condona_quien_registro`;
     - la auditoría lleva la entrada `cerrar` con `saldoCondonadoCentavos`, además del registro como estaba antes;
     - la anulación aparece en el reporte «Anticipos terminados con saldo (condonados)».
   - c) **Anticipo pagado por Bancos:** anular el descuento pide a Bancos, por evento, que anule su movimiento, y pasa por las reglas y la aprobación de Bancos. Si Bancos no lo permite (por ejemplo, el movimiento ya está conciliado), el anticipo **no se anula**: sale 422 con un mensaje que indica terminarlo con saldo (que es condonar) o esperar a que el trabajador devuelva el dinero. No se permite el descuadre al conciliar.
   - d) **Si el trabajador devuelve el dinero,** la devolución se registra como abono y deja el saldo en cero. Después el descuento se termina sin condonar. Si ese abono todavía no existe, va a PL-8c con los demás pendientes de §31.3.
   - No hay variable nueva. El predeterminado sigue siendo `separacion_de_funciones` = `avisar` (§31.3 b), y el permiso `condonar` se asigna por rol en cada cuenta.
   - Pregunta de seguridad 1: ¿se permite anular con los permisos de condonar, o se prohíbe y se obliga a terminar con saldo? Se elige permitirlo con los mismos permisos. Con una sola regla de dominio, un solo permiso y un solo reporte que vigilar, el control es el mismo por las dos entradas. Así no hace falta otra pantalla para corregir un vale entregado por error.
   - Pregunta de seguridad 2: si Bancos ya no puede revertir el movimiento, se bloquea la anulación, como recomendó seguridad.
   - Pruebas: las tres ramas (a, b y c), cada valor de la variable, con y sin el permiso, el caso en que quien registró y pagó intenta anular, y el de un movimiento de Bancos que no se puede anular.
   - Por qué: los dos especialistas coinciden. En §31.3 se decidió que la pérdida real está en condonar y que eso se controla, y aquí se pierde dinero.

3. **¿La condonación es salario afecto a IGSS e ISR? (hallazgo 3)**
   - **Ahora (para unir PL-8):** toda condonación (terminar con saldo, o anular según 2 b) lleva siempre en `advertencias` el aviso nuevo `condonacion_puede_ser_salario`, aparte de `condona_quien_registro`. Texto: «El saldo condonado puede considerarse salario afecto a IGSS e ISR. Consulte a su contador; si corresponde, inclúyalo como ingreso afecto en la próxima planilla». Con esto se cumple el «mientras tanto, solo un aviso» de §31.3.
   - **Consulta a `contador-guatemala`** (sigue abierta y no bloquea la unión): tratamiento en ISR (Decreto 10-2012, art. 68) y en el IGSS (texto vigente del Acuerdo 1421, con la reforma del 1520).
   - **Cuando responda:** se define la variable `planilla.anticipos.tratamiento_de_condonacion` (cuenta y empresa; `auditada: true`), con tres valores:
     - `solo_avisar`: predeterminado mientras no haya dictamen;
     - `ingreso_afecto_en_planilla`: crea un ingreso afecto por el monto condonado en la siguiente planilla abierta del trabajador; si el trabajador ya terminó, va a la liquidación o a una planilla complementaria;
     - `no_afecto`: para la empresa cuyo asesor lo sostenga, con motivo.
     Si el contador confirma que la condonación es salario afecto, el predeterminado pasa a `ingreso_afecto_en_planilla`, como recomienda el abogado. No se define antes para no ofrecer valores que nadie ha validado.
   - **Paso de liquidación:** si el trabajador termina con saldo de anticipo, el sistema propone primero descontarlo de la liquidación (art. 99, dentro de los límites del art. 97) y solo después ofrece condonar. Va a la fila de la liquidación en §16.
   - Las condonaciones ya hechas no se recalculan.
   - Por qué: es conservador con los impuestos y no inventa ley. Avisar sin bloquear es lo que se acordó mientras falte el dictamen, y el tratamiento queda configurable por empresa.

**Para unir PL-8:** antes deben cumplirse los puntos 1, 2 a) a c) y el aviso del punto 3, con sus pruebas.

**Pendiente sin bloquear la unión:**
- la consulta al contador y la variable `tratamiento_de_condonacion`;
- el abono por devolución (2 d) si no existe;
- la propuesta de descontar el saldo en la liquidación;
- el cotejo de los arts. 61, 96, 97 y 99 con el DCA;
- lo de PL-8c y P-29 (del dueño).

**Lo programado con esta respuesta (2026-12-15)**

- **Punto 1.** `RepositorioDeDescuentos.bloquear` (`select … for update`) y `descuentoBloqueado`; `PagarAnticipo` lo usa, revisa `por_pagar` después del bloqueo (409 `anticipo_no_esta_por_pagar`, error `AnticipoYaNoEstaPorPagar`) y corre con `ejecutarUnaVez` (operación `pagar_anticipo:<descuentoId>`); `esquemaPagoDeAnticipo` acepta `claveDeIdempotencia`. Se usó la idempotencia de `operacion-idempotente.ts`, la misma que `RegistrarAnticipo`. Prueba: `planilla-anticipos-pago-doble.api.prueba.ts`.
- **Punto 2.** `AnularDescuento` bloquea la fila, aplica `exigirCondonacionPermitida` cuando `anularCondona` (anticipo entregado sin movimiento de Bancos o deuda con el patrono), deja `cerrar` con `saldoCondonadoCentavos` además de `anular` y devuelve `advertencias`. Si Bancos rechaza revertir (cualquier `ReglaDeNegocioInfringida` o `RecursoEnUso` suyo), sale 422 `anticipo_sin_reversa_en_bancos`. Un anticipo `por_pagar` no pide nada más. Pruebas: `planilla-anticipos-anular.api.prueba.ts`, `anular-descuento.prueba.ts` (el rechazo de Bancos, con doble) y `condonacion.prueba.ts`.
- **Punto 3 (aviso).** `condonacion_puede_ser_salario` en toda condonación (`AVISO_CONDONACION_PUEDE_SER_SALARIO`).
- **Para otro paso** (fila PL-8 de §16): la consulta al contador y `tratamiento_de_condonacion`, el abono por devolución (2 d), la propuesta de descontar el saldo en la liquidación (fila de la liquidación), el reporte «Anticipos terminados con saldo (condonados)» (ya lo alimenta la entrada `cerrar`) y lo de §31.3 que seguía pendiente.

#### 31.5 Respuesta del representante del usuario (2026-12-15): segunda revisión de PL-8 (anular y editar anticipos y deudas)

_Responde los dos hallazgos de la segunda revisión de PL-8 y las preguntas de los dictámenes de `abogado-laboral-guatemala` y `seguridad` del 2026-12-15. Los dictámenes cumplen las confirmaciones que pedía el diseño. El dueño puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**
- **Abogado laboral: el diseño de §31.4 es correcto; la implementación deja abiertas dos puertas.**
  - Anular un anticipo `vigente` (registrado por el formulario o por Excel) es condonar, porque el trabajador ya recibió el dinero.
  - Bajar o quitar el monto total editando es una condonación parcial o total.
  - Recomienda tratar la reducción como condonación, con un solo control y una sola entrada auditada, porque sirve para el vale mal capturado.
  - No pide una excepción por «error de captura»: se anula con el permiso de condonar y el motivo lo dice.
  - Fuera del hallazgo: subir la deuda del trabajador sin un documento que él firme puede reclamarse como retención indebida (CT arts. 88, 99 y 100). Pide motivo y rastro, sin bloquear.
  - Falta cotejar los arts. 97, 99 y 100 con el DCA. Lo de ISR sigue consultado al contador.
- **Seguridad: los dos hallazgos son medios.** Son autorización incorrecta y lógica de negocio (OWASP A01, CWE-863 y CWE-840).
  - Hallazgo 1: se decide por `estado` y no por `formaDePago`.
  - Hallazgo 2: recomienda prohibir la reducción por edición (422) para no abrir una tercera puerta. Acepta como alternativa válida pasarla por `exigirCondonacionPermitida`.
  - Pide rechazar una cuota o un porcentaje en 0 en anticipo y deuda.
  - Pregunta si se pone un tope a `fechaDeInicio`.
  - La regla no debe ser configurable.

**Decisiones**

1. **Anular un anticipo `vigente` sin movimiento de Bancos es condonar (hallazgo 1).** Es una corrección del código; no se configura nada.
   - `anularCondona` decide por `estado`. Solo `por_pagar` se anula libre con `planilla.descuentos.anular` (§31.4 2 a).
   - Todo anticipo `vigente` sin `movimientoId` aplica §31.4 2 b), tenga o no `formaDePago` y venga del formulario, de Excel o de `PagarAnticipo`:
     - permiso `planilla.anticipos.condonar` y motivo;
     - separación de funciones;
     - entrada `cerrar` con `saldoCondonadoCentavos`;
     - avisos `condona_quien_registro` y `condonacion_puede_ser_salario`.
   - Con `movimientoId` aplica §31.4 2 c). La deuda con el patrono queda como está.
   - No hay excepción por «error de captura»: un vale duplicado se anula con el permiso de condonar y el motivo lo explica. El contador descarta el aviso de salario cuando no aplica.
   - Pruebas:
     - la de `condonacion.prueba.ts` que espera «no condona» con `formaDePago: null` se invierte y se escribe por `estado`;
     - prueba de API: un anticipo creado por el formulario y anulado sin el permiso da 403 `anticipos_sin_permiso`;
     - con el permiso, deja `cerrar` con `saldoCondonadoCentavos` y los dos avisos.
   - Por qué: §31.4 ya dice «anticipo pagado sin movimiento de Bancos». El efecto económico manda y los dos especialistas coinciden.

2. **Bajar el monto total editando es condonar (hallazgo 2, opción del abogado).**
   - **Anticipo `vigente` o `deuda_con_el_patrono`:** si la edición baja `montoTotalCentavos`, pasa por la misma función de dominio `exigirCondonacionPermitida`:
     - permiso `planilla.anticipos.condonar` (si falta, 403 `anticipos_sin_permiso`) y motivo obligatorio;
     - respeta `planilla.anticipos.separacion_de_funciones`;
     - la entrada `corregir` lleva `saldoCondonadoCentavos` con la diferencia;
     - avisos `condona_quien_registro` y `condonacion_puede_ser_salario`;
     - aparece en el reporte de condonados, que pasa a llamarse «Anticipos y deudas condonados (total o parcial)».
   - **Quitar el monto total** (dejarlo vacío) en un anticipo o una deuda `vigente` no se permite: 422 `monto_total_no_se_quita`.
   - **El monto total no puede quedar por debajo de lo ya descontado** en planillas aprobadas: 422.
   - **Cuota o porcentaje en 0** en anticipo y deuda: se rechazan siempre (422).
   - En `por_pagar` la edición sigue libre, porque no ha salido dinero.
   - La regla va en el dominio (`DescuentoProgramado.corregir` o la función común), no en el controlador, para que también valga si algún día se edita con Excel.
   - **No es configurable:** es un control de integridad, como dijo seguridad. La separación de funciones y el permiso por rol siguen siendo configurables como hasta ahora; no hay variable nueva.
   - Pruebas:
     - bajar el monto sin el permiso da 403;
     - con el permiso, el motivo y los avisos se registran;
     - con `bloquear`, quien registró no puede bajarlo;
     - quitar el monto da 422;
     - una cuota en 0 da 422;
     - en `por_pagar` la edición sigue libre.
   - Por qué no prohibirla, como prefería seguridad:
     - En §31.4 (pregunta 1 de seguridad) ya se eligió permitir anular con los permisos de condonar, con una sola regla, un solo permiso y un solo reporte. Aquí se aplica lo mismo, sin agregar otro control.
     - El dueño valora el trabajo diario: el vale mal capturado se corrige en un paso.
     - Prohibir obliga a terminar con saldo y volver a registrar cuando parte del anticipo ya se descontó. Eso deja dos registros y una condonación falsa por el total.
     - El control es el mismo.

3. **Subir el monto total de un anticipo o una deuda `vigente` (punto del abogado).**
   - Se permite con motivo obligatorio y deja la entrada `corregir` con el valor anterior y el nuevo. El comprobante del descuento muestra el cambio.
   - Variable nueva `planilla.descuentos.aumento_de_deuda` (empresa e instalación; `auditada: true`), con dos valores:
     - `avisar` (predeterminado): sale el aviso `aumento_sin_constancia`, que recomienda guardar la aceptación escrita del trabajador;
     - `exigir_constancia`: pide el número o archivo de la constancia firmada.
   - Si el aumento es dinero nuevo entregado, el aviso sugiere registrarlo como otro anticipo, que pasa por pago y separación de funciones.
   - Puede ir en PL-8c y no bloquea la unión.
   - Por qué: protege al trabajador (CT arts. 99 y 100) sin bloquear correcciones legítimas. Se avisa en vez de bloquear porque el riesgo para la empresa es bajo, y la empresa más estricta lo cambia.

4. **Tope a `fechaDeInicio` (pregunta 2 de seguridad).**
   - No se bloquea: posponer el cobro no condona nada, y si al final queda saldo se exige condonar.
   - Aviso `inicio_de_cobro_lejano` cuando el inicio queda más allá de `planilla.descuentos.dias_aviso_inicio_lejano` (empresa e instalación; 90 por omisión).
   - La liquidación debe ver el saldo pendiente (fila de la liquidación en §16).
   - Va en PL-8c y no bloquea la unión.

**Para unir PL-8:** antes deben cumplirse los puntos 1 y 2, con sus pruebas.

**Pendiente sin bloquear la unión:**
- los puntos 3 y 4 (PL-8c);
- el cotejo de los arts. 97, 99 y 100 con el DCA;
- lo que seguía pendiente de §31.3 y §31.4: la consulta al contador y `tratamiento_de_condonacion`, el abono por devolución y la propuesta de descontar el saldo en la liquidación.

**Lo programado con esta respuesta (2026-12-15)**

- **Punto 1.** `anularCondona(descuento)` decide por `estado === 'vigente'` y `movimientoId === null` (o deuda con el patrono), sin mirar `formaDePago`. Pruebas: `condonacion.prueba.ts` y `planilla-anticipos-condonar-por-correccion.api.prueba.ts`.
- **Punto 2.** `DescuentoProgramado.corregir` devuelve los centavos que deja de cobrar (anticipo o deuda con el patrono) y lanza `MontoTotalNoSeQuita` (422 `monto_total_no_se_quita`) si se quita el monto total. `EditarDescuento` recibe `motivo` (la solicitud `PUT` lo acepta), lo exige si baja el monto, llama a `exigirCondonacionPermitida` con `condonadoCentavos` y deja la entrada `corregir` con `saldoCondonadoCentavos`; devuelve `advertencias`. La cuota o el porcentaje en 0 ya se rechazaban en `validarDescuento` (hay prueba nueva). El reporte «Anticipos y deudas condonados (total o parcial)» queda en PL-8c.
- **Sin cambio:** un anticipo `por_pagar` sigue sin editarse (solo se anula, libre), como ya decía el dominio; «no puede quedar por debajo de lo ya descontado» no hace falta aún, porque editar exige que ninguna planilla aprobada lo haya aplicado (el descontado es siempre 0).
- **Para otro paso (PL-8c):** los puntos 3 y 4 (`aumento_de_deuda`, `inicio_de_cobro_lejano`), el cotejo de los arts. 97, 99 y 100 con el DCA y lo pendiente de §31.3 y §31.4.

#### 31.6 Respuesta del representante del usuario (2026-12-15): tercera revisión de PL-8 (deuda con el patrono sin monto total)

_Responde el hallazgo de la tercera revisión de PL-8 y las preguntas de los dictámenes de `abogado-laboral-guatemala` y `seguridad` del 2026-12-15. Los dictámenes cumplen las confirmaciones que pedía el diseño. El dueño puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**
- **Abogado laboral: correcto con ajustes.**
  - La deuda del trabajador con el patrono (préstamo, tienda o comisariato, daños) tiene un monto conocido y solo se descuenta hasta pagarla (CT arts. 99, 61, 96 y 100).
  - Lo que se retenga después de pagada la deuda es salario retenido sin causa. Hay que devolverlo y puede dar multa de la Inspección (certeza alta en el efecto, media en cómo lo califique la Inspección).
  - Sin el monto, el patrono no puede probar a qué deuda correspondía cada descuento. Tampoco hay saldo que compensar al terminar la relación.
  - No acepta cuentas abiertas sin total, ni siquiera para la tienda de la finca: el descuento debe corresponder a un saldo firmado, y obligar a comprar en la tienda del patrono está prohibido (art. 62 a).
  - Recomienda registrar cada préstamo o vale nuevo como un descuento nuevo, con su documento, en vez de subir el total.
  - Para las filas que ya existan sin total: no inventar el monto.
  - La regla es fija por ley; no hay pregunta para el representante. Sigue pendiente cotejar los arts. 61, 96, 99 y 100 con el DCA.
- **Seguridad: media.** Se salta un control de autorización y la separación de funciones (CWE-863/841, OWASP A01 y A04).
  - Lo comprobó en el código: sin total, `saldoCondonado` y `centavosQueDejaDeCobrar` dan 0 y `exigirCondonacionPermitida` no hace nada.
  - Una sola persona sin `planilla.anticipos.condonar` puede registrar un préstamo sin total y terminarlo cuando quiera, sin dejar rastro del saldo perdonado.
  - Corrección: exigir el total a toda clase condonable, que el sistema falle cerrado cuando el saldo es desconocido y una restricción `CHECK` en la base.
  - La regla no debe ser configurable.
  - Pregunta si el modo predeterminado de separación de funciones debe ser `bloquear`.

**Decisiones**

1. **La deuda con el patrono siempre lleva monto total. Es fijo por ley y no se configura.**
   - `validarDescuento` exige `montoTotalCentavos` > 0 a toda clase que cumpla `esCondonable(clase)` (`anticipo` y `deuda_con_el_patrono`), no solo al anticipo.
   - Vale para crear, editar e importar desde Excel, porque todo pasa por el mismo dominio. En el formulario del cliente, el campo es obligatorio cuando la clase es una de esas dos.
   - Error 422 con código propio (por ejemplo `monto_total_obligatorio`) asociado al campo; en Excel se informa por fila y columna.
   - En daños, el monto total es el aceptado por escrito o el fijado en la sentencia, con su constancia (ya decidido en §31.3, punto 3).
   - La ayuda de la clase (PL-8c) dice que cada préstamo, vale de tienda o daño se registra como un descuento propio, con su monto y su documento.
   - Pruebas: crear sin total da 422 por la API; la importación de Excel sin total marca la fila; editar sigue dando `monto_total_no_se_quita`.
   - Por qué: el abogado y seguridad coinciden, la ley no deja elegir (CT art. 99), y sin el total el control de condonación de §31.3 c, §31.4 2 b y §31.5 2 no funciona. Aquí se pierde dinero, así que se bloquea.

2. **Si el saldo es desconocido, el sistema falla cerrado (defensa en profundidad).** Si una fila condonable tiene `saldo === null` (filas antiguas o que lleguen por otra vía), terminarla, anularla o bajarle el monto se trata como condonar:
   - pide `planilla.anticipos.condonar` y un motivo;
   - aplica `planilla.anticipos.separacion_de_funciones`;
   - da los avisos `condona_quien_registro` y `condonacion_puede_ser_salario`;
   - la auditoría lleva `saldoDesconocido: true` en lugar de inventar `saldoCondonadoCentavos`.
   - **Al calcular la planilla, esa fila no se descuenta.** La planilla se calcula para todos sin ella y sale el aviso `deuda_sin_monto_total`, que pide completar el monto.
   - No se bloquea el cálculo de toda la planilla: así los demás trabajadores cobran a tiempo y, mientras falta el monto, no se le retiene nada al trabajador.
   - Por qué: sigue a seguridad (fallar cerrado) y al abogado (sin monto no se descuenta), con el criterio del dueño de no frenar el trabajo diario por un caso aislado.

3. **Restricción en la base.** `arquitecto-de-datos` planifica una migración nueva con `CHECK (clase not in ('anticipo','deuda_con_el_patrono') or monto_total is not null)` (con el nombre real de la columna).
   - Si en desarrollo hay filas que la incumplan, no se les inventa el monto (tampoco con la suma de lo ya descontado). Se corrigen o se borran a mano en desarrollo antes de aplicarla.
   - No hay clientes, así que no hay datos reales afectados.
   - Por qué: lo piden los dos especialistas y es la última barrera si un camino nuevo se salta el dominio.

4. **Modo predeterminado de la separación de funciones (pregunta de seguridad).** Sigue siendo **`avisar`**, como en §31.3 b, §31.4 2 b y §31.5 2. No se crea una variable nueva.
   - El control principal de la condonación es el permiso `planilla.anticipos.condonar`, que se asigna por rol, más la auditoría y el reporte de condonados.
   - La empresa que quiera dos personas pone `bloquear`.
   - Por qué: el representante ya lo decidió en §31.3 b, apoyado en lo que el dueño aceptó en Q-A6 c (entregar sin una segunda persona). Seguridad repite su recomendación sin un argumento nuevo, y lo que abría la puerta (la deuda sin total) se cierra con los puntos 1 a 3. El dueño puede cambiar el predeterminado.

**Para unir PL-8:** antes deben cumplirse los puntos 1 y 2 con sus pruebas, y el punto 3 debe estar planificado por `arquitecto-de-datos` (o programado, si no hay filas que lo incumplan).

**Pendiente sin bloquear la unión:**
- el texto de ayuda de la clase (PL-8c);
- el cotejo de los arts. 61, 96, 99 y 100 con el DCA;
- lo que seguía pendiente de §31.3, §31.4 y §31.5.

**Lo programado con esta respuesta (2026-12-15)**

- **Punto 1.** `validarDescuento` lanza `MontoTotalObligatorio` (422 `monto_total_obligatorio`, `detalles: { campo: 'montoTotal' }`) a toda clase `esCondonable`; sustituye el rechazo que solo tenía el anticipo. `DescuentoProgramado.corregir` comprueba antes `MontoTotalNoSeQuita`, así que editar sin total sigue dando `monto_total_no_se_quita`. Pruebas: `descuento-programado.prueba.ts`, `planilla-anticipos-condonar-por-correccion.api.prueba.ts` y `planilla-descuentos-excel.api.prueba.ts`.
- **Punto 2.** `saldoDesconocido(descuento)` en `condonacion.ts`: terminar o anular una fila condonable sin saldo conocido exige el permiso y la separación de funciones y la auditoría lleva `saldoDesconocido: true`. En el cálculo, `descuentosQueCorren` omite esas filas y el recibo suma el aviso `deuda_sin_monto_total` (texto en el cliente, `avisos-de-recibo.ts`). Pruebas: `condonacion.prueba.ts` y `deuda-sin-monto-total.prueba.ts`.
- **Punto 3.** Migración `0040_condonables_con_monto_total` (generada con `bd:generar`; al integrar quedó dentro de `0043_descuentos_programados`): cambia `descuentos_anticipo_con_total` por `descuentos_condonable_con_total`. No inventa montos: si en desarrollo hay filas sin total, se corrigen o se borran a mano antes de aplicarla.
- **Punto 4.** Sin cambio: `avisar` sigue como predeterminado.
- **Para otro paso (PL-8c):** el campo obligatorio y la ayuda de la clase en el formulario del cliente (la pantalla de descuentos del cliente aún no existe), el cotejo de los arts. 61, 96, 99 y 100 con el DCA y lo pendiente de §31.3, §31.4 y §31.5.

## 31. PL-9c programado (2026-12-14)

Solo cliente; no cambia el servidor ni hay migraciones. Operación no lleva Excel.

- **Rutas**: `/planilla/pagos` («Pagos y retiros», con pestañas Pagos y Retiros y filtro por estado, lo más reciente primero),
  `/planilla/pagos/:pagoId` (ficha), `/planilla/retiros/:retiroId` (ficha), `/planilla/planillas/:id/pagar` y
  `/planilla/recibos-para-firmar`. Las dos de menú, en Operación. La ficha de la planilla suma el botón «Pagar» (planilla
  aprobada, con `planilla.pagos.pagar` y `montos.ver`) y la pestaña **Pagos** (con `planilla.pagos.ver`, planilla aprobada o pagada;
  dice cuántos recibos faltan y lleva a «Pagar ahora»).
- **Pagar** (`PagarPlanilla`): los recibos pendientes vienen todos marcados, con buscador, «Marcar todos» y «Quitar todos»; la forma
  se elige en pestañas con flechas: con Bancos activo, **Transferencia**, **Cheques** (una chequera para todos, un cheque por
  persona) y **Efectivo de un retiro**; sin Bancos, **Efectivo** (pagador escrito y, por persona, «Firmó» o «Puso huella», con
  «Todos firmaron» y «Todos pusieron huella»). Si solo hay una cuenta o chequera, queda elegida. Antes de enviar se pide
  confirmación con el resumen (cuántos, cuánto y de dónde; quien paga queda registrado) y la barra de abajo siempre dice cuántas
  personas y cuánto suman. La solicitud nunca lleva montos (S16). Cada intento lleva su `claveDeIdempotencia` (la misma si es
  el mismo contenido: un reintento no repite el pago; nueva si cambió algo). Al terminar se muestra el resultado con **todos los
  avisos que mandó el servidor** (cuenta reciente o repetida, bancarización, «aprobó y paga», aprobación de Bancos) y el atajo
  «Pagar a los demás». Si lo que se reparte pasa de lo que queda del retiro, se avisa como ayuda (no bloquea; decide el servidor).
- **Retiros**: «Retirar efectivo» (solo con Bancos activo y `pagos.pagar`) pide forma (nota de débito o cheque), cuenta o chequera,
  monto, fecha y **custodio, que siempre es un usuario** (con `usuarios.ver` se elige entre los de la empresa, por nombre; sin él,
  solo uno mismo). El nombre del custodio no se manda: el servidor usa el del usuario, que es también el del cheque (H2). La
  ficha del retiro muestra lo retirado, repartido, devuelto y faltante, sus pagos, el atajo para **repartir** (lista de
  planillas aprobadas que lleva a «Pagar» con el retiro ya elegido), **Cerrar el retiro** y **Anular**.
- **Cerrar el retiro** (liquidar): se parte de que el custodio devuelve todo lo que sobró; el **faltante sale de la resta** (no se
  escribe), y si es mayor que cero pide motivo (10 a 300 letras) y **destino** (se le cobra al custodio, o pérdida: §27.4);
  el resumen de confirmación dice que un faltante no se deshace. Lo devuelto pide la cuenta del depósito.
- **Avisos de separación de funciones**: los que trae la respuesta del servidor al liquidar o anular
  (`retiro_sin_separacion_de_funciones`, `retiro_con_separacion_estricta`, `aprobo_y_paga`) se muestran en la ficha del retiro y en
  el resultado del pago. El cliente no decide quién puede liquidar o anular con faltante: muestra los botones por estado y
  permiso, y el servidor responde con su mensaje (`custodio_no_liquida_faltante`, `quien_abrio_no_anula_retiro`…).
- **Los dos ajustes** `planilla.retiros.tope` y `planilla.retiros.separacion_de_funciones` ya salen en Configuración (las pinta la
  pantalla genérica de variables del core, con motivo obligatorio por ser auditadas): PL-9c no necesitó pantalla propia.
- **Ficha de un pago**: personas con su monto y, en el efectivo de un retiro, quién entregó, cuándo y si firmó o puso huella;
  **Anular** (motivo de 10 a 300 letras y fecha contable opcional; dice qué pasa) y, en una transferencia vigente, **Lista para el
  banco** (con `pagos.pagar`, `montos.ver` y `trabajadores.cuenta-bancaria`): total y registros para comparar con el banco, avisos
  S1 con la cuenta de hoy y descarga en CSV; cada vez que se pide, el servidor la audita.
- **«Recibos para firmar»** (celular, exige `planilla.pagos.pagar` y `pagos.ver`): solo los retiros abiertos de los que quien mira es
  custodio, con una tarjeta por pago y, por persona, dos botones de 48 px («Firmó», «Puso huella»; tocar de nuevo quita la
  marca), «Todos firmaron» y «Todos pusieron huella», barra pegada abajo con «n por marcar» y confirmación con el resumen
  («2 firmaron y 1 puso huella; no se puede deshacer»). Lleva una explicación breve de cómo funciona (O1 de §27.3). El monto sale
  solo con `montos.ver`.
- **Lógica pura con pruebas**: clave de intento, textos y avisos, selección de recibos, opciones de cuentas y chequeras, formulario del
  pago, del retiro y de la liquidación, anulación, recibos para firmar, acciones por estado y permiso, detalles de tarjeta y ficha,
  archivo CSV de la banca y filtros.
- **Decisiones**: (1) la hoja de firmas pide `pagos.pagar` porque marcar la entrega la exige; el custodio también necesita `pagos.ver`
  para listar sus retiros. (2) Sin permisos de Bancos para ver cuentas o chequeras, la pantalla lo dice y manda a pedirlos, sin
  ofrecer opciones inventadas. (3) La forma de pago por defecto es la primera disponible; no se adivina la cuenta si hay varias.
  (4) Las cuentas ofrecidas son activas, en quetzales y que no sean tarjeta; las chequeras, activas, con cheques disponibles y
  que no sean de la carga inicial (ayuda de lectura: el servidor decide).

**Pendientes que deja**
- **Ayuda de usuario** (entregas, O1): el proyecto aún no tiene sistema de ayuda; por ahora hay una nota desplegable en
  «Recibos para firmar».
- **Pagar la retención a un tercero y el ISR retenido**, y los **anticipos** (PL-8, PL-10): no tienen pantalla.
- **Formato del archivo de cada banco** (fase 2 de §3.12): hoy la lista es un CSV general.
- **Idempotencia de la grilla de novedades y de calcular y aprobar** (§27.1): sigue pendiente en el servidor.
- **Pestaña de jornadas sin repartir**: la agrega PL-CUc.
- **Paginación**: las listas de pagos y retiros traen todo; si el historial crece, filtrar por año o estado desde el servidor.
- **No se probó en el navegador** (sin `npm run dev`): `pruebas-qa` debe recorrer pagar en cada forma (con y sin Bancos), el retiro de
  punta a punta (abrir, repartir, entregar, liquidar con y sin faltante, anular), la hoja de firmas en celular, la lista para el banco y
  los mensajes del servidor, en modo claro y oscuro.

## 29. PL-13 programado, servidor (2026-12-14)

*Al integrar (2026-12-15) las migraciones de PL-13 se renumeraron detrás de las de PL-9: `0027_saldos_iniciales` (el SQL de las antiguas 0023 y 0024, una tras otra en un solo archivo), `0028`, `0029` y `0030` (SQL idéntico).*

Saldos iniciales de planilla (§5.22, §8, §23.5 y §23.7.5) y la respuesta de Planilla a la carga inicial de Empresas. Migración
`0027_saldos_iniciales`. Todo lo de negocio sigue siendo el valor del diseño; este paso no agrega configuración.

- **Tabla `planilla.saldos_iniciales`**: la de §5.22 con `id`, `empresa_id`, `trabajador_id`, `relacion_id`, `fecha_de_corte`,
  `ordinario_desde_dic`, `ordinario_desde_jul`, `promedio_ultimos6_meses`, `dias_de_vacaciones_pendientes numeric(5,2)`,
  `provision_aguinaldo`, `provision_bono14`, `provision_vacaciones`, `provision_indemnizacion`, `isr_retenido_en_el_anio`, las tres de
  §23.5 (`aguinaldo_pagado_del_periodo`, `bono14_pagado_del_periodo`, `promedio_diario_de_vacaciones`) y las dos de §23.7.5
  (`aguinaldo_pendiente_periodo_anterior`, `bono14_pendiente_periodo_anterior`). Todas `numeric(14,2)` no nulas con 0 por omisión
  y check `>= 0`; único `(empresa_id, relacion_id)`. Con `localidad_id` y `grupo_de_pago_id` copiados de la relación para el
  alcance (RLS por empresa, localidad y grupo); `ubicarTodasDe` los mantiene al mover a la persona. Se borra con su relación y con
  su trabajador (`on delete cascade`); la `antiguedad_desde` va en la relación, como dice §23.7.5. Clasificada sin restricción de
  privilegios en `restricciones-de-planilla.ts`.
- **`fecha_de_corte`** no se escribe: es el día anterior a la fecha de inicio de la empresa (como en Activos fijos). Si la fecha de
  inicio cambia, Planilla escucha `empresas.fecha_de_inicio_por_cambiar`: la rechaza (`saldo_inicial_con_relacion_posterior`) si algún
  saldo es de una relación iniciada desde la fecha nueva, y si no, vuelve a fechar **todos** los saldos de la empresa (ver la corrección de la revisión de Opus, abajo).
- **Rutas** (`/planilla/saldos-iniciales`): `GET` lista y `GET /:id`, `POST` (cargar), `PUT /:id` (corregir montos), `DELETE /:id`,
  `GET /exportar`, `GET /plantilla`, `POST /importar?ensayo=`. Permisos `planilla.saldos-iniciales.ver`, `.crear`, `.editar`,
  `.eliminar`, `.importar` y `.exportar` (**además** `planilla.montos.ver` en todas, porque todo el recurso es dinero; sin él, 403, y la
  prueba de contrato de montos lo espera para la exportación). El recurso `planilla.saldos-iniciales` es de auditoría sensible.
- **Cargar**: se manda `trabajadorId` y los montos (los que falten valen cero); el sistema toma la relación de esa persona que
  estaba en curso al corte (la más reciente iniciada al corte o antes y no terminada antes de él). Errores: sin fecha de inicio
  (`saldo_inicial_sin_fecha_de_inicio`), carga cerrada (`carga_inicial_cerrada`), sin relación al corte
  (`saldo_inicial_sin_relacion_anterior`), ya cargado (`saldo_inicial_repetido`) y montos negativos o más de 999.99 días
  (`saldo_inicial_invalido`). Corregir y eliminar exigen la carga abierta y dejan auditoría `corregir` y `eliminar` con el saldo como
  estaba, en la misma transacción.
- **Excel «Saldos iniciales de planilla»**: columna «Trabajador» (por nombre o por código) y una columna por monto; importar es
  todo o nada, con ensayo, y cada fila pasa por el mismo caso de uso que el formulario.
- **Respuesta a `empresas.revisar_cierre_de_carga`**: resumen de saldos cargados, un aviso por cada persona (hasta 20, luego uno
  general) con relación en curso al corte y sin saldo inicial, y la cifra de cuántos saldos hay. Todos son avisos: nunca piden
  motivo ni bloquean el cierre. **Sin cifras de dinero** (corrección de la revisión de Opus, abajo).
- **Código**: `dominio/saldo-inicial.ts` (entidad `SaldoInicial`, `fechaDeCorteDe`) y `errores-de-saldo-inicial.ts`; casos de uso en
  `aplicacion/casos-uso/saldos-iniciales/`; puertos en `aplicacion/puertos/puertos-de-saldos-iniciales.ts`; infraestructura
  `consultas-de-saldos-iniciales.drizzle.ts`, `repositorio-de-saldos-iniciales.drizzle.ts` y `carga-inicial-en-mediador.ts`; composición
  `composicion/saldos-iniciales.ts`. No se usó el generador de recursos porque el saldo no tiene nombre ni catálogo: se parte de
  una persona y su relación, como los saldos iniciales de Activos fijos.
- **Para el cliente (PL-13c)**: pantalla Administración → «Saldos iniciales» (`/planilla/saldos-iniciales`; lista por persona con la
  fecha de corte, formulario para cargar con selector de persona con relación vigente al corte (activa o no) y los montos agrupados en «Para aguinaldo y Bono 14»,
  «Vacaciones», «Provisiones al corte» e «ISR del año», ventana de corrección, `AccionesDeIntercambio` y el aviso de carga
  cerrada). El menú y la ruta piden `planilla.saldos-iniciales.ver` y `planilla.montos.ver`. La ruta `/planilla/saldos-iniciales` es la
  que devuelve la revisión del cierre.
- **Pendiente**: (1) el finiquito (PL-FT) debe leer estos saldos para la parte anterior al corte (§23.4.3) y emitir
  `sin_historial_completo` cuando falten; (2) las provisiones al corte pasan a Contabilidad como `saldos_de_auxiliares` contra el
  puente de apertura en PL-CT (hoy solo se guardan y se suman en la revisión); (3) resuelto en la segunda corrección de la revisión de Opus (abajo); (4) resuelto en la corrección de la revisión de Opus (abajo); (5) no hay migración de
  permisos porque los seis permisos son nuevos; (6) revisión de `seguridad` del paso (RLS y exportación con montos): **abierta, ver abajo**.

**Corrección de la revisión de Opus (2026-12-14)**, migraciones `0027_saldos_iniciales (antes 0024, unida a la 0027 al integrar)` y `0028_funciones_de_saldos_iniciales`:

- **Fecha de inicio sin alcance**: tres funciones `security definer` (`planilla.contar_saldos_iniciales_desde`,
  `contar_saldos_y_faltantes` y `reubicar_saldos_iniciales`; sin `execute` para `public`, solo la empresa de la transacción,
  como `inventarios.reubicar_saldos_iniciales`) cuentan y vuelven a fechar los saldos de **toda** la empresa, vea o no el usuario
  todas las localidades y grupos, y no devuelven montos ni nombres. Prueba de API con un usuario sin alcance (rechaza y mueve).
- **Revisión del cierre**: los conteos (saldos y personas sin saldo) vienen de toda la empresa. Las personas se nombran solo si el
  usuario las ve; las que no ve entran en el aviso general «N personas más» sin nombre. **La revisión no lleva provisiones ni
  ISR por omisión (ver la respuesta del representante, abajo)**: el `Operador` no trae permisos y Empresas guarda las cifras en sus cierres, donde las ve quien tenga
  `empresas.carga-inicial.cerrar` o `.ver-cierres` sin `planilla.montos.ver`; con una sola persona, la provisión revela su salario
  (S6). Decisión del programador por lo más simple que respeta S6, **aceptada por el contador con ajustes (abajo)**; las
  provisiones llegarán a Contabilidad en PL-CT, desde Planilla y no desde la revisión (pendiente en PL-CT).
- **Llaves compuestas [S4]**: `saldos_iniciales_relacion_fk` `(relacion_id, empresa_id, trabajador_id, localidad_id)` y
  `saldos_iniciales_relacion_grupo_fk` `(relacion_id, empresa_id, grupo_de_pago_id)` hacia `relaciones_laborales` (con dos únicos
  nuevos en ella), ambas `on update cascade` y `on delete cascade`: la base no deja desviar persona, localidad ni grupo, y al
  mover la relación la copia la sigue. Límite conocido: el grupo es opcional y una llave con columna nula no se revisa, así que
  un saldo con grupo nulo bajo una relación con grupo solo lo evita el repositorio (`ubicarTodasDe`, que sigue copiándolo).

**Segunda corrección de la revisión de Opus (2026-12-14)**:

- **Personas del saldo**: quien trabajaba al corte y terminó su relación después sigue siendo elegible. El Excel y el selector toman
  a las personas con relación vigente al corte, **activas o no** (`ConsultasDeSaldosIniciales.trabajadoresAlCorte`; sin fecha de
  inicio de la empresa no hay corte y la lista va vacía). El cliente la pide a `GET /planilla/saldos-iniciales/personas` (permiso
  `.crear` y ver montos) en vez de `/planilla/trabajadores?activo=true`; con ello el selector tampoco exige ya
  `planilla.trabajadores.ver`. Queda disponible el finiquito de quien necesita saldos (§23.4.3, PL-FT).
- **Eliminar la ficha con saldo inicial**: `EliminarTrabajador` rechaza (`trabajador_con_saldo_inicial`, 422) si la persona tiene
  saldo inicial, sea cual sea el estado de la carga. Para quitarlo se elimina primero el saldo, que exige la carga abierta y deja
  su auditoría con los montos como estaban; así nada de una carga cerrada se pierde en cascada. El borrado en cascada de la base
  queda solo como red de seguridad.
- **Preguntas abiertas**: (a) la revisión sin provisiones ni ISR **quedó resuelta** con la respuesta del representante (abajo); (b) la
  revisión de seguridad del paso (RLS de `saldos_iniciales`, las funciones `security definer` de `0028` y `0029`, que usan solo
  `app.empresa_id`, sin parámetro de empresa, sin `execute` para `public`, y la exportación con montos, que pide
  `planilla.montos.ver` en todas las rutas) **tuvo dos respuestas de `seguridad` (abajo, 2026-12-14)**; la confirmación final del RLS y de las
  funciones sigue en la tabla de pasos.

**Respuesta del representante del usuario (2026-12-14) — PL-13: qué revisa el cierre de la carga y qué pasa a PL-CT**

*Resumen del dictamen de `contador-guatemala` (2026-12-14):* lo que hizo el programador es correcto con ajustes. Está bien sacar `isr_retenido_en_el_anio` de las cifras del cierre: no es una cuenta del balance, es un acumulado para la proyección y la constancia de retención (Decreto 10-2012, rentas del trabajo). También se acepta sacar los montos de las provisiones, pero por otra razón que la que dio el programador. El cuadre contra el balance de apertura ya lo hace Contabilidad (`diseno-contabilidad.md` §3.6) y repetirlo en Planilla no agrega control. La razón «S6» no basta, porque el desglose por módulo de Contabilidad mostrará el total de provisiones de Planilla. Faltan tres cosas. Primero, que la revisión haga controles de coherencia sin montos (hoy solo cuenta). Segundo, que Planilla tenga su propio cuadre de totales para la empresa sin Contabilidad. Tercero, que la fila de PL-CT diga cómo entran los saldos iniciales en `saldos_de_auxiliares` y en C2. Si no, el primer aguinaldo, Bono 14 o vacaciones pagado después del inicio iría entero al gasto: un doble cargo y una doble deducción (NIIF para las Pymes, sección 28; Decreto 10-2012, art. 21). El contador también encontró un error para PL-FT: `computos_de_finiquito.provisionado` deja fuera el saldo inicial.

*Decisión (valores predeterminados; todo configurable):*

1. **Revisión del cierre de la carga (respuesta de Planilla a `empresas.revisar_cierre_de_carga`).** Por omisión, solo conteos y ningún monto. Se agregan estos avisos (ninguno bloquea ni pide motivo, como manda EM-2): `trabajador_sin_saldo_inicial` (su texto debe decir que sin el saldo fallan el aguinaldo, el Bono 14, las vacaciones, el finiquito y la proyección del ISR), `saldo_sin_provisiones`, `aguinaldo_pendiente_esperado`, `bono_14_pendiente_esperado`, `vacaciones_sin_promedio`, `vacaciones_pendientes_altas`, `sin_promedio_de_seis_meses`, `indemnizacion_sin_politica` e `isr_del_anio_con_corte_al_31_12`. Las condiciones son las de la tabla 2 del dictamen. Se nombra a una persona solo si el usuario la ve; a las demás se las cuenta.
   - Configuración `planilla.carga_inicial.montos_en_revision` (empresa, auditada): `ninguno` por omisión. La opción `totales` muestra la suma por tipo de provisión, nunca por persona ni el ISR, y si `seguridad` lo pide, solo con un mínimo de saldos.
   - Configuración `planilla.carga_inicial.tope_de_dias_de_vacaciones` (empresa): por omisión 2 períodos, hasta que `abogado-laboral-guatemala` confirme el tope (Código de Trabajo, art. 136).
2. **Cuadre propio de Planilla (en PL-13c o PL-12):** la pantalla de saldos iniciales y su exportación muestran los totales por tipo de provisión, con `planilla.montos.ver`. Si el usuario no ve todas las localidades o grupos, el total dice que es parcial. Así cuadra también la empresa que no usa Contabilidad («cada módulo exporta su propio cuadre», EM-2 §2).
3. **Para la fila de PL-CT (y §4.3 y §23.5):** (a) Responder `contabilidad.saldos_de_auxiliares` con `proposito = 'apertura'` con las cuatro provisiones como saldo acreedor. En el caso a, los saldos de `planilla.saldos_iniciales` al corte; en el caso b, el saldo del auxiliar el día anterior al inicio contable. Se pasa lo que esté cargado aunque la política de indemnización sea `ninguna`. (b) Una sola función «saldo de provisión por relación y tipo a una fecha» = saldo inicial + provisiones de los recibos aprobados − lo cargado por `cancela_provision` − lo liberado (P-33). La usan C2, la apertura, la cuadratura mensual y `computos_de_finiquito.provisionado` (esa corrección va en PL-FT). (c) Prueba obligatoria: una relación con saldo inicial de aguinaldo y el pago de diciembre después del inicio. Debe cargar primero la provisión de apertura y mandar solo el exceso al gasto. (d) No responder `isr_retenido_en_el_anio`. Avisar en `pendientes` que los sueldos por pagar, las cuotas del IGSS y el ISR por enterar al corte no tienen auxiliar en Planilla y van en la partida de apertura del contador. (e) El detalle de las líneas sigue la configuración del punto 4.
4. **Provisiones en Contabilidad: por trabajador por omisión**, porque el dueño ya lo decidió (P-11 y §4.3: «es el auxiliar que pide el contador»). El representante no cambia una decisión del dueño. Se agrega la configuración `planilla.contabilidad.detalle_de_provisiones` (empresa, auditada): `por_trabajador` por omisión, `por_rol` como opción para la empresa que no quiera mostrar en el Diario lo provisionado a cada persona. En los dos casos el control por persona (C2 y finiquito) vive en Planilla. La recomendación del contador de usar `por_rol` por omisión queda anotada para que el dueño la revise si quiere.

*Por qué:* se aceptó la recomendación del especialista en lo contable: es lo correcto y lo conservador con los impuestos, porque evita la doble deducción. Se escogen avisos en vez de bloqueos porque el riesgo de la carga es bajo y el cierre ya tiene su propio control (EM-2). Lo que tiene dos prácticas válidas queda como opción por empresa. Y se respeta la decisión anterior del dueño (P-11) sobre el auxiliar por trabajador.

*Pendiente:* `seguridad` debe confirmar si el total de provisiones de Planilla en el desglose por módulo de la revisión de Contabilidad es aceptable frente a S6, y si hace falta un mínimo de saldos para mostrar totales. `abogado-laboral-guatemala` debe confirmar el tope de vacaciones. Antes de PL-CT hay que verificar el numeral del art. 21 del Decreto 10-2012 que fija la reserva de indemnización del 8.33 %.

**Lo programado con esa respuesta (migración `0029_funciones_de_coherencia_de_la_carga`)**

- **Avisos de coherencia**: `dominio/coherencia-de-la-carga.ts` decide, con banderas verdadero/falso por saldo, qué avisar; la
  función `planilla.coherencia_de_saldos_iniciales(corte, tope_de_dias)` (`security definer`, solo `app.empresa_id`, sin
  `execute` para `public`) las da para **toda la empresa**, sin nombres ni montos. `aguinaldo_pendiente_esperado` (corte del 1
  de diciembre al 15 de enero) y `bono_14_pendiente_esperado` (corte del 1 al 15 de julio) son de toda la carga: avisan si ningún
  saldo trae pendiente. `indemnizacion_sin_politica` usa `planilla.provisiones.indemnizacion`. `isr_del_anio_con_corte_al_31_12`
  solo con corte el 31 de diciembre. Cada aviso nombra hasta 5 personas que el usuario ve y cuenta al resto.
- **Configuración** (`configuracion-de-la-carga.ts`): `planilla.carga_inicial.montos_en_revision` y
  `planilla.contabilidad.detalle_de_provisiones` (esta solo se declara; la lee PL-CT), ambas auditadas, y
  `planilla.carga_inicial.tope_de_dias_de_vacaciones`, **en días** (30 = dos períodos de 15 días hábiles, art. 130), porque las
  vacaciones pendientes del saldo se cargan en días. La migración suma `planilla.configuracion` a
  `core.recursos_de_auditoria_permanente`. Con `totales` la revisión suma `planilla.totales_de_provisiones_iniciales()` (otra
  función `security definer`, de toda la empresa): una cifra por tipo de provisión, nunca por persona ni el ISR.
- **Cuadre propio**: `GET /planilla/saldos-iniciales/totales` y `…/totales/exportar` (permisos `ver` y `exportar` del recurso y
  `planilla.montos.ver`) devuelven la suma de las provisiones que el usuario ve y `parcial` si hay saldos que no ve. El cliente
  lo muestra sobre la lista, dice si es parcial y exporta el Excel (§30).
- **Revisión de seguridad (2026-12-14)**: (a) un mínimo de saldos **no basta** para `totales`: la revisión es un GET repetible mientras la
  carga está abierta y la diferencia entre dos consultas, antes y después de cargar, corregir o eliminar un saldo, da las
  provisiones exactas de una persona (la de aguinaldo equivale a su salario por los meses que van, lo que rompe S6; CWE-202). Por eso
  con `totales` la revisión **solo trae cifras de dinero si el operador tiene `planilla.montos.ver`** (puerto `PermisoDeMontos`; el
  superacceso pasa) y suma **lo que el operador ve** (`totalesVisibles`), no toda la empresa; sin el permiso solo lleva la cantidad de
  saldos. La descripción «nunca por persona» ahora es cierta para quien no ve montos; quien los ve ya los ve por persona en la pantalla.
  (b) Lo mismo vale para el total de provisiones de Planilla en el desglose por módulo de Contabilidad (PL-CT): es aceptable frente a S6
  solo si ese desglose exige `planilla.montos.ver` y no se puede consultar antes y después de cada carga sin él; PL-CT lo cumple o no
  lo muestra. (c) La función de `0028` que cuenta saldos por la fecha de inicio nueva ahora también cuenta los de una relación que ya
  había terminado antes del corte (`fecha_de_fin < corte`), que `CrearSaldoInicial` rechazaría; se corrigió con la migración
  `0030_saldos_con_relacion_fuera_del_corte` (la `0028` no se toca). Un saldo que se vuelve a fechar a una relación más reciente de la
  misma persona sigue sin existir: el saldo está atado a su relación y el cambio se rechaza si esa relación ya no está en curso.
- **Pendiente**: Empresas debe filtrar las cifras de tipo `monto` al leer los cierres guardados con un `permisoParaVer` que declare cada
  módulo (hoy un lector de `ver-cierres` sin `planilla.montos.ver` vería las hojas guardadas); mientras tanto, `totales` es opción de
  soporte y no debe activarse sin eso. Lo de PL-CT y PL-FT está en sus filas.

**Respuesta del representante del usuario (2026-12-14, ratificación) — PL-13: qué revisa el cierre de la carga y qué pasa a PL-CT**

*Resumen del dictamen de `contador-guatemala` (2026-12-14):* lo que hizo el programador es correcto con ajustes. Está bien sacar `isr_retenido_en_el_anio` del cierre: no es una cuenta del balance, es un acumulado para la proyección y la constancia de retención. Sacar los montos de las provisiones también se acepta, pero porque el cuadre contra la apertura ya lo hace Contabilidad (§3.6), no por S6. Ese cambio tiene tres condiciones: avisos de coherencia sin montos, un cuadre de totales propio de Planilla y que la fila de PL-CT diga cómo entran los saldos iniciales en `saldos_de_auxiliares` y en C2. Esto último evita el doble cargo y la doble deducción del primer aguinaldo, Bono 14 o vacaciones pagado después del inicio (NIIF para las Pymes, sección 28; Decreto 10-2012, art. 21).

*Decisión:* se confirma sin cambios la respuesta anterior del representante en esta misma sección (§29). Está programada en la migración `0029` y en §30:
1. **Revisión del cierre.** Lleva conteos y nueve avisos sin dinero, que no bloquean ni piden motivo: `trabajador_sin_saldo_inicial`, `saldo_sin_provisiones`, `aguinaldo_pendiente_esperado`, `bono_14_pendiente_esperado`, `vacaciones_sin_promedio`, `vacaciones_pendientes_altas`, `sin_promedio_de_seis_meses`, `indemnizacion_sin_politica` e `isr_del_anio_con_corte_al_31_12`. Opciones por empresa:
   - `planilla.carga_inicial.montos_en_revision`: `ninguno` por omisión. Está auditada. Con `totales`, las cifras salen solo si el operador tiene `planilla.montos.ver` y suman solo lo que él ve (revisión de `seguridad`).
   - `planilla.carga_inicial.tope_de_dias_de_vacaciones`: 30 días hasta que el abogado lo confirme.
2. **Cuadre propio de Planilla.** Totales por tipo de provisión en la pantalla y en su Excel, con la marca «parcial» si el usuario no ve todos los saldos.
3. **PL-CT.** Su fila ya tiene los puntos (a) a (e). Se le agrega:
   **(f)** El total de provisiones de Planilla en el desglose por módulo de la revisión de Contabilidad se muestra solo a quien tenga `planilla.montos.ver`, y sin ese permiso no se puede consultar antes y después de cada carga. Si no se cumple, el desglose no se muestra (revisión de `seguridad`, §29 (b)).
4. **Detalle de las provisiones.** `planilla.contabilidad.detalle_de_provisiones` queda en `por_trabajador` por omisión, porque es decisión del dueño (P-11). `por_rol` queda como opción por empresa. La recomendación del contador de usar `por_rol` por omisión queda anotada para que el dueño la revise.

*Por qué:* una decisión anterior manda y el representante no cambia lo que decidió el dueño (P-11). Se aceptó la recomendación del especialista, que es lo correcto y lo conservador con los impuestos. Son avisos y no bloqueos porque el riesgo de la carga es bajo.

*Pendiente (sin cambios):*
- Que Empresas filtre las cifras de tipo `monto` en los cierres guardados. Mientras no lo haga, no se activa `totales`.
- El tope de vacaciones de `abogado-laboral-guatemala` (art. 136).
- Verificar el numeral del art. 21 del Decreto 10-2012 de la reserva del 8.33 % antes de PL-CT.
- La corrección de `computos_de_finiquito.provisionado` en PL-FT.

## 30. PL-13 programado, cliente (2026-12-14)

Pantalla Administración → «Saldos iniciales» (`/planilla/saldos-iniciales`); ruta y menú piden `planilla.saldos-iniciales.ver` y
`planilla.montos.ver`.

- **Lista**: una tarjeta por persona (corte, inicio de la relación, días de vacaciones, suma de provisiones e ISR del año), buscador
  por nombre o código, estado vacío que explica cuándo no hace falta cargar nada, y `AccionesDeIntercambio` (exportar siempre con
  permiso; importar solo con la carga abierta).
- **Ventana de carga y corrección**: selector de persona (con relación vigente al corte, por nombre, sin las que ya tienen saldo) y los montos en cuatro
  grupos («Para aguinaldo y Bono 14», «Vacaciones», «Provisiones al corte», «ISR del año»); un monto vacío vale cero. «Guardar y
  cargar otra» sigue con la siguiente persona; corregir confirma con lo que va a pasar y eliminar también.
- **Totales por tipo de provisión** (cuadre propio, §29): una tarjeta sobre la lista con aguinaldo, Bono 14, vacaciones e indemnización (nunca el ISR), que dice si el total es de toda la empresa o parcial por el alcance del usuario, y «Exportar totales» (Excel con una fila por provisión y su alcance). Se recarga al cargar, corregir, eliminar o importar.
- **Estado de la carga**: el cliente lee `GET /empresas/:id/carga-inicial` (solo con `empresas.ver`) para avisar si falta la fecha de
  inicio o la carga está cerrada y ocultar las acciones. Si no puede verla, ofrece las acciones y el servidor decide con sus errores.
- **Pendiente**: falta la prueba de punta a punta en el navegador. (La lista de personas ya no exige `planilla.trabajadores.ver`: viene de `GET /planilla/saldos-iniciales/personas`, ver §29.)

## 32. PL-10 programado (servidor, 2026-12-14)

**Hecho (servidor):** tablas `declaraciones_de_igss` y `pagos_de_isr_retenido` (migración 0031) y dos funciones `security definer`
(migración 0032, que también agrega a la auditoría permanente `planilla.declaraciones` y `planilla.isr-retenido`); casos de uso de la
declaración (`PrepararDeclaracion`, `MarcarPresentada`, `PagarDeclaracion`, `AnularDeclaracion`, lista, ficha y avisos) y del ISR
(`ConsultarIsrDelMes`, `ListarPagosDeIsr`, `PagarIsrRetenido`, `AnularPagoDeIsr`); rutas `/planilla/declaraciones` (GET, GET
`avisos`, GET `:id`, POST preparar, `:id/presentada`, `:id/pagar`, `:id/anular`) y `/planilla/isr-retenido` (GET, GET `del-mes`, POST,
`:id/anular`); permisos `planilla.declaraciones.ver`, `.preparar`, `.presentar`, `.pagar` y `.anular`; configuración
`planilla.igss.dia_de_aviso` (15) y `planilla.isr.dia_de_aviso` (5), empresa e instalación; eventos `planilla.declaracion_pagada`,
`pago_de_declaracion_anulado`, `isr_retenido_pagado` y `pago_de_isr_anulado`; y el bloqueo del mes (`mes_de_igss_presentado`) en
aprobar y anular planillas.

**Decisiones:**

- **Las cifras salen del servidor, de toda la empresa.** La declaración es de la empresa entera aunque quien la prepara vea solo una
  localidad o un grupo; con la seguridad por alcance sumaría una parte. `planilla.resumen_para_declarar(mes)` suma, sin limitar por
  alcance, los recibos vigentes con `cotiza_igss` de planillas aprobadas o pagadas con ese `mes_de_seguridad_social` (base, cuota
  laboral, patronal, IRTRA e INTECAP de las líneas de esas naturalezas, personas, altas y bajas del mes según la `fecha_de_inicio` y
  la `fecha_de_fin` de su relación, afiliados sin número y planillas del mes sin aprobar), y `planilla.isr_retenido_del_mes(mes)`
  suma las líneas `isr`. Ambas devuelven solo totales y conteos, toman la empresa de `app.empresa_id`, tienen `search_path` fijo y
  no tienen `execute` para `public`. La solicitud nunca trae montos.
- **Revisión de Opus (2026-12-15).** Aprobar y anular leen la declaración del mes con `for share`: presentar (`for update`) espera,
  vuelve a sumar con la planilla ya confirmada y rechaza con `declaracion_desactualizada` (o aprobar encuentra el mes presentado), así
  no se declara de menos ni de más. Con el ISR ya pagado, el cambio posterior de lo retenido se avisa (`isr_retenido_con_diferencia`) en
  lugar de dejarlo sin pagar sin aviso; el pago complementario sigue pendiente (hoy se anula y se paga el total). Pruebas:
  `planilla-declaraciones-seguridad` y `planilla-declaraciones-concurrencia`.
- **Estados y bloqueo.** `preparada` → `presentada` (número de la planilla del IGSS, de 3 a 30 caracteres, y fecha no futura) →
  `pagada` (nota de débito de Bancos con el concepto `pago_de_cuotas_igss`, una sola boleta por el total de las cuatro cuotas, a
  nombre del IGSS). Anular vale en cualquier estado menos `anulada`: libera el mes y, si estaba pagada, ordena a Bancos anular la nota
  y publica la reversa. Presentada o pagada, el mes no admite aprobar ni anular planillas (también las complementarias y los
  finiquitos con ese mes). Un mes tiene una sola declaración no anulada (índice único parcial).
- **Presentar revisa que nada cambió.** Antes de presentar se vuelve a sumar el mes: si las cifras ya no son las preparadas
  (`declaracion_desactualizada`), se anula la declaración y se prepara otra. Las cifras no se reescriben nunca (privilegio por
  columna en `restricciones-de-planilla.ts`; no hay `delete`).
- **ISR retenido: tabla propia.** El diseño pedía «un pago por mes con el total del reporte» sin tabla; se agregó
  `pagos_de_isr_retenido` (mes, monto, fecha, movimiento de Bancos, estado) con un único pago vigente por mes y su anulación con
  motivo. El mes del ISR es el de la **fecha de pago** de la planilla por omisión (la retención se hace al pagar o acreditar), y la empresa puede cambiarlo al de su fecha de devengo con
  `planilla.isr.mes_de_retencion` (auditada; migración 0033, que reemplaza la función de 0032 por `isr_retenido_del_mes(mes, por)`; la 0034 la vuelve a escribir para contar por la fecha real del pago); Respuesta del contador (2026-12-15): recibos `sin_pago` por la fecha mayor entre la de pago y la de aprobación (migración 0035);
  es distinto del `mes_de_seguridad_social` del IGSS. Ver la decisión de la revisión al final de esta sección. Usa los mismos permisos `planilla.declaraciones.*` (ver, pagar, anular): no se crearon
  permisos nuevos. Concepto de Bancos `pago_de_isr_retenido`, a nombre de la SAT.
- **Montos.** Preparar, presentar, pagar y anular exigen `planilla.montos.ver` además del permiso de la acción
  (`montos_sin_permiso`, 400); quien solo ve las declaraciones las ve con las cifras en `null`. Las auditorías son `crear`,
  `autorizar` (presentar), `pagar` y `anular`, en `planilla.declaraciones` y `planilla.isr-retenido`, ambos recursos sensibles y de
  auditoría permanente.
- **Avisos** (`GET /planilla/declaraciones/avisos`, sin cifras): desde `planilla.igss.dia_de_aviso`, la declaración del mes anterior
  que tenía trabajadores y no está pagada (`declaracion_igss_pendiente`; presentada sin pagar también avisa, porque el plazo del día 20 es para pagar); desde `planilla.isr.dia_de_aviso`, el ISR
  retenido del mes anterior sin pago vigente (`isr_retenido_pendiente`). La ficha de la declaración lleva `afiliacion_sin_numero` y
  `planillas_sin_aprobar`.
- **Bancos no cambia lo que Planilla respalda.** Un segundo oyente de `bancos.movimiento_por_cambiar` rechaza anular o cambiar la
  nota de una declaración pagada o de un pago de ISR vigente (`movimiento_de_planilla`).
- **Idempotencia.** Pagar la declaración y pagar el ISR aceptan `claveDeIdempotencia` (operaciones `pagar_declaracion:<id>` y
  `pagar_isr:<mes>`); PL-10c debe mandarla siempre.
- **Mes de la semanal que cruza meses (§18.2).** Sin cambios: ya es el de `hasta`, editable en borrador; sigue por confirmar con el
  IGSS.

**Pendiente (anotado, no hecho):**

- **PL-10c** (pantalla de la declaración y del ISR) y la hoja de la planilla electrónica del IGSS (fase 2: la baja usa hoy la
  `fecha_de_fin` de la relación, que el finiquito y la ordinaria ya fijan, abogado R8).
- **Eventos para Contabilidad (PL-CT):** los cuatro eventos nuevos todavía no los escucha nadie; la regla de «declaración pagada» y
  «ISR retenido pagado» cancela `cuotas_de_seguridad_social_por_pagar` e `isr_de_asalariados_por_pagar`.
- **Validar con el contador (§18.1):** el número exacto del artículo y el plazo del ISR retenido (C9, diez días hábiles); el aviso
  usa el día configurado y no calcula días hábiles.
- **Revisión de la decisión del mes del ISR (2026-12-15).** No hubo forma de consultar a `contador-guatemala` ni al representante
  desde este paso, así que se decidió con el texto de la ley y queda **por confirmar por el contador**: la LAT y el Código
  Tributario hacen la retención al pagar o acreditar el sueldo y el entero vence dentro de los diez días hábiles del mes siguiente
  a aquel en que se efectuó la retención, es decir, por fecha de pago. El predeterminado pasó de `devengo` a `pago`; la
  empresa que su contador indique otro criterio lo cambia (auditado, con motivo). El artículo y el plazo de C9 siguen sin
  número de artículo confirmado.
- **Rectificación** de una declaración presentada (fase 2): hoy se anula y lo que falte va en el mes siguiente.
- **Revisión de `seguridad`** de las funciones 0032 y 0034 (toman la empresa de la sesión y devuelven solo totales, igual que las de 0013,
  0024 y 0025).

### Respuesta del representante del usuario (2026-12-15) — PL-10, hallazgos de la revisión

Dictámenes:
- **contador-guatemala.** Hallazgo 1 (mes del ISR): **correcto con ajustes**. El criterio `pago` está bien, porque la LAT hace agente de retención al patrono que «pague o acredite», el entero vence en los diez días hábiles del mes siguiente y la liquidación anual va sobre lo pagado. Pero el dato que usa está mal: `planillas.fecha_de_pago` es la fecha prevista. Debe contarse por la fecha real del pago vigente del recibo. No recomienda una tercera opción «fecha prevista».
  Hallazgo 2 (IGSS): **correcto**, hay que corregirlo antes de unir. Pide lo mismo para el pago del ISR del mes, como control.
  Queda pendiente para §18.1 / C9, sin bloquear la unión: cotejar los arts. 75-80 de la LAT con el texto vigente, incluida la reforma del Decreto 13-2026 al art. 76.
- **abogado-laboral-guatemala.** Hallazgo 2: **incorrecto, se corrige antes de unir**. El Acuerdo 1421, art. 9, dice que el período de contribución es el mes calendario vencido y que se presenta y paga a más tardar el 20 del mes siguiente. Es regla de ley, no configurable. Recomienda que preparar el mes en curso sea solo una vista previa sin guardar.
  Hallazgo 1: coincide con el contador en usar la fecha real del pago, y propone esa misma fecha como única fuente de «cuándo se pagó» para el IGSS y para el ISR.
  Con esto queda cumplida la confirmación del contador que §31 exigía.

Decisiones:
1. **IGSS, mes no cerrado (regla de ley, fija).**
   - `MarcarPresentada` y `PagarDeclaracion` exigen que hoy sea igual o posterior al primer día del mes siguiente al declarado, y que la fecha de presentación y la del pago de la boleta sean iguales o posteriores a ese día. Si no, se rechaza con el código nuevo `mes_no_cerrado`.
   - `PrepararDeclaracion` del mes en curso devuelve solo una **vista previa**: las cifras de `resumen_para_declarar`, sin crear la declaración, sin estado `preparada` y sin bloquear el mes. Preparar de verdad, con registro, exige el mes cerrado.
   - Pruebas: el 15 de diciembre, presentar diciembre se rechaza; el 2 de enero se acepta; una fecha de presentación del 31 de diciembre para diciembre se rechaza.
   - No es configurable porque la ley no deja elegir. Lo configurable sigue siendo `planilla.igss.dia_de_aviso` (15).
2. **Pagar el ISR retenido de un mes no cerrado.**
   - Configuración nueva `planilla.isr.pago_antes_del_cierre`, a nivel de empresa e instalación, con valores `bloquear` | `avisar`. **Predeterminado `bloquear`**, con el código `mes_no_cerrado`.
   - Con el criterio de pago, en el mes todavía se pagan recibos con ISR, y el pago único del mes quedaría corto. Por eso se bloquea por omisión.
   - La ley no prohíbe enterar antes, por eso es configurable. Con `avisar`, el pago se acepta con un aviso claro.
3. **Mes del ISR retenido (`planilla.isr.mes_de_retencion`).**
   - Se confirma `pago` como predeterminado, y `devengo` (mes de `hasta`) como alternativa de la empresa, auditada y con motivo, como ya está.
   - Con `pago`, `isr_retenido_del_mes` toma la **fecha del pago vigente de cada recibo** (`pagos_de_recibos`, PL-9). Un recibo sin pago vigente todavía no cuenta como retenido.
   - Si se anula el pago de un recibo, su ISR sale de ese mes. Si el ISR de ese mes ya estaba pagado, sale el aviso existente `isr_retenido_con_diferencia`.
   - Aviso nuevo, sin cifras, en `del-mes`: «hay recibos aprobados con ISR que todavía no se pagan; se verán en el mes en que se paguen».
   - En el cambio de año, una planilla de diciembre pagada en enero va al año siguiente, tanto para el entero como para la constancia anual.
   - No se agrega la opción «fecha prevista».
4. **IGSS cuando la planilla se paga en el mes siguiente (nota del abogado; no bloquea PL-10).**
   - `mes_de_seguridad_social` sigue siendo el mes de `hasta`, editable en borrador.
   - Al aprobar, o al registrar el pago, se avisa sin bloquear si la fecha de pago (la real cuando ya exista) cae en otro mes que `mes_de_seguridad_social`.
   - Sigue pendiente confirmar con el IGSS (Dirección de Recaudación) el criterio «pagados o devengados» del Acuerdo 1421 reformado por el 1520. La consulta la hace el dueño o el abogado cuando sea posible; mientras tanto, nada se frena.

Por qué: el dueño acepta la recomendación del especialista cuando viene con argumentos, y prefiere lo correcto en lo legal y lo conservador con los impuestos. Bloquea donde se rompe un control o se pierde dinero (recargos y multa del IGSS, entero corto a la SAT) y avisa donde el riesgo es bajo. Lo que la ley deja elegir queda configurable con este predeterminado; lo que fija la ley (el mes vencido del IGSS) no se configura.

**Cómo quedó (servidor):** `mes_no_cerrado` en `MarcarPresentada`, `PagarDeclaracion` y `PagarIsrRetenido` (con `bloquear`); la vista previa es `{ vistaPrevia: true, … }` con estado HTTP 200 (la preparación real responde 201); `isr_retenido_del_mes(mes, 'pago')` cuenta por `pagos.fecha` del pago vigente del recibo (migración 0034) y `recibos_con_isr_sin_pagar` alimenta el aviso `isr_con_recibos_sin_pagar`; con `avisar` el pago devuelve `isr_pagado_antes_del_cierre`. Pruebas: reglas del dominio, `mes-cerrado.prueba.ts` y `planilla-isr-retenido.api.prueba.ts`.

**Pendiente (anotado en la tabla de pasos):** el aviso de la nota 4 al aprobar y al registrar el pago (PL-6 y PL-9; no se programó aquí porque no bloquea PL-10); la constancia anual del ISR por la fecha real del pago (la consulta ya cuenta por año de pago); la pantalla de la vista previa (PL-10c); cotejar los arts. 75-80 de la LAT con el texto vigente, incluida la reforma del Decreto 13-2026 al art. 76 (§18.1 / C9); la consulta al IGSS sobre «pagados o devengados».

### Respuesta del representante del usuario (2026-12-15): PL-10, ISR de los recibos con neto 0 (migración 0034)

**Hallazgo de la revisión (alto).** Con el criterio `pago`, la función `isr_retenido_del_mes` solo cuenta un recibo si tiene un pago vigente. Un recibo con neto 0 (`estado_de_pago = 'sin_pago'`) nunca tiene pago, y sin embargo puede tener ISR retenido: por ejemplo, un recibo o un finiquito donde el saldo de un anticipo se descuenta hasta el neto (P-32, §23.4). Pasan dos cosas:
- Su ISR no cae en ningún mes, y la empresa entera a la SAT menos de lo que retuvo.
- `recibos_con_isr_sin_pagar` lo cuenta para siempre, así que el aviso `isr_con_recibos_sin_pagar` queda encendido y dice algo falso.

Dictámenes:
- **contador-guatemala: el hallazgo es correcto y hay que ajustar el diseño.**
  - El patrono retiene cuando paga o acredita la renta (LAT, arts. 75 y 80).
  - Un recibo con neto 0 porque se descontó un anticipo sí está pagado: es una compensación (Código Civil, art. 1469 y siguientes). El ISR se descuenta antes que el anticipo, así que existe aunque el neto sea 0.
  - Evaluó tres fechas posibles:
    - A, la fecha de pago prevista: aceptable, pero contradice §32.
    - B, la mayor entre la fecha de pago y la de aprobación: la recomienda.
    - C, solo la fecha de aprobación: la descarta, porque parte la planilla entre meses.
  - No hace falta configuración propia: sigue a `planilla.isr.mes_de_retencion`.
  - Pide además:
    - sacar los `sin_pago` del aviso de recibos sin pagar;
    - usar el mismo criterio en la constancia anual;
    - mostrar `isr_retenido_con_diferencia` si el ISR de ese mes ya se pagó;
    - las pruebas a) a d) de abajo.
- **abogado-laboral-guatemala: el hallazgo es correcto, con ajustes.**
  - En lo laboral, el recibo con neto 0 queda pagado cuando se liquida (Código de Trabajo, arts. 88, 99 y 100). No puede quedar fuera de todos los meses ni marcado para siempre como sin pagar.
  - Propone usar la fecha real de liquidación (cuando la planilla pasa a `pagada`) y deja el mes del entero al contador.
  - El recibo o finiquito con neto 0 debe llevar la firma del trabajador y quedar en el libro de salarios con su desglose (Código de Trabajo, art. 102).
  - Advierte que un recibo ordinario solo puede quedar en 0 por un anticipo si el trabajador lo autoriza por escrito. Sin esa autorización, el anticipo se reparte en por lo menos 5 períodos (Código de Trabajo, arts. 96 y 99). Esto es de PL-8 y no frena PL-10.

Decisiones:
1. **Fecha de los recibos `sin_pago` con el criterio `pago`.**
   - Cuentan por la **mayor entre `planillas.fecha_de_pago` y la fecha de `aprobada_en`** (hora de America/Guatemala).
   - Solo cuentan los recibos vigentes con ISR > 0. Los de planillas anuladas no cuentan.
   - Con `devengo` no cambia nada: el mes es el de `hasta`.
   - Esta regla es fija, sin configuración propia. Sigue a `planilla.isr.mes_de_retencion`, que es lo único configurable, como ya está. La ley no deja elegir la fecha de la compensación.
   - Por qué esta fecha:
     - Es la fecha real en que la compensación queda hecha, en la línea de §32 (contar por la fecha real, nunca por la prevista).
     - No parte la planilla entre meses.
     - Queda fija al aprobar, así que no mueve meses ya cerrados.
   - Se descarta la fecha en que la planilla pasa a `pagada`, porque depende de que se paguen los recibos de otros trabajadores y hoy no se guarda.
2. **`recibos_con_isr_sin_pagar`** deja de contar los recibos `sin_pago`: ya están liquidados.
3. **Constancia anual del ISR:** usa el mismo criterio, para que cuadre con lo enterado mes a mes. Se suma a lo que ya estaba pendiente.
4. **Control:** si al aprobar una planilla su ISR de recibos `sin_pago` cae en un mes cuyo ISR ya se pagó, sale el aviso que ya existe, `isr_retenido_con_diferencia`.
5. **Pruebas que se agregan:**
   - a) Un recibo con neto 0 y con ISR, aprobado antes de su fecha de pago: cae en el mes de `fecha_de_pago`.
   - b) El mismo recibo, aprobado después: cae en el mes de aprobación.
   - c) Ese recibo no aparece en `recibos_con_isr_sin_pagar` ni enciende el aviso.
   - d) Un finiquito con neto 0 por el saldo de un anticipo (P-32), con ISR.
6. **Pendiente de PL-8, no frena PL-10:** comprobar que el motor reparte el anticipo de un recibo ordinario en el mínimo de períodos del art. 99 (parámetro, 5 por omisión).
   - Recomendación: si un recibo ordinario quedaría en 0 por un anticipo y no hay autorización escrita del trabajador registrada, se bloquea por omisión. Es una regla de ley que protege el salario.
   - El abogado debe revisar esto en ese paso.
7. En §32 se anota: «Respuesta del contador (2026-12-15): recibos `sin_pago` por la fecha mayor entre la de pago y la de aprobación».

Por qué: el dueño acepta la recomendación del especialista cuando viene con argumentos. Prefiere lo correcto en lo legal y lo conservador con los impuestos: que el entero a la SAT salga completo. Tampoco quiere cambiar reportes ya cerrados. Esta decisión sigue la de esta misma fecha sobre la fecha real (decisión 3 de la respuesta anterior de PL-10).

**Cómo quedó (servidor):** migración 0035 (reemplaza las dos funciones de la 0034; la 0034 no se toca): `isr_retenido_del_mes(mes, 'pago')` cuenta los recibos `sin_pago` por `greatest(fecha_de_pago, aprobada_en en hora de Guatemala)` y `recibos_con_isr_sin_pagar` los excluye. El aviso `isr_retenido_con_diferencia` sale solo al consultar, porque compara lo pagado con lo retenido que da la función. Pruebas en `planilla-isr-retenido.api.prueba.ts` (a, b y c; con `devengo` no cambia). **No probado de punta a punta:** el caso d (finiquito con neto 0 por anticipo): el anticipo es de PL-8; usa la misma función, cubierta con a-c. Queda como pendiente en la tabla de pasos, junto con el aviso al aprobar y la constancia anual.

## 33. PL-10c programado (2026-12-15)

Solo cliente; no cambia el servidor ni hay migraciones. Es una pantalla de operación: no lleva Excel.

- **Rutas y menú (Operación, `planilla.declaraciones.ver`)**: `/planilla/declaraciones` («Declaración del IGSS»),
  `/planilla/declaraciones/:declaracionId` (ficha) y `/planilla/isr-retenido` («ISR retenido»). Viven en
  `declaraciones-del-modulo.ts`.
- **Declaración del IGSS**: arriba, los avisos del servidor (`GET /avisos`: declaración o ISR del mes anterior sin pagar). Luego un
  campo de **mes** (viene el mes pasado, que es el que toca declarar) y «Preparar declaración». Si ese mes ya tiene una declaración
  no anulada, el botón lleva a ella en vez de pedir otra. Con el mes cerrado el servidor crea la declaración y se abre su ficha; con
  el mes en curso responde la **vista previa** (200, sin id ni estado) y la pantalla la muestra con una franja que dice que no se
  guarda, no bloquea el mes y cambia si se aprueban más planillas (nota 1 de §32). Debajo, las declaraciones, la más reciente primero.
- **Ficha de la declaración**: personas, altas, bajas, las cuatro cuotas y el total, número de la planilla del IGSS, fechas y el
  motivo si se anuló, más los avisos de revisión (afiliados sin número, planillas del mes sin aprobar). Botones por estado y permiso:
  **Marcar como presentada** (`preparada`; pide el número de la planilla del IGSS de 3 a 30 caracteres, fecha y observaciones, y
  confirma diciendo que el mes no admitirá aprobar ni anular planillas), **Pagar la boleta** (`presentada`; cuenta de Bancos,
  fecha y boleta; confirma con el total, el mes y la cuenta) y **Anular** (en cualquier estado menos `anulada`; motivo de 10 a 300
  letras y una lista de lo que pasa, que crece con el estado: libera el mes, vuelve a permitir aprobar y anular planillas y, si
  estaba pagada, anula la nota de Bancos). Pagar y anular reutilizan `usarAccionConVentana` y `VentanaDeAnulacionDePago`.
- **ISR retenido**: se elige el mes (por omisión el pasado) y se ve lo retenido, si está «Por pagar», «Pagado a la SAT» o «Sin
  retención», el pago vigente y los avisos (`isr_retenido_con_diferencia`, `isr_con_recibos_sin_pagar`). **Pagar a la SAT** aparece
  solo con retenido mayor que cero y sin pago vigente; **Anular el pago** con pago vigente. Abajo, el historial de pagos (vigentes y
  anulados) con un atajo «Ver este mes arriba».
- **Todo lo que depende de la configuración lo decide el servidor, no el cliente.** `planilla.isr.mes_de_retencion`,
  `planilla.isr.pago_antes_del_cierre` y los días de aviso no son públicos, así que la pantalla no los lee ni adivina qué mes
  está cerrado: el servidor devuelve la cifra del mes elegido, rechaza con `mes_no_cerrado` (el mensaje dice «espere al mes
  siguiente») o acepta con el aviso `isr_pagado_antes_del_cierre`, y el cliente muestra lo que responde. Los avisos del pago
  (Bancos, aprobaciones y el de pagar antes del cierre) se muestran en un recuadro «El pago quedó hecho, pero revise esto».
- **Idempotencia y montos**: los dos pagos mandan siempre `claveDeIdempotencia` (la misma si el contenido no cambió; nueva si
  cambió algo) y nunca montos (los suma el servidor). Preparar, presentar, pagar y anular exigen también `planilla.montos.ver`: sin
  él los botones no salen y las cifras muestran solo lo que el servidor deja ver. Pagar exige además Bancos activo y poder ver sus
  cuentas; si no hay cuentas, la ventana dice dónde crearlas.
- **Cambio en una pieza común**: `usarAccionConVentana` acepta `confirmar` (resumen de lo que va a pasar antes de enviar).
- **Pruebas**: mes de la declaración, textos de los avisos, formulario de presentar y pagar (con la clave de idempotencia),
  acciones por estado y permiso, detalles de tarjeta y ficha y resúmenes de confirmación.

**Pendiente (no hecho en este paso):**

- El aviso de la nota 4 de §32 (pago en otro mes que `mes_de_seguridad_social`) cuando el servidor lo mande, en la ficha de la
  planilla y en el pago (PL-6 y PL-9).
- La hoja de la planilla electrónica del IGSS (fase 2) y la constancia anual del ISR.
- Cuando el servidor diga qué acciones caben (hoy el cliente las muestra por estado y permiso), cambiarlas por lo que responda.
- Prueba en el navegador de punta a punta (`pruebas-qa`) de preparar, presentar, pagar y anular, y del pago del ISR.

## 34. PL-EL: diseño de datos (2026-12-16)

Diseño de `arquitecto-de-datos` para la fila PL-EL (§23.5) con lo que decidieron el dueño (§26.7, «Respuesta del dueño») y
el representante (§26.7 punto 6). **Antes de programar** lo revisa `seguridad` (lo pide la fila) y las preguntas de §34.10
van al especialista y al representante. Nada de lo que sigue cambia una decisión del dueño; donde este diseño propone algo
que la fila no dice, está marcado como **propuesta** y tiene su pregunta.

### 34.1 Qué resuelve y qué no

- Guarda **solo fechas**: el aviso a la empresa, la presentación de la certificación médica, el parto probable y el real, el
  fin de la lactancia y, si la protección termina antes, el día en que terminó. **Nunca** el diagnóstico, el motivo, un archivo
  ni texto libre (no hay columna `observaciones`: ahí terminaría escrito un diagnóstico).
- Con esas fechas la terminación de la relación (individual y en lote) sabe si la persona estaba protegida en la fecha de fin
  (CT arts. 151 c y 153) y aplica la regla de §26.7 nº 6 según la configuración nueva
  `planilla.terminacion.inamovilidad_sin_autorizacion`.
- Lo que se decidió al terminar a una persona protegida (autorización judicial, juicio en curso, despido sin autorización
  con el aviso, renuncia o acuerdo confirmado, fin de plazo) queda en una tabla propia para la contingencia de PL-12.
- **No cambia** `trabajadores.es_madre`: sigue sirviendo para el asueto del 10 de mayo (§22.13 PE-7) y para el aviso
  `terminacion_con_posible_inamovilidad` de quien no tiene nada registrado (§34.6).
- **No migra datos**: hoy no hay ningún embarazo registrado. Las empresas registran a mano a las personas protegidas cuando
  se publique el paso.

### 34.2 Decisiones de modelo (con sus opciones)

**D1. ¿De qué cuelga el registro: de la relación laboral o de la persona?**

| Opción | A favor | En contra |
|---|---|---|
| **a) De la relación (recomendada)** | La inamovilidad protege una relación concreta frente a su patrono: el aviso se da al patrono dentro de esa relación y lo que se revisa es su terminación. Reusa la forma ya probada de `saldos_iniciales` (llaves compuestas a la relación que copian localidad y grupo y se corrigen solas). Al reingresar, la relación nueva empieza limpia y la empresa registra el aviso nuevo | Una jornalera de temporada que vuelve en lactancia necesita que se registre otra vez (la pantalla de reingreso puede proponer copiar el registro vigente) |
| b) De la persona | Un solo registro sigue a la persona entre temporadas | El registro «vive» fuera de cualquier relación; el aviso dado en una temporada anterior se leería como dado al patrono en la siguiente, lo que no siempre es cierto; hay que inventar la copia de localidad y grupo sin llave que la sostenga |

**D2. Un registro por «episodio».** Cada fila es un embarazo con su lactancia (o solo una lactancia, si la persona entra ya
lactando). Puede haber dos filas vigentes a la vez (un embarazo nuevo durante la lactancia anterior), así que **no** hay
exclusión de traslape; solo un único por `(empresa, relación, fecha del aviso)` para que un doble clic no duplique.

**D3. Cómo termina la protección.** `protegida_hasta` es una columna **generada**: `least(concluida_el, fecha_de_fin_de_lactancia)`
(en PostgreSQL `least` ignora los nulos). Nula = la protección sigue abierta (embarazo sin parto registrado). `concluida_el`
(**propuesta**, pregunta 2) cubre el embarazo que termina sin parto sin decir por qué: sin ella una fila así quedaría protegida
para siempre o habría que borrarla, y borrarla perdería la prueba de que la persona estuvo protegida.

**D4. Dónde queda lo decidido al terminar.**

| Opción | A favor | En contra |
|---|---|---|
| **a) Tabla `terminaciones_con_inamovilidad` (recomendada)** | El juzgado, el expediente y la fecha se leen después (constancia, contingencia de PL-12, seguimiento del juicio en curso). Es la misma tabla que servirá cuando se registre la protección sindical (CT arts. 209 y 223) o el emplazamiento (art. 380): la columna `proteccion` ya lo prevé | Una tabla más |
| b) Solo en la auditoría (como hoy `confirmoSinInamovilidad`) | Sin tabla | La auditoría no es un almacén de datos: el reporte tendría que leer y filtrar entradas, y se depura salvo que el recurso sea permanente |
| c) Columnas en `relaciones_laborales` | Sin tabla | Quien ve la relación (`planilla.trabajadores.ver`) vería que hubo un juicio por inamovilidad de maternidad: se filtra el dato sensible |

**D5. Cifras de la ley.** Los 54 días de descanso posnatal (CT art. 152) y los 10 meses de lactancia (CT art. 153) van al catálogo
`planilla.parametros_legales` como el resto de las cifras (versionadas, con su fuente, que solo carga Soporte), no escritas en el
código: `descanso_postnatal_dias` y `lactancia_meses`. **No son configuración** de la empresa: son la ley. La propuesta de la fecha
de fin de la lactancia es `fecha_real_del_parto + descanso_postnatal_dias + lactancia_meses` (meses de fecha a fecha, como
`mesesDelRango`), editable. **Por cotejar** con el abogado contra el DCA (art. 153: los 10 meses corren desde que la madre
**regresa** a sus labores; si regresa después del descanso, por ejemplo por vacaciones, la persona corre la fecha a mano).

### 34.3 Tabla `planilla.embarazos_y_lactancias`

Archivos: `infraestructura/persistencia/embarazos-y-lactancias.tablas.ts`, `.llaves.ts` y `.restricciones.ts` (misma forma que
`saldos-iniciales.*`).

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `id` | uuid | no | `idPrimario()` |
| `empresa_id` | uuid | no | FK `core.empresas(id)` **on delete cascade** |
| `trabajador_id` | uuid | no | FK compuesta `(trabajador_id, empresa_id)` → `planilla.trabajadores(id, empresa_id)`, **on delete no action** |
| `relacion_id` | uuid | no | Ver llaves de la copia de ubicación |
| `localidad_id` | uuid | no | Copia de la relación (alcance); FK `(localidad_id, empresa_id)` → `empresas.localidades(id, empresa_id)` |
| `grupo_de_pago_id` | uuid | sí | Copia de la relación (alcance); FK `(grupo_de_pago_id, empresa_id)` → `planilla.grupos_de_pago(id, empresa_id)` |
| `fecha_del_aviso` | date | no | Desde aquí corre la protección (CT art. 151 c) |
| `fecha_de_la_certificacion` | date | sí | Cuándo presentó la certificación médica (sin archivo) |
| `fecha_probable_del_parto` | date | sí | Puede no saberse al avisar |
| `fecha_real_del_parto` | date | sí | |
| `fecha_de_fin_de_lactancia` | date | sí | La propone el sistema (D5); exige `fecha_real_del_parto` |
| `concluida_el` | date | sí | **Propuesta** (D3): la protección terminó antes, sin decir por qué |
| `protegida_hasta` | date | sí | `generated always as (least(concluida_el, fecha_de_fin_de_lactancia)) stored`; nula = abierta |
| `creado_en`, `actualizado_en` | timestamptz | no | `...marcasDeTiempo` |
| `creado_por`, `actualizado_por` | uuid | sí | `...autoria` |

**Llaves de la copia de ubicación** (idénticas a `saldos_iniciales_relacion_fk` y `_relacion_grupo_fk`):
- `embarazos_y_lactancias_relacion_fk`: `(relacion_id, empresa_id, trabajador_id, localidad_id)` →
  `relaciones_laborales(id, empresa_id, trabajador_id, localidad_id)` (`relaciones_laborales_id_ubicacion_unico`),
  **on update cascade, on delete no action**.
- `embarazos_y_lactancias_relacion_grupo_fk`: `(relacion_id, empresa_id, grupo_de_pago_id)` →
  `relaciones_laborales(id, empresa_id, grupo_de_pago_id)`, **on update cascade, on delete no action**.

**Por qué `no action` y no `cascade` al borrar la persona o la relación:** el borrado de un dato de salud tiene que dejar su
rastro. Con `no action` la base no deja que `EliminarTrabajador` (o `relaciones.eliminarTodasDe`) se lleve los registros sin que
el caso de uso los borre antes, uno por uno y con su auditoría (§34.7). Es `no action` y no `restrict` a propósito: al borrar
una empresa, la cascada desde `core.empresas` borra en la misma sentencia la persona, la relación y los registros, y `no action`
revisa al final de la sentencia, así que no bloquea.

**Restricciones** (el dominio y Zod las repiten con mensajes claros):
- `unique('embarazos_y_lactancias_id_empresa_unico').on(id, empresa_id)`: blanco de la llave de `terminaciones_con_inamovilidad`.
- `unique('embarazos_y_lactancias_aviso_unico').on(empresa_id, relacion_id, fecha_del_aviso)`.
- `check embarazos_y_lactancias_certificacion_valida`: `fecha_de_la_certificacion is null or fecha_de_la_certificacion >= fecha_del_aviso`.
- `check embarazos_y_lactancias_lactancia_valida`: `fecha_de_fin_de_lactancia is null or (fecha_real_del_parto is not null and fecha_de_fin_de_lactancia > fecha_real_del_parto)`.
- `check embarazos_y_lactancias_conclusion_valida`: `concluida_el is null or concluida_el >= fecha_del_aviso`.
- **Sin check** entre el aviso y el parto: quien entra a trabajar ya lactando avisa después del parto.

**Reglas solo del dominio** (cruzan tablas o dependen de hoy): el aviso cae dentro de la relación (`fecha_de_inicio <= aviso` y,
si terminó, `aviso <= fecha_de_fin`); el parto real no es futuro; no se registra en una relación terminada salvo para corregir
(un registro nuevo en una relación terminada no protege nada: error `relacion_terminada`); `concluida_el` y el fin de lactancia
no se corren a una fecha anterior a la de fin de una relación ya terminada con este registro (la decisión de la terminación se
tomó con ellos; error `proteccion_usada_en_una_terminacion`, se anula la terminación antes).

**Índices**
- `embarazos_y_lactancias_trabajador_idx` en `(trabajador_id, fecha_del_aviso)`: lo que pide la terminación («¿protegida al
  día X?») para una persona o para las 500 de un lote (`trabajador_id = any($1)`), y la pestaña de la ficha.
- `embarazos_y_lactancias_relacion_idx` en `(relacion_id)`: sostiene las dos llaves compuestas hacia la relación.
- `embarazos_y_lactancias_localidad_idx` en `(localidad_id)`: llave hacia otro módulo (`empresas`), con índice como pide
  `docs/PLAN.md` §3.2.
- `embarazos_y_lactancias_vigentes_idx` en `(empresa_id, protegida_hasta)`: el aviso de lactancia por terminar y la contingencia.

**RLS:** `politicaPorEmpresa()`, `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')` y
`politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id')`, igual que `saldos_iniciales`. La base **no** conoce los
permisos: el permiso propio (§34.5) lo exige la aplicación. Esto es a propósito: la terminación tiene que poder **preguntar** si
la persona está protegida aunque quien termina no tenga el permiso de ver los datos, y la respuesta que recibe es solo un sí o
un no (§34.6). Si `seguridad` pide que además la base cierre la lectura, la alternativa es una función `security definer`
`planilla.proteccion_por_maternidad(trabajadores uuid[], fecha date) returns table (trabajador_id uuid)` y quitar el `select` de
la tabla a la aplicación salvo por las rutas del permiso; no la recomiendo porque la base no sabe qué permiso tiene el usuario y
la ruta del permiso necesitaría otra función que lea todo (pregunta 6).

**Privilegios** (`RESTRICCIONES_DE_PLANILLA`, `core/base-datos/restricciones-de-planilla.ts`):
`'planilla.embarazos_y_lactancias': { sin: [], actualizarSolo: ['localidad_id', 'grupo_de_pago_id', 'fecha_del_aviso',
'fecha_de_la_certificacion', 'fecha_probable_del_parto', 'fecha_real_del_parto', 'fecha_de_fin_de_lactancia', 'concluida_el',
'actualizado_en', 'actualizado_por'] }`. La persona, la relación y la empresa no se reescriben; si se registró en la persona
equivocada se borra (con auditoría) y se registra de nuevo. `protegida_hasta` es generada (nadie la escribe). Se puede borrar
(un registro hecho por error no debe quedar protegiendo a quien no corresponde); el rastro queda en la auditoría permanente.

**Convivencia con el resto de Planilla:**
- `RepositorioDeRelacionesDrizzle.ubicarTodasDe` suma el `update` de esta tabla (y de la de §34.4) junto al de
  `saldos_iniciales`: la llave compuesta corrige sola la localidad, pero el paso de «sin grupo» a un grupo lo copia el
  repositorio (§5.22, la misma razón que en los saldos).
- `EliminarTrabajador` borra antes los registros de la persona, cada uno con su auditoría `eliminar` (§34.7). No se bloquea
  como con el saldo inicial: quien elimina una ficha sin recibos no tiene por qué ver datos de salud para poder hacerlo.

### 34.4 Tabla `planilla.terminaciones_con_inamovilidad`

Una fila por relación terminada mientras la persona estaba protegida. Archivos con la misma forma.

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `id` | uuid | no | |
| `empresa_id` | uuid | no | FK `core.empresas(id)` on delete cascade |
| `trabajador_id` | uuid | no | Llave compuesta a `planilla.trabajadores`, on delete no action |
| `relacion_id` | uuid | no | Llaves de la copia de ubicación como en §34.3 (on update cascade, on delete no action) |
| `localidad_id` | uuid | no | Copia (alcance) con su FK a `empresas.localidades` |
| `grupo_de_pago_id` | uuid | sí | Copia (alcance) con su FK a `planilla.grupos_de_pago` |
| `proteccion` | text | no | Check `in ('maternidad')`. Se ampliará con `sindical` y `emplazamiento` el día que se registren |
| `embarazo_y_lactancia_id` | uuid | sí | FK compuesta `(embarazo_y_lactancia_id, empresa_id)` → `embarazos_y_lactancias(id, empresa_id)`, on delete no action. Obligatoria con `proteccion = 'maternidad'` |
| `forma` | text | no | `autorizacion_judicial`, `juicio_en_curso`, `sin_autorizacion` (despido con la configuración en `avisar`), `renuncia_o_acuerdo_confirmado`, `fin_de_plazo` |
| `juzgado` | text | sí | 3 a 200 letras |
| `expediente` | text | sí | 1 a 60 letras |
| `fecha_de_la_resolucion` | date | sí | La de la autorización judicial |
| marcas de tiempo y autoría | | | |

**Restricciones:**
- `unique('terminaciones_con_inamovilidad_relacion_unico').on(empresa_id, relacion_id, proteccion)`.
- `check terminaciones_con_inamovilidad_forma_valida`: `forma in (…los cinco…)` y `proteccion in ('maternidad')`.
- `check terminaciones_con_inamovilidad_registro_valido`: `proteccion <> 'maternidad' or embarazo_y_lactancia_id is not null`.
- `check terminaciones_con_inamovilidad_autorizacion_valida`:
  `(forma = 'autorizacion_judicial') = (fecha_de_la_resolucion is not null)` and
  `(forma in ('autorizacion_judicial', 'juicio_en_curso')) = (juzgado is not null and expediente is not null)` and
  `(juzgado is null or char_length(juzgado) between 3 and 200)` and `(expediente is null or char_length(expediente) between 1 and 60)`.

**Índices:** `(trabajador_id)`, `(relacion_id)` (llaves compuestas), `(embarazo_y_lactancia_id)` (llave), `(localidad_id)`
(llave a `empresas`) y `(empresa_id, forma)` para la contingencia (`sin_autorizacion` y `juicio_en_curso`).

**RLS:** las mismas tres políticas que §34.3.

**Privilegios:** `'planilla.terminaciones_con_inamovilidad': { sin: [], actualizarSolo: ['localidad_id', 'grupo_de_pago_id',
'actualizado_en', 'actualizado_por'] }`. Lo decidido no se reescribe: si la terminación se anula (`AnularTerminacion`), la fila
se borra con su auditoría; si el juicio en curso termina con autorización, **propuesta**: se anula la terminación y se vuelve a
terminar con la autorización (pregunta 5), para no abrir la actualización de lo decidido.

### 34.5 Permisos, recurso de auditoría y registros

- **Clave:** la fila dice `planilla.embarazo_y_lactancia.ver`; todas las claves del proyecto usan guiones y el plural del recurso
  (`planilla.saldos-iniciales`), así que se propone **`planilla.embarazos-y-lactancias`** (pregunta 1).
- **Permisos por acción** (§3.5; la fila dice «`.ver` y su `.editar`», se propone completar):
  `planilla.embarazos-y-lactancias.ver` («Ver los avisos de embarazo y lactancia de las trabajadoras: dato de salud»),
  `.crear`, `.editar` (corregir y concluir) y `.eliminar` (registro hecho por error). Crear, editar y eliminar exigen también
  `.ver` (como los embargos, P-14). **Sin** `.importar` ni `.exportar` (§34.8).
- **Nadie lo recibe por migración** (no hay «quien tenía X recibe Y»): solo los roles de acceso total lo tienen sin asignarlo.
  Un dato de salud se da a mano.
- La terminación **no** pide este permiso: sigue con `planilla.trabajadores.editar`. Quien termina sin `.ver` recibe el error o
  el aviso con un texto genérico («la persona tiene una inamovilidad registrada, CT art. 151 c») sin decir si es embarazo o
  lactancia ni las fechas, y puede escribir el juzgado y el expediente de la autorización que él mismo tiene en la mano.
- **Recurso de auditoría** `planilla.embarazos-y-lactancias`, en `recursosSensibles` con `permisoParaVer:
  'planilla.embarazos-y-lactancias.ver'`, y en `core.recursos_de_auditoria_permanente` (lo pide la fila). Las entradas de
  `terminaciones_con_inamovilidad` usan el mismo recurso, **no** `planilla.trabajadores`: el rastro `cerrar` del trabajador
  (que ve quien tiene `planilla.montos.ver`) solo suma `confirmoSinInamovilidad` como hoy, sin fechas ni juzgado.
- **Registros de pino** (`registro-seguro.ts`): se suman a `CAMPOS_PERSONALES` `fechaDelAviso`, `fechaDeLaCertificacion`,
  `fechaProbableDelParto`, `fechaRealDelParto`, `fechaDeFinDeLactancia`, `concluidaEl`, `juzgado` y `expediente` (y sus formas en
  snake_case).
- El DTO del trabajador (`FichaDeTrabajador`) **no** lleva nada de esto; la pestaña lo pide a su propia ruta.

### 34.6 Configuración y la regla al terminar

`configuracion-de-terminacion.ts` (nuevo, sumado a `configuracionDePlanilla`):

| Clave | Niveles | Predeterminado | Esquema | Pública | Auditada |
|---|---|---|---|---|---|
| `planilla.terminacion.inamovilidad_sin_autorizacion` | empresa, instalación | `rechazar` | `z.enum(['rechazar', 'avisar'])` | sí (la pantalla de terminación decide si los datos de la autorización son obligatorios) | **sí** (cambia un control legal; `planilla.configuracion` ya está en la auditoría permanente desde la 0029) |

Descripción: «Qué hace la terminación cuando despide a una persona con inamovilidad registrada (embarazo o lactancia, CT art.
151 c) sin autorización judicial ni juicio en curso: rechazarla (predeterminado, el despido sería nulo y obliga a reinstalar y a
pagar los salarios caídos) o dejarla pasar con un aviso.»

La regla (dominio puro, `dominio/inamovilidad-al-terminar.ts`), con la persona **protegida en la fecha de fin** si tiene un
registro con `fecha_del_aviso <= fecha_de_fin` y (`protegida_hasta` nula o `>= fecha_de_fin`):

| Causa | Protegida | Resultado |
|---|---|---|
| `despido_justificado`, `despido_injustificado`, `otra` (**propuesta**: `otra` como despido, pregunta 3) | sí, con autorización o juicio en curso | Pasa; fila `autorizacion_judicial` o `juicio_en_curso` y aviso `terminacion_con_inamovilidad_autorizada` |
| ídem | sí, sin autorización, configuración `rechazar` | Error `inamovilidad_sin_autorizacion` (`ReglaDeNegocioInfringida`) |
| ídem | sí, sin autorización, configuración `avisar` | Pasa; fila `sin_autorizacion` y aviso destacado `terminacion_con_inamovilidad_sin_autorizacion`* |
| `renuncia`, `mutuo_acuerdo` (y `despido_indirecto` cuando exista, PL-FTd: lo inicia la trabajadora) | sí | Exige la casilla «La renuncia o el acuerdo constan por escrito y son voluntarios» (`confirmoRenunciaEscritaYVoluntaria`; sin ella, error `confirmacion_de_renuncia_requerida`); fila `renuncia_o_acuerdo_confirmado` y aviso `terminacion_con_inamovilidad` |
| `fin_de_plazo_u_obra` | sí | Pasa; fila `fin_de_plazo` y aviso destacado `fin_de_plazo_con_inamovilidad`* (criterios de tribunales que protegen a la embarazada; certeza baja) |
| `fallecimiento` | sí | Pasa sin fila ni aviso |
| cualquiera | no, pero `es_madre` | Como hoy: aviso `terminacion_con_posible_inamovilidad` |

- **Casilla de renuncia:** **propuesta** de que se pida **solo** cuando la persona está protegida (pregunta 4); no se guarda en
  columna: va en el detalle de la auditoría como `confirmoSinInamovilidad`, y la fila `renuncia_o_acuerdo_confirmado` la prueba.
- **Lote:** todo o nada, como hoy. Si alguna persona protegida cae en un despido sin autorización con `rechazar`, se rechaza el
  lote con la lista de ids (como `CausaNoCorrespondeAlContrato([ids])`); el lote **no** recibe autorizaciones por persona: a esas
  personas se les termina una por una. La casilla de renuncia del lote es una sola.
- **Casilla general (§26.7 punto 2 a):** sigue para lo que no se registra (sindicato, emplazamiento, suspensión). En lo de
  embarazo y lactancia cambia de «no está embarazada ni en período de lactancia» a «la empresa no ha recibido un aviso de
  embarazo o lactancia de la persona que no esté registrado en Arrancar»: el texto final lo da el abogado (pregunta 7). No es
  configurable.
- **Fuera de la terminación:** la ficha muestra a quien tenga `.ver` los avisos `certificacion_medica_pendiente` (aviso sin
  certificación pasados dos meses: CT art. 151 c, **por cotejar**), `parto_sin_registrar` (pasaron 60 días de la fecha probable
  sin parto real ni conclusión) y `lactancia_mas_corta_que_la_ley` (fin de lactancia antes de lo que propone D5). Ninguno bloquea.
- **Finiquito:** `lector-de-relaciones-por-liquidar` y `avisos-de-la-liquidacion.ts` suman el aviso cuando existe una fila de
  `terminaciones_con_inamovilidad` de la relación (además del de `es_madre`).

### 34.7 Auditoría

Todo cambio deja rastro en `planilla.embarazos-y-lactancias` (recurso permanente), dentro de la unidad de trabajo del cambio:

| Caso de uso | Acción | `anterior` |
|---|---|---|
| Registrar | `crear` | El registro como quedó |
| Corregir fechas o concluir | `corregir` | El registro como estaba |
| Eliminar (también al eliminar la ficha de la persona) | `eliminar` | El registro como estaba |
| Terminar con la persona protegida | `confirmar` | La fila de `terminaciones_con_inamovilidad` como quedó y la causa |
| Anular la terminación | `anular` | La fila de `terminaciones_con_inamovilidad` como estaba |
| Cambiar la configuración | `configurar` en `planilla.configuracion` | Lo pone el core |

No se agrega ninguna acción a `AccionAuditada`.

### 34.8 Excel

Sin importar ni exportar, **propuesta** (pregunta 8): no es un recurso del menú de administración sino una pestaña de la ficha
(como las relaciones y las condiciones, que tampoco tienen Excel), y una hoja con avisos de embarazo es justo lo que no debe
circular por correo. El Excel de trabajadores **no** suma columnas de esto. La contingencia de PL-12 lista las filas
`sin_autorizacion` y `juicio_en_curso` como «terminación con inamovilidad»; el detalle (juzgado, expediente, fechas) solo con `.ver`.

### 34.9 Migraciones (Planilla; hoy la última es la 0046)

1. **`0047_embarazos_y_lactancias`** (`npm run bd:generar -w servidor -- planilla embarazos_y_lactancias`): las dos tablas con sus
   llaves, checks, índices y políticas, y el cambio del check `parametros_legales_clave_valida` que sale de sumar
   `descanso_postnatal_dias` y `lactancia_meses` a `CLAVES_DE_PARAMETROS` (`dominio/parametros-legales.ts`). Revisar a mano que la
   columna generada salga como `GENERATED ALWAYS AS (least("concluida_el", "fecha_de_fin_de_lactancia")) STORED`.
2. **`0048_inamovilidad_por_maternidad`** (`--custom`, corre como el dueño de la base):
   - `INSERT INTO core.recursos_de_auditoria_permanente (recurso, motivo) VALUES ('planilla.embarazos-y-lactancias', 'El aviso
     de embarazo o lactancia y lo decidido al terminar prueban la inamovilidad (CT arts. 151 c y 153); su rastro se conserva
     mientras exista la empresa') ON CONFLICT DO NOTHING`.
   - La siembra de las dos cifras con la forma de la 0017 (versión 1, vigentes desde `2026-01-01`, con su fuente y la entrada en
     `core.bitacora_superacceso`): `descanso_postnatal_dias` = 54 («Código de Trabajo, art. 152: 54 días después del parto») y
     `lactancia_meses` = 10 («Código de Trabajo, art. 153: diez meses desde el regreso a las labores»). **Solo después del cotejo
     del abogado** (pregunta 9); mientras tanto la 0048 va sin la siembra y la pantalla no propone el fin de la lactancia (la
     persona lo escribe), como se hizo con `contrato_verbal_obra_monto_max`.
3. Sin funciones ni disparadores: las reglas que cruzan tablas son del dominio (§34.3) y las llaves `no action` ya obligan a
   auditar los borrados.
4. Al unir, si otra rama tomó la 0047 o la 0048, se regeneran con el número siguiente (SQL idéntico), como se hizo con PL-FT.

Pruebas de datos que se piden: los checks (certificación antes del aviso, fin de lactancia sin parto, conclusión antes del aviso,
autorización sin juzgado); que `protegida_hasta` sale de `least`; que `EliminarTrabajador` sin borrar los registros falla por la
llave (y con el caso de uso, borra y audita); que borrar una empresa con registros no falla; RLS por localidad y por grupo (un
usuario sin la localidad no ve el registro ni la terminación); que mover a la persona de localidad y de «sin grupo» a un grupo
mueve las copias; los privilegios (no se reescribe `trabajador_id`, `relacion_id` ni `forma`); y `lectores-de-auditoria` y
`recursosSensibles` (sin `.ver`, el `anterior` sale en `null`).

### 34.10 Preguntas (al especialista y al representante; ninguna bloquea el paso 1 salvo la 1)

1. **Clave del permiso y del recurso:** ¿`planilla.embarazos-y-lactancias` (con guiones y plural, como el resto) en vez de
   `planilla.embarazo_y_lactancia` de la fila? Recomendado: sí. Y ¿los cuatro permisos por acción en vez de solo `.ver` y
   `.editar`? Recomendado: sí (§3.5).
2. **`concluida_el`** (seguridad y abogado): ¿se agrega esta fecha sin motivo para el embarazo que termina sin parto?
   Recomendado: sí; sin ella la protección queda abierta para siempre o hay que borrar la prueba.
3. **Causa `otra`** (abogado): ¿se trata como despido (rechazar sin autorización)? Recomendado: sí, es la lectura segura.
4. **Casilla de renuncia y mutuo acuerdo** (representante, lo dejó abierto §26.7 nº 6): ¿solo cuando la persona está protegida,
   o en toda renuncia? Recomendado: solo con protección; en las demás no hay un riesgo que la justifique.
5. **Juicio en curso que termina** (abogado y representante): ¿basta anular y volver a terminar, o se quiere «completar la
   autorización» sobre la misma fila? Recomendado: anular y volver a terminar (lo decidido no se reescribe).
6. **Lectura en la base** (`seguridad`): ¿basta el permiso en la aplicación con RLS por empresa y alcance, o se cierra el
   `select` detrás de funciones `security definer`? Recomendado: lo primero (§34.3).
7. **Texto de la casilla general** (abogado): el texto nuevo de la parte de embarazo y lactancia (§34.6).
8. **Excel** (representante): ¿sin importar ni exportar, aunque la regla general de administración diga lo contrario?
   Recomendado: sin Excel.
9. **Cifras** (abogado): 54 días (art. 152) y 10 meses desde el regreso (art. 153), y los dos meses para la certificación
   (art. 151 c), contra el DCA.
10. **Reingreso** (representante): ¿la pantalla de reingreso propone copiar a la relación nueva un registro que sigue protegiendo?
    Recomendado: sí, como propuesta que la persona confirma (no automático). Y al registrar el parto real, ¿se propone marcar
    `es_madre`? Recomendado: sí, también como propuesta.

### 34.11 Orden de implementación (un commit cada paso)

1. **PL-EL-1 datos** (backend): las dos tablas (`*.tablas.ts`, `.llaves.ts`, `.restricciones.ts`), las cifras en
   `CLAVES_DE_PARAMETROS`, `RESTRICCIONES_DE_PLANILLA`, migraciones 0047 y 0048, y las pruebas de datos de §34.9.
2. **PL-EL-2 registro** (backend): dominio (entidad, reglas, propuesta del fin de lactancia), repositorio, casos de uso
   (registrar, corregir y concluir, eliminar, listar de la persona), permisos, `recursosSensibles`, rutas bajo
   `/planilla/trabajadores/:id/embarazos-y-lactancias`, `registro-seguro.ts`, y el borrado auditado dentro de `EliminarTrabajador`
   y `ubicarTodasDe`.
3. **PL-EL-3 terminación** (backend): la configuración, la regla de §34.6 en la terminación individual y en la de lote, la
   escritura de `terminaciones_con_inamovilidad`, su borrado en `AnularTerminacion` y los avisos del finiquito.
4. **PL-EL-4 cliente** (frontend): la pestaña «Embarazo y lactancia» de la ficha (solo con `.ver`), su ventana con la fecha
   propuesta, y en «Terminar relación» los datos de la autorización y la casilla de renuncia; el texto nuevo de la casilla general.
5. **Revisión de `seguridad`** del paso completo y prueba de punta a punta (`pruebas-qa`).

### 34.12 Decisión del representante sobre los controles de PL-EL (2026-12-16)

#### Respuesta del representante del usuario (2026-12-16) a los controles de PL-EL (embarazo y lactancia)

**Resumen del dictamen de `seguridad` (2026-12-16).** Se revisó la base 6e735dbc.
- Hallazgos:
  - **H1 (alta).** Drizzle mete los `params` de la consulta en el `message` de `DrizzleQueryError`. El manejador registra con `log.error({ err })` todo error que no traduce (check 23514, 42501, fechas inválidas). Pino no redacta ni `message` ni `params`, y el `detail` de PostgreSQL trae la fila entera. Resultado: el id y las fechas de embarazo terminarían en los registros (CWE-532).
  - **H2 (alta).** `FiltroDeAuditoriaSensible` solo anula `anterior`. El `motivo` y la sola existencia de entradas del recurso revelan el dato (CWE-359).
  - **H3 (alta).** El rechazo o aviso al terminar la relación funciona como oráculo, también en el lote (CWE-203).
  - **H4 (media).** La única barrera es la aplicación: un `join` futuro en una lista, una exportación o una impresión filtraría el dato.
  - **H5 (media).** Nada de PL-EL debe entrar en la auditoría de `planilla.trabajadores`, porque la ve quien tiene `planilla.montos.ver`.
  - **H6 (baja).** Los permisos del módulo se escriben con guion.
  - **H7 (baja).** Los campos nuevos tienen que sumarse a `CAMPOS_PERSONALES` de `registro-seguro.ts`.
- Controles que propone:
  - Permisos propios.
  - Tabla aparte, solo con fechas.
  - RLS por empresa, localidad y grupo, más una prueba de estructura.
  - El dato no sale en listas, Excel, documentos, pino ni eventos.
  - Auditoría sensible y permanente.
  - Respuesta genérica al terminar la relación.

**Decisión: se aprueba el dictamen completo con lo siguiente.** No se escala al dueño.

1. **Permisos (fijos).**
   - `planilla.embarazo-y-lactancia.ver` y `planilla.embarazo-y-lactancia.editar`. `.editar` exige `.ver`.
   - Recurso de auditoría: `planilla.embarazo-y-lactancia`.
   - No hay `.eliminar`, `.importar` ni `.exportar`. Un registro hecho por error se anula con motivo.
   - Se corrige el nombre con guion bajo de la fila PL-EL (H6). Sigue la convención del módulo y no cambia nada que haya decidido el dueño, que solo pidió «un permiso propio».
   - Ninguno de los dos se deduce de `planilla.trabajadores.*` ni de `planilla.montos.ver`.
   - `proteger` revisa el permiso antes de buscar el registro, así que sin permiso la respuesta es 403, nunca 404.
2. **Acceso total y superacceso (pregunta 1): sí ven el dato,** con la regla actual del core.
   - Quien tiene acceso total suele ser el patrono, que es el responsable legal de la inamovilidad. Además, la regla «acceso total = todos los permisos asignables» viene de PLAN §3.5, y un permiso que se le escape sería un mecanismo nuevo sin beneficio claro.
   - El superacceso no tiene atajos: su entrada queda en `core.bitacora_superacceso` y su lectura en la auditoría de lecturas (punto 3).
3. **Auditar las lecturas (pregunta 2): sí, siempre.**
   - Se audita con la acción `ver` cada vez que se abre la sección de un trabajador. No es configurable, porque es un control sobre un dato de salud.
   - El volumen es bajo: la sección se pide solo al abrirla.
   - Se audita además lo que ya propone el dictamen: crear, corregir, cerrar la protección, anular y `autorizar`. El motivo es obligatorio al corregir y al anular.
   - Al terminar la relación de una persona protegida se escribe una entrada `cerrar` en `planilla.embarazo-y-lactancia`. La entrada de `planilla.trabajadores` queda igual que hoy (H5).
4. **Conservación (pregunta 3): el registro se conserva permanentemente.**
   - Va igual que la auditoría (decisión del dueño) y la constancia (§26.7 nº 7).
   - Borrarlo no reduce nada, porque la auditoría permanente ya guarda el DTO. Además, el registro es la prueba de la empresa si hay juicio de reinstalación.
   - Guatemala no tiene una ley general de datos personales que exija borrarlo.
   - El mínimo necesario se cumple con lo que se guarda: solo fechas, sin diagnóstico, archivo ni texto libre.
5. **Cambios en core (pregunta 5): se aprueban y van primero, en un paso de core aparte que PL-EL necesita.**
   - H1: un serializador `err` en `opcionesDeRegistro()`. Para `DrizzleQueryError` deja solo `query`, recorta el mensaje antes de `params:` y quita `detail`, `where` e `internalQuery` del `cause`. Lleva su prueba en `registro-seguro.prueba.ts`. Protege también el DPI, las cuentas y los montos de toda la app.
   - H2 a): el filtro anula `motivo` cuando no alcanza el permiso.
   - H2 b): `ocultarExistencia: true` en `recursosSensibles`, que oculta del todo las entradas a quien no tiene el permiso. PL-EL lo usa.
   - H2 c): el `registroId` es el id de la protección, nunca el `trabajadorId`.
   - H7: los campos de fecha de PL-EL entran en `CAMPOS_PERSONALES`.
   - Toda regla de fechas se valida en el dominio con un error propio. El check de la base queda solo como respaldo.
6. **RLS y barrera en la base.**
   - Mínimo obligatorio:
     - `politicaPorEmpresa()`, `politicaPorAlcance(ALCANCE_DE_LOCALIDADES)` y `politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS)`, como en `saldos_iniciales`.
     - La tabla se clasifica en `RESTRICCIONES_DE_PLANILLA`: sin `delete`, y `update` solo en las columnas de fecha, cierre, autorización y anulación.
     - Una prueba de estructura que solo deja al repositorio y a la consulta de PL-EL importar su `*.tablas.js` o nombrar la tabla.
   - Defensa en profundidad, aprobada:
     - Una variable de transacción `app.datos_sensibles` y una política restrictiva sobre ella.
     - La función `security definer` `planilla.personas_con_proteccion(ids, fecha)`. Devuelve solo ids, filtra por la empresa, fija `search_path` y no da `execute` a `public`. Se llama después de comprobar el trabajador con RLS.
   - `arquitecto-de-datos` decide la forma final. Si demuestra que la política restrictiva rompe la unidad de trabajo, basta el mínimo con la función.
7. **Columnas (fijas).**
   - La tabla es propia (nombre a elegir por `arquitecto-de-datos`, por ejemplo `planilla.protecciones_de_maternidad`). Lleva `trabajador_id`, `relacion_id` y la copia de `localidad_id` y `grupo_de_pago_id`.
   - Fechas:
     - `fecha_de_aviso`
     - `fecha_de_certificacion`
     - `fecha_probable_de_parto`
     - `fecha_real_de_parto` (puede ser nula)
     - `fecha_fin_de_lactancia`, propuesta y editable
     - `fecha_fin_de_proteccion` (puede ser nula)
   - Datos de la autorización judicial: `juzgado` y `expediente` (máximo 120 caracteres) y `fecha_de_autorizacion`.
   - Se prohíben el diagnóstico, las semanas de gestación, los archivos, las observaciones libres, los datos del hijo, del médico o del centro de salud, y el «estado» del embarazo.
   - Junto al motivo se muestra el aviso «No escriba diagnósticos ni datos médicos».
   - Hay una sola protección vigente por relación.
8. **Qué no sale nunca (fijo).**
   - Ningún campo de PL-EL, ni siquiera un `tieneProteccion`, aparece en el DTO, la lista, la búsqueda, la alta rápida ni el proyector de trabajadores.
   - Tampoco en `trabajadores.columnas.ts`, otro Excel, los reportes, el recibo, el finiquito, `computos_de_finiquito` ni la constancia.
   - No hay eventos, correos ni recordatorios con este dato. `avisos-de-la-liquidacion.ts` no suma avisos de PL-EL.
   - La sección de la ficha es una ruta aparte, `GET /planilla/trabajadores/:id/embarazo-y-lactancia`:
     - responde con `Cache-Control: private, no-store`;
     - se pide solo al abrir la sección y se muestra con `v-permiso`;
     - no se guarda en almacenamiento persistente.
9. **Terminar la relación sin revelar el dato.**
   - El error y el aviso son **genéricos**, con el código `terminacion_con_proteccion_registrada` y sin la causa: «La persona tiene una protección registrada contra el despido (CT arts. 151, 209, 223 y 380). Pida a quien tenga el permiso que la revise y anote la autorización judicial».
   - En el lote se listan los `trabajadorIds` sin la causa. Solo quien tiene `.ver` recibe el detalle.
   - No hay ensayo ni vista previa que devuelva el código a quien no puede terminar la relación.
   - La autorización judicial la anota antes, en PL-EL, alguien con `.editar`. Así la solicitud de terminación no lleva campos nuevos.
   - Mientras el abogado no responda la pregunta 5, un «juicio en curso» sin autorización **no** deja terminar la relación en modo `rechazar`. Es la lectura conservadora: el despido sin autorización es nulo y obliga a reinstalar y a pagar los salarios caídos. Esto corrige el punto 6 de la respuesta del 2026-12-15 del representante, no una decisión del dueño.
   - La casilla «La renuncia o el acuerdo constan por escrito y son voluntarios» se pide en **todas** las renuncias y en todos los mutuos acuerdos, tengan o no protección. Pedirla solo a las personas protegidas delataría el dato.
   - La casilla general de §26.7 nº 2 a) **conserva** la mención del embarazo y la lactancia. El registro puede estar incompleto, porque el sistema solo sabe lo que se anotó. Queda pendiente de la confirmación del abogado (pregunta 1).
10. **Configuración (predeterminados; niveles empresa, cuenta e instalación; todas `auditada: true`, con su recurso de configuración en `core.recursos_de_auditoria_permanente`).**
    - `planilla.terminacion.inamovilidad_sin_autorizacion` = `rechazar` (o `avisar`). El dueño puede pedir `avisar`, como ya quedó dicho el 2026-12-15.
    - `planilla.terminacion.inamovilidad_fin_de_plazo` = `avisar`, con aviso destacado (o `rechazar`). La certeza legal es baja.
    - `planilla.terminacion.exigir_constancia_de_renuncia` = `true`. Se aplica a todas las renuncias y acuerdos, nunca persona por persona.
    - La duración legal de la lactancia (10 meses, CT art. 153) **no** se escribe en el código ni es configuración de empresa. Va como parámetro de ley con vigencia, que actualiza Soporte. La empresa puede alargarla (`planilla.lactancia.meses_propuestos`, por ejemplo por un pacto colectivo) pero nunca bajarla del parámetro legal. Solo propone la fecha, que se puede editar.
    - **No son configurables**: los permisos, la tabla aparte, la RLS y la prueba de estructura, las exclusiones del punto 8, la auditoría sensible, permanente y de lecturas, la casilla general y la respuesta genérica.
11. **Pendiente de `abogado-laboral-guatemala` antes de programar el paso** (el coordinador se lo pasa; no frena el diseño de los datos):
    1. ¿La casilla general sigue mencionando el embarazo y la lactancia?
    2. Renuncia y mutuo acuerdo de una persona protegida:
       - ¿basta la casilla o hace falta la ratificación ante la Inspección General de Trabajo (con su fecha y número)?
       - ¿es correcto pedir la casilla en todas las renuncias?
       - ¿cuál es el texto exacto?
    3. ¿Los 10 meses del art. 153 corren desde el parto o desde el fin del descanso posnatal? ¿Se alargan por pacto colectivo o por prescripción médica? Se coteja con el DCA (§23.7.7 nº 9).
    4. Embarazo que termina sin parto (art. 152): ¿basta cerrar la protección con `fecha_fin_de_proteccion` sin causa?
    5. ¿Bastan juzgado, expediente y fecha para anotar la autorización judicial (art. 151 c)? ¿El «juicio en curso» deja terminar la relación?

**Por qué.**
- Se sigue la recomendación del especialista, que viene argumentada.
- Se prefiere lo conservador cuando se pierde dinero: el despido nulo obliga a reinstalar y a pagar los salarios caídos.
- Los controles no tienen atajos para el superacceso.
- Se cumple lo que decidió el dueño el 2026-12-15: registrar el embarazo y la lactancia con el mínimo de datos, con permiso propio y auditoría permanente.
- Lo que es práctica o elección de negocio queda configurable, con estos valores como predeterminados.

**Estado:** decidido; nada se escala. El dueño puede revisar en especial que el acceso total vea el dato (punto 2), la conservación permanente (punto 4) y el predeterminado `rechazar` (punto 10).

### 34.13 PL-EL programado, servidor (2026-12-16)

Esta decisión **reemplaza** lo de §34.2 a §34.10 que la contradice. El servidor quedó así; el cliente es un paso aparte.

**Qué cambió respecto del diseño de datos de §34.2 a §34.8**
- **Una sola tabla, `planilla.protecciones_de_maternidad`** (migración `0047_protecciones_de_maternidad`), con las fechas del punto 7 de la decisión, la autorización judicial (`juzgado`, `expediente`, `fecha_de_autorizacion`, los tres o ninguno) y `anulada_en`. Sin `concluida_el` ni `protegida_hasta` generada: el cierre es `fecha_fin_de_proteccion` y el fin de la protección es el menor entre ese cierre y `fecha_fin_de_lactancia` (lo calcula el dominio y la función de la base). Se descartaron `terminaciones_con_inamovilidad` (lo decidido queda en la auditoría permanente), el «juicio en curso» y la causa `otra` como caso aparte (`otra` se trata como despido).
- **Una persona, una relación vigente, una protección vigente:** registrar exige relación vigente y rechaza otra protección que proteja hoy. El índice único parcial `(empresa, relación, fecha_de_aviso) where anulada_en is null` solo evita el doble clic.
- **Sin borrado:** `RESTRICCIONES_DE_PLANILLA` quita `delete` y deja `update` solo en las fechas, el cierre, la autorización y la anulación. Las llaves hacia la persona y la relación son `no action`: **la ficha de quien tiene algún registro (también anulado) no se elimina** (`trabajador_con_registro_protegido`, genérico) y se termina su relación. Al borrar la empresa entera todo se va con ella.
- **Barrera en la base (punto 6):** política restrictiva `solo_con_datos_sensibles` (`app.datos_sensibles = 'si'`) más la RLS por empresa, localidad y grupo. Solo `RepositorioDeProteccionesDrizzle` abre la variable, la deja puesta mientras corre cada consulta y la cierra al terminar. La migración `0048_inamovilidad_por_maternidad` crea las funciones `security definer` `personas_con_proteccion(ids, fecha)` (devuelve el id de la persona y el de la protección, y si ya tiene autorización; solo de la relación vigente), `personas_con_registro_de_maternidad(ids)` y `ubicar_protecciones_de(persona, localidad, grupo)` (sin `execute` para `public`), la entrada de `core.recursos_de_auditoria_permanente` y la cifra `lactancia_meses` = 10 (CT art. 153, versión 1, con su rastro en `core.bitacora_superacceso`).
- **Prueba de estructura** (`proteccion-de-maternidad.estructura.prueba.ts`): solo el repositorio, el mapeador y los tres archivos de la tabla nombran la tabla; el DTO de la persona no trae nada de esto.
- **Core (primer commit):** serializador `err` seguro (`serializarErrorSeguro`: sin `params`, `detail`, `where` ni `internalQuery`), el filtro de auditoría anula `motivo`, `ocultarExistencia` en `recursosSensibles`, la acción `ver` y los campos de fecha en `CAMPOS_PERSONALES`.

**Servidor**
- Dominio: `proteccion-de-maternidad.ts`, `reglas-de-proteccion-de-maternidad.ts`, `errores-de-proteccion-de-maternidad.ts` e `inamovilidad-al-terminar.ts` (la regla pura). Casos de uso en `aplicacion/casos-uso/proteccion-de-maternidad/` (obtener la sección, registrar, corregir, cerrar, autorizar y anular). Rutas en `http/proteccion-de-maternidad.*` bajo `/planilla/trabajadores/:trabajadorId/embarazo-y-lactancia` (`GET` con `.ver`; `POST`, `PUT /:id`, `POST /:id/cerrar`, `/autorizar` y `/anular` con `.editar` y también `.ver`), todas con `Cache-Control: private, no-store`.
- La sección **no se genera con el generador** (no es un recurso de catálogo ni de lista: es una pestaña de la ficha sin importar ni exportar).
- **Auditoría** (recurso `planilla.embarazo-y-lactancia`, sensible, con la existencia oculta y permanente; `registroId` siempre es el de la protección): `crear`, `ver` (una entrada por registro mostrado; sin registros no hay entrada, porque no hay un id de protección que anotar), `corregir` y `anular` (con motivo de 10 a 300 letras), `cerrar`, `autorizar`, y `cerrar` al terminar la relación (con la causa y la fecha de fin, en este recurso y no en el de la persona).
- **Terminación** (`inamovilidad-de-la-terminacion.ts`, individual y en lote): primero la casilla de renuncia, después la protección. Con protección registrada y sin autorización, el despido (`despido_justificado`, `despido_injustificado`, `otra`) sigue `planilla.terminacion.inamovilidad_sin_autorizacion` y el fin de plazo, `…inamovilidad_fin_de_plazo`; renuncia, mutuo acuerdo y fallecimiento pasan. El error y el aviso son siempre `terminacion_con_proteccion_registrada` (en el lote, con la lista de `trabajadores` y sin la causa). La persona se comprueba antes con la seguridad por filas, para no revelar que otra persona está protegida.
- **Casilla de renuncia** `confirmoRenunciaEscritaYVoluntaria` en la terminación individual y en la de lote, exigida por `planilla.terminacion.exigir_constancia_de_renuncia` (predeterminado `true`) a toda renuncia y todo mutuo acuerdo; el error es `constancia_de_renuncia_requerida`. La casilla general `confirmoSinInamovilidad` no cambió.
- **Configuración** (`configuracion-de-terminacion.ts`; niveles empresa e instalación, como pide CLAUDE.md, no «cuenta»; todas auditadas; solo `exigir_constancia_de_renuncia` es pública para que el cliente pinte la casilla): las tres de la decisión y `planilla.lactancia.meses_propuestos` (entero de 0 a 36, predeterminado 0). El fin de la lactancia se propone con **el mayor entre `lactancia_meses` de la ley y esa cifra**, desde el parto real (si no hay cifra de ley, no propone), cuando se registra o se corrige el parto real sin fin de lactancia.
- **Permisos:** `planilla.embarazo-y-lactancia.ver` y `.editar` (`permisos-de-proteccion.ts`); nadie los recibe por migración.

**Decisiones de este paso**
- «Solo quien tiene `.ver` recibe el detalle» se resuelve **sin detalle en la respuesta de la terminación para nadie**: quien tiene `.ver` lo consulta en la sección de la ficha. No se agregó ninguna variación de la respuesta por permiso, porque sería otro oráculo.
- El registro anulado no cuenta como protección ni se reabre; se registra uno nuevo.
- `lactancia_meses` se sembró con 10 «por cotejar con el DCA» (decisión 10). No se sembró `descanso_postnatal_dias`: la fecha de fin de la lactancia corre desde el parto real y el abogado dirá si desde el fin del descanso (pregunta 3 de la decisión).
- No hay ensayo de terminación: la regla se aplica solo al terminar.

**Pendiente**
1. **Cliente (PL-EL-4):** la pestaña «Embarazo y lactancia» de la ficha (con `v-permiso` y la ruta aparte, sin guardar nada en almacenamiento persistente), su ventana con la fecha propuesta y el aviso «No escriba diagnósticos ni datos médicos» junto al motivo, la casilla «La renuncia o el acuerdo constan por escrito y son voluntarios» en «Terminar relación» (individual y lote) cuando `planilla.terminacion.exigir_constancia_de_renuncia` esté encendida, y el error y el aviso genéricos.
2. **Del abogado** (punto 11 de la decisión): texto de la casilla general, si basta la casilla en la renuncia de una persona protegida o hace falta la ratificación ante la Inspección General de Trabajo, desde cuándo corren los 10 meses, el embarazo que termina sin parto y qué basta para la autorización judicial.
3. **Revisión de `seguridad`** del paso completo y prueba de punta a punta (`pruebas-qa`) cuando exista el cliente.
4. La contingencia de PL-12 y los avisos de la ficha (`certificacion_medica_pendiente`, `parto_sin_registrar`) de §34.6 no se programaron: la decisión prohíbe sumar avisos de PL-EL fuera de la sección y de la terminación.
5. El superacceso (con `soloSuperacceso`) y otros lectores de `core.auditoria` que se escriban después deben pasar por `filtroDeAuditoria.filtrar`; la prueba `lectores-de-auditoria` ya lo obliga.

### 34.14 PL-EL programado, cliente (2026-12-16)

- **Pestaña «Embarazo y lactancia» de la ficha** (`componentes/proteccion/SeccionDeProteccion.vue`), solo con `planilla.embarazo-y-lactancia.ver`; los botones de cambiar, solo con `.editar`. El composable `usarProteccionDeMaternidad` no pide nada sin el permiso, deja los datos solo en memoria y los descarta al salir de la ficha (sin almacenamiento persistente). La ruta propia no se mezcla con la ficha de la persona.
- **Ventanas:** registrar o corregir (solo fechas; el motivo de la corrección de 10 a 300 letras; el aviso «No escriba diagnósticos ni datos médicos»), cerrar la protección, anular con motivo y anotar la autorización judicial (juzgado, expediente y fecha). Al anotar el parto real la ventana propone el fin de la lactancia con los meses que da el servidor (`mesesDeLactanciaPropuestos`); la persona lo puede cambiar y lo que escribió no se pisa. Registrar solo se ofrece con relación vigente; las demás reglas las dice el servidor.
- **Terminar relación:** casilla «La renuncia o el acuerdo constan por escrito y son voluntarios» en renuncia y mutuo acuerdo, cuando `planilla.terminacion.exigir_constancia_de_renuncia` está encendida (pública). El error genérico `terminacion_con_proteccion_registrada` sale con el mensaje del servidor, y los avisos de la terminación (`avisosDeLaTerminacion`) se muestran al terminar.
- **Sin pantalla de lote:** el cliente no tiene todavía terminación en lote, así que la casilla del lote queda para cuando exista.
- La casilla general conserva su texto actual hasta que responda el abogado (punto 11.1).

### 34.15 Respuesta del representante del usuario (2026-12-16) a los hallazgos de la revisión de PL-EL

**Resumen del dictamen de `abogado-laboral-guatemala` (2026-12-16).** Responde la pregunta 11 de §34.12. Se basa en el CT según la USAC y SEGIB; mientras no se coteje con el DCA, cada certeza baja un grado.
- **11.3 (error legal).** El art. 153 cuenta los 10 meses desde que la madre vuelve a sus labores. El art. 152 da 54 días de descanso posnatal. Contar desde el parto deja al menos 54 días sin protección, y un despido en ese hueco es nulo (art. 151 c). El plazo se alarga por prescripción médica, por pacto colectivo o por reglamento interno (Constitución art. 106, CT art. 12).
- **11.1.** La casilla general debe seguir mencionando el embarazo y la lactancia, pero el texto actual obliga a afirmar algo falso en terminaciones lícitas. Hay que cambiarlo y guardar la versión aceptada.
- **11.2.** La renuncia no viola la inamovilidad. La ley no exige ratificarla ante la Inspección General de Trabajo, pero la ratificación es la mejor prueba de que fue libre. En el mutuo acuerdo el riesgo es mayor. La casilla se pide en todas las renuncias.
- **11.4.** Si el embarazo termina sin parto (aborto no intencional o parto no viable), los descansos se reducen a la mitad y no hay lactancia. Basta cerrar la protección sin decir la causa, con un aviso de no cerrarla antes de que la persona regrese a sus labores.
- **11.5.** Bastan juzgado, expediente y la fecha en que la resolución quedó firme. Con autorización solo pasa el despido justificado, y la fecha de fin no puede ser anterior a la autorización. Un juicio en curso no deja despedir.
- **Fin de plazo.** `avisar` es el mínimo aceptable; para empresas sin temporadas recomienda `rechazar` (certeza media).
- **Veredicto:** correcto con ajustes.

**Resumen del dictamen de `seguridad` (2026-12-16).**
- Confirma H3, de gravedad media (alta para la privacidad). La protección se revisa antes que la validación de dominio de `terminar()`, y eso deja averiguar en bloque, sin rastro, quién tiene la protección y su fecha (CWE-203 y CWE-204).
- Pide cuatro correcciones fijas:
  1. decidir la protección al final, antes del commit;
  2. auditar cada rechazo en una transacción aparte que sobreviva al rollback;
  3. un límite de frecuencia de unas 10 por minuto por usuario (CWE-799);
  4. pruebas de API.
- Sobre H2: la casilla no debe obligar a afirmar algo que contradice un registro, y tampoco debe cambiar solo para las personas protegidas.

**Decisión: se aprueban los dos dictámenes. No se escala.**

1. **Fin de la lactancia propuesto (corrige §34.13, «Configuración» y «Decisiones de este paso»).**
   - Se siembra el parámetro de ley `descanso_postnatal_dias` = 54 (CT art. 152), con vigencia y la marca «por cotejar con el DCA», igual que `lactancia_meses`.
   - Fecha de regreso a labores: la mayor entre:
     - el parto real + `descanso_postnatal_dias`;
     - el día siguiente al fin de la suspensión por maternidad registrada en Planilla (art. 67), si existe. `arquitecto-de-datos` confirma de dónde se lee; si no existe, se usa solo la primera.
   - Fin propuesto = regreso + el mayor entre `lactancia_meses` y `planilla.lactancia.meses_propuestos`. Si falta una cifra de ley, no se propone nada.
   - **El dominio rechaza** (error propio) un `fecha_fin_de_lactancia` menor que la cota legal: parto real + `descanso_postnatal_dias` + `lactancia_meses`.
     - Se puede alargar, por ejemplo por prescripción médica, sin pedir ningún dato médico.
     - Para terminar antes, por ejemplo si el bebé fallece, se usa el cierre auditado (`fecha_fin_de_proteccion`), nunca un cálculo del sistema.
   - Los 54 días y los 10 meses son ley: no son configuración. Lo único configurable sigue siendo `meses_propuestos`, que nunca baja de la ley.
2. **Casilla general de toda terminación (11.1; reemplaza el texto de §26.7 nº 2 a, que era provisional mientras existía PL-EL).**
   - Texto: «Revisé que esta terminación no viola una protección contra el despido (embarazo, lactancia, afiliación o directiva sindical, o conflicto colectivo en trámite) o que, si la hay, la terminación es una renuncia o un acuerdo voluntario, o cuenta con la autorización escrita del juzgado de trabajo».
   - Se pide igual en todas las terminaciones y sale sin marcar.
   - La versión del texto aceptado se guarda en el detalle de la auditoría, sin columna nueva.
   - No es configurable.
3. **Renuncia y mutuo acuerdo (11.2).**
   - La casilla, en todas las renuncias y acuerdos, dice: «La renuncia (o el acuerdo) consta por escrito, firmada por la persona trabajadora, fue libre y voluntaria, y la empresa conserva el documento».
   - Toda renuncia y todo acuerdo llevan campos opcionales: «Ratificada ante la Inspección General de Trabajo», con fecha y número de acta. Las columnas las define `arquitecto-de-datos`.
   - Configuración nueva `planilla.terminacion.exigir_ratificacion_de_renuncia`:
     - predeterminado `false`;
     - niveles empresa e instalación, `auditada: true`;
     - se aplica a **todas** las renuncias y acuerdos, nunca persona por persona.
4. **Embarazo que termina sin parto (11.4).** Se cierra con `fecha_fin_de_proteccion`, sin causa ni dato médico. La ventana de cierre lleva el aviso fijo «No cierre la protección antes de que la persona haya regresado a sus labores». El cierre es auditado y no es configurable.
5. **Autorización judicial (11.5).**
   - El campo se llama «Fecha en que quedó firme la autorización».
   - Con autorización solo pasa `despido_justificado`. `despido_injustificado` y `otra` siguen la regla de la protección.
   - La fecha de fin no puede ser anterior a la autorización (error de dominio propio).
   - Un juicio en curso no deja terminar la relación: se confirma §34.12 punto 9.
6. **Fin de plazo.** Sigue el predeterminado `avisar` con aviso destacado. Hay contratos de temporada reales, como la cosecha de tabaco en la finca de referencia, y `rechazar` bloquearía terminaciones lícitas. La empresa sin temporadas puede poner `rechazar`. Ya es configurable (`planilla.terminacion.inamovilidad_fin_de_plazo`).
7. **La terminación no debe servir de oráculo (H3). Nada de esto es configurable.**
   1. La regla de la protección se aplica **al final**: después de la casilla, la causa, las novedades, la constancia o ratificación de renuncia y la validación de dominio y de condición vigente de **todas** las personas, justo antes del commit. Lo más simple es terminar a todas dentro de la transacción y decidir la protección al final. Vale para el lote y para la terminación individual (`terminar-relacion.ts`).
   2. Cada rechazo `terminacion_con_proteccion_registrada` deja una entrada en `core.auditoria`:
      - recurso `planilla.embarazo-y-lactancia`, acción `intento_de_terminar`;
      - `registroId` = id de la protección, con el usuario y la causa, y sin datos médicos;
      - va en una unidad de trabajo aparte de la misma empresa, abierta después del rollback.

      El recurso ya es sensible (existencia oculta) y permanente. Los intentos solo los ve quien tiene `planilla.embarazo-y-lactancia.ver`, sin excepción para el dueño de la cuenta. Si el dueño tiene acceso total, ya los ve (§34.12 punto 2).
   3. Límite de frecuencia: 10 solicitudes por minuto por usuario en `POST /planilla/trabajadores/terminar-en-lote` y en la terminación individual, igual que importar. Un lote de hasta 500 personas cuenta como una sola solicitud, así que cerrar una temporada no se frena.
   4. Pruebas de API:
      - un lote con una persona protegida más una contratada después de la `fechaDeFin` responde el error de dominio y no la lista de protegidas;
      - lo mismo en la terminación individual;
      - un rechazo con `rechazar` deja su entrada de auditoría aunque haya rollback.

**Por qué.**
- Es la recomendación argumentada de los especialistas.
- Se elige lo conservador donde se pierde dinero: un despido nulo obliga a reinstalar y a pagar los salarios caídos.
- La auditoría no debe contener afirmaciones que el propio sistema sabe falsas.
- Se mantiene §34.12 punto 9: nada delata el dato, la casilla es igual para todos y la respuesta es genérica.
- Lo que es ley va como parámetro con vigencia y lo que es práctica, como configuración con predeterminado.
- No cambia ninguna decisión del dueño (el 2026-12-15 pidió registrar el embarazo y la lactancia con el mínimo de datos) ni registros cerrados: PL-EL aún no tiene datos reales.

**Pendiente:**
- Soporte, con revisión del abogado, coteja en el DCA los arts. 151, 152 y 153 (`lactancia_meses` y `descanso_postnatal_dias`).
- `arquitecto-de-datos` define las columnas de la ratificación y la fuente de la suspensión por maternidad.

**Estado:** decidido; nada se escala. El dueño puede revisar en especial el predeterminado `avisar` del fin de plazo (punto 6), el `false` de la ratificación obligatoria (punto 3) y que solo quien tiene `.ver` vea los intentos rechazados (punto 7.2).

### 34.16 PL-EL: lo programado de §34.15 (2026-12-16)

- **Lactancia (punto 1).** Migración `0049` (clave `descanso_postnatal_dias` en el check de `parametros_legales`) y `0050` (siembra 54 días con su rastro en la bitácora de soporte). El fin se propone desde el parto real + 54 días + el mayor entre `lactancia_meses` y `meses_propuestos`; el dominio (`cotaLegalDeLactancia`) rechaza con `fin_de_lactancia_anterior_a_la_ley` un fin anterior a parto + 54 días + los meses de la ley. La sección de la ficha devuelve `lactancia` (`descansoPostnatalDias`, `mesesDeLaLey`, `mesesPropuestos`) en lugar de `mesesDeLactanciaPropuestos`. **Decisión simple:** hoy Planilla no registra la suspensión por maternidad (art. 67), así que el regreso a labores se calcula solo con el parto real y el descanso; cuando exista esa suspensión se toma la mayor de las dos fechas.
- **Casilla general (punto 2)** y **renuncia (punto 3).** Textos nuevos en el cliente (`edicion-de-terminacion.ts`); el servidor guarda en el detalle de la auditoría `cerrar` de la persona `versionDeLaCasillaDeInamovilidad` (`inamovilidad-2026-12-16`) y `versionDeLaCasillaDeRenuncia` (`renuncia-2026-12-16`): hay que subir la versión cuando el texto cambie. Columnas de la ratificación en `planilla.relaciones_laborales`: `renuncia_ratificada_en` (date) y `acta_de_ratificacion` (hasta 60 letras), las dos o ninguna y solo con renuncia o mutuo acuerdo (check `relaciones_laborales_ratificacion_valida`); no son datos sensibles. Configuración `planilla.terminacion.exigir_ratificacion_de_renuncia` (predeterminado `false`, pública para el cliente, auditada). **La terminación en lote no lleva ratificaciones:** si la empresa la exige, las renuncias y acuerdos se terminan una por una (`ratificacion_de_renuncia_requerida`).
- **Cierre (punto 4)** y **autorización (punto 5).** Aviso fijo en la ventana de cierre y etiqueta «Fecha en que quedó firme la autorización». Con autorización solo pasa `despido_justificado`; `personas_con_proteccion` devuelve además `autorizacion_posterior` y la terminación responde `fecha_de_fin_anterior_a_la_autorizacion`. La función también mira la relación que terminó ese mismo día, porque la protección se decide después de terminarla.
- **Sin oráculo (punto 7).** `TerminarRelacion` y `TerminarRelacionesEnLote` terminan a todas y deciden la protección al final (`InamovilidadDeLaTerminacion.revisarCasillas` y `.decidir`). Cada rechazo deja `intento_de_terminar` en `planilla.embarazo-y-lactancia` (acción nueva de `AccionAuditada`) en una unidad de trabajo aparte (`RastroDeIntentosDeTerminacion`). Límite de 10 por minuto por usuario, compartido entre la individual y el lote (`limitarTerminaciones`, 429 `demasiadas_terminaciones`).
- **Pendiente:** cotejar en el DCA los arts. 151 a 153; la fuente de la suspensión por maternidad cuando Planilla la registre; pantalla de terminación en lote en el cliente (con su casilla y sin ratificaciones); la revisión de `seguridad` del paso corregido y la prueba de punta a punta.

### 34.17 Respuesta del representante del usuario (2026-12-16) a los hallazgos de la segunda revisión de PL-EL

**Resumen del dictamen de `abogado-laboral-guatemala` (2026-12-16).** Se basa en el CT sin cotejar con el DCA, así que cada certeza baja un grado.
- **Reingreso.** La inamovilidad (CT art. 151 c; Constitución art. 102 k) protege a la trabajadora por su estado y no depende del contrato. Si la empresa ya lo tiene anotado, ya lo sabe desde el primer día de la relación nueva, y un despido sin autorización es nulo (reinstalación y salarios caídos). Volver a contratar cada temporada en una actividad permanente refuerza la tesis de una relación por tiempo indefinido (art. 26). La autorización judicial vale solo para la relación y la causa del juicio. No volver a contratar a alguien por estar embarazada es discriminación (art. 151 a).
- **Lo que pide:** la terminación busca por persona dentro de la empresa, y la autorización solo cuenta si es de la misma relación. Al registrar, una protección vigente por relación, y nunca obligar a cerrar el registro viejo, porque eso dejaría en la auditoría permanente una afirmación falsa. La propuesta de copiar aparece solo en la sección, para quien tenga `.editar`, sin copiar los datos del juicio. Nada pasa a otra empresa de la cuenta (otro patrono). Pide una prueba de API del reingreso con tres partes.
- **Carga de la sección:** la ley no impide que el patrono vea el dato. Pedirlo solo al abrir es buena práctica de mínimo acceso. Apoya la corrección.
- **Eliminar la ficha:** el oráculo expone al patrono a acusaciones de discriminación y a despidos nulos. Conservar la ficha es correcto (arts. 260 y 264). Pide como **obligatorio** un código único para toda causa de conservación, auditar cada rechazo y el límite por usuario. Como opción, permitir eliminar solo para corregir errores de captura.
- **Veredicto:** correcto con ajustes. Nada es configurable.

**Resumen del dictamen de `seguridad` (2026-12-16).**
- **Hallazgo 1:** baja para seguridad. Las reglas de registrar y de terminar no deben contar distinto sin razón. Al reingresar prefiere un registro nuevo, explícito y auditado por quien tenga `.editar`, y no heredar el dato en silencio. El viejo se conserva sin cambios.
- **Hallazgo 2:** media (CWE-359). La sección va plegada y se pide solo al desplegarla. El encabezado no debe delatar nada. Pide una prueba de cliente. No es configurable.
- **Hallazgo 3:** media, alta para la privacidad (CWE-203, CWE-204 y CWE-799). Pide:
  - una acción propia `intento_de_eliminar`, con `registroId` igual al de la protección, en una unidad de trabajo aparte;
  - la función devuelve ids y no fechas;
  - el límite compartido con `limitarTerminaciones`;
  - la protección al final de las reglas;
  - un código neutro (reduce el oráculo pero no lo reemplaza);
  - seguir bloqueando también con registros anulados o vencidos;
  - pruebas de API y revisar otras rutas con la misma forma.

**Decisión: se aprueban los dos dictámenes. No se escala.** Las recomendaciones no se contradicen: seguridad deja al abogado decidir si el registro pasa a la relación nueva, y su «registro nuevo, explícito y auditado» es la misma propuesta de copiar que pide el abogado.

1. **Reingreso (hallazgo 1 y pregunta 10 de §34.10; corrige §34.13 «una persona, una relación vigente, una protección vigente» y la función `personas_con_proteccion`).**
   1. **Registrar.** Hay una sola protección vigente **por relación**, como dice §34.12 nº 7. Un registro de una relación terminada no bloquea el registro nuevo. Nunca se pide cerrar ni anular el registro viejo para poder registrar. El mensaje de `proteccion_vigente_ya_registrada` pasa a ser cierto, porque solo mira la relación.
   2. **Terminar.** La protección se busca **por persona dentro de la empresa**: cuenta cualquier registro no anulado que proteja en la fecha de fin, sea de la relación vigente, de la que termina ese día o de una anterior. Para `despido_justificado`, la autorización judicial solo cuenta si es de un registro **de la misma relación que se termina**, con fecha firme no posterior a la de fin. Un registro de otra relación que todavía protege bloquea el despido, salvo que la relación que se termina tenga su propio registro con autorización. La regla sigue siendo genérica, se decide al final y deja su rastro, como en §34.15 nº 7.
   3. **La protección sigue a la persona sola** gracias a la regla anterior. La pantalla de reingreso no propone nada ni muestra nada, porque quien reingresa puede no tener `.ver` (§34.12 nº 9). Entre el reingreso y la copia no queda ningún hueco sin protección.
   4. **Propuesta de copiar.** Solo en la sección «Embarazo y lactancia», para quien tenga `.editar`, cuando la relación vigente no tiene registro y uno de una relación anterior sigue protegiendo. Al confirmarla se crea un registro nuevo en la relación vigente, con su auditoría `crear`. Se copian las fechas y se conserva la fecha de aviso original. Si algún check lo impide, `arquitecto-de-datos` lo ajusta. **Nunca se copian juzgado, expediente ni fecha de autorización.** Copiar es orden de los datos, no una condición de la protección.
   5. **El registro viejo queda como está**, como historia y prueba. No se cierra ni se anula.
   6. **Otra empresa de la misma cuenta: no pasa nada.** Es otro patrono, con otro NIT. Si alguien alega sustitución patronal o grupo económico (art. 23), lo decide el juez.
   7. **Prueba de API del reingreso:** (a) registrar en la relación nueva no se rechaza; (b) un despido sin autorización en la relación nueva se rechaza por el registro viejo y deja `intento_de_terminar`; (c) la autorización de la relación vieja no deja pasar el despido en la nueva.
   8. La segunda parte de la pregunta 10 (proponer `es_madre` al registrar el parto real) no es materia laboral. Queda como comodidad para un paso posterior y no frena PL-EL.
   9. **No es configurable** (art. 151, controles fijos de §34.12 nº 10). `inamovilidad_sin_autorizacion` e `inamovilidad_fin_de_plazo` se aplican igual a la relación nueva.
2. **La sección se pide solo al abrirla (hallazgo 2; cumple §34.12 nº 8 y corrige §34.14, que la llama «pestaña»).**
   - La sección «Embarazo y lactancia» de la ficha va **plegada siempre**. La API se llama solo cuando la persona la despliega a propósito.
   - No se pide en `onMounted`, no se precarga y no se recuerda que estaba abierta, ni en memoria entre fichas ni en almacenamiento. Al volver a la ficha no se abre sola.
   - El encabezado plegado es igual para todas las personas: sin contador, sin distintivo y sin texto del tipo «tiene registro». El botón para desplegarla solo se ve con `.ver`, y el servidor sigue siendo la única barrera.
   - Prueba de cliente: al montar la ficha no se llama la API de protección, y sí se llama al desplegar la sección.
   - No es configurable.
3. **Eliminar la ficha no debe servir de oráculo (hallazgo 3; extiende §34.15 nº 7 a `EliminarTrabajador`). Nada de esto es configurable por empresa.**
   1. **Código y mensaje únicos** para toda causa que obliga a conservar la ficha (recibos, saldo inicial, terminación, constancia, protección, y cualquier otra que exista): `trabajador_con_registros_que_conservar`, con el mensaje «La ficha tiene registros que se deben conservar. Termine o inactive la relación en lugar de eliminarla». No menciona embarazo ni lactancia. Reemplaza a `trabajador_con_registro_protegido`. Se acepta que el mensaje sea menos específico.
   2. **Orden:** la protección se revisa al final, después de todas las demás causas y de toda validación. Se sigue bloqueando también con un registro anulado o vencido, porque se conserva para siempre (§34.12 nº 4).
   3. **Rastro:** cada rechazo por protección deja una entrada con la acción propia **`intento_de_eliminar`** (nueva en `AccionAuditada`; no se reutiliza `intento_de_terminar`, para que quien revisa distinga el intento de borrar la ficha) en `planilla.embarazo-y-lactancia`.
      - La entrada lleva el usuario y no lleva datos médicos.
      - `registroId` es el id de la protección, **una entrada por cada protección** (son pocas por persona).
      - Se escribe en una unidad de trabajo aparte de la misma empresa, abierta después del rollback, con el patrón de `RastroDeIntentosDeTerminacion`.
      - Para eso `personas_con_registro_de_maternidad` devuelve los ids de las protecciones, nunca las fechas.
      - La entrada usa `ocultarExistencia`, así que solo la ve quien tiene `.ver`.
   4. **Límite de frecuencia:** `DELETE /planilla/trabajadores/:id` comparte el contador de `limitarTerminaciones` (10 por minuto por usuario, 429). Así no se pueden alternar las rutas. La cifra puede ser de instalación, nunca de empresa.
   5. **Otras rutas:** `programador-backend` revisa si otra ruta tiene la misma forma (inactivar, reactivar, fusionar, eliminar en lote). Si existe, lleva el mismo tratamiento.
   6. **Pruebas de API:** el rechazo deja `intento_de_eliminar`, y la entrada sobrevive al rollback; quien no tiene `.ver` no la ve; la undécima solicitud en un minuto, sumando las de terminar y eliminar, recibe 429; el código es el mismo que con otra causa de conservación.
   7. **No se agrega ahora una ventana de días para eliminar solo errores de captura.** El sondeo se hace precisamente sobre recién contratados, que caerían dentro de cualquier ventana, y recortar las correcciones del día a día no compensa. El control real es el rastro con el límite. Si más adelante se quiere, se agrega como configuración de empresa (por ejemplo `planilla.trabajadores.dias_para_eliminar`, auditada).

**Por qué.**
- Es la recomendación argumentada de los especialistas.
- Donde se pierde dinero se elige lo conservador: un despido nulo obliga a reinstalar y a pagar los salarios caídos. En la finca de referencia, la jornalera de temporada vuelve a entrar cada año.
- La auditoría no debe obligar a afirmar algo falso.
- Se mantienen §34.12 nº 7, 8 y 9 y §34.15 nº 7: nada delata el dato y cada rechazo deja su rastro.
- No cambia ninguna decisión del dueño, y PL-EL aún no tiene datos reales.

**Pendiente:**
- `arquitecto-de-datos`: la forma de la búsqueda por persona en `personas_con_proteccion` (con la autorización por relación) y si un check impide copiar la fecha de aviso original.
- Soporte, con el abogado: cotejar en el DCA los arts. 26, 151 a 153, 260 y 264.

**Estado:** decidido; nada se escala. El dueño puede revisar en especial: que la protección siga a la persona entre relaciones de la misma empresa pero no entre empresas de la cuenta (punto 1.2 y 1.6), el código genérico al eliminar (punto 3.1) y que no se limite eliminar a los primeros días (punto 3.7).

#### 34.17.1 Lo programado de §34.17 (2026-12-16)

- **Registrar (1.1).** `RegistrarProteccion` solo mira las protecciones de la relación vigente (`ProteccionDeMaternidad.esDeLaRelacion`); un registro de otra relación no bloquea ni se cierra.
- **Terminar (1.2).** Migración `0051` (personalizada): `planilla.personas_con_proteccion` busca por persona dentro de la empresa y marca `autorizada` y `autorizacion_posterior` solo si el registro es de la relación que se termina (vigente o terminada ese día). Prueba de API del reingreso (`planilla-proteccion-reingreso-y-eliminacion.api.prueba.ts`) con las partes (a), (b) y (c).
- **Sección plegada (2).** `usarProteccionDeMaternidad` no pide nada al montar: `alternar()` despliega y pide, y al plegar descarta. Encabezado igual para todos, con un botón Mostrar u Ocultar. Prueba `usar-proteccion-de-maternidad.prueba.ts`.
- **Eliminar (3).** Error único `TrabajadorConRegistrosQueConservar` (`trabajador_con_registros_que_conservar`) para recibos, saldo inicial y protección; la protección se revisa al final; `RastroDeIntentosDeEliminacion` deja `intento_de_eliminar` (acción nueva de `AccionAuditada`) por protección en una unidad aparte; `personas_con_registro_de_maternidad` devuelve ids de protecciones; `limitarTerminaciones` es una sola guardia por aplicación, así que `DELETE /planilla/trabajadores/:id` comparte el contador con terminar y el lote. Revisión de otras rutas (3.5): ninguna otra ruta de Planilla consulta la protección ni lanza un error propio de ella (inactivar y reactivar no la tocan; no hay fusionar ni eliminar en lote de fichas).
- **Pendiente:** la propuesta de copiar el registro a la relación nueva (1.4: endpoint, sección y su prueba, y el check de la fecha de aviso original por `arquitecto-de-datos`); la comodidad de `es_madre` (1.8); el cotejo con el DCA.

### 34.18 Respuesta del representante del usuario (2026-12-21) a los hallazgos de la tercera revisión de PL-EL

**Resumen del dictamen de `seguridad` (2026-12-21).**
- **Medio (CWE-203, 204 y 359).** Al eliminar la ficha todavía se delata la protección. Hoy solo se revisan los recibos, el saldo inicial y la protección. Las novedades, los descuentos programados y lo que apunte a la relación salen como un 23503 y se traducen a `recurso_en_uso` con un mensaje propio. La lista de causas no debe ser cerrada. Propone hacer el borrado dentro de un savepoint, convertir cualquier 23503 al código único y revisar la protección al final, con la respuesta idéntica byte a byte. Además, un 23503 puede delatar filas que la seguridad por filas oculta.
- **Bajo.** `fecha_de_fin_anterior_a_la_autorizacion` delata que hay un juicio con autorización y deja acotar su fecha. Prefiere que el código dependa del permiso de ver. Su segunda opción es el genérico para todos.
- **Baja-media.** §34.13 dejó caer `proteccion_usada_en_una_terminacion` (§34.3). Pide restituirlo.
- **Bajo.** `try/finally` en `conDatosSensibles`, más urgente si se usa el savepoint.
- **Informativo (CWE-799).** El contador del límite vive en la memoria del proceso. Pide anotarlo como condición para escalar a más réplicas.
- **Fuera de su materia:** el `replace` sin `g` de `registro-seguro.ts` es un error de código.

**Resumen del dictamen de `abogado-laboral-guatemala` (2026-12-21).** Se basa en el CT según la USAC y SEGIB, sin cotejar con el DCA.
- El punto 11 de §34.12 ya está respondido (§34.15 y §34.16).
- **A, obligatorio.** Las novedades y los descuentos (que pueden ser un embargo, CT 97) son causas legítimas para conservar la ficha. Cualquier 23503 debe dar el código único.
- **B.** Se repone `proteccion_usada_en_una_terminacion`. Acortar o anular la protección después del despido se leería en juicio como fabricación de prueba. Es un control legal y no es configurable.
- **C.** Al copiar el registro al reingreso, la fecha de aviso original puede ser anterior a la relación nueva. Solo en la copia, y marcada.
- **D.** Para la lactancia vale la mayor entre la cifra vigente al parto y la vigente hoy (CT 14 y 17; Const. 106).
- **E.** La ratificación puede ser anterior o posterior a la fecha de fin por el preaviso (CT 83). Bloquear solo una fecha futura y avisar si se aleja más de 31 días antes o 30 días después.
- **F.** La autorización se evalúa registro por registro de la misma relación.
- **Pregunta de seguridad:** recomienda el código genérico para todos (opción a).
- **Veredicto:** correcto con ajustes. A es obligatorio, B se recomienda en este paso y C a F pueden ir después.

**Decisión: se aprueban los dos dictámenes. Donde difieren, gana el código genérico para todos. No se escala.**

1. **Eliminar la ficha no delata nada (corrige §34.17.1 «Eliminar»). Antes de unir.**
   - Toda causa de conservación responde `trabajador_con_registros_que_conservar`, con el mismo estado y el mismo cuerpo. Eso incluye recibos, saldo inicial, novedades, descuentos programados, lo que cuelgue de la relación o de la ficha desde cualquier módulo, y la protección.
   - Orden:
     1. recibos y saldo, como hoy;
     2. el borrado (condiciones, relaciones y ficha) dentro de un savepoint;
     3. cualquier 23503 deshace el savepoint y queda como causa, sin pasar por `errores-de-protecciones.ts`;
     4. la protección se revisa al final de todo. Si la hay, se deshace el borrado aunque haya salido bien, se escribe `intento_de_eliminar` (en una unidad de trabajo aparte) y se lanza el código único. Si no la hay pero hubo otra causa, se lanza el mismo error sin rastro.
   - **Pruebas de API**, en los archivos de PL-EL que ya existen (sin archivos ni bases nuevas):
     - ficha con una novedad sin protección y con protección;
     - ficha con un descuento programado.
     - Las respuestas deben ser iguales y solo la ficha con protección deja `intento_de_eliminar`.
   - La diferencia de tiempo que queda se acepta, porque el límite es de 10 por minuto.
   - No es configurable.
2. **`fecha_de_fin_anterior_a_la_autorizacion` desaparece de la respuesta (corrige §34.15 nº 5 y §34.16).**
   - La regla sigue (con autorización, la fecha de fin no puede ser anterior a la fecha firme), pero responde `terminacion_con_proteccion_registrada` a todos y deja `intento_de_terminar`.
   - No varía según el permiso, como ya resolvió §34.13: quien tiene `.ver` consulta la fecha en la sección.
   - No es configurable.
3. **Vuelve `proteccion_usada_en_una_terminacion` (restituye §34.3 y corrige §34.13).**
   - El registro «fue usado» si la persona tiene una relación terminada, sin anular, cuya fecha de fin caía dentro de lo que el registro protegía.
   - En ese caso se rechaza:
     - (a) cualquier cambio del cierre, del fin de la lactancia o del parto real que haga que el registro deje de proteger esa fecha;
     - (b) anular el registro;
     - (c) cambiar juzgado, expediente o fecha de autorización;
     - (d) cambiar la relación.
   - Alargar sí se permite. Para corregir un error de captura, primero se anula la terminación (`AnularTerminacion`).
   - Solo lo recibe quien ya tiene `.editar` (y `.ver`), así que no es un oráculo.
   - No es configurable, porque es un control legal.
4. **`conDatosSensibles` con `try/finally`**, que cierra `app.datos_sensibles` cuando la transacción no está abortada. Va en este paso.
5. **Límite de frecuencia.** Queda en la memoria del proceso. Se anota en `docs/ARQUITECTURA.md` y en la infraestructura de producción que, con más de una réplica, el contador pasa a un almacén compartido (opción `redis` de `@fastify/rate-limit`). La cifra sigue siendo de instalación.
6. **`registro-seguro.ts` (CWE-532).**
   - El `message` se arma con `error.query` (solo con los marcadores), en lugar de limpiar el texto.
   - Prueba con un parámetro que contenga un salto de línea y «   at ».
   - Va en este paso.
7. **Copia al reingreso (§34.17 nº 1.4).**
   - Solo la copia admite una fecha de aviso anterior al inicio de la relación nueva.
   - El registro queda marcado como copia, con el id del origen. La forma la decide `arquitecto-de-datos`.
   - Sigue pendiente y no bloquea, porque la búsqueda por persona cubre el hueco.
8. **Lactancia según la vigencia.** La cota legal y la propuesta usan la mayor de dos cifras, la de `lactancia_meses` (y `descanso_postnatal_dias`) vigente a la fecha del parto real y la vigente hoy. Es ley, no configuración. Hoy no cambia nada, porque solo existe la versión 1; puede ir después.
9. **Fecha de ratificación de la renuncia.**
   - Se rechaza una fecha posterior a hoy.
   - Se avisa, sin bloquear, si cae más de `planilla.terminacion.dias_de_ratificacion_antes_del_fin` días antes de la fecha de fin (predeterminado 31, por el preaviso del CT 83) o más de `planilla.terminacion.dias_de_ratificacion_despues_del_fin` días después (predeterminado 30).
   - Las dos cifras se configuran a nivel empresa e instalación. Son avisos, así que no se auditan.
10. **`decidirPersona` y `personas_con_proteccion`.**
    - La función recibe el `relacion_id` que se termina.
    - La autorización se evalúa registro por registro de esa relación: basta con que uno tenga autorización con fecha firme no posterior a la fecha de fin.
    - Sin `some()` que mezcle registros.
11. **Niveles de configuración** empresa e instalación, sin cuenta: se acepta lo justificado en §34.13. Cada empresa es un patrono distinto.
12. **Fila PL-EL.**
    - Se quita el pendiente «Abogado laboral (punto 11 de §34.12)». Solo queda que Soporte, con el abogado, coteje en el DCA los arts. 26, 83, 151 a 153, 260 y 264, incluido el plazo de la certificación del 151 c.
    - Siguen pendientes, sin bloquear:
      - la pantalla de terminación en lote;
      - la prueba de punta a punta de `pruebas-qa`;
      - los avisos de §34.6;
      - la fuente de la suspensión por maternidad (art. 67).

**Antes de unir:** los puntos 1, 2, 3, 4, 6 y 10. Los puntos 5, 7, 8 y 9 pueden ir después.

**Por qué.**
- Es la recomendación argumentada de los especialistas. En el código del punto 2 se toma la opción en la que coinciden los dos.
- El punto 1 ya estaba decidido en §34.17 nº 3.1.
- El punto 2 mantiene §34.12 nº 9 y §34.13: nada delata el dato y la respuesta no cambia según el permiso.
- El punto 3 es lo conservador donde se pierde dinero: un despido nulo obliga a reinstalar y a pagar los salarios caídos. Además, la prueba del patrono no se debe poder «limpiar» después.
- Lo que es ley va fijo o como parámetro con vigencia; lo que es práctica (los avisos de la ratificación) va como configuración con predeterminado.
- No cambia ninguna decisión del dueño ni registros cerrados: PL-EL todavía no tiene datos reales.

**Estado:** decidido; nada se escala. El dueño puede revisar en especial:
- que la respuesta de la terminación sea genérica también para quien tiene `.ver` (punto 2);
- que no se pueda acortar ni anular una protección usada en una terminación sin anular antes la terminación (punto 3);
- las cifras de aviso de la ratificación, 31 y 30 días (punto 9).

### 34.19 PL-EL: lo programado de §34.18 (2026-12-21)

- **Hecho (antes de unir):** nº 1 (`EliminarTrabajador` intenta el borrado en un punto de guardado, los repositorios convierten cualquier 23503 en `BorradoImpedidoPorReferencias` y el caso de uso lo vuelve `trabajador_con_registros_que_conservar`; la protección se decide al final), nº 2 (el código `fecha_de_fin_anterior_a_la_autorizacion` ya no existe; el veredicto `anterior_a_la_autorizacion` rechaza con el error genérico y deja `intento_de_terminar`), nº 3 (`ProteccionUsadaEnUnaTerminacion` en cerrar, corregir, anular y autorizar; **(d) cambiar la relación** no existe como operación, así que no hay nada que rechazar; anotar la autorización por primera vez sí se permite), nº 4, nº 5 (nota en `docs/ARQUITECTURA.md` §4.7.1 y en `infra/docker-compose.yml`), nº 6 (el mensaje y la pila de `DrizzleQueryError` se arman con `query`) y nº 10 (migración `0055`: `personas_con_proteccion(trabajadores, fecha, relaciones)` y `veredictoDeLaPersona`, que evalúa cada registro con su autorización y deja pasar si uno vale).
- **Pendiente, sin bloquear:** nº 7 (copia al reingreso), nº 8 (lactancia con la mayor de dos vigencias) y nº 9 (fecha de ratificación: rechazar una futura y las dos cifras de aviso). Hoy la ratificación solo exige que la fecha exista.
- **Unión con la base `241c4370` (2026-12-21).** Las migraciones de PL-EL se renumeraron de `0047`-`0051` a `0050`-`0054`, y la `0055` es la de este punto. PL-FTa (`constaPorEscrito`, `constanciasPorEscrito`) y PL-EL (`confirmoRenunciaEscritaYVoluntaria`) pedían lo mismo: queda **una sola confirmación**, la de PL-EL (configurable con `planilla.terminacion.exigir_constancia_de_renuncia`, código `constancia_de_renuncia_requerida`); `constaPorEscrito` y la lista `constanciasPorEscrito` del lote valen como alias de ella. La clase `ConstanciaEscritaRequerida` se borró.

## 34. PL-CT programado (servidor, 2026-12-15)

**Respuesta del representante del usuario (2026-12-15) — PL-CT: validación de las reglas de §9.2, §9.3 y de la fila PL-CT antes de programar**

*Resumen del dictamen de `contador-guatemala` (2026-12-15):* el esquema es **correcto con ajustes**. Está bien el devengo contra pasivos (NIIF para las PYMES 28.3 y 28.4). También están bien C2 (lo pagado por aguinaldo, Bono 14, vacaciones o indemnización carga primero la provisión), la liberación por P-33 (sección 10), la apertura desde los auxiliares (§29), las anulaciones como partida contraria, el faltante del retiro y la declaración pagada. Pero los eventos de PL-6, PL-9, PL-10 y PL-FT no traen datos que las reglas necesitan, y estos son los faltantes:
- **A1 y A2:** la `cuentaBancariaId` de los pagos, retiros, declaraciones e ISR, y el movimiento y la cuenta del depósito de la devolución del retiro.
- **A3:** el tercero del custodio cuando hay faltante.
- **A4:** el beneficiario de las retenciones, y el trabajador en los anticipos.
- **A5:** las reglas de `isr_retenido_pagado` y `pago_de_isr_anulado`.
- **A6:** la llave por relación, no por trabajador, para no mezclar al temporero recontratado.
- **A7:** quién calcula el cargo a la provisión.
- **A8:** que el saldo para C2 no incluya la provisión de la misma planilla.
- **A9:** a qué cuenta va la producción sin módulo de rubro.
- **A10:** la marca `cotizaIgss`, porque los sueldos sin planilla del IGSS no se deducen (LAT art. 23 f).
- **A11:** el choque entre P-11 y el evento agregado.

Además encontró errores del motor que hay que corregir antes:
- **B1:** la especie entra al neto, y eso es un pago doble.
- **B2:** el IVA de la especie (Ley del IVA art. 3 num. 6), que no se tiene en cuenta.
- **B3:** no existe la novedad de goce de vacaciones.
- **B4:** se provisiona indemnización a los contratos a plazo, aunque P-33 c decía que no.
- **B5:** el reparto a Cultivos incluye lo pagado contra la provisión.

Por último, precisó las reglas C1 a C9: ajuste del neto, cuotas omitidas, liberación en producción, cuotas con llave por tipo, recargos del IGSS, anulación posterior, sobrante de la provisión y roles que faltan. El numeral del art. 21 del Decreto 10-2012 (reserva del 8.33 %) sigue sin verificarse en el texto oficial. No bloquea, porque la cifra ya es un parámetro.

*Decisión (son los valores predeterminados; todo es configurable):*

1. **Auxiliar por persona (A11).** Se mantiene **P-11 a, que es decisión del dueño**: el contador ve en Contabilidad el auxiliar por trabajador de sueldos por pagar y de provisiones (`lineas_de_partida.tercero_id`). El **control y el cálculo** por relación viven en Planilla (punto 2). Planilla manda el `terceroId` en el neto y en las líneas de provisión, de cargo y de liberación **solo si** la configuración lo pide. Con `por_rol` no lo manda, y así se expone menos (S7 y S13).
   - `planilla.contabilidad.detalle_de_provisiones` (ya existe): `por_trabajador` por omisión.
   - Nueva `planilla.contabilidad.detalle_de_sueldos_por_pagar` (empresa, auditada): `por_trabajador` por omisión, `agregado` como opción.
   - La recomendación del contador de usar `por_rol` por omisión queda anotada otra vez para que el dueño la revise.
2. **Quién calcula el cargo a la provisión (A6, A7 y A8).** Lo calcula **Planilla, al aprobar y en la misma transacción**. Usa la función única (b) con un bloqueo por relación y guarda un registro de movimientos de provisión: devengo, cargo y liberación, por relación y tipo. El diseño de la tabla, su RLS y sus llaves compuestas los hace `arquitecto-de-datos`.
   - Cada línea con `cancela_provision` manda `contraProvisionCentavos` y `excesoCentavos`, y el finiquito manda `liberacionCentavos` por tipo. Contabilidad solo traduce a cuentas.
   - La anulación invierte lo guardado sin recalcular.
   - La llave de agregación es `relacionId`.
   - El saldo que usa C2 es el de **antes** de la planilla, sin sus propias líneas de provisión.
   - No se configura, porque es la definición contable.
3. **Datos de los eventos (A1 a A5, A9 y A10): se aceptan todos.**
   - Los cinco tipos de evento de dinero llevan `cuentaBancariaId`, o `null` en efectivo y sin banco.
   - El retiro liquidado lleva `movimientoDeDepositoId` y su cuenta.
   - El faltante cargado al custodio exige un tercero (`custodioTerceroId`). Si no lo hay, ese destino se rechaza con un mensaje que pide darlo de alta.
   - Las líneas de embargo, préstamo y sindicato llevan `beneficiarioTerceroId`, y la de anticipo lleva el trabajador.
   - §9.3 suma «ISR pagado: Debe `isr_de_asalariados_por_pagar` / Haber `cuenta_bancaria`» y su reversa. Ese rol es aparte de `isr_por_pagar`.
   - La producción va a `mano_de_obra_por_asignar` solo si `moduloDeRubro` viene lleno (hay un módulo que la asigna). Si no, va a `mano_de_obra_de_produccion`.
   - La llave de agregación lleva `cotizaIgss`.
   - Estos cambios al contrato se hacen en el mismo paso.
4. **Errores del motor (B1, B3, B4 y B5): van en PL-5b, antes de PL-CT.**
   - B1: la especie y la ventaja económica cuentan en las bases y en el mínimo, pero **no en el neto que se paga**. Es un pago doble al trabajador, y eso es perder dinero.
   - B3: la novedad de goce de vacaciones y la división del sueldo entre `salario_ordinario` y `vacaciones_gozadas`. Ya estaban acordadas en §9.3 (2). Si no alcanza a entrar, PL-CT avisa en la cuadratura «provisión de vacaciones sin cargos».
   - B4: programar `planilla.provisiones.indemnizacion_en_contratos_a_plazo` (empresa, auditada, `false` por omisión), como ya decía P-33 c, con la prueba del caso 1 de §23.4.8.
   - B5: el reparto a Cultivos toma solo el `excesoCentavos` de las líneas que cancelan una provisión.
5. **Especie e IVA (B1 y B2).**
   - La especie de alimentos va contra el rol nuevo `especie_entregada_al_personal`.
   - `planilla.contabilidad.ventaja_economica` (empresa): `no_asentar` por omisión, `asentar_contra_rol` como opción.
   - **Planilla no calcula IVA.** `planilla.contabilidad.especie_con_iva` (empresa): por omisión sigue el régimen de IVA de la empresa. Si está activa, agrega un aviso en `pendientes` y el reporte «Especie entregada en el mes» para que el contador emita la factura o la autofactura.
   - La base imponible se coteja con el texto oficial antes de escribir la ayuda.
6. **Reglas que se precisan (C1 a C8), con estas decisiones:**
   - **C1, `ajuste_de_neto`:** es una corrección manual del neto, como el redondeo del efectivo o la recuperación de un pago de más de otro período. Va al rol `ajustes_de_neto_de_planilla` con llave de concepto, que el contador enlaza. La línea exige motivo.
   - **C2:** las cuotas omitidas van contra el rol de pasivo `provision_cuotas_omitidas`, con el gasto en `gasto_no_deducible_de_planilla`.
   - **C3:** la liberación del destino producción va a `recuperacion_de_provisiones_laborales` por omisión (`planilla.contabilidad.liberacion_en_produccion`). La transitoria `mano_de_obra_por_asignar` es opción solo si Cultivos la absorbe.
   - **C4:** las cuotas por pagar van con la llave `laboral`, `patronal`, `irtra` o `intecap`.
   - **C5:** en la fase 1, si lo pagado difiere de las cuotas, la diferencia viaja como `recargosCentavos` y va a `perdidas_no_deducibles` por omisión. Es configurable por enlace.
   - **C6:** la anulación posterior invierte solo su partida, no se bloquea, y la provisión deudora aparece en la cuadratura.
   - **C7:** `planilla.contabilidad.sobrante_de_provision`: `ajuste_del_cierre` por omisión, `liberar_al_pagar` como opción.
   - **C8:** se agregan a `ROLES_DE_CUENTA` todos los roles que lista el contador.
   - El faltante del retiro que no se cobra va a `perdidas_no_deducibles` por omisión, por ser lo conservador.
7. **Sin provisiones contables (pregunta 3).** Se ofrece `planilla.contabilidad.registrar_provisiones` (empresa, auditada): `true` por omisión.
   - Con `false`, lo pagado va directo al gasto, con un aviso obligatorio de que se aparta de la NIIF para las PYMES 28. Sirve a la empresa sin contabilidad completa o que tributa sobre ingresos.
   - El cambio rige desde el mes siguiente. Si quedan saldos de provisión, se avisa que el contador debe revertirlos.
   - Planilla sigue calculando las provisiones para el finiquito.
8. **Deducibilidad.** `planilla.contabilidad.separar_no_deducibles` (empresa): `false` por omisión, y la conciliación se hace con el reporte de PL-12. `true` agrega la llave `no_deducible` al gasto.
9. **Pruebas obligatorias de PL-CT:** las 8 del dictamen, más la (c) de la fila:
   - el aguinaldo de diciembre junto con su provisión;
   - la provisión parcial con producción;
   - el temporero recontratado;
   - el contrato a plazo sin indemnización;
   - la anulación de noviembre después del aguinaldo;
   - la especie fuera del neto;
   - la empresa sin módulo de rubro;
   - el retiro con devolución a otra cuenta y el faltante con tercero.
10. **Orden de los pasos:**
    1. Unir PL-FT con sus correcciones, incluido el saldo inicial en `provisionado`.
    2. PL-5b con B1, B3, B4 y B5.
    3. El contrato de eventos y el registro de movimientos de provisión (`arquitecto-de-datos`).
    4. PL-CT.
    - Mientras PL-FT no esté unido, PL-CT sigue bloqueado. PL-CT tiene que estar en `main` antes del primer diciembre con Planilla en uso.

*Por qué:* se aceptó la recomendación del especialista en lo contable, porque es lo correcto y lo conservador con los impuestos: evita la doble deducción y el pago doble. Se respeta la decisión anterior del dueño (P-11) sobre el auxiliar por trabajador. Cuando la empresa tiene dos prácticas válidas, queda una opción por empresa. Que Planilla guarde lo cargado y lo liberado hace que una anulación o un reporte ya cerrado no cambien al recalcular. Lo general no supone un rubro (A9) ni un régimen de IVA (B2).

*Pendiente:*
- Verificar el numeral del art. 21 del Decreto 10-2012 y la base imponible del IVA de la especie en el texto oficial antes de escribir la ayuda.
- Que el dueño revise, si quiere, `por_rol` como predeterminado (recomendación del contador).

### Lo que se programó

- **Orden:** se unieron PL-FT y la base; luego B1 y B4 de PL-5b, el contrato de eventos con el registro de movimientos de provisión y, al final, las reglas de Contabilidad.
- **B1 (la especie no entra al neto).** `naturalezas.ts` marca `especie_alimentos_campo` y `ventaja_economica` con `enEspecie`. El recibo guarda `especie` y su restricción es `neto = devengado − especie − descuentos`. Cuenta en las bases y en el mínimo, no en el neto que se paga (migración Planilla `0043`).
- **B4.** `planilla.provisiones.indemnizacion_en_contratos_a_plazo` (empresa, auditada, `false`): el plazo fijo y la obra determinada no provisionan indemnización salvo que la empresa lo pida.
- **Registro de movimientos de provisión** (`planilla.movimientos_de_provision`, solo se agrega, RLS por empresa; migración `0056_provisiones_y_variable_de_vigencias`, antes `0044` y luego `0047`) y la función única `planilla.saldos_de_provision` (`security definer`; `0051`, reescrita en `0052`, `0053` y `0054`) = saldo inicial + devengo − cargo − liberación. La usan el cargo C2, la apertura/cuadratura de Contabilidad y `computos_de_finiquito.provisionado`. El bloqueo por relación es un `pg_advisory_xact_lock`.
- **Quién calcula el cargo:** `ProvisionadorDeLaPlanilla` (al aprobar, en la misma transacción) toma el saldo de **antes** de la planilla, reparte lo pagado entre `contraProvisionCentavos` y `excesoCentavos` (`repartirCargos`), libera lo que sobra (`liberarAlTerminar`, P-33, y `sobranteDeAnuales` con `liberar_al_pagar`) y guarda los movimientos. Anular invierte lo guardado, sin recalcular.
- **Contrato de eventos** (`core/contratos/planilla.contratos.ts`): `cuentaBancariaId` en pagos, retiros, declaraciones e ISR; el retiro lleva `movimientoDeDepositoId`, `cuentaDeDepositoId` y `custodioTerceroId`; las líneas llevan `relacionId`, `terceroId`, `cotizaIgss`, `contraProvisionCentavos`, `excesoCentavos` y `beneficiarioTerceroId`; la aprobación lleva `netos`, `liberaciones` y `politicas`.
- **Contabilidad:** 19 roles nuevos (migración Contabilidad `0015`) y 11 reglas en `dominio/hechos/reglas/planilla-*.ts`. Con `separar_no_deducibles` el gasto de quien no cotiza lleva la llave `no_deducible`.
- **Respuestas a Contabilidad** (`planilla/composicion/contabilidad.ts`): `contabilidad.saldos_de_auxiliares` (ver «Lo corregido») y `contabilidad.llaves_de_enlace` (conceptos, cuotas, localidades y `no_deducible`).

### Lo corregido tras la revisión de Opus (2026-12-16)

Migraciones (renumeradas al unir con PL-FT y PL-8, 2026-12-16: la `0047_provisiones_y_especie_fuera_del_neto` reúne lo que eran `0043`, `0044` y `0046`): `0047` (tabla `vigencias_de_provisiones`; `movimientos_de_provision.contable`; `retiros_de_efectivo.custodio_tercero_id` con llave a `terceros.terceros` y check) y `0058_funcion_de_saldos_de_provision_por_cadena_y_periodo` (antes `0047`; la función nueva, con cadena, cortes y solo contables).

1. **Montos reservados (obs. 1).** La etiqueta de cada línea ya no lleva el monto. La respuesta trae `montosReservados: true` (contrato `SaldosDeAuxiliares`); la revisión de la carga no da la cifra `saldo_de_planilla` ni la parte de Planilla en el mensaje `puente_de_apertura_no_cuadra` (dice «Planilla (monto reservado)»); el total contable se conserva.
2. **Período cerrado y pago completo (obs. 3 y 11).** `periodos-de-prestacion.ts`: el aguinaldo cierra el 30-11 y el Bono 14 el 30-6. El cargo usa el saldo del período cerrado; con `liberar_al_pagar` solo se libera si el pago de ese período está completo (pagado antes + cargado ahora ≥ devengado; con devengo cero no se libera nunca). No existe `forma_de_pago_del_aguinaldo`.
3. **Cadena de antigüedad (obs. 4).** La función suma las relaciones del mismo trabajador con igual `antiguedad_desde`, `fecha_de_inicio` anterior o igual y sin finiquito vigente (`de_cadena`). El cargo, la liberación y `computos_de_finiquito.provisionado` usan la misma función.
4. **Retiro con faltante al custodio (obs. 5).** `custodio_tercero_id` en el retiro; el servidor valida el tercero en la cuenta (RLS) y lo guarda y audita; `planilla.pagos.permitir_cobro_al_custodio` (empresa, `true`). El cliente tiene el selector y deshabilita «Se le cobra al custodio» con su explicación hasta elegir tercero; propone el tercero que se llama igual que el custodio.
5. **IVA de la especie (obs. 6).** `RegimenDeIvaEnMediador` lee `libro-de-compras.regimen_en_la_fecha`: general avisa; pequeño contribuyente no; si no se lee, «verifique su régimen de IVA».
6. **`registrar_provisiones` (obs. 7 y 10).** El cambio rige desde el día 1 del mes siguiente (`vigencias_de_provisiones`, hook genérico `alCambiar` de la definición de configuración). Con el registro apagado el evento no lleva ninguna línea `provision_*` ni liberación; Planilla guarda sus movimientos como no contables (`contable = false`) para su cómputo del finiquito; la cuadratura avisa «quedan saldos de provisión; el contador debe revertirlos» y el cambio fuera del 1 de enero.
7. **Avisos de la cuadratura (obs. 8, 9).** «Provisión de vacaciones sin cargos» (cuántos trabajadores, cuánto suma, revisar el goce, CT art. 130) y «provisión de indemnización de [trabajador] retenida: causa X».
8. **Indemnización por causa (obs. 9).** `indemnizacion-en-la-terminacion.ts`: se libera con renuncia, con plazo fijo u obra que no forma cadena, o si la misma planilla la paga; en lo demás se retiene. `planilla.provisiones.indemnizacion_en_toda_terminacion` (empresa, auditada, `false`).
9. **Roles (obs. 12).** `especie_entregada_al_personal`, `ajustes_de_neto_de_planilla`, `provision_cuotas_omitidas` y `mano_de_obra_por_asignar` pasan a `segunOperacion`; `recuperacion_de_provisiones_laborales` tiene como alternativa el gasto de su naturaleza y `gasto_no_deducible_de_planilla`, `perdidas_no_deducibles`. Los opcionales dicen qué pasa si faltan (`siFalta`).
10. **Descripción de la configuración (obs. 13)** de `registrar_provisiones`: promete el mes siguiente.
11. **Pruebas (obs. 2 y 14).** `contabilidad-provisiones-de-planilla.api.prueba.ts`, `contabilidad-provisiones-de-planilla-terminacion.api.prueba.ts`, `planilla-vigencia-de-provisiones.api.prueba.ts` y `planilla-retiros-cobro-al-custodio.api.prueba.ts` corren contra la función real, `saldosBloqueando` y `saldosDeLaEmpresa`; más las de dominio de cada pieza nueva.

### Decisiones del programador

- `sueldos_por_pagar`, `cuotas_de_seguridad_social_por_pagar` y `retenciones_a_terceros_por_pagar` no son «auxiliar» en el rol: Planilla no responde sus saldos, así que van en la apertura del contador.
- La producción va a `mano_de_obra_de_produccion` mientras ningún módulo de rubro llene `moduloDeRubro`.
- **Modelo de la cadena y de la vigencia (decidido por el programador, pendiente de confirmar con `arquitecto-de-datos`):** la cadena se resuelve dentro de la función SQL (por trabajador y `antiguedad_desde`); la vigencia de `registrar_provisiones` es una tabla de solo agregar con un hook genérico `alCambiar` en `definirConfiguracion`.
- Las reversas conservan la `fecha` del movimiento original: una planilla anulada deja de contar para cualquier fecha.
- Con el registro apagado, el saldo inicial de PL-13 sigue contando; solo cuenta lo no contable para el cómputo del finiquito.

### Pendiente

- **B3:** la novedad de goce de vacaciones y la división del sueldo en `vacaciones_gozadas`; mientras tanto la cuadratura avisa «provisión de vacaciones sin cargos».
- **B5 y el reparto a Cultivos (PL-11):** Cultivos debe tomar solo `excesoCentavos` y absorber la liberación hacia `mano_de_obra_por_asignar`.
- **PL-8 (resuelto 2026-12-16, ver «Anticipos, beneficiario y monto legal»):** tras la unión con `6e735dbc` los anticipos ya se contabilizan y las retenciones llevan su beneficiario; la condonación queda como hecho pendiente visible hasta PL-8c.
- El reporte «Especie entregada en el mes» (PL-12) y la ayuda de la base imponible del IVA de la especie.
- Verificar con el texto oficial los numerales marcados: art. 21 de la LAT (reserva del 8.33 %), art. 3 de la Ley del IVA y arts. 86, 97, 99, 133 y 260 del CT; que el dueño revise `por_rol` como predeterminado.
- Que `arquitecto-de-datos` confirme el modelo de la cadena y de la vigencia (arriba).


#### Respuesta del representante del usuario (2026-12-15): revisión de PL-CT

Base: las 14 observaciones de la revisión y los dictámenes de `contador-guatemala` y `abogado-laboral-guatemala`. Los dos coinciden en el fondo, así que sus dictámenes cuentan como las confirmaciones que pedía el diseño. Cuando no coincidían, elegí lo más conservador. Nada se escala, y el dueño puede revisar todo. **PL-CT no se une a `main` sin estos cambios**, y tiene que estar ahí antes del primer diciembre con Planilla en uso (§34, punto 10).

1. **Desglose de provisiones en la revisión de Contabilidad (observación 1, §29 (b), fila (f)).** Se cumple en este paso. Si el operador no recibe los permisos de quien consulta, Planilla responde a `saldos_de_auxiliares` sin montos en la etiqueta y sale del desglose por módulo; la cifra `saldo_de_planilla` y el mensaje de `puente_de_apertura_no_cuadra` tampoco muestran su parte. El total contable del rol sigue visible en la cuadratura, porque es un dato de Contabilidad, y ocultar no cambia ninguna cifra. *Por qué:* la regla de `seguridad` ya decía «si no se cumple, el desglose no se muestra».

2. **Período cerrado y pago completo (observaciones 3 y 11).** La liberación con `liberar_al_pagar` y el cargo C2 (`repartirCargos`) solo tocan el saldo del **período de cómputo ya cerrado**: aguinaldo del 1-12 al 30-11 (Decreto 76-78, art. 1) y Bono 14 del 1-7 al 30-6 (Decreto 42-92). Lo devengado desde el 1-12 o el 1-7 es del período nuevo y no se toca. El sobrante se libera **solo** cuando lo pagado de ese período ya iguala lo que calculó Planilla para la cadena. Si el pago es parcial, no se libera nada, por ejemplo cuando la mitad se paga en diciembre y la otra en enero (Decreto 76-78, art. 2). La regla viene de la ley y no se configura; el predeterminado de C7 sigue en `ajuste_del_cierre`. **No se crea `forma_de_pago_del_aguinaldo`**: la regla del pago completo sirve para las dos prácticas sin otra variable, y §23.7 ya distingue la mitad pendiente con su ventana y su historial. *Por qué:* el pasivo al 31-12 es lo que falta pagar (NIIF para las PYMES 28.8). Así se evita doble gasto y una recuperación ficticia, y se respetan las dos prácticas sin otra opción.

3. **Cadena de antigüedad (observación 4).** El saldo de provisión es el de **toda la cadena** de relaciones sin finiquito unidas por antigüedad (CT art. 26, §26.7). El cargo, la liberación y `computos_de_finiquito.provisionado` usan la misma función única, como ya pedía la fila (b). El cómputo del finiquito y la partida deben dar la misma cifra. La forma de modelarlo (consultar la cadena o trasladar el saldo al recontratar) la decide `arquitecto-de-datos`. No se configura. *Por qué:* sin esto hay doble gasto y un pasivo que nunca se cancela.

4. **Faltante del retiro cobrado al custodio (observación 5).**
   - En este paso se agrega el selector de tercero. Mientras no exista, «Se le cobra al custodio» se ve deshabilitada y dice por qué; no falla al guardar.
   - Se propone el tercero del custodio. Si el custodio es un trabajador (el caporal, §3.12), el tercero es el del trabajador.
   - El servidor revisa que el tercero exista **en la cuenta** por una consulta con RLS, porque la llave foránea simple no basta.
   - El tercero se guarda en el retiro y queda en la auditoría.
   - El motivo o acta del faltante es obligatorio.
   - El cobro queda como cuenta por cobrar al tercero. **Nunca** se descuenta solo del salario: si el custodio es trabajador, el descuento va por las deducciones de PL-8, con los topes del CT (arts. 97 y 99) y en varios períodos.
   - Configuración `planilla.pagos.permitir_cobro_al_custodio`, por empresa, con «sí» como predeterminado. Sin cobro, el faltante va a `perdidas_no_deducibles` (ya decidido).
   
   *Por qué:* lo piden el contador (el auxiliar por deudor) y el abogado (art. 63 y los límites al salario). También aplica el principio de no ofrecer en pantalla algo que falla al guardar.

5. **IVA de la especie (observación 6).** `segun_regimen` (el predeterminado) lee el régimen de la empresa por el mediador (`libro-de-compras.regimen_en_la_fecha`), como ya hacen Multimoneda, Cuentas por cobrar y Ganadería. Régimen general: hay aviso. Pequeño contribuyente: no hay aviso. Régimen que no se puede leer (Compras apagado): aviso con el texto «verifique su régimen de IVA». Siguen las opciones `si` y `no`. Planilla solo avisa y no calcula. *Por qué:* cumple la decisión 5 de §34, y el aviso por precaución es lo conservador.

6. **`registrar_provisiones` y su vigencia (observaciones 7, 10 y 13).**
   - Al cambiarla se guarda la **fecha desde la que rige**: el día 1 del mes siguiente al cambio. Cada planilla aplica el valor vigente en su `fechaDeDevengo`, así que un mes nunca queda mezclado.
   - Si el cambio no cae al inicio del ejercicio (1-1), se advierte sin bloquear, porque el ISR es anual.
   - Con la opción en `false` no se emite **ningún** cargo ni **ninguna** liberación contra `provision_*`, tampoco en el finiquito. Lo pagado va al gasto. Planilla guarda el movimiento solo para su cómputo del finiquito, y el saldo inicial de PL-13 sigue contando ahí.
   - Mientras el saldo contable del rol de provisión no sea 0, `pendientes` avisa: «quedan saldos de provisión; el contador debe revertirlos».
   - No se acepta corregir solo el texto de la descripción.
   
   *Por qué:* es lo que ya decidió el 2026-12-15 (punto 7) y hoy no se cumple. Además, el cambio no altera las planillas ya aprobadas, y se evita revertir dos veces y dejar el gasto por debajo de lo real.

7. **Aviso «provisión de vacaciones sin cargos» (observación 8).** Va en la cuadratura hasta que entre B3. El texto dice cuántos trabajadores tienen más de un año de servicio sin goce registrado, cuánto suma su saldo, que se revise el goce (CT art. 130) o se registre la novedad, y que el contador lo ajuste al cierre. Se muestra siempre y no se configura. *Por qué:* la decisión 4 de §34 se lo asignó a PL-CT y B3 no entró.

8. **Indemnización en el finiquito según la causa del fin (observación 9).** `liberarAlTerminar` usa la `causaDeFin` y el `tipoDeContrato` de `relacionesLiquidadas`. Aguinaldo, Bono 14 y vacaciones se cargan y liberan igual que antes. La indemnización:
   - **Se libera** con renuncia (CT art. 83), con el fin de un plazo fijo u obra **que no forma cadena**, o cuando la misma planilla paga la indemnización (primero se carga y luego se libera el sobrante).
   - **Se retiene**, con el aviso «provisión de indemnización de [trabajador] retenida: causa X» en la cuadratura, para que el contador la resuelva en el ajuste del cierre. Esto aplica con despido sin causa (CT art. 78 y art. 82; Constitución art. 110), despido indirecto (art. 79), despido justificado (por los 30 días hábiles para reclamar, art. 260), mutuo acuerdo, muerte (por la prestación post mortem, Constitución art. 102 p), causa desconocida y un plazo fijo que forma cadena (art. 26).
   - La tabla de causas viene de la ley y queda fija.
   - Configuración `planilla.provisiones.indemnizacion_en_toda_terminacion` (empresa, auditada, `false` por omisión), para la empresa que indemniza siempre por voluntad, reglamento o pacto colectivo: con ella no se libera nunca.
   
   *Por qué:* esto **precisa** P-33 a y no lo revierte. P-33 a se decidió para el plazo fijo, que sigue liberándose cuando no forma cadena. Liberar con un derecho vivo quita un pasivo del balance (NIIF para las PYMES 28.31). En el despido justificado elegí retener, como pedía el abogado, por ser lo conservador.

9. **Roles marcados «opcionales» sin alternativa (observación 12).**
   - Pasan a `segunOperacion` (se exigen con el primer hecho que los usa): `especie_entregada_al_personal`, `ajustes_de_neto_de_planilla`, `provision_cuotas_omitidas` y `mano_de_obra_por_asignar`. La pantalla de enlaces debe avisarlo antes, sin decir «No se detiene nada».
   - `recuperacion_de_provisiones_laborales` usa como alternativa el gasto de su naturaleza (cambio de estimación, sección 10.16).
   - `gasto_no_deducible_de_planilla` usa como alternativa `perdidas_no_deducibles`.
   - Ninguno cae en una cuenta deducible por omisión. El contador puede enlazar otra cuenta.
   
   *Por qué:* es la recomendación del contador, y es mejor avisar a tiempo que dejar un hecho sin contabilizar.

10. **Pruebas obligatorias (observaciones 2 y 14).** Son condición para unir. Corren contra la función real `planilla.saldos_de_provision` (0057), `saldosBloqueando` y `saldosDeLaEmpresa`, no contra mapas armados en memoria. Llevan las cifras de referencia del contador (salario de Q3,000):
   - la (c) con saldo inicial completo (Q3,000 contra la provisión y Q0 al gasto) y con saldo inicial corto (Q2,750 contra la provisión y Q250 al gasto);
   - el pago de la mitad en diciembre y la otra en enero con `liberar_al_pagar`, sin liberar en diciembre;
   - el devengo del período nuevo que el cargo no consume;
   - la anulación de noviembre después del aguinaldo (provisión deudora en Q250, que se ve sin bloquear);
   - el despido sin causa (se retiene, con aviso) y la renuncia (se libera);
   - `registrar_provisiones = false` (ninguna línea `provision_*` y aviso del saldo) y el cambio a mitad de mes;
   - la cadena (el cargo es igual a `computos_de_finiquito.provisionado`);
   - la provisión parcial con producción y la empresa sin módulo de rubro;
   - el retiro con devolución a otra cuenta, el faltante con un tercero válido y el faltante con un tercero de otra cuenta (rechazado);
   - el IVA de la especie según el régimen;
   - el signo de las reversas y `fecha_de_corte <= al`;
   - el bloqueo por relación;
   - el RLS y los privilegios de `movimientos_de_provision` (solo se agrega).
   
   *Por qué:* §34, punto 9, y la fila PL-CT ya las exigían; sin ellas el contador no da por buena PL-CT.

*Por qué, en general:* se aceptó lo que recomendaron los especialistas porque es lo correcto en lo legal y lo contable y lo conservador con el dinero y los impuestos. Nada cambia planillas ni reportes ya cerrados: la vigencia va por fecha y las anulaciones invierten lo guardado. Las prácticas válidas quedan como opción por empresa, y las reglas fijas son las que la ley no deja elegir.

### Revisión de PL-CT: provisiones en el finiquito y saldo inicial con «liberar al pagar» (2026-12-16)

**Respuesta del representante del usuario (2026-12-15) — hallazgos de la revisión de PL-CT (provisiones en el finiquito y saldo inicial con liberar_al_pagar)**

Dictámenes:
- **abogado-laboral-guatemala (correcto con ajustes).** Lo proporcional del aguinaldo (desde el 1-12) y del Bono 14 (desde el 1-07) que se paga al terminar la relación, sea cual sea la causa, es la misma obligación que se provisionó cada mes (Decreto 76-78; Decreto 42-92; CT art. 82). En el finiquito se carga entera la provisión de la cadena; al gasto va solo una diferencia real, como un alza de salario o un promedio distinto. La mitad de enero del aguinaldo (Decreto 76-78, art. 2) es deuda exigible: no se libera en diciembre. La ley no deja margen.
- **contador-guatemala (correcto con ajustes).** Los hallazgos 1 y 3 son el mismo defecto: el finiquito manda al gasto el proporcional del período abierto y luego libera ese mismo devengo. Eso da un gasto doble y una recuperación ficticia, contra NIIF para las PYMES 28.4 y 28.8. En producción infla el costo contra recuperacion_de_provisiones_laborales, y con PL-11 Cultivos lo capitalizaría dos veces. El punto 2 del representante («el cargo solo toca el período ya cerrado») se pensó para el pago anual ordinario, no para el finiquito. Hallazgo 2: el saldo inicial no se cuenta como devengado, así que se libera en diciembre la mitad que se debe en enero. Ningún caso pide configuración nueva.

Decisiones (todas decididas, ninguna escalada):

1. **Cargo C2 en el finiquito (hallazgos 1 y 3; regla de ley y de NIIF, fija).**
   - Cuando la relación del pago está en `relacionesLiquidadas`, el cargo de aguinaldo y Bono 14 contra `provision_*` usa el **saldo completo de la cadena** (`saldos.completos`), el mismo que usan `liberarAlTerminar` y `computos_de_finiquito.provisionado`.
   - Orden: primero lo pendiente del período cerrado, después el período abierto. El total no cambia; el orden sirve para la constancia y el desglose.
   - Al exceso (gasto o costo del destino) va solo lo pagado por encima de ese saldo. A la liberación va solo el sobrante real que queda después del cargo.
   - El **devengo de la misma planilla de finiquito** entra en el saldo que se carga. Se prefiere que el cargo incluya la provisión que esa planilla devenga, para que el auxiliar del trabajador quede completo. Si arquitecto-de-datos ve más limpio que el finiquito no provisione los días que ya paga como proporcional, también vale, con tal de que se cumpla la regla de las pruebas.
   - La regla del período cerrado **sigue vigente en las planillas ordinarias**: el pago de diciembre y enero o el de julio no consume el devengo del período nuevo.
   - Esto precisa el punto 2 de la respuesta del 2026-12-15, no lo cambia. Se anota también en §23.4.5.
   - Vacaciones e indemnización (sin corte anual) se siguen cargando contra el saldo completo en el finiquito.
2. **liberar_al_pagar con saldo inicial (hallazgo 2; regla de ley, fija).**
   - Un período se tiene por «pagado completo» solo cuando lo pagado (antes, ahora y lo que el saldo inicial declara como pagado) iguala o pasa **lo calculado del período**. El saldo inicial cuyo corte cae dentro del período cuenta como devengado de ese período (§26.7).
   - Si el saldo inicial no permite separar el período, ese período **no se libera** al pagar y queda para el ajuste del cierre. Retener el pasivo nunca lo subestima.
   - Se corrige así el texto del punto 2: «lo calculado por Planilla» incluye el saldo inicial.
3. **Configuración.** No se agrega nada. Quedan como están `registrar_provisiones`, `liberacion_en_produccion` y `sobrante_de_provision` (predeterminado `ajuste_del_cierre`). La forma de pagar el aguinaldo (50 % y 50 %, o 100 % en diciembre) ya la resuelve el cálculo: si se paga el 100 %, la provisión del período queda en cero.
4. **Pruebas obligatorias antes de unir** (salario de Q3,000, provisión de Q250 al mes):
   - a) Alta el 1-1-2026, aguinaldo 2026 pagado completo y renuncia el 31-3-2027. El proporcional sale de la provisión: exceso Q0, liberación Q0, saldo Q0.
   - b) Lo mismo con el Bono 14: pagado en julio, fin el 15-10.
   - c) Fin el 15-12 con el aguinaldo del período cerrado sin pagar. El cargo consume el período cerrado y el abierto; saldo Q0.
   - d) Alza de salario en el período abierto: solo la diferencia va al exceso.
   - e) El caso (a) con destino producción: nada llega a `recuperacion_de_provisiones_laborales`.
   - f) Corte el 30-06-2026 con saldo inicial de Q1,750, devengo de Q1,250 y Q1,500 pagados en diciembre: liberación Q0 y queda un saldo de Q1,500.
   - g) Pago de los Q1,500 en enero: cargo de Q1,500, liberación Q0, saldo Q0.
   - h) Pago de más: solo se libera el sobrante real.
   - En cada finiquito se verifica además: saldo de `provision_aguinaldo` y `provision_bono_14` igual a 0; provisiones + exceso − liberación igual a lo que la ley le debe al trabajador; y, si lo pagado es igual o mayor que lo provisionado, cargo igual a `computos_de_finiquito.provisionado`.

Por qué: el abogado y el contador coinciden con argumentos de ley (Decreto 76-78, Decreto 42-92, CT art. 82) y de NIIF para las PYMES 28. El dueño acepta la recomendación del especialista y prefiere lo correcto en lo contable y lo conservador: un pasivo ya reconocido no se vuelve a llevar al gasto ni se libera mientras se deba. No cambia ninguna decisión del dueño; hace cumplir C2 y los puntos 2 y 3 de la respuesta anterior.

**Programado (2026-12-16).**
- `ProvisionadorDeLaPlanilla.paraAprobar`: para las relaciones de `relacionesLiquidadas`, el saldo contra el que se carga y se libera es el de toda la cadena más el devengo de la misma planilla (`saldosDelFiniquito`); las demás relaciones siguen con el del período cerrado. El orden «cerrado y luego abierto» no se materializa: el total es el mismo y no hay desglose por período en el cargo. Las funciones sueltas se movieron a `sobrantes-de-provision.ts`.
- Migración `0059_funcion_de_saldos_con_saldo_inicial_del_periodo` (antes `0048`; reemplaza la función de la 0049, mismo contrato): el saldo inicial cuyo corte cae dentro del período cuenta como devengado de ese período, y el saldo inicial posterior al cierre del período cerrado no entra en su saldo (es del período abierto).
- Pruebas: `contabilidad-provisiones-de-planilla-finiquito.api.prueba.ts` (a, b, c, d, e, el sobrante del finiquito, f, g y h).
- **Pendiente:** la comprobación «cargo igual a `computos_de_finiquito.provisionado`» y la de «provisiones + exceso − liberación igual a lo que la ley debe» quedan para la prueba de punta a punta de PL-QA con el finiquito real (hoy se verifica el saldo en cero y el cargo/exceso/liberación). Un saldo inicial anterior al período cerrado se trata como pendiente del período previo (PL-FT lo confirma en Q0).

*Pendiente:*
- Cotejar con el texto oficial los numerales marcados «verificar»: art. 21 de la LAT, art. 3 de la Ley del IVA, arts. 86, 97, 99, 133 y 260 del CT.

### Revisión de PL-CT: hallazgos abiertos de la revisión de Opus (2026-12-16)

#### Respuesta del representante del usuario (2026-12-16): hallazgos abiertos de la revisión de PL-CT

**Base.** Esta respuesta parte de cinco hallazgos medios o altos de la revisión y de sus puntos bajos, más los dictámenes de `contador-guatemala` y `abogado-laboral-guatemala`, que coinciden en el fondo. Los dos dictámenes sirven como las confirmaciones que pedía el diseño.

- **Contador: correcto con ajustes.** El día del cierre pertenece al período cerrado, junto con el devengo propio de ese período (Decreto 42-92, arts. 2 y 3; Decreto 76-78, arts. 1 y 2; NIIF para las PYMES 28.4 y 28.8). `provisionado` debe incluir el devengo de la propia planilla. `registrar_provisiones` es una política contable de cada entidad (NIIF para las PYMES 10.7, 10.8, 10.11 y 10.12; Código de Comercio, art. 368). Al 31-12, el pendiente de enero es una deuda cierta del período cerrado. «Pago completo» se mide contra el monto legal. La liberación lleva la llave de su devengo (sección 10.16). Siguen sin cotejar: LAT art. 21 y art. 23 f, Ley del IVA art. 3 num. 6 y la numeración del Decreto 76-78.
- **Abogado: correcto con ajustes.** El 30-06 y el 30-11 son el último día del período, por ley expresa. La segunda mitad del aguinaldo es una prestación vencida y no un gasto extra. El finiquito que ve el trabajador y la contabilidad deben dar la misma cifra (CT art. 30). Las renovaciones liquidadas en una labor permanente suelen tratarse como una sola relación (CT arts. 12 y 26; criterio reiterado, certeza media). Propone 30 días como plazo prudencial, que no viene de la ley.

**Decisiones.** Ninguna se escala. Los números 1 a 8 son condición para unir PL-CT.

1. **Día del cierre (hallazgos 1 y 5). Fijo, porque es ley.**
   - `cierreDelPeriodoCerrado` usa `>=`: una fecha de devengo igual al 30-06 o al 30-11 pertenece al período que cierra ese día.
   - El saldo para C2 suma **el devengo de la misma planilla que corresponde al período cerrado**. A8 sigue excluyendo solo el devengo del período **nuevo**.
   - Una planilla que cruza el cierre (por ejemplo, una semana del 27-06 al 03-07) reparte su devengo de provisión entre los dos períodos **por días calendario**, con el mismo criterio que P-36 = a.
   - Pruebas: Bono 14 pagado en la planilla del 16 al 30-06 (cargo al período 2025-2026 y exceso Q0); aguinaldo en una planilla hasta el 30-11; una planilla que cruza el 30-06.
   - *Por qué:* lo dicen la ley y los dos especialistas. Sin esto hay doble gasto y el pasivo queda sobrevaluado.

2. **`computos_de_finiquito.provisionado` (hallazgo 2). Fijo, opción (a).**
   - `provisionado` = saldo de la cadena antes de la planilla + devengo de la propia planilla de finiquito, calculado con la función única.
   - Al recalcular, se recalcula también.
   - Las comprobaciones «cargo = `provisionado`» y «provisiones + exceso − liberación = lo que la ley debe» entran **en este paso** y no en PL-QA. Así lo exigía la respuesta del 2026-12-16, punto 4.
   - *Por qué:* es la definición contable, y el documento que firma el trabajador tiene que cuadrar con los libros.

3. **`planilla.contabilidad.registrar_provisiones` (hallazgo 3).**
   - Se configura **solo a nivel empresa**, es auditada, vale `true` por omisión y rige desde el día 1 del mes siguiente. Se quita el nivel instalación.
   - La vigencia guarda el **valor efectivo** antes y después del cambio, también al restablecer.
   - *Por qué:* §34 punto 7 ya la había decidido «(empresa, auditada)», así que el nivel instalación fue un desvío. Además, Soporte no debe poder cambiar la política contable de una empresa ni aplicar un cambio hacia atrás.

4. **Saldo inicial con corte en el cierre o después (hallazgo alto, migración 0048). Fijo.**
   - `provision_aguinaldo` y `provision_bono14` del saldo inicial = **solo lo devengado del período en curso** hasta el corte.
   - `*_pendiente_periodo_anterior` va **aparte y se suma**: con corte en el cierre o después, aporta al período cerrado como saldo y como devengado. Lo demás va al período abierto. Un corte antes del cierre aporta todo al período en curso.
   - La suma de los dos cuadra con el saldo de la cuenta en el puente de apertura.
   - `arquitecto-de-datos` corrige la función y la ayuda del formulario y la plantilla de PL-13. Texto propuesto: «Provisión de aguinaldo: lo devengado desde el 1-12 hasta el corte, **sin** lo pendiente del período anterior». Como no hay clientes, no se migran datos y no se resta nada en la función.
   - Pruebas: corte el 31-12, pendiente de Q1,500, provisión de Q250 y pago de Q1,500 en enero. Resultado esperado: cargo Q1,500, exceso Q0, período cerrado en Q0 y período abierto en Q250 sin tocar. Además, el caso espejo del Bono 14 con corte el 30-06.
   - *Por qué:* lo decidido el 2026-12-15 («lo que se debía en la fecha del corte») y la recomendación de los dos especialistas.

5. **Ayuda del pendiente de enero en el saldo inicial (pregunta del abogado).**
   - **No se propone una cifra.** El sistema no conoce el aguinaldo del período cerrado, y lo más común es pagarlo al 100 % en diciembre.
   - Se mantienen la confirmación de «Q0, pagado en su totalidad» y el aviso sin bloqueo del 2026-12-15 (corte entre el 1-dic y el 31-ene).
   - Se agrega a la ayuda: «si en diciembre pagó solo la mitad, la otra mitad va aquí».
   - Solo se configuran los montos.

6. **`liberar_al_pagar` (bajo que se sube a medio).**
   - «Pago completo» = lo pagado del período (antes y ahora, más lo que declare el saldo inicial) ≥ **el monto legal calculado** para ese período y esa cadena, no lo provisionado.
   - Con la mitad pagada en diciembre no se libera.
   - La opción se evalúa **por relación**, no se apaga en toda la planilla.
   - Predeterminado: `ajuste_del_cierre` (C7), sin cambio.
   - *Por qué:* así lo dice la decisión 2 del 2026-12-15 («lo que calculó Planilla»).

7. **`cotizaIgss` en la liberación.** `LiberacionEnElEvento` lleva el `cotizaIgss` de su devengo y la liberación usa la misma llave. *Por qué:* NIIF para las PYMES 10.16 y lo conservador con el ISR.

8. **Correcciones de control en este paso:**
   - `saldosBloqueando` bloquea **todas** las relaciones de la cadena.
   - `ventaja_economica`, `liberacion_en_produccion`, `separar_no_deducibles` y `especie_con_iva` pasan a ser **auditadas** (con motivo). `separar_no_deducibles` avisa, sin bloquear, si el cambio no cae el 1-1.
   - `avisoDeSaldosPorRevertir` lee el saldo del **rol en Contabilidad**, como dice la decisión 6.
   - §29 b: sin `planilla.montos.ver`, los avisos de la cuadratura no muestran cifras en Q, solo cuántos son. Los nombres siguen visibles, sin montos. El desglose `saldos_de_los_modulos` no se muestra si algún módulo reserva sus montos: queda solo el total contable. `seguridad` confirma cómo hacerlo.

9. **Renovaciones liquidadas y cadena de la indemnización (CT art. 26).**
   - Forma cadena toda relación cuya `antiguedad_desde` viene heredada según §23.7.4 (P-39), **aunque la relación anterior tenga finiquito**. Al terminar, su provisión de indemnización **se retiene**, con aviso.
   - El saldo de provisión de la relación finiquitada sigue cerrado (§26.7 punto 4) y lo ya liberado no se reabre, porque no se tocan registros ya hechos. Si la nueva relación hereda antigüedad de una cuya indemnización se liberó, la cuadratura avisa: «indemnización de [trabajador] con antigüedad desde X, provisionada solo desde Y: ajustar al cierre».
   - La excepción de temporada ya la resuelven las cuatro condiciones de §23.7.4 (labor temporal), así que no se agrega una casilla.
   - Se adoptan los 30 días del abogado como predeterminado de P-40 (`planilla.antiguedad.dias_de_hueco_que_no_cortan`, empresa, auditada; 0 o nulo la apaga). Se programan en el paso dueño de la antigüedad y no condicionan la unión de PL-CT.
   - *Por qué:* es lo conservador. No se libera un pasivo con un derecho vivo (NIIF para las PYMES 28.31), y se respeta P-39.

10. **Bajos con paso dueño (no bloquean):**
    - Guardar en cada movimiento el detalle (`por_trabajador`, `agregado` o `por_rol`) con que se registró, para que el pago o el cargo lo repitan.
    - El mensaje de falta de permiso `terceros.ver` y la búsqueda paginada de terceros en `usar-liquidacion.ts`.
    - Corregir la prueba intermitente de retiros para que no dependa del orden de dos entradas de auditoría.
    - Unir PL-FT antes o junto con esta rama (orden de las migraciones).
    - Que `arquitecto-de-datos` confirme el modelo de la cadena y de la vigencia al corregir el punto 4.
    - El cotejo de LAT arts. 21 y 23 f, Ley del IVA art. 3 y CT arts. 86, 97, 99, 133 y 260 antes de que aparezcan en pantalla. Cotejar también la numeración del Decreto 76-78.

*Por qué, en general:* se aceptó la recomendación de los especialistas porque es lo correcto en lo legal y lo contable y lo conservador con el dinero y los impuestos. Se hacen cumplir decisiones ya tomadas: el 2026-12-15 (puntos 2, 6 y 7) y el 2026-12-16 (punto 4). No se cambia ninguna planilla aprobada ni ningún registro ya hecho. Las reglas fijas son las que fija la ley (fechas de los períodos y definición del saldo). Lo demás es configurable por empresa, con el valor de arriba como predeterminado.

*Para que el dueño revise si quiere:* el plazo de 30 días de P-40, que es la opinión prudencial del abogado y no viene de la ley.

**Programado (2026-12-16).**
- **Unión con la base** (`6e735dbc`: PL-FT y PL-8 ya están en `main`). Las migraciones de Planilla de esta rama se renumeraron detrás de la `0046`: `0047_provisiones_y_especie_fuera_del_neto` (generada; reúne lo que eran la `0043` de la especie, la `0044` de los movimientos y la `0046` de las vigencias y el tercero del custodio), `0057_funcion_de_saldos_de_provision` (antes `0045`), `0058_funcion_de_saldos_de_provision_por_cadena_y_periodo` (antes `0047`), `0059_funcion_de_saldos_con_saldo_inicial_del_periodo` (antes `0048`), y las nuevas `0060_funcion_de_saldos_con_pendiente_del_saldo_inicial` (punto 4) y `0052_variable_de_las_vigencias_contables` (punto 8). Los conflictos de código se resolvieron conservando lo de ambos lados: la especie sale del neto también en los topes de embargo (`devengadoEnDineroDe`), el evento agrega `cotizaIgss` y `relacionId` a la línea y el detalle de embargos se sigue ocultando. **Segunda renumeración (2026-12-21, al traer la base `241c4370`, que ya trae PL-8c, PL-FTc, PL-12 y PL-12c con Planilla hasta la `0049`):** las de esta rama van detrás de la `0049`: `0056_provisiones_y_variable_de_vigencias` (reúne la antigua `0047` y la `0052` de la variable de las vigencias), `0057_funcion_de_saldos_de_provision`, `0058_funcion_de_saldos_de_provision_por_cadena_y_periodo`, `0059_funcion_de_saldos_con_saldo_inicial_del_periodo` y `0060_funcion_de_saldos_con_pendiente_del_saldo_inicial`; los números de arriba son los anteriores. Contabilidad conserva la `0015` a la `0018` detrás de su `0014`.
- **Punto 1.** `cierreDelPeriodoCerrado` usa `>=` (`periodos-de-prestacion.ts`). `repartirDevengosEnPeriodos` y `periodoCerradoConElDevengoPropio` (`periodo-cerrado-de-provisiones.ts`) parten el devengo de la planilla por días calendario (`parteDelPeriodoCerrado`, `devengo-por-periodos.ts`): la parte del período cerrado se guarda con la fecha del cierre (`MovimientoPorAgregar.fecha`) y suma al saldo y al devengado del período contra el que se carga. `ArmadorDelEventoDeLaPlanilla` pasa `desde` y `hasta` de la planilla.
- **Punto 2.** `provisionadoDelFiniquito` (`provisionado-del-finiquito.ts`) es la única definición: la usan el cargo (`saldosDelFiniquito`) y `anotarProvisionado`. El recibo de un finiquito no devenga provisiones (lo devengado hasta el fin está en la ordinaria que debe estar aprobada), así que el devengo propio es cero en el flujo real; si un día lo tuviera, entra por la misma función. Las dos comprobaciones entran como prueba de API.
- **Punto 3.** `registrar_provisiones` queda solo a nivel empresa (`configuracion-de-contabilidad.ts`). La vigencia guarda el valor efectivo de antes y de después, incluso al restablecer (`cambio-de-registro-de-provisiones.ts`).
- **Punto 4.** Migración `0051`: la función lee `*_pendiente_periodo_anterior` y lo fecha en el último cierre (30-11 o 30-06) que ya había pasado en la fecha del corte, así que con un corte del 31-12 el pago de enero lo encuentra como saldo y como devengado del período cerrado, y `provision_*` queda en el período abierto. Con un corte antes del primer cierre posible se comporta igual que antes. Ayuda del formulario y notas de la plantilla de PL-13 con el texto aprobado.
- **Punto 5.** La ayuda del pendiente de aguinaldo agrega «si en diciembre pagó solo la mitad, la otra mitad va aquí».
- **Punto 6.** `liberar_al_pagar` se evalúa por relación (solo se excluyen las liquidadas) y el pago completo cuenta todo lo pagado del período, también lo que va al gasto por falta de provisión (`pagadoAhoraCentavos`).
- **Punto 7.** `LiberacionEnElEvento.cotizaIgss`; la regla de Contabilidad ya no fuerza `true`.
- **Punto 8.** `saldosBloqueando` con `cadena` bloquea todas las relaciones de la cadena (también las ya liquidadas). Las cuatro variables pasan a `auditada`. `separar_no_deducibles` guarda su cambio en `vigencias_de_provisiones` (columna `variable`, rige desde hoy) y la cuadratura avisa si no cae el 1-1. Con el registro apagado, Planilla deja de informar sus líneas de provisión y avisa a Contabilidad (`saldosPorRevertir`): la revisión del cierre avisa solo mientras el **mayor** de esos roles conserve saldo (`hallazgos-de-saldos-por-revertir.ts`). Los avisos de la cuadratura de Planilla ya no traen cifras en Q, y la revisión de la apertura no da `saldos_de_los_modulos` ni `puente_del_contador` si algún módulo reserva sus montos (queda `diferencia_en_la_puente`).
- Pruebas: `contabilidad-provisiones-de-planilla-periodos.api.prueba.ts` (puntos 1, 4 y 6), `contabilidad-provisiones-de-planilla-liberacion.api.prueba.ts` (puntos 2, 6, 7 y bloqueo de la cadena), `planilla-vigencia-de-provisiones.api.prueba.ts` (puntos 3 y 8) y las de dominio y de casos de uso de cada pieza.
- **Pendiente.**
  - **Monto legal del período (punto 6). Resuelto el 2026-12-16 retirando la opción (ver «Anticipos, beneficiario y monto legal»).** Hoy «pago completo» se mide contra lo que Planilla calculó del período (su devengo más lo que declaró el saldo inicial). El monto legal exacto (promedio o salario vigente, como el finiquito) para una relación que sigue en curso no se calcula todavía: debe crearse un puerto que lo dé y cambiar `calculadoDelPeriodoCentavos`. Hasta entonces, con lo provisionado por encima de lo legal no se libera al pagar (queda para el ajuste del cierre, que es lo conservador).
  - **Punto 9 completo**: que forme cadena la relación con antigüedad heredada aunque la anterior tenga finiquito (la función `saldos_de_provision` excluye a las finiquitadas de la cadena de saldos y de `miembros_de_la_cadena`; hace falta una columna aparte), la retención de la indemnización con su aviso, el aviso «indemnización de [trabajador] con antigüedad desde X, provisionada solo desde Y» y los 30 días de P-40 como predeterminado. Van en el paso dueño de la antigüedad y no condicionan la unión de PL-CT.
  - **Punto 10**: el detalle con que se registró cada movimiento, el mensaje de `terceros.ver` y la búsqueda paginada de terceros en `usar-liquidacion.ts`, y la prueba intermitente de retiros.
  - **Provisionado con provisiones sin registrar**: `computos_de_finiquito.provisionado` suma todos los movimientos y el cargo solo los contables; coinciden mientras la empresa registre las provisiones. Si hubo meses sin registrar, la diferencia va al gasto por diseño.
  - Confirmación de `arquitecto-de-datos` del modelo de la cadena y de la vigencia, y de `seguridad` sobre cómo se ocultan los montos reservados.
  - Cotejo de LAT arts. 21 y 23 f, Ley del IVA art. 3, CT arts. 86, 97, 99, 133 y 260 y la numeración del Decreto 76-78.

### Anticipos, beneficiario de las retenciones y monto legal (2026-12-16)

#### Respuesta del representante del usuario (2026-12-16): anticipos, beneficiario de las retenciones y monto legal en PL-CT

**Base.** Cinco hallazgos medios de la revisión, que en el fondo son tres: anticipos (1 y 4), beneficiario (2 y 5) y `liberar_al_pagar` (3). Hay dictamen de `contador-guatemala` y de `abogado-laboral-guatemala`, y los dos coinciden. Sus dictámenes cuentan como las confirmaciones que pedía el diseño. Nada se escala. El dueño puede revisar todo.

**Resumen de los dictámenes**
- **Contador: correcto con ajustes.**
  - Sin partida al pagar el anticipo, la cuenta del trabajador queda con saldo acreedor y el banco no cuadra con el mayor (C. de Comercio art. 368).
  - Pago: Debe `cuentas_por_cobrar_a_empleados` (tercero = trabajador) / Haber banco o caja. Al pagar no se retiene ISR ni se calcula IGSS; eso pasa cuando se devenga en la planilla.
  - Reversión: la partida contraria, con fecha de la anulación.
  - Condonación: es remuneración afecta a ISR y a IGSS (LAT art. 68; CT art. 88). Como cuenta incobrable no se deduce (LAT art. 21 num. 20, solo del giro habitual); como salario sí se deduce. Propone la variable `tratamiento_de_condonacion` con `ingreso_afecto_en_planilla` por omisión. Mientras no exista, pendiente visible.
  - Retenciones sin tercero: el auxiliar por acreedor es obligatorio.
  - `liberar_al_pagar` medido contra lo devengado incumple el punto 6. El monto legal es el total que calcula el motor. Si no se tiene, hay que retirar la opción.
- **Abogado: correcto con ajustes.**
  - El anticipo es un crédito del patrono y no es salario cuando se entrega (CT arts. 97 y 99). Un saldo acreedor en los libros parece un descuento sin causa.
  - Condonación: pendiente visible, no rechazo.
  - En el embargo, el patrono es depositario (CT arts. 96 y 97). Debe poder probar cuánto entregó a cada beneficiario y por cada orden. Lo mismo vale para la cuota sindical (art. 61) y los préstamos de terceros.
  - Beneficiario obligatorio en embargos nuevos. En los que ya existen sin él, solo aviso.
  - Monto legal: aguinaldo, 100 % del salario ordinario de 1-dic a 30-nov (Decreto 76-78). Bono 14, promedio de 1-jul a 30-jun (Decreto 42-92). En los dos casos es proporcional al tiempo.
  - Si se pagó de menos, no se libera nunca. Si se pagó de más, el pago cuenta como completo y lo de más va al gasto.
  - Aplicar solo al aguinaldo y al Bono 14. Las vacaciones y la indemnización quedan fuera.

**Decisiones** (los números 1 a 3 son condición para unir PL-CT)

1. **Partidas del anticipo (hallazgos 1 y 4). Son fijas, porque son la definición contable.**
   - `DatosDelAnticipoEnElEvento` lleva `cuentaBancariaId`, o `null` en `efectivo_sin_banco` (A1, §34 decisión 3), y el `terceroId` del trabajador.
   - Regla `planilla.anticipo_pagado`: Debe `cuentas_por_cobrar_a_empleados` (tercero = trabajador) / Haber la cuenta contable de la cuenta bancaria o, si es efectivo, el rol de caja de la empresa.
   - Regla `planilla.anticipo_anulado` con `tipo = reversion`: la partida contraria, con la fecha de la anulación. La partida original no se toca.
   - Cada anticipo `vigente` que se entregó después de la apertura debe tener su partida de entrega, también si vino del formulario o de Excel sin `PagarAnticipo`. Los saldos de antes de la apertura entran por el auxiliar en la apertura (§29). El programador revisa todas las entradas.
   - Prueba obligatoria: un anticipo pagado por Bancos produce **una sola** partida, la de Planilla. Así, si un día Bancos contabiliza los movimientos con origen, la prueba falla y no hay duplicado.
   - Se corrige la nota de §34 «PL-8: no hay descuentos ni anticipos», que quedó vieja con la unión a `6e735dbc`.
   - *Por qué:* lo piden los dos especialistas. Sin estas partidas se pierde el rastro del dinero y el libro de salarios queda en contra del patrono.

2. **Condonación de anticipos.**
   - **En PL-CT:** `anticipo_anulado` con `tipo = condonacion` (y el cierre con saldo) **no se ignora ni se rechaza**. Queda como hecho **pendiente visible** en Contabilidad, con el texto «condonación de anticipo pendiente de tratamiento», el trabajador, la fecha y el monto (el monto solo para quien tenga permiso de ver montos de planilla). La cuenta por cobrar no se mueve hasta que se decida. Se mantiene el aviso `condonacion_puede_ser_salario`.
   - **En PL-8c:** se programa `planilla.anticipos.tratamiento_de_condonacion` (cuenta y empresa, `auditada: true`). Como el contador ya confirmó que la condonación es salario afecto, el predeterminado es `ingreso_afecto_en_planilla`, tal como lo previó §31.4 punto 3. Las opciones son:
     - `ingreso_afecto_en_planilla` (predeterminado): ingreso afecto «Anticipo condonado» en la siguiente planilla abierta del trabajador o en su liquidación, con un descuento del mismo monto. El neto queda en cero y se calculan IGSS e ISR.
     - `gasto_no_deducible`: con aviso del riesgo ante el IGSS y la SAT, y marcado en la conciliación de la renta.
     - `pendiente_del_contador`.
     - Las condonaciones ya hechas no se recalculan. Antes de condonar se sigue proponiendo descontar el saldo en la liquidación (CT art. 99).
   - **Vale registrado por error (pregunta 1 del contador), también en PL-8c:** al anular un anticipo `vigente` sin movimiento de Bancos se pregunta «¿Se entregó el dinero al trabajador?».
     - «Sí»: es condonación.
     - «No»: es `reversion` (partida contraria a la de entrega), sin aviso de salario y sin ingreso afecto.
     - El control no cambia en ninguno de los dos casos: permiso `planilla.anticipos.condonar`, separación de funciones, motivo obligatorio, y la respuesta queda en la auditoría.
     - Esto precisa §31.5 punto 1, que era decisión del representante y no del dueño. Allí se aceptaba que «el contador descarta el aviso». Con la variable en `ingreso_afecto_en_planilla`, un vale duplicado se volvería salario afecto de forma automática, y eso es pagar IGSS e ISR sobre dinero que no se entregó.
   - *Por qué:* hay que tratar lo correcto en lo legal y lo deducible. En la condonación hay dinero en juego, y nada se pierde en silencio.

3. **Beneficiario en las retenciones (hallazgos 2 y 5).**
   - Es una corrección fija, porque es obligación legal del depositario. `LineaParaElEvento` lleva el `beneficiarioTerceroId` del descuento, y el beneficiario entra en la **llave de agregación** de las líneas de `retenciones_a_terceros_por_pagar` (cumple A4, §34 decisión 3).
   - En los embargos, la llave lleva también el descuento (la orden), y la descripción de la línea lleva el número de orden. Así se separan dos procesos del mismo juzgado.
   - **Embargos nuevos:** el beneficiario es **obligatorio** al crear o editar un embargo, porque la orden siempre lo dice.
   - **Embargos ya existentes sin beneficiario, y préstamos o cuota sindical sin beneficiario:** la planilla no se bloquea, porque la retención es obligatoria aunque falte el dato. Hay aviso al aprobar, y la línea sin tercero aparece en la cuadratura como «retención sin beneficiario».
   - IGSS e ISR retenidos no llevan tercero en la línea, porque el acreedor sale del rol.
   - **Confidencialidad:** antes de unir, `seguridad` confirma cómo se oculta el tercero de las líneas de embargo en los reportes y auxiliares de Contabilidad para quien no tenga `planilla.embargos.ver` (P-14). El predeterminado es ocultar el nombre y dejar visible el total.
   - *Por qué:* los dos especialistas coinciden. Sin el auxiliar por beneficiario, el patrono puede terminar pagando dos veces. Se bloquea donde la ley no deja elegir (el embargo nuevo) y se avisa donde el riesgo es bajo.

4. **`liberar_al_pagar` y el monto legal (hallazgo 3).** Se cumple el punto 6 de la respuesta anterior y no se cambia.
   - «Pago completo» = lo pagado del período (antes, ahora, en el finiquito y lo que declare el saldo inicial) ≥ el **total legal del período** que calcula el motor de Planilla al pagar la prestación para esa relación o cadena: salario ordinario, promedio cuando varía y proporción del tiempo. Con la suspensión se usa la misma regla de proporción del motor. No se compara con lo provisionado ni con lo pagado.
   - Si se pagó menos, no se libera. Con la mitad pagada en diciembre tampoco se libera. Si se pagó más, el pago cuenta como completo y lo de más va al gasto.
   - Se aplica **solo al aguinaldo y al Bono 14**. Las vacaciones y la indemnización siguen con `ajuste_del_cierre` y con la regla de P-33 y §34.
   - **Para unir hay dos caminos válidos:**
     - (a) un puerto que entregue ese total del motor y reemplace `calculadoDelPeriodoCentavos`, con pruebas de salario que bajó, de promedio y de pago de la mitad;
     - (b) si el motor no lo da sin un cálculo nuevo, **quitar `liberar_al_pagar` de los valores aceptados** y dejar solo `ajuste_del_cierre` hasta tener el puerto.
   - Lo que no se une es una opción visible que no hace lo que promete.
   - Predeterminado: `ajuste_del_cierre` (C7), sin cambio. Lo único configurable por empresa es la elección entre las dos opciones; la definición de «completo» la fija la ley.

5. **Rol aparte para préstamos (pregunta 5 del contador).**
   - Se agrega el rol opcional `prestamos_y_deudas_de_empleados`, que usa `cuentas_por_cobrar_a_empleados` como alternativa. Por omisión es una sola cuenta.
   - El contador puede enlazar una cuenta propia para separar anticipos de salario y préstamos o deudas con el patrono.
   - *Por qué:* las dos prácticas existen y no cuesta ofrecerlo.

*Por qué, en general:* se aceptó lo que recomendaron los especialistas porque es lo correcto en lo legal y lo contable y lo conservador con el dinero y los impuestos. Las anulaciones son partidas contrarias y ningún registro ya hecho se toca. Se bloquea solo donde la ley no deja elegir o donde se pierde dinero; en lo demás, avisos. Lo que admite más de una práctica queda configurable por empresa con estos valores como predeterminado.

*Pendiente (no bloquea la unión):*
- PL-8c: la variable `tratamiento_de_condonacion` y la pregunta «¿se entregó el dinero?».
- El cotejo con el texto oficial de LAT arts. 21 num. 20, 68, 72 y 73; CT arts. 61, 88, 96, 97 y 99; Decreto 76-78 art. 1; Decreto 42-92 arts. 2 y 3, y C. de Comercio art. 368, antes de mostrarlos en pantalla.

**Programado (2026-12-16).**
- **Punto 1 (anticipos).** `DatosDelAnticipoEnElEvento` lleva `terceroId` y `cuentaBancariaId` (de `cuentaDelMovimiento`; nula sin banco). `eventos-de-anticipos.ts` arma los tres eventos (`publicarAnticipoPagado`, `publicarAnticipoYaEntregado`, `publicarAnticipoAnulado`) y lo usan `RegistrarAnticipo`, `PagarAnticipo`, `CrearDescuento` (formulario y Excel), `AnularDescuento` y `TerminarDescuento`. Contabilidad: `planilla-anticipos.ts` (`ReglaDeAnticipoDePlanillaPagado`: Debe `cuentas_por_cobrar_a_empleados` con el tercero / Haber el banco por su llave o `caja_general_de_planilla`; `ReglaDeAnticipoDePlanillaAnulado`: `reversion` es la cancelación `reversar` con la fecha de la anulación sobre el origen `planilla.anticipos`). Revisión de las entradas: un anticipo entra por `RegistrarAnticipo` (Bancos o efectivo), `PagarAnticipo` (por pagar), el formulario o Excel (`CrearDescuento` con clase `anticipo`: se informa como `efectivo_sin_banco` con la fecha de inicio del descuento como fecha de la entrega; lo anterior al inicio contable lo descarta Contabilidad como `anterior_al_inicio`) y la deuda con el patrono no informa nada. Prueba obligatoria: `contabilidad-hechos-anticipos-de-planilla.api.prueba.ts` (un anticipo de Bancos deja una sola partida y ninguna del movimiento).
- **Punto 2 (condonación).** `anticipo_anulado` con `tipo = condonacion` lo publica anular un anticipo vigente sin movimiento de Bancos (también el del formulario, que antes no publicaba nada) y terminar un anticipo con saldo. La regla lanza `CondonacionDeAnticipoPendiente` (código `condonacion_de_anticipo_pendiente`): el hecho queda `con_error`, visible en los hechos sin partida, con el texto «Condonación de anticipo pendiente de tratamiento», el tercero del trabajador y la fecha; **el monto no viaja ahí** (se ve en Planilla con `planilla.montos.ver`). La cuenta por cobrar no se mueve. El aviso `condonacion_puede_ser_salario` se mantiene.
- **Punto 3 (beneficiario).** `LineaParaElEvento` lleva `beneficiarioTerceroId`, `descuentoId` y `ordenDelEmbargo` (el expediente); la llave de agregación de las retenciones a terceros suma el beneficiario y, en los embargos, el descuento; la línea del evento trae `descripcion` («Embargo, orden X») y Contabilidad la pone en la línea con el tercero del beneficiario. Crear o editar un embargo sin beneficiario responde `embargo_sin_beneficiario` (400); el Excel de descuentos ganó la columna «Beneficiario» (por nombre del tercero). Aprobar devuelve `advertencias` con `retencion_sin_beneficiario` (sin cifras, sin bloquear) y la cuadratura de Contabilidad avisa «Retención sin beneficiario: N líneas».
- **Punto 4 (monto legal).** El motor no entrega el total legal del período para un pago de aguinaldo o Bono 14 de una planilla ordinaria (se paga con conceptos manuales, P-3) sin un cálculo nuevo, así que se tomó el camino (b): `planilla.contabilidad.sobrante_de_provision` solo acepta `ajuste_del_cierre`; se quitó `sobranteDeAnuales`, `AnualPagado` y el cálculo de `anualesPagados`. Lo que sobra de las provisiones de aguinaldo y Bono 14 queda para el ajuste del cierre; el finiquito sigue liberando (P-33).
- **Punto 5 (rol).** `prestamos_y_deudas_de_empleados` (opcional; sin enlace usa `cuentas_por_cobrar_a_empleados`), migración de Contabilidad `0016_pl_ct_rol_de_prestamos_y_deudas`. Hoy lo usa el faltante del retiro que se cobra al custodio; el anticipo de salario sigue en `cuentas_por_cobrar_a_empleados`.
- **Pendiente.**
  - **Puerto del monto legal** (motor de Planilla) para volver a ofrecer `liberar_al_pagar`, con pruebas de salario que bajó, promedio y pago de la mitad.
  - **Editar el monto de un anticipo ya informado:** resuelto (2026-12-16, «Revisión de PL-CT: confidencialidad del embargo…», abajo).
  - **Confidencialidad de los embargos en Contabilidad:** resuelta (2026-12-16, abajo).
  - **Deuda con el patrono:** su cobro ya se abona al mismo rol que la cargó (2026-12-16, abajo); su partida de origen sigue en PL-8c.
  - La fecha de la entrega de un anticipo del formulario es la de inicio del descuento: si el dato real difiere, el contador lo corrige con una partida manual.

#### Respuesta del representante del usuario (2026-12-16): revisión de PL-CT (confidencialidad del embargo, monto de un anticipo ya informado y deuda con el patrono)

**Base.** Tres hallazgos medios de la revisión. Dictaminaron `contador-guatemala` y `abogado-laboral-guatemala`. Coinciden en los hallazgos 1 y 3. En el 2 difieren solo en cómo tratar la subida del monto: el contador propone una entrega complementaria y el abogado, bloquearla. Nada se escala. El dueño puede revisarlo todo.

**Resumen de los dictámenes**
- **Contador: correcto con ajustes.**
  - Embargos:
    - se guardan el tercero y la orden, porque sin ellos se cae el auxiliar por beneficiario (C. de Comercio arts. 368 y 372; CT arts. 96 y 97);
    - sin `planilla.embargos.ver`, en lugar del nombre se ve una referencia corta y fija de la orden, y en la descripción «Embargo judicial», sin el expediente;
    - el total queda visible;
    - falta revisar el lado del pago.
  - Anticipo ya informado:
    - si se baja el monto, se publica la condonación de la diferencia como pendiente visible;
    - si se sube, recomienda (a) una entrega complementaria y acepta (b) el bloqueo con 422.
  - Deuda con el patrono:
    - el cobro debe abonar el mismo rol que se cargó (NIIF para las PYMES 11);
    - corregirlo completo y probar que el saldo queda en Q0 por tercero.
- **Abogado: correcto con ajustes.**
  - Embargos:
    - el tercero se conserva, porque prueba lo que entregó el depositario;
    - el nombre y el expediente revelan un proceso de familia y a veces a un menor (Ley PINA; Constitución art. 24), así que se ocultan en todos los lectores;
    - el beneficiario puede ser el juzgado (depósitos judiciales).
  - Anticipo:
    - subir el monto es entregar dinero nuevo, y sin vale es un descuento sin causa (CT art. 99), así que pide bloquear el cambio de monto hasta PL-8c;
    - bajarlo mezcla dos cosas: la reversión de un error y la condonación, que es salario (CT art. 88).
  - Deuda: su causa jurídica no es la del anticipo y se distingue siempre.
  - Pide que el descuento de un faltante exija que el trabajador reconozca la deuda.

**Decisiones** (1, 2 y 3 son condición para unir PL-CT)

1. **Confidencialidad del embargo en Contabilidad (P-14).**
   - **Lo que se guarda no cambia.** La línea conserva `beneficiarioTerceroId` y la orden en la llave de agregación (decisión 3 de la respuesta anterior). El expediente se queda en Planilla y en el evento solo se usa para la llave.
   - **Lo que se muestra sin `planilla.embargos.ver`:**
     - en lugar del tercero, «Beneficiario de embargo (reservado)» con una referencia opaca y fija por orden (por ejemplo «EMB-0003»), para que el auxiliar se vea separado por orden y cuadre;
     - la descripción es «Retención judicial», sin el número de expediente;
     - el monto y los totales del rol `retenciones_a_terceros_por_pagar` quedan visibles.
   - **Dónde se aplica:** en todos los lectores de Contabilidad:
     - diario, mayor y auxiliares;
     - el reporte y el auxiliar por tercero (también el del tercero que además es proveedor o cliente: sus líneas de embargo salen enmascaradas);
     - las exportaciones a Excel y PDF;
     - los hechos sin partida, la cuadratura («retención sin beneficiario» sin nombres) y la auditoría de las partidas.
   - **Exportación completa para la SAT, un juez o un auditor:** exige `planilla.embargos.ver`. Al contador externo o al auditor se le puede asignar ese permiso por rol.
   - **Ayuda del formulario del embargo:** dice que el beneficiario es «a quien se paga según la orden» y que puede ser el juzgado o el Organismo Judicial.
   - **Configurable:** no hay variable nueva. El control es el permiso `planilla.embargos.ver`, que cada cuenta asigna por rol. La regla de ocultar es fija, porque es un dato protegido y no una práctica que se pueda elegir.
   - **Condición para unir:** `seguridad` revisa en el código que el enmascarado cubra todos esos lectores. Con los dos dictámenes, el «cómo» ya queda definido y esa revisión cumple la confirmación que pedía la decisión 3.
   - **Pendiente, no bloquea:** el lado del pago (Bancos o Cuentas por pagar). Quien paga necesita el nombre y la cuenta. Mi recomendación:
     - en la pantalla de pago se ve el beneficiario, porque el cheque o la transferencia lo llevan;
     - nunca se ve el expediente;
     - en Contabilidad, la línea del pago que cancela la retención de un embargo se enmascara igual.
     - Si basta el permiso de pagar o hace falta `planilla.embargos.ver`, lo define `seguridad` en el paso que programe ese pago.
   - *Por qué:* los dos especialistas coinciden. Se conserva la prueba del depositario y se protege la intimidad de la familia y del menor. El total visible permite cuadrar sin conocer a nadie.

2. **Editar el monto total de un anticipo ya informado a Contabilidad.**
   - **Bajar el monto.** Sigue permitido con el permiso `planilla.anticipos.condonar`, la separación de funciones y el motivo obligatorio (§31.5 punto 2).
     - Ahora además publica `planilla.anticipo_anulado` con `tipo = condonacion` y `saldoCondonadoCentavos` igual a la diferencia. Si conviene un evento hermano de condonación parcial, el nombre lo decide `arquitecto-de-datos`.
     - En Contabilidad queda como hecho pendiente visible: «Condonación de anticipo pendiente de tratamiento». La cuenta por cobrar no se mueve, igual que en la anulación.
     - El caso «vale mal capturado, no se entregó el dinero» se separa en PL-8c, con la pregunta «¿se entregó el dinero?». Mientras tanto, el contador lo resuelve desde el pendiente.
   - **Subir el monto.** Se bloquea con 422 (código propuesto: `anticipo_informado_no_sube`) mientras el anticipo tenga su partida de entrega informada.
     - El mensaje indica que el dinero nuevo se registra como otro anticipo: un vale nuevo, con su pago, su separación de funciones y su partida.
     - Esto cambia mi decisión 3 del 2026-12-15 solo para los anticipos ya informados. Esa decisión era del representante, no del dueño, y ya sugería registrar el dinero nuevo como otro anticipo.
     - La deuda con el patrono, que no informa su origen hasta PL-8c, sigue como allí se decidió: motivo y `planilla.descuentos.aumento_de_deuda`.
   - **Sigue editable:** la cuota, el porcentaje y la fecha de inicio, con las reglas de §31.5.
   - **En PL-8c** se reabre la subida con un ajuste publicado, junto con la pregunta «¿se entregó el dinero?».
   - **Configurable:** nada nuevo. Siguen `planilla.anticipos.separacion_de_funciones` y `planilla.descuentos.aumento_de_deuda`. El bloqueo es fijo y temporal, porque es un control de integridad: sin él, la cuenta por cobrar queda con saldo acreedor.
   - **Pruebas:**
     - bajar el monto deja un hecho de condonación pendiente por la diferencia y la cuenta por cobrar no se mueve;
     - subir el monto de un anticipo informado da 422;
     - después de descontar todo, el saldo del trabajador en la cuenta queda en Q0.
   - *Por qué no la entrega complementaria (a):* supone que el dinero salió de caja y crea una contrapartida que nadie confirmó. El dueño prefiere lo conservador con el dinero, y un vale nuevo deja la prueba de la entrega (CT art. 99). El contador aceptó (b) como válida.

3. **Deuda con el patrono: se carga y se cobra contra el mismo rol.** Se corrige completo en PL-CT.
   - La línea del evento distingue la deuda con el patrono del anticipo de salario. Puede ser con la clase o con una naturaleza propia `deuda_con_el_patrono`; lo decide `arquitecto-de-datos`. El disfraz `naturalezaSinDetalleDeEmbargo` no cambia.
   - La regla `lineasDeDescuento` acredita la deuda a `prestamos_y_deudas_de_empleados`, o a `cuentas_por_cobrar_a_empleados` si ese rol no está enlazado, con el tercero del trabajador. El anticipo sigue en `cuentas_por_cobrar_a_empleados`.
   - El faltante cobrado al custodio sigue cargando `prestamos_y_deudas_de_empleados`. Cuando el custodio es trabajador, su tercero es el del trabajador (§27.4 punto 4), para que el auxiliar por tercero se cancele.
   - El `siFalta` del rol se queda como está, porque ya será verdad.
   - **Prueba:**
     - con el rol enlazado: faltante de Q500 cobrado al custodio que es trabajador, descontado en dos planillas, y saldo Q0 por tercero en la cuenta enlazada;
     - sin el rol enlazado: el mismo caso da Q0 en `cuentas_por_cobrar_a_empleados`.
   - **Configurable:** solo el enlace del rol, que ya existe (por omisión, una sola cuenta: decisión 5). «Se cobra contra donde se cargó» es fijo, porque así funciona la partida doble.
   - La partida de origen de una deuda registrada en Planilla, que no es un faltante, sigue en PL-8c.
   - *Por qué:* los dos especialistas coinciden y la corrección es pequeña. Con la alternativa mínima, el rol quedaría a medias.

4. **Reconocimiento de la deuda por el trabajador (pregunta del abogado).** Va en PL-8c y no bloquea la unión.
   - Variable nueva `planilla.descuentos.reconocimiento_de_deuda`: empresa e instalación, `auditada: true`.
     - **Predeterminado `exigir`:** para crear un descuento de deuda con el patrono (el faltante del custodio u otra deuda) se pide la constancia firmada por el trabajador (número o archivo) o la resolución que la reconoce.
     - **`avisar`:** se permite con el aviso `deuda_sin_reconocimiento`.
   - Sin reconocimiento, la deuda se queda como cuenta por cobrar a gestionar y no se descuenta en planilla.
   - *Por qué configurable:* el abogado lo pide fijo, pero el artículo exacto tiene certeza media y las dos prácticas existen. El predeterminado es el suyo, el más protector. Así lo dicen el principio del dueño (solo es fijo lo que la ley no deja elegir) y el criterio de que lo legal y conservador sea el predeterminado.

5. **Permiso de tesorería para pagar un embargo.** Lo define `seguridad` cuando se programe el pago de retenciones. Se toma la recomendación del punto 1.

*Por qué, en general:* se aceptó lo que recomendaron los especialistas porque es lo correcto en lo legal y lo contable. Donde difieren, se eligió lo conservador con el dinero. Ningún registro ya hecho se toca: la condonación queda como pendiente y la corrección va en un vale nuevo. Se bloquea solo donde se rompe la cuenta por cobrar o se perdería la prueba del patrono. Lo que admite dos prácticas queda configurable, con el valor protector como predeterminado.

*Pendiente (no bloquea la unión):*
- PL-8c: la subida del monto con un ajuste, la pregunta «¿se entregó el dinero?», `tratamiento_de_condonacion`, `reconocimiento_de_deuda` y el origen de la deuda con el patrono.
- El enmascarado en el pago del embargo (Bancos y Cuentas por pagar): `seguridad` ya lo dejó fijo el 2026-12-21 (ver abajo).
- El cotejo con el texto oficial de C. de Comercio arts. 368 y 372, Código Tributario art. 112, Constitución arts. 24 y 102, CT arts. 88, 96, 97 y 99 y Ley PINA antes de mostrarlos en pantalla.

**Programado (2026-12-16).**
- **Punto 1 (confidencialidad).**
  - *Cómo se oculta:* las líneas de contabilidad ganaron `permiso_de_lectura` y `referencia_reservada` (migración de Contabilidad `0017`, con una restricción de que van juntas). Planilla marca la línea de la retención de un embargo con `reserva` (`{ permiso: 'planilla.embargos.ver', referencia }`) y la descripción «Retención judicial»; el número de expediente ya no sale de Planilla (se quitó `ordenDelEmbargo`: la llave de agregación usa el descuento).
  - *La referencia:* `EMB-` más 8 caracteres hexadecimales de un hash del descuento (`referenciaDeEmbargo`): fija por orden y opaca. Decisión del programador en lugar de un número secuencial (sin migración de Planilla); la probabilidad de colisión entre órdenes de una empresa es despreciable.
  - *Quién lo levanta:* la unidad de trabajo fija `app.lecturas_reservadas` con los permisos de `PERMISOS_DE_LECTURA_RESERVADA` (`core/contratos/contabilidad.contratos.ts`; hoy solo `planilla.embargos.ver`) que tiene el usuario (`empresaActivaDe`), y la función `contabilidad.puede_ver_reserva(permiso)` (migración `0018`) los compara. Un módulo con otra lectura reservada la suma a esa lista.
  - *Dónde se aplica:* `infraestructura/persistencia/lectura-reservada.ts` (`terceroVisible`, `claveDelAuxiliar`, `nombreDelAuxiliar`, `reservaLevantada`) en la ficha de la partida (`terceroId` nulo y `referenciaReservada`), el libro del mayor y del auxiliar, el auxiliar por tercero (sin permiso, un renglón «Beneficiario de embargo (reservado) EMB-…» por orden, con su saldo; buscar por el tercero no encuentra sus líneas reservadas, aunque también sea proveedor), el filtro de partidas por tercero y la apertura. El diario, las impresiones en PDF y Excel y los estados usan esos mismos lectores. La auditoría de las partidas guarda la partida sin el tercero de las líneas reservadas (`partidaParaAuditoria`). Los hechos sin partida y la cuadratura no llevan nombres. Una prueba (`lectura-reservada.prueba.ts`) obliga a que un lector nuevo del tercero de una línea pase por esas expresiones.
  - *Pruebas:* `contabilidad-embargos-reservados.api.prueba.ts` (ficha, auxiliar con y sin permiso, búsqueda por tercero, mayor y diario, auditoría).
  - *Pendiente:* el enmascarado del pago del embargo (Bancos y Cuentas por pagar): hace falta `planilla.embargos.ver` además del permiso de pagar y la línea del pago lleva la misma reserva. La revisión de `seguridad` del enmascarado en el código se hizo el 2026-12-21 y cumple la condición para unir (ver «Respuesta del representante del usuario (2026-12-21)»).
- **Punto 2 (monto de un anticipo ya informado).** `EditarDescuento` publica `planilla.anticipo_anulado` (`condonacion`, por la diferencia) al bajar el monto de un anticipo, y el dominio rechaza subirlo con `AnticipoInformadoNoSube` (422, `anticipo_informado_no_sube`). Un anticipo con su pago registrado ya no se corregía (`anticipo_pagado_no_se_corrige`); la regla alcanza a los del formulario y Excel, que se informan al crearlos. Pruebas: `contabilidad-anticipos-editados.api.prueba.ts`. El nombre del evento no cambió (se reutiliza `anticipo_anulado`; si `arquitecto-de-datos` prefiere un hermano de condonación parcial, es un cambio de nombre).
- **Punto 3 (deuda con el patrono).** Decisión de `arquitecto-de-datos` tomada por el programador: la línea del evento lleva la naturaleza `deuda_con_el_patrono` solo hacia afuera (como el disfraz del embargo): el concepto sigue con la naturaleza `anticipo` y `LineaParaElEvento` trae `claseDeDescuento`. La llave de agregación también separa la deuda del anticipo aunque compartan concepto. Contabilidad la abona a `prestamos_y_deudas_de_empleados` con alternativa `cuentas_por_cobrar_a_empleados` y el tercero del trabajador. Pruebas: `contabilidad-deuda-con-el-patrono-de-planilla.api.prueba.ts` (con y sin el rol enlazado, saldo Q0 por tercero) y `eventos-de-planilla.prueba.ts`.
- **Puntos 4 y 5:** sin código; quedan en PL-8c y en el paso del pago de retenciones.
#### Respuesta del representante del usuario (2026-12-21): condición para unir PL-CT y hallazgos bajos

**Base.** Para unir PL-CT faltaba una condición: que `seguridad` revisara en el código el enmascarado del embargo (§34, decisión 1). Además había seis hallazgos bajos. Dictaminaron `seguridad` y `contador-guatemala`. Nada se escala al dueño. El dueño puede revisarlo todo.

**Resumen de los dictámenes**
- **Seguridad: se cumple la condición para unir.**
  - Revisó todo esto y está bien:
    - `app.lecturas_reservadas` es local de la transacción y sale de constantes. Un proceso sin contexto http queda enmascarado.
    - `contabilidad.puede_ver_reserva` es `security invoker`, tiene `search_path` fijo y no da `execute` a `public`.
    - Lectores enmascarados: ficha, diario, mayor, auxiliar y auxiliar por tercero, filtro y búsqueda (no hay oráculo, ni siquiera en el conteo), apertura, exportaciones y libros impresos, auditoría de las partidas, hechos y cuadratura.
    - La reversa conserva la reserva. La API y el Excel no aceptan `permisoDeLectura` ni `referenciaReservada` como entrada. Ningún otro módulo lee las líneas.
  - Hallazgos:
    - **Medio (1):** una línea **manual** con el beneficiario en `retenciones_a_terceros_por_pagar` queda sin reserva. Hoy la retención solo se cancela así, y quien no tiene el permiso ve al beneficiario junto a su EMB-.
    - **Bajo (2):** la prueba `lectura-reservada.prueba.ts` solo busca un texto literal y en una carpeta.
    - **Bajo (3):** la EMB- es un hash sin llave y usa `''` si falta el descuento.
    - **Bajo (4):** el `motivo` de la auditoría de los recursos sensibles queda visible.
    - **Bajo (5), riesgo residual aceptado:** cruzando montos se puede saber qué trabajador está embargado, pero no quién es el beneficiario ni el expediente.
  - Pago del embargo: hace falta `planilla.embargos.ver` además del permiso de pagar, y la línea del pago lleva la misma reserva. Es fijo.
- **Contador: correcto con ajustes. Nada de lo suyo bloquea.**
  - El enmascarado no cambia saldos. Pide que la prueba compare el total del auxiliar con permiso y sin él.
  - Retención sin beneficiario: aviso al aprobar y bloqueo al pagar.
  - Beneficiario obligatorio en el formulario del embargo.
  - Pago parcial del IGSS: hoy no existe. Si llega a existir, la cuota laboral se aplica primero.
  - `detalle_de_sueldos_por_pagar`: el pago debe repetir el detalle con que se aprobó.
  - Fecha del anticipo: la de la entrega del dinero, no la del inicio del descuento (NIIF para las PYMES 11).
  - Referencia EMB-: debe ser única por empresa.
  - Cotejo de artículos:
    - LAT art. 23 lit. f, LAT art. 21 num. 20 y Ley del IVA art. 3 num. 6: correctos. Se cotejaron con fuentes secundarias; antes de mostrarlos en pantalla hay que cotejar la redacción literal con el Diario de Centro América.
    - Decreto 76-78 (arts. 1, 2 y 4) y CT arts. 86, 97, 99, 133 y 260: los coteja el abogado.

**Revisión de `seguridad` (2026-12-21).** El enmascarado cubre la ficha, el diario, el mayor, el auxiliar, el auxiliar por tercero, el filtro y la búsqueda, la apertura, las exportaciones y los libros impresos, la auditoría de las partidas, y los hechos y la cuadratura. **Se cumple la condición para unir PL-CT.** Se quita de los pendientes de «Programado (2026-12-16)».

**Decisiones**

1. **La línea manual con el beneficiario del embargo hereda la reserva (hallazgo medio 1).**
   - **Regla:** si una línea manual usa una cuenta y un tercero que ya tienen líneas reservadas, hereda la reserva con la referencia de la orden.
     - Quien tiene `planilla.embargos.ver` elige la orden en el formulario.
     - Quien no tiene el permiso recibe un rechazo **genérico**, que no confirma que ese tercero sea beneficiario de un embargo.
     - El índice y la forma de elegir la orden los diseña `arquitecto-de-datos`.
   - **Cuándo:** no bloquea la unión de PL-CT. Es requisito del paso que programe el pago de retenciones (Bancos o CxP) y debe estar programado antes de que una empresa real registre embargos. Mientras tanto, la ayuda del formulario de la partida manual avisa que una retención judicial se cancela desde su pago.
   - **Configurable:** no. Es un dato protegido (Constitución art. 24; Ley PINA), no una práctica que se elija.
   - *Por qué:* no hay clientes todavía, así que no se frena el paso. Aun así es la misma exposición que la decisión 1 del 2026-12-16 mandó cerrar en todos los lectores.
2. **`motivo` de la auditoría en recursos sensibles (hallazgo bajo 4).**
   - **Predeterminado:** `FiltroDeAuditoriaSensible` también oculta el `motivo` sin el `permisoParaVer` del recurso. En su lugar muestra «Motivo reservado». Lo demás de la entrada (quién, cuándo, acción) sigue visible para el control.
   - **Además:** el campo del motivo, al anular un embargo o reversar una partida reservada, lleva la ayuda «No escriba datos del proceso ni nombres».
   - **Configurable:** no hay variable. El control es el permiso por rol que ya existe.
   - **Cuándo:** va en el mismo paso que la decisión 1. Es un cambio pequeño de `core/bitacora`, con prueba en `lectores-de-auditoría`.
   - *Por qué:* la decisión 1 del 2026-12-16 pidió ocultar en todos los lectores, y un texto libre no se controla solo con una ayuda.
3. **Prueba que vigila a los lectores del tercero (hallazgo bajo 2).**
   - Ampliar `lectura-reservada.prueba.ts`:
     - recorrer todo `servidor/src`;
     - marcar también `tercero_id` dentro de `sql` y todo `select()` sin columnas sobre `lineasDePartida`;
     - impedir que un caso de uso arme un `PartidaDto` desde la entidad.
   - Agregar a `contabilidad-embargos-reservados.api.prueba.ts` la comparación del total del auxiliar con permiso y sin él (pedido del contador).
   - **Cuándo:** va en el mismo paso que la decisión 1.
   - El `REVOKE SELECT (tercero_id)` con lectura por vista queda como defensa futura y lo evalúa `arquitecto-de-datos`.
4. **Referencia EMB- (bajo 3 de seguridad y 6 del contador).**
   - **Única por empresa:** con restricción y reintento, o con un número por empresa.
   - **Sin valor de respaldo:** un embargo sin `descuentoId` lanza un error de invariante.
   - **Formato:** HMAC con un secreto de la instalación, o número secuencial por empresa. Lo decide `arquitecto-de-datos` antes de la primera empresa real, porque un cambio de formato solo se aplicaría a las líneas nuevas y no se reescriben las ya registradas.
   - **Configurable:** no.
5. **Retención sin beneficiario.**
   - **Al aprobar:** queda el aviso `retencion_sin_beneficiario`, que no bloquea. El cliente debe mostrarlo (pendiente de PL-6c o PL-8c: `usar-ventanas-de-planilla.ts` hoy ignora las `advertencias`).
   - **Al pagar esa retención:** el paso del pago exige el beneficiario y bloquea, porque no se puede pagar a nadie.
   - **Configurable:** no.
   - *Por qué:* aviso cuando el riesgo es bajo y bloqueo cuando se pierde dinero.
6. **Beneficiario obligatorio en el formulario del embargo (PL-8c).**
   - Ya estaba decidido (2026-12-16, punto 1). La ayuda dice que puede ser el juzgado o el Organismo Judicial.
   - **Configurable:** no.
7. **Pago parcial de la declaración del IGSS.**
   - **Ahora:** sigue prohibido, igual que en PL-10. La boleta es por el total y `HechoIncompleto` es correcto.
   - **Si se habilita** (por ejemplo, un convenio por mora): se planifica entonces con el orden cuota laboral → patronal → IRTRA → INTECAP, con el resto como pasivo pendiente y los recargos aparte.
   - **Configurable:** cuando exista, el orden será configurable por empresa, con ese predeterminado.
   - *Por qué:* no hay un caso real, y la cuota laboral es dinero retenido al trabajador.
8. **Cambio de `detalle_de_sueldos_por_pagar` con planillas aprobadas sin pagar.**
   - **Al cambiar la variable:** si hay planillas aprobadas sin pagar, se **avisa** y se listan. No se bloquea.
   - **Valor guardado:** la planilla aprobada guarda el valor con que se aprobó, en ella o en su evento. El pago usa ese valor, así que el cambio vale solo para las planillas que se aprueben después.
   - **Cuándo:** va con el punto 10 de §34 («guardar el detalle de cada movimiento»).
   - **Predeterminado:** sigue `por_trabajador`, a nivel empresa y auditada.
   - *Por qué:* no cambia registros ya hechos. Es un error de presentación del auxiliar y no se pierde dinero, así que basta un aviso.
9. **Fecha de entrega de un anticipo (PL-8c).**
   - La pregunta «¿se entregó el dinero?» pide también la fecha de entrega.
   - **Predeterminado:** la fecha que capture el usuario y, si no la da, la del movimiento de Bancos.
   - **Configurable:** no (NIIF para las PYMES 11.12).
   - Hasta PL-8c sigue la limitación conocida: la fecha es la de inicio del descuento y el contador la corrige con una partida manual.
10. **Riesgo residual aceptado (bajo 5 de seguridad):** sin cambios ahora.
11. **Cotejo de artículos.**
    - **Cotejadas** (con fuentes secundarias): LAT art. 23 lit. f, LAT art. 21 num. 20 y Ley del IVA art. 3 num. 6. Falta el cotejo literal antes de mostrarlas en pantalla.
    - **Pasan a `abogado-laboral-guatemala`:** Decreto 76-78 (arts. 1, 2 y 4) y CT arts. 86, 97, 99, 133 y 260.
    - No bloquea.

*Por qué, en general:* se tomaron las recomendaciones de los dos especialistas. La condición para unir quedó cumplida con el dictamen de `seguridad`, y lo pendiente se agrupa en el paso del pago de retenciones para no alargar PL-CT ni crear otro cuello de botella. Lo que protege datos personales es fijo. Se avisa donde el riesgo es bajo y se bloquea donde se paga dinero. No se cambia ningún registro ya hecho.

*Pendiente (no bloquea la unión):*
- **Paso del pago de retenciones** (Bancos o CxP), que debe estar antes de que una empresa real registre embargos:
  - decisiones 1, 2 y 3;
  - el permiso `planilla.embargos.ver` más el de pagar;
  - la línea del pago reservada;
  - el bloqueo al pagar una retención sin beneficiario.
- **Antes de la primera empresa real:** decisión 4 (`arquitecto-de-datos`).
- **PL-6c o PL-8c:** mostrar las `advertencias` al aprobar.
- **PL-8c:** decisiones 6 y 9.
- **Punto 10:** decisión 8.
- **Cotejo de artículos:** lo que pasó a `abogado-laboral-guatemala` (decisión 11).

**Programado en esta tanda (2026-12-21).** Con su prueba:
- Decisión 4, «sin valor de respaldo»: `referenciaDeEmbargo` lanza un error de invariante si falta el `descuentoId` (`eventos-de-planilla.prueba.ts`). La unicidad y el formato quedan para `arquitecto-de-datos` (no se pueden resolver con un índice: una orden se repite legítimamente en cada planilla).
- Decisión 1, «mientras tanto»: el formulario de la partida manual (`FormularioDePartida.vue`) avisa que una retención judicial se cancela desde su pago.
- Todo lo demás de la respuesta queda como pendiente en la tabla de pasos (PL-8b, PL-8c, PL-6c, PL-CT/punto 10).
- **Unión con la base `241c4370`** (2026-12-21): las migraciones de Planilla de esta rama pasaron a la `0050` a la `0054` y se anotó en la sección «Unión con la base» (arriba). Los números de Contabilidad no cambian (`0015` a `0018`).

#### Respuesta del representante del usuario (2026-12-21), PL-CT: embargo que llega desde la condición del trabajador

**Respuesta del representante del usuario (2026-12-21), PL-CT: embargo que llega desde la condición del trabajador.**

Problema: la API y la importación de Excel dejaban poner EMB_JUDICIAL, EMB_ALIMENTOS o un concepto propio con naturaleza de embargo en la condición, aunque el editor no los ofreciera. La línea resultante no tiene descuento programado, y al aprobar, `referenciaDeEmbargo` lanzaba un `Error` genérico. Resultado: un 500 que dejaba sin aprobar toda la planilla.

**Decisión, opción (a):**
1. `motivoDeNoAsignar` rechaza en la condición, siempre (también si el concepto ya estaba asignado), todo concepto con naturaleza `embargo_judicial` o `embargo_alimentos`. La regla va por naturaleza, no por código. El rechazo es un ErrorEsperado 422 con código propio y el mensaje «Los embargos se registran en Descuentos, con su orden judicial». Vale igual en el formulario, la API y la importación de Excel, donde sale como error de su fila y columna.
2. Si una condición ya guardada tiene un embargo, el **cálculo** (para verlo antes) y la aprobación responden un ErrorEsperado 422 (por ejemplo `planilla.embargo_sin_orden`) que nombra al trabajador y al concepto. Nunca responden un 500. El mensaje no lleva juzgado, expediente ni beneficiario, para mantener la reserva de P-14.
3. No se vuelve a la referencia EMB- compartida, porque juntaría órdenes distintas y rompería la prelación y el auxiliar.
4. **Fijo y no configurable por empresa.** La ley solo admite un embargo por orden judicial (CT arts. 96 y 97; CPCyM art. 523 y siguientes), y los límites y la prelación necesitan cada retención unida a su orden. Lo que la ley deja abierto ya es configurable por instalación (`planilla.embargos.*`, C12 y P-14). No hay migración de datos porque no hay clientes.
5. Pruebas:
   - rechazo 422 en la API, con EMB_JUDICIAL y con un concepto propio de naturaleza embargo;
   - error en su fila al importar;
   - una condición con embargo sembrada en la base da 422, y no 500, al calcular y al aprobar;
   - el mensaje no expone datos de la orden.

**Por qué:** el diseño ya decía que los embargos van en la ficha de Descuentos de PL-8c y no en la condición. Esta decisión hace que el servidor cumpla esa regla, que hasta ahora solo cumplía el cliente. Se bloquea porque se rompe un control legal y de permisos, y se evita que un solo dato frene el pago de todos (CT art. 92).

**Resumen de los dictámenes:**
- **contador-guatemala:** la opción (a) es la correcta. La (b) sola es el mínimo y queda corta. Volver a la referencia EMB- compartida es incorrecto. La regla va por naturaleza y no se configura por empresa.
- **seguridad:** hay validación solo en el cliente (CWE-602) y una denegación de servicio por un dato guardado (CWE-754), las dos de gravedad media. Recomienda (a), más el 422 al calcular para los datos que ya existen, sin datos de la orden en el mensaje. El bloqueo debe ser fijo.
- **Pregunta de seguridad, respondida:** no hay un caso real de un descuento con naturaleza de embargo que no venga de una orden judicial. Los anticipos y préstamos tienen sus propias naturalezas y entran por Descuentos.

**Programado (2026-12-21).** Con su prueba:
- `EmbargoEnLaCondicion` (422, `embargo_en_la_condicion`) en `motivoDeNoAsignar` y `exigirConceptosAsignables` (`conceptos-de-condicion.prueba.ts`; API en `planilla-embargos-en-la-condicion.api.prueba.ts`, con EMB_JUDICIAL y un concepto propio).
- `EmbargoSinOrden` (422, `embargo_sin_orden`): `CalculadorDeLaPlanilla` lo lanza al calcular una planilla que no es complementaria (persona y concepto por su código, de `PersonaParaCalcular.nombre`), y `ArmadorDelEventoDeLaPlanilla.aprobada` lo lanza si una línea de embargo no trae descuento programado (`ConsultasDeRecibos.embargosSinOrden`).
- La importación de Excel de trabajadores no trae conceptos de condición, así que no hay fila que rechazar hoy; si una importación futura los admite, pasa por el mismo `exigirConceptosAsignables` y el error sale por fila y columna.

## 34. PL-8c programado (2026-12-15)

Solo cliente (salvo el anticipo sin medio de pago de §34.2, que cambia `RegistrarAnticipo`; sin migraciones). Es administración: la lista lleva Excel (importar y exportar, solo con
`planilla.montos.ver` y `planilla.embargos.ver`, igual que el servidor).

- **Dónde está.** Una sola pieza, `PanelDeDescuentos`, sirve a dos pantallas: «Descuentos» (`/planilla/descuentos`, menú de
  Administración, `planilla.descuentos.ver`; busca por persona, clase, juzgado o expediente) y la sección «Descuentos» de la ficha de
  la persona (la persona ya viene elegida). Las rutas viven en `descuentos-del-modulo.ts`.
- **Filtros.** Clase y estado exacto los filtra el servidor; «Vigentes y por pagar» (por omisión) y el texto, la pantalla. Un
  anticipo por pagar se anuncia arriba a quien puede pagar («Hay N anticipos por pagar»).
- **Acciones por estado y permiso** (`acciones-de-descuento.ts`, con pruebas): vigente se corrige, se termina y se anula; por pagar se
  paga o se anula; terminado o anulado solo ofrece «Registrar otro igual» (copia los datos con fecha de hoy: el movimiento
  contrario de §31.1.1 punto 3, sin tocar lo cerrado). Escribir exige además `planilla.montos.ver` (como el servidor); los embargos,
  `planilla.embargos.ver`.
- **Formulario.** Los campos salen según la clase (`camposDeLaClase`): embargos con juzgado, expediente y fecha de notificación
  obligatorios, quién recibe, alimentos atrasados y lo que alcanza la orden; voluntarios con la autorización escrita obligatoria;
  anticipo con la autorización solo para un plazo menor. **Monto total obligatorio** para `anticipo` y `deuda_con_el_patrono`, con el
  motivo de por qué (§31.6). La **ayuda de la clase** aparece al elegirla; la de `deuda_con_el_patrono` dice que cada préstamo, vale de
  tienda o daño es un descuento propio con su monto y su documento, que no se puede obligar a comprar en la tienda y que un daño solo
  vale con la aceptación escrita o una sentencia (art. 61). Al corregir un anticipo o una deuda aparece el «Motivo del cambio»
  (obligatorio si baja el monto total; lo decide el servidor).
- **Anticipo con su pago.** «Registrar y pagar anticipo» pide persona, monto, cuota (dice en cuántas planillas queda), la forma
  (transferencia, cheque o efectivo sin banco; sin Bancos activo o sin permiso solo efectivo) y de dónde sale; antes de enviar
  confirma con un resumen del dinero. El envío lleva siempre la clave de idempotencia (la misma si el contenido no cambió). Si el
  servidor deja el anticipo «por pagar» (separación de funciones o aprobación de Bancos), la pantalla lo dice y otra persona lo paga
  con «Pagar». Los avisos del servidor (`registra_y_paga`, `requiere_aprobacion_en_bancos`, `condona_quien_registro`,
  `condonacion_puede_ser_salario`) se muestran como avisos informativos.
- **Terminar y anular** piden un motivo de 10 a 300 letras y explican qué va a pasar: lo ya descontado se queda; un saldo de anticipo o
  deuda se condona (hace falta el permiso y el aviso de IGSS e ISR); anular un anticipo pagado por Bancos anula su movimiento. El
  servidor decide si procede y su mensaje se muestra tal cual.
- **Avisos de embargos en la planilla.** `embargo_sin_minimo_conocido` y `embargo_fijado_excede_limite` salen **destacados** (borde rojo,
  primero y con qué hacer) en la pestaña de avisos; los demás avisos de embargos (`embargo_sin_margen`, `embargo_excede_limite`,
  `neto_bajo_minimo_por_embargo`, `configuracion_de_embargos_no_permitida`, `embargo_fijado_desplaza_prelacion`) salen como «revisar». Al
  aprobar, la ventana los lista y, con `recibosConEmbargoFijadoSobreElTope` mayor que cero, avisa que no se puede aprobar y deshabilita
  el botón (el servidor lo rechaza igual).
- **Todo lo que depende de la configuración lo decide el servidor.** Ninguna variable de `planilla.embargos.*` ni de
  `planilla.anticipos.*` es pública: la pantalla no las lee ni adivina la base, la combinación, la separación de funciones ni el plazo del
  anticipo. Muestra lo que el servidor responde (cuota, estado, avisos y errores). Los textos de ayuda de embargos no citan porcentajes
  porque dependen de la configuración de la empresa; la configuración de embargos se cambia en la pantalla de Configuración del
  módulo.
- **Pruebas** (`composables/descuentos/*.prueba.ts` y `avisos-de-recibo.prueba.ts`): campos y errores por clase, datos que se envían, anticipo y
  su pago, filtros, acciones por estado y permiso, textos y resúmenes, avisos de embargos.

**Correcciones tras la revisión de Opus (2026-12-15).** Cuota vacía del anticipo: la ayuda dice «Vacía: el monto se reparte en al menos
cinco planillas (CT art. 99). Solo se descuenta en menos planillas, o todo en la primera, si el trabajador lo pidió por escrito (marque la
autorización)»; el resumen previo al pago dice siempre el plan (con cuota, la cuota y el número de planillas; sin cuota, «al menos cinco
planillas» o «la primera planilla» con la autorización); la pantalla no calcula «monto entre 5» porque `planilla.anticipos.periodos_minimos`
no es pública; tras registrar se muestra el plan que devuelve el servidor. Forma de pago inicial (`formaInicialDePago`): efectivo sin
banco si Bancos no está activo o el usuario no ve cuentas en quetzales ni chequeras; si no, transferencia. Mientras PL-8d no esté en main,
la ventana exige la autorización escrita también en `deuda_con_el_patrono`. Con pruebas de cada punto.

**Respuesta del representante del usuario (2026-12-15) sobre la revisión de PL-8c**

Resumen de los dictámenes:
- **Abogado laboral.** El servidor aplica bien el CT art. 99. La ayuda «vacía = todo en la primera planilla» enseña lo contrario de la ley y debe corregirse antes de unir. El resumen debe decir siempre el plan de descuento; mejor si lo calcula el servidor. Pagar en efectivo es lícito si queda el recibo con firma o huella. Pide una fila nueva PL-8d con este orden: subtipo y constancia (los daños solo con aceptación escrita o sentencia, art. 61, regla fija), luego el abono, luego vale_del_periodo y al final las variables y los reportes. `deuda_con_el_patrono` no debe usarse con una empresa real hasta que exista la constancia.
- **Contador.** Está de acuerdo con la ayuda, el resumen y la forma de pago inicial. Por subtipo: el `prestamo` es una CxC sin IVA. La `tienda_o_comisariato` es una venta: lleva IVA, se factura en Ventas y la constancia guarda el número del documento. Los `danos` son una indemnización sin IVA. Pide separar el **abono** (el trabajador devuelve: débito a caja o bancos, crédito a la CxC) del **reintegro** (se le descontó de más: cuenta por pagar al trabajador; no es salario). Sobre la condonación (LAT art. 68, certeza media-alta): es renta del trabajo. Predeterminado `ingreso_afecto_en_planilla` por el monto bruto; la otra opción es `solo_aviso`. Recomienda no ofrecer «no afecto» hasta que el abogado descarte el IGSS. Pide un reporte de condonados con monto, quién, motivo, tratamiento y planilla.

Decisiones:

1. **Cuota vacía del anticipo (hallazgo 1). Decidida.**
   - La ayuda y el comentario de `EdicionDeAnticipo.cuota` dirán: «Vacía: el monto se reparte en al menos cinco planillas (CT art. 99). Solo se descuenta en menos planillas, o todo en la primera, si el trabajador lo pidió por escrito (marque la autorización)».
   - El resumen previo al pago dice siempre el plan:
     - con cuota: la cuota y el número de planillas;
     - sin cuota: «en al menos cinco planillas», o «en la primera planilla» si marcó la autorización.
   - La pantalla no calcula «monto entre 5». `planilla.anticipos.periodos_minimos` no es pública, la empresa puede subirla y §34 manda no adivinar la configuración.
   - Después de registrar, se muestra el plan que devuelve el servidor (cuota y número de planillas).
   - PL-8d agrega la vista previa del plan en el servidor, para mostrarlo antes de confirmar.
   - Se confirma la regla fija de §31.2 punto 3. Para descontar en menos de cinco períodos hace falta la autorización escrita del trabajador. El art. 99 admite que el trabajador, «por su voluntad», pague en menos; con eso queda cumplida la consulta del contador al abogado. La empresa solo puede subir el mínimo (≥ 5).
   - Por qué: no se promete al trabajador un plan distinto del que aplica el servidor, y la ley no deja elegir.
   - Se corrige antes de unir PL-8c, con su prueba.

2. **Forma de pago inicial (hallazgo 2). Decidida.**
   - `pagoVacio()` abre en `efectivo_sin_banco` si Bancos no está activo o si el usuario no ve ninguna cuenta en quetzales ni chequera.
   - En los demás casos abre en `transferencia`.
   - Lleva prueba de los dos casos.
   - En PL-8d, el anticipo pagado en efectivo sin banco deja la misma constancia de entrega (firma o huella) y con la misma configuración que la entrega en efectivo de PL-9 (§22, §27). No se crea otra regla.
   - El asiento futuro va contra caja, nunca contra banco.
   - Por qué: Arrancar se vende a cualquier empresa y la finca de referencia paga en efectivo. Así se trabaja rápido y sin errores falsos.
   - Se corrige antes de unir.

3. **Lo que PL-8c deja sin hacer (hallazgo 3). Decidida.**
   - La fila PL-8c queda «hecho en parte (2026-12-15): lo pendiente de §34 pasa a PL-8d y PL-8dc».
   - Se agregan dos filas a la tabla de §16.
   - **PL-8d (backend)**, depende de PL-8. Antes, `arquitecto-de-datos` planifica el modelo: columnas de subtipo y constancia, y la tabla o forma del abono y del reintegro. Orden:
     - a) subtipo (`prestamo`, `tienda_o_comisariato`, `danos`) y constancia obligatorios en `deuda_con_el_patrono`, como regla fija del dominio y en la importación;
     - b) abono y reintegro;
     - c) `vale_del_periodo` con `planilla.anticipos.vales_del_periodo` (empresa, `false` por omisión, §31.2) y el aviso `vale_excede_devengado`;
     - d) `planilla.anticipos.periodos_minimos` y la vista previa del plan;
     - e) `planilla.descuentos.aumento_de_deuda` e `inicio_de_cobro_lejano` (§31.5, con los predeterminados ya fijados);
     - f) `planilla.anticipos.tratamiento_de_condonacion`;
     - g) los tres reportes de condonados y de lo registrado y pagado por la misma persona;
     - h) la constancia del efectivo del punto 2.
   - **PL-8dc (frontend)**: las pantallas de lo anterior. Depende de PL-8d y PL-8c.
   - Se anota en `docs/PLAN.md`.
   - Mientras PL-8d no esté en main, la ventana exige la autorización escrita (constancia) también en `deuda_con_el_patrono`.
   - **Condición:** PL-8d debe estar en main antes de que una empresa real use Planilla con `deuda_con_el_patrono`. Hoy no se bloquea porque no hay clientes.
   - Por qué: una regla fija de integridad legal no puede quedar sin dueño en la tabla de pasos, y los dos especialistas coinciden. No hay clientes, así que no se frena la unión.

4. **Subtipos de `deuda_con_el_patrono`. Decidida (regla fija, en PL-8d).**
   - `danos`: solo con aceptación escrita del trabajador o sentencia (CT art. 61). Ninguna empresa lo puede apagar.
   - `tienda_o_comisariato`: exige el número del documento de venta. El IVA y la factura son de Ventas, no de Planilla. La ayuda recuerda que no se puede obligar a comprar en la tienda (art. 62).
   - `prestamo`: constancia firmada y sin intereses (art. 99).
   - Por qué: es ley, no preferencia, y aquí se pierde dinero del trabajador.

5. **Abono y reintegro. Decidida (en PL-8d).**
   - Son dos movimientos con nombre propio. Ninguno es un «descuento negativo».
   - **Abono**: el trabajador devuelve dinero; baja el saldo y, si llega a cero, termina el descuento sin condonar.
   - **Reintegro**: se le descontó de más; es una cuenta por pagar al trabajador. No es salario, no lleva IGSS ni ISR y no toca planillas ya aprobadas.
   - Cada uno pide motivo, se audita y tiene su permiso asignable. El arquitecto propone los nombres; por ejemplo, `planilla.anticipos.abonar` y `planilla.descuentos.reintegrar`.
   - Cómo se paga el reintegro: variable de empresa `planilla.descuentos.forma_de_reintegro`.
     - `en_planilla` (predeterminado): una línea no afecta en la siguiente planilla abierta.
     - `por_bancos`.
   - Por qué: no se cambian registros cerrados, y no se fuerza a «condonar» lo que en realidad se devolvió.

6. **Tratamiento de la condonación. Decidida (en PL-8d).** Es lo que ya se acordó en §31.4 punto 3 para cuando dictaminara el contador.
   - Variable `planilla.anticipos.tratamiento_de_condonacion` (cuenta y empresa, `auditada: true`), con dos valores:
     - **`ingreso_afecto_en_planilla`** (predeterminado): ingreso afecto por el monto condonado bruto en la siguiente planilla abierta de la persona; si ya terminó, va a la liquidación o a una planilla complementaria;
     - **`solo_avisar`**: sigue el aviso `condonacion_puede_ser_salario` y el contador lo registra a mano.
   - El valor `no_afecto` de §31.4 queda fuera hasta que `abogado-laboral-guatemala` descarte que el IGSS trata la condonación como salario.
   - Las condonaciones ya hechas no se recalculan.
   - Al terminar la relación se propone primero descontar el saldo en la liquidación (art. 99, dentro del art. 97).
   - El reporte «Anticipos terminados con saldo (condonados)» muestra monto, quién, motivo, tratamiento aplicado y la planilla del ingreso afecto.
   - Por qué: el contador confirmó que es renta del trabajo (LAT art. 68) y el abogado, que probablemente afecta al IGSS. Es lo conservador con los impuestos y queda configurable por empresa.

**Para unir PL-8c:** se cumplen los puntos 1 y 2, con sus pruebas, y la fila queda «hecho en parte».

**Pendiente sin bloquear:**
- el cotejo de los arts. 61, 62, 96, 97 y 99 con el Diario de Centro América;
- el texto oficial de los arts. 21 y 22 de la LAT para la deducibilidad;
- P-29, que sigue siendo del dueño.

**Pendiente (no hecho en este paso; los puntos de subtipo, abono, vale y reportes pasan a PL-8d y PL-8dc):**

- **Subtipo y constancia de `deuda_con_el_patrono` (§31.1.1 punto 2).** El servidor aún no tiene esos campos; la pantalla ya trae la ayuda
  de la clase, pero el subtipo (`prestamo`, `tienda_o_comisariato`, `danos`) y la constancia obligatoria (con el archivo opcional) se
  agregan cuando el servidor los acepte (paso de backend nuevo).
- **Abono por devolución (§31.4 2 d) y movimiento contrario con abono.** Hoy solo existe «Registrar otro igual»; el abono necesita su caso de uso
  en el servidor.
- **`vale_del_periodo` y `planilla.anticipos.vales_del_periodo`** (§31.6, L-2): el servidor aún no tiene la forma ni la variable.
- **Reportes** «Anticipos y deudas condonados (total o parcial)», «Anticipos registrados y pagados por la misma persona» y «Anticipos
  terminados con saldo (condonados)», y las variables `aumento_de_deuda` e `inicio_de_cobro_lejano`: dependen del servidor.
- **Elegir el concepto** del descuento (`otro_voluntario` toma el activo de su naturaleza; si el servidor responde que ninguno sirve, hoy solo
  se ve el mensaje).
- **Mostrar el beneficiario por su nombre** al corregir (el servidor devuelve solo el id): hoy se avisa que ya tiene uno.
- Cuando el servidor diga qué acciones caben, cambiar las que hoy salen por estado y permiso por lo que responda.
- Prueba en el navegador de punta a punta (`pruebas-qa`) de registrar, pagar, terminar y anular, y de los avisos al aprobar.

### 34.1 Hallazgos de la revisión de PL-8c (2026-12-16)

**Respuesta del representante del usuario (2026-12-15), hallazgos de la revisión de PL-8c**

Dictámenes:
- **abogado-laboral-guatemala:** en el embargo común, quien retiene actúa como depositario. Entrega lo retenido a quien manda la orden (depósito judicial a la orden del juzgado o el embargante) y responde de lo que retuvo y no consignó (CT arts. 96 y 97, práctica procesal). El beneficiario importa en las dos clases de embargo y no debe ser obligatorio al registrar. Si el trabajador devuelve el saldo de un anticipo, es un pago voluntario anticipado (CT art. 99) y se registra como abono, no como condonación. El efectivo con Bancos activo es una cuestión de control interno, no legal: solo pide que no quede un anticipo que nadie pueda pagar.
- **contador-guatemala:** lo retenido es un pasivo con un acreedor concreto. Sin beneficiario, `pago_de_retencion_a_tercero` no se concilia por acreedor (NIIF para pymes, secciones 2 y 11). La regla de P-5 y §3.12 (`efectivo_sin_banco` solo sin Bancos) es correcta, y la decisión 2 partió de una premisa equivocada en el caso «Bancos activo y sin medios visibles». Terminar un anticipo con saldo es condonar (LAT art. 68): con `ingreso_afecto_en_planilla` crearía una renta inexistente y dejaría sin registrar el efectivo que entró. Propone, para PL-8d, pagar el anticipo con efectivo de un retiro.

Decisiones:
1. **Beneficiario en el embargo común.** «Quién recibe lo embargado» se muestra, se envía y se guarda en `embargo_comun`, igual que en `embargo_alimentos`, `prestamo_de_tercero` y los voluntarios (en `edicion-de-descuento.ts`, `tieneBeneficiario` usa `esEmbargo` o suma la clase). Corregir un embargo nunca borra el beneficiario que ya tenía. Se agrega la prueba.
   - Es opcional al registrar. Es **obligatorio para pagar la retención**, como regla fija y no configurable, porque es la integridad del pasivo y una obligación de quien retiene.
   - Ayuda del campo: «Puede ser el juzgado (depósito judicial) o el acreedor; anote lo que indique la orden».
   - El artículo del CPCyM sobre la responsabilidad de quien retiene se coteja con los pendientes de §34, sin bloquear.
2. **Forma de pago del anticipo (corrige la decisión 2 de §34).** Se hace igual que PL-9c (`edicion-de-pago.ts`).
   - **Con Bancos activo:** solo transferencia o cheque. Si el usuario no ve cuentas ni chequeras, la ventana abre en transferencia con el aviso «Pida acceso a una cuenta o a una chequera, o registre el anticipo para que otra persona lo pague».
   - **Sin Bancos:** solo `efectivo_sin_banco`, con el pagador anotado.
   - La parte contable de la decisión 2 no cambia: asiento contra caja y la misma constancia de firma o huella que en PL-9. No hay variable nueva: lo que distingue los casos es si Bancos está activo (P-5).
3. **Anticipo en efectivo de un retiro (se suma a PL-8d).** Con Bancos activo, el anticipo también puede pagarse con el efectivo de un retiro, con el mismo patrón aprobado de PL-9 y CP4: cheque o nota a nombre del custodio, reparto, firma o huella y aviso de bancarización (C8) por anticipo.
   - No crea reglas nuevas. Cubre el caso real: el caporal entrega anticipos en efectivo a jornaleros sin cuenta.
4. **Ayuda de «Terminar», según la clase.**
   - Anticipo o deuda con el patrono, con saldo: texto corregido en §34.2 (decisión 1); el original decía que lo perdonado se registraba como ingreso del trabajador, y eso todavía no ocurre.
   - Embargos y préstamos de terceros: «Por ejemplo, el juzgado levantó la orden o el acreedor informó que la deuda está pagada».
   - Se quita «el trabajador pagó el saldo por otro medio» para los descuentos que son una cuenta por cobrar.
   - Mientras PL-8d no esté en main, una devolución no se registra bajando el monto total. El descuento sigue vigente hasta que exista el abono, lo que se acepta porque aún no hay clientes.
   - Será configurable con `planilla.anticipos.tratamiento_de_condonacion` en PL-8d f) (decisión 6 de §34); hasta entonces solo se avisa y se registra a mano.

Ninguno de estos cambios toca datos ni reportes ya cerrados.

**Hecho en el cliente:** `tieneBeneficiario` del embargo común (con prueba), `formasDePagoDisponibles` y `formaInicialDePago` (con Bancos: transferencia o cheque, abre en transferencia con el aviso; sin Bancos: efectivo), `ayudaDelCierre` por clase (con prueba).

**Pendiente:** el pago de la retención a un tercero debe exigir el beneficiario (regla fija, servidor); el anticipo en efectivo de un retiro va en PL-8d; el cotejo del artículo del CPCyM va con los pendientes de §34.

### 34.2 Segunda vuelta de la revisión de PL-8c (2026-12-16)

**Respuesta del representante del usuario (2026-12-16), hallazgos de la revisión de PL-8c (segunda vuelta)**

Dictámenes:
- **abogado-laboral-guatemala:** la ayuda actual de «Terminar» pone en riesgo al patrono. Hace creer que el IGSS y el ISR de lo perdonado ya quedaron registrados, y eso puede llevar a declarar de menos al IGSS y a retener de menos el ISR. Lo perdonado es un beneficio que nace de la relación de trabajo, probablemente salario afecto (CT art. 88 y el reglamento de recaudación del IGSS, cuyo artículo falta cotejar; certeza media). Mantiene que `no_afecto` quede fuera. Sobre el anticipo sin medio de pago recomienda el camino A, con una regla fija: no se descuenta lo que no se entregó (CT arts. 62, 99 y 100). La constancia se toma al entregar el dinero. Propone un aviso para los anticipos «por pagar» con más de N días (3 por omisión). La cuota sindical es un pasivo con un acreedor concreto (CT art. 61): pide sumar `cuota_sindical` y `otro_voluntario` a las clases con beneficiario.
- **contador-guatemala:** coincide en que el texto es grave en lo fiscal (LAT arts. 68 y 75) y en que bloquea la unión. Hoy el servidor solo deja un anticipo «por pagar» sin medio cuando la variable está en `bloquear` o cuando Bancos pide aprobación; con `avisar`, que es el predeterminado, exige el medio. Un anticipo autorizado y todavía no entregado no es un activo ni lleva asiento (NIIF para las Pymes 2.27 y 11.12). El asiento y el inicio del plan del art. 99 van con la fecha del pago. Separar a quien registra de quien entrega el dinero es la separación clásica de funciones (COSO, principio 10). Recomienda A. Toda retención a favor de un tercero necesita su acreedor (secciones 2 y 11). Lo condonado se asienta con débito a gasto de personal y crédito a anticipos al personal, y falta confirmar si Contabilidad ya consume el evento `planilla.anticipo_anulado` con `tipo: 'condonacion'`.

Decisiones:
1. **Ayuda de «Terminar» (corrige §34.1 decisión 4; bloquea la unión).** Mientras PL-8d no esté en main, la ayuda de anticipo y de deuda con el patrono con saldo dice:
   «Terminar con saldo es perdonar ese saldo al trabajador. Lo perdonado puede ser salario afecto a IGSS e ISR, y el sistema todavía no lo agrega a la planilla: pídale a su contador que lo incluya como ingreso afecto en la próxima planilla. Si la relación termina, primero descuente el saldo en la liquidación. Si el trabajador devolvió el dinero, no lo termine: regístrelo como abono (disponible próximamente).»
   - Si Contabilidad todavía no consume `planilla.anticipo_anulado` con `tipo: 'condonacion'`, se agrega al final: «Su contador debe dar de baja la cuenta por cobrar a mano». Quien programe lo confirma.
   - En §34.1 decisión 4, la frase «El tratamiento ya es configurable…» se reemplaza por: «Será configurable con `planilla.anticipos.tratamiento_de_condonacion` en PL-8d f) (decisión 6 de §34); hasta entonces solo se avisa y se registra a mano».
   - Cuando PL-8d esté en main, el texto lee la variable. Con `ingreso_afecto_en_planilla` (el predeterminado; cuenta y empresa, auditada) dice «se agregará como ingreso afecto en la próxima planilla». Con `solo_avisar` queda el texto de arriba. `no_afecto` no se ofrece.
   - Por qué: los dos especialistas coinciden en que el texto actual hace creer que algo ya se hizo cuando no se hizo. Así lo legal y fiscal queda del lado conservador y el texto no se contradice con `resumenDelCierre`.
2. **Anticipo sin medio de pago: opción A en PL-8c.**
   - **Servidor.** `RegistrarAnticipo` acepta registrar sin medio de pago, con cualquier valor de `planilla.anticipos.separacion_de_funciones`. El anticipo queda `por_pagar` y lo paga con `PagarAnticipo` un usuario que tenga `planilla.anticipos.pagar` y acceso a la cuenta o a la chequera. Si el registro trae medio de pago, el comportamiento actual no cambia.
   - **Cliente.** Cuando el usuario no ve cuentas ni chequeras, la ventana ofrece de verdad «Registrar para que otra persona lo pague», sin pedir el medio.
   - **Reglas fijas** (no son configurables porque la ley y la integridad contable no dejan elegir):
     - a) nada se descuenta en planilla mientras el anticipo esté `por_pagar` (CT arts. 62, 99 y 100), y el servidor lo prueba;
     - b) el asiento, la constancia de firma o huella y el inicio del plan del art. 99 toman la fecha del pago, no la del registro;
     - c) un anticipo `por_pagar` no lleva asiento y se anula libremente (§31.4 2 a).
   - **Pruebas.** API: registrar sin medio con `avisar`, verificar que no hay descuento antes del pago y que luego lo paga otro usuario. Cliente: la ventana y el envío sin medio.
   - **Aviso de olvidados.** Va en el reporte de anticipos de PL-8d, no en este paso: filtro y aviso «Anticipos por pagar con más de N días». Variable `planilla.anticipos.dias_por_pagar_para_avisar` (empresa e instalación, 3 por omisión; solo avisa, nunca bloquea).
   - Por qué: el caso típico de la finca, el oficinista de Planilla sin acceso a Bancos, debe poder trabajar sin romper la separación de funciones. Si no puede registrar, el dinero se entrega sin registro, que es peor. El estado `por_pagar` y `PagarAnticipo` ya existen, así que el cambio es pequeño. Los dos especialistas recomiendan A.
3. **Beneficiario de `cuota_sindical` y `otro_voluntario` (en PL-8c).** Se suman a `camposDeLaClase` y a `tieneBeneficiario`. El beneficiario es opcional al registrar y no se borra al corregir. Con esto §34.1 decisión 1 dice la verdad.
   - **Regla fija en la fila PL-8b de la tabla de pasos:** el pago de una retención a un tercero exige el beneficiario (servidor), para embargos, `prestamo_de_tercero`, `cuota_sindical` y `otro_voluntario`.
   - Por qué: toda retención a favor de un tercero es un pasivo con un acreedor concreto (CT arts. 61, 96 y 97; NIIF secciones 2 y 11). Si no se hace ahora, PL-8b dejaría esas retenciones sin poder pagarse.
4. **Textos menores (en PL-8c, sin riesgo).**
   - La confirmación del anticipo cambia según el caso. Si se paga en ese momento: «Se entrega Q…». Si queda por pagar (sin medio, con `bloquear` o con aprobación de Bancos): «Se registra y queda por pagar; lo paga quien tenga acceso a Bancos. Se descontará cuando se entregue». En ese caso no se pide la constancia de entrega.
   - `AYUDA_DE_CLASE.anticipo` menciona «Registrar y pagar anticipo» y el efectivo sin Bancos.
   - El aviso `embargo_sin_minimo_conocido` lleva un enlace a la ficha de la persona o a la localidad si es barato hacerlo en este paso; si no, va a PL-8d.
5. **Pendientes sin fila dueña.** «Elegir el concepto», «beneficiario por su nombre al corregir» y «acciones que diga el servidor» pasan a la fila PL-8d. La prueba de punta a punta de `pruebas-qa` (registrar, pagar, terminar y anular, con avisos) queda como condición para cerrar PL-8d. La exigencia del beneficiario al pagar va a PL-8b (punto 3).

Para unir PL-8c hacen falta los puntos 1, 2 (servidor, cliente y pruebas) y 3. El punto 4 se hace en el paso, salvo el enlace, que puede ir a PL-8d. Ninguno de estos cambios toca datos ni reportes ya cerrados. Siguen pendientes, sin bloquear la unión:
- el cotejo de los arts. 61, 62, 96, 97 y 99 del CT con el DCA;
- el cotejo del art. 68 de la LAT en el texto oficial;
- el artículo del reglamento del IGSS sobre el salario cotizable;
- el artículo del CPCyM sobre la responsabilidad de quien retiene;
- que Contabilidad consuma el asiento de la condonación;
- P-29 (decisión del dueño).
Las confirmaciones que el diseño pedía al abogado y al contador quedan cumplidas con estos dictámenes.

**Hecho (2026-12-16).**
- **Punto 1.** `AYUDA_DE_TERMINAR_CUENTA_POR_COBRAR` con el texto decidido. Se confirmó que Contabilidad **no** consume `planilla.anticipo_anulado` con `tipo: 'condonacion'` (solo consume `cuentas-por-liquidar.anticipo_anulado`), así que lleva al final «Su contador debe dar de baja la cuenta por cobrar a mano». `resumenDelCierre` dice lo mismo (se perdona; puede ser salario afecto; el sistema todavía no lo agrega a la planilla). Con pruebas.
- **Punto 2, servidor.** `esquemaAnticipo.forma` es opcional; sin forma, `RegistrarAnticipo` deja el anticipo `por_pagar` sin tocar Bancos ni la separación de funciones. `DescuentoProgramado.pagar` fija el inicio del plan en la fecha del pago si es posterior (regla b; el evento `planilla.anticipo_pagado` ya llevaba la fecha del pago). Prueba de API `planilla-anticipos-sin-medio.api.prueba.ts` (con `avisar`, `bloquear` y sin valor: no se descuenta antes del pago ni en una planilla anterior a la fecha del pago, lo paga otra persona, se anula libremente).
- **Punto 2, cliente.** La ventana de anticipo tiene el interruptor «Registrar para que otra persona lo pague» (abre activado con Bancos activo y sin cuentas ni chequeras a la vista); sin medio no se piden cuenta, chequera ni pagador y el envío no lleva forma. Con pruebas.
- **Punto 3.** `tieneBeneficiario` incluye `cuota_sindical` y `otro_voluntario` (con prueba); la ayuda de esas clases pide anotar a quién se entrega lo retenido.
- **Punto 4.** La confirmación sin medio dice «Se registra un anticipo … queda por pagar; lo paga quien tenga acceso a Bancos. Se descontará cuando se entregue» y no pide firma ni huella; la que sí paga agrega que, si la empresa separa funciones o Bancos pide aprobación, queda por pagar (el cliente no adivina la configuración). `AYUDA_DE_CLASE.anticipo` nombra «Registrar y pagar anticipo». El enlace del aviso `embargo_sin_minimo_conocido` pasa a PL-8d (no es barato en este paso).

**Para otro paso:** PL-8b exige el beneficiario al pagar la retención; PL-8d lee `tratamiento_de_condonacion` en el texto de «Terminar», agrega el aviso y filtro de anticipos por pagar con más de N días, el enlace del aviso de embargos y lo demás de la fila.

## 34. PL-FTc programado (cliente, 2026-12-15)

## 34. PL-12 programado, servidor (2026-12-15)

Los reportes de §13 bajo `/planilla/reportes/<clave>` y `…/exportar`. Leen lo que ya guardan PL-6 a PL-10. **Trae la migración `0049_fecha_de_retencion_del_isr`** (la función `planilla.fecha_de_retencion_del_isr` y el `isr_retenido_del_mes` que la usa; se renumeró de 0043 a 0047 al traer la base, §34.2).

**Hecho:**

- **Diez reportes**, uno por clave: `libro-de-salarios`, `resumen-del-igss`, `datos-incompletos`, `sueldos-no-deducibles`,
  `contingencia-laboral`, `costo-de-la-mano-de-obra`, `saldos-de-provisiones`, `sueldos-pagados-y-por-pagar`,
  `isr-retenido-por-mes` y `finiquitos-del-periodo` (§23.4.7). «Planilla del período» y los recibos siguen en PL-7.
- **Forma común** (`aplicacion/dto/reporte.dto.ts`): cada reporte devuelve `columnas` (clave, título, tipo `texto|entero|dinero|fecha`),
  `filas`, `totales` (suma en centavos enteros de las columnas de dinero que se suman), `notas`, empresa y período. El Excel
  (`aplicacion/reportes/hojas-de-reporte.ts`) es de dos hojas, «Reporte» con la fila de totales y «Datos». Cada reporte es una
  `DefinicionDeReporte` del `CATALOGO_DE_REPORTES` y sus filas salen de `ConsultasDeReportesDrizzle` (SQL de Planilla, dentro de la
  transacción; la base limita por empresa, localidad y grupo de pago).
- **Período**: `?desde=&hasta=` (opcionales; por omisión, del 1 de enero del año de hoy a hoy; máximo 366 días, si no
  `rango_de_reporte_invalido`). Cada reporte filtra por el fin del período del recibo (`periodo_hasta`); el resumen del IGSS y los
  sueldos no deducibles, por el `mes_de_seguridad_social` de la planilla; los pagos y los finiquitos, por el `hasta` de la planilla.
  Solo cuentan recibos vigentes de planillas aprobadas o pagadas.
- **Permisos**: ver exige `planilla.reportes.ver`; exportar, `planilla.reportes.exportar` y un límite de 10 por minuto por usuario y
  reporte (S17). Los reportes con `conMontos` (todos menos `datos-incompletos` y `contingencia-laboral`) responden 400
  `montos_sin_permiso` sin `planilla.montos.ver`; esos dos salen sin las columnas de dinero (la contingencia sin sus cuotas). La
  prueba de contrato de montos recorre las rutas nuevas.
- **Contingencia laboral**: corregida en §34.1 (sus avisos salen de las reglas del dominio, no de SQL repetido).

**Decisiones:**

- **Lo que ve el usuario, no la empresa entera.** A diferencia de la declaración del IGSS (PL-10, toda la empresa), los reportes
  respetan el alcance de localidad y grupo del usuario, y cada reporte lo dice en sus `notas`. El pago a la SAT del ISR es de toda la
  empresa: con alcance parcial, lo retenido puede salir menor que lo pagado (también anotado).
- **ISR por mes**: corregido en §34.1: usa el mismo criterio de la declaración (migraciones 0034, 0035 y 0049), no la fecha prevista de la planilla.
- **Saldos de provisiones**: saldo inicial + provisiones de las líneas − lo pagado por las líneas de aguinaldo, Bono 14, vacaciones
  gozadas o compensadas e indemnización, hasta la fecha final. «Descuentos» es lo no descontado por falta de neto
  (`pendiente_no_descontado`); el saldo por préstamo llega con los descuentos programados.
- **Sueldos pagados y por pagar**: una fila por planilla y forma de pago (con quien pagó en «efectivo sin banco») y una «Por pagar» con
  el neto de los recibos pendientes.

**Pendiente (anotado, no hecho):**

- **Cuadrillas** (§13, §21.6): no existen las tablas de PL-CU. Se agrega con PL-CU, junto con `posible_intermediario` y las jornadas sin
  repartir en la contingencia.
- **Contingencia**: solo queda pendiente lo de cuadrillas (`posible_intermediario` y jornadas sin repartir, con PL-CU) y el aviso de
  extranjeros sin permiso de trabajo, mientras Planilla no guarde ese permiso. No hay avisos de menores: la empresa no admite menores de 18
  años (P-13).
  Las personas con servicios facturados que Libro de compras debe contestar por el mediador siguen pendientes.
- **Costo de la mano de obra** por ciclo y por labor, y el saldo de `mano_de_obra_por_asignar`: llegan con Cultivos y Ganadería.

**Respuesta del representante del usuario (2026-12-15), PL-12: columna «Departamento» del reporte Costo de la mano de obra**

- **Hallazgo de la revisión (medio):** `reportes-de-dinero.drizzle.ts` agrupaba por el departamento geográfico de la localidad (`core.departamentos`) y no por el área interna del costo (`costos_de_recibo.departamento_id` → `empresas.departamentos`). Así juntaba en una fila áreas distintas de la misma finca, por ejemplo Administración y Bodega. Ninguna prueba revisaba la columna.
- **Dictamen del contador-guatemala:** el diseño está bien y el código está mal. La dimensión de costo es el área interna. El departamento geográfico solo ubica la circunscripción del salario mínimo. Repartir por centro de costo es lo que separa el costo de producción (inventario o activo biológico, NIIF para PYMES secciones 13 y 34) del gasto del período. Es control interno, no una obligación legal: el art. 21 del Decreto 10-2012 no exige apertura por área.
- **Decisión:**
  1. La columna «Departamento» = nombre del área interna (`empresas.departamentos`), agrupando por `co.departamento_id`.
  2. Un recibo sin área va en la fila «Sin departamento» y no se suma a otra área. Si se quiere mostrar la geografía, va en una columna aparte.
  3. No se agrega configuración. Usar áreas o no ya lo cubre el campo opcional `departamento_id`, y no depende del rubro ni del régimen.
  4. Prueba nueva:
     - Dos recibos de la misma localidad con áreas distintas dan dos filas.
     - El total del reporte es igual al total del reparto (devengado + aportes + provisiones).
     - El total cuadra con la suma de `mano_de_obra_por_asignar`.
- **Por qué:** lo dicen el §3.14, el §13 y el reporte del §26 (fila «Costo de la mano de obra»), y el especialista lo recomienda. Es corregir la consulta según el diseño; no cambia reportes cerrados ni registros hechos.
- **Estado:** decidida, no se escala al dueño.
- **Hecho (2026-12-16):** la consulta agrupa por `co.departamento_id`; la prueba `planilla-reportes.api.prueba.ts` parte un costo en Administración y Bodega y revisa las dos filas y que el total sume lo repartido. **Pendiente:** el recibo sin área sale en la fila «Sin departamento»; no hay columna aparte con la geografía, y la comparación con `mano_de_obra_por_asignar` llega con Cultivos y Ganadería (ese saldo aún no existe).
- ~~**Retiros abiertos** en «Sueldos pagados y por pagar»~~: **hecho en §34.2** (sección propia que no se suma; deja sin efecto la nota
  «reporte aparte si el dueño lo pide»).
- **PDF** de los reportes (hoy Excel y la pantalla); **PL-12c** (pantallas) y la ayuda de los reportes.
- **Revisión de `seguridad`** de las consultas SQL (parametrizadas; los únicos textos crudos son constantes del código).

### 34.1 Corrección tras la revisión de Opus (2026-12-16)

**Respuesta del representante del usuario (2026-12-15) sobre la revisión de PL-12**

Dictámenes de los especialistas, en resumen:
- **Contador:** las seis observaciones de la revisión son correctas. Lo del ISR ya está decidido en §32.3 y §33. La contingencia es un saldo a una fecha de corte, no lo que pasó en el período. No hace falta ninguna configuración nueva.
- **Abogado laboral:** «correcto con ajustes». El art. 27 del CT permite el contrato verbal en el campo, así que no se marca a todos los que no tienen contrato escrito. Las terminaciones salen de una sola fuente (`debeIndemnizacion`). El libro de salarios necesita el desglose de los arts. 61 a) y 102 y del AM 124-2019.

Con esos dictámenes quedan cumplidas las confirmaciones de especialista que el diseño pedía.

1. **ISR retenido por mes (hallazgo alto). Decidido.**
   - Se corrige; no se deja como «diferencia».
   - Usa la misma función o vista que las migraciones 0034/0035, no un SQL aparte:
     - con el criterio `pago`, cuenta la fecha del pago vigente de cada recibo;
     - los recibos `sin_pago` cuentan por `greatest(fecha_de_pago, aprobada_en)`, con la hora de Guatemala;
     - con `devengo`, cuenta el mes de `hasta`;
     - no se agrega la opción «fecha prevista» (§32.3).
   - Columnas: mes, ISR retenido, ISR pagado a la SAT (`pagos_de_isr_retenido`) y diferencia.
   - Aparte va una nota, que no suma, con los recibos aprobados con ISR que todavía no se pagan: «se verán en el mes en que se paguen».
   - La constancia anual usa el mismo criterio.
   - **Quien solo ve parte de la empresa:** opción **a**. Ve solo lo que le toca, con la nota «Parcial: no use este total para declarar». Las columnas de ISR pagado a la SAT y de diferencia solo las ve quien tiene la empresa entera.
   - Por qué: es el mismo criterio de §31 para los totales parciales y no muestra cifras de fuera de su alcance.
   - No hay configuración nueva. Se sigue usando `planilla.isr.mes_de_retencion`, que ya existe.
   - Hay que corregir la nota de §34.
2. **Avisos que faltan en la contingencia. Decidido: se programan en PL-12.**
   - Entran:
     - `posible_contrato_indefinido`, `antiguedad_por_revisar`, `contrato_verbal_no_permitido`, `terminacion_con_posible_inamovilidad`, `finiquito_sin_pagar` y `saldo_de_deuda_sin_cubrir`;
     - `relacion_vencida` y `relacion_sin_actividad` (§13);
     - `periodo_anterior_sin_historial` (§26);
     - quienes tienen prestaciones excluidas (`finiquito.prestaciones`);
     - la provisión de cuotas omitidas (C16, con `calcularCuotasOmitidas`), solo si la empresa eligió hacer esa provisión.
   - Quedan pendientes, con su motivo:
     - lo de cuadrillas (`posible_intermediario` y jornadas sin repartir), que va con PL-CU;
     - extranjeros sin permiso y menores con jornada completa, solo si Planilla no guarda la nacionalidad, el permiso o la fecha de nacimiento. Si los guarda, entran ahora.
   - Que estos avisos salgan **no se configura**: protegen al patrono.
   - Sí se configura lo que ya existe: `contrato_verbal_dias_max`, `relaciones.dias_sin_actividad` (30), `finiquito.dias_para_pagar` (0), `finiquito.prestaciones` y la elección de C16.
   - **Columna «naturaleza»:** se agrega, con `obligacion` (se provisiona) o `posible` (solo se revela), según la sección 21 de la NIIF para las PYMES.
     - El valor predeterminado de cada aviso viene de un catálogo del dominio, con su prueba.
     - Es criterio profesional del contador de cada empresa, así que se puede cambiar por empresa en `planilla.contingencia.naturaleza_de_avisos`: mapa de aviso a naturaleza, auditado y con motivo.
     - El reporte dice «clasificación sugerida; confírmela con su contador».
3. **Reglas repetidas en SQL. Decidido: hay una sola fuente, el dominio.** La ficha, la constancia y la contingencia leen las mismas funciones del dominio (o una lectura común): `avisos-de-contrato`, `avisos-de-trabajador`, `avisos-de-la-liquidacion` y `debeIndemnizacion`.
   - (a) Se quita `sin_contrato_escrito`.
     - Solo sale `contrato_verbal_no_permitido`: puesto que no es `domestico`, actividad que no es `agricola` y más días que `contrato_verbal_dias_max`.
     - El jornalero con contrato verbal válido no sale; es lo que pasa en la finca de referencia.
     - En la ficha va una nota informativa sobre la constancia de inicio del art. 27. No es una fila de la contingencia.
   - (b) Terminaciones. Una fila puede llevar varios códigos, sin cifras de indemnización:
     - despido injustificado o indirecto de un contrato indefinido: `indemnizacion_fuera_del_sistema`;
     - despido injustificado de un contrato a plazo, antes del plazo: `terminacion_antes_del_plazo` **e** `indemnizacion_fuera_del_sistema`;
     - fin de plazo de una relación con `posible_contrato_indefinido`, o de una que siguió después del plazo pactado: `indemnizacion_fuera_del_sistema`;
     - fallecimiento: `prestacion_post_mortem_fuera_del_sistema`.
4. **Relaciones terminadas sin finiquito. Decidido.**
   - Es una foto a la fecha `hasta`. Entra toda relación con `fecha_de_fin + dias_para_pagar <= hasta` que no tenga un finiquito **liquidado**, sin límite por `desde`.
   - **Liquidado** quiere decir una de dos cosas:
     - un recibo de finiquito vigente en una planilla aprobada, con un pago vigente fechado hasta el corte;
     - o un recibo `sin_pago` aprobado.
   - Un finiquito en borrador o calculado no cuenta como liquidado. Uno aprobado y sin pagar sale como «finiquito aprobado sin pagar».
   - No se quitan las que pudieran estar prescritas, porque la prescripción hay que alegarla (contador). Lo conservador es seguir mostrándolas.
     - Una columna dice los meses desde el fin.
     - Pasados 24 meses, una nota dice «posible prescripción (CT arts. 260 y 264): consulte a su abogado».
   - Se usa `planilla.finiquito.dias_para_pagar`: 0 por omisión, de 0 a 30, por empresa. La nota dice que ese margen no detiene los salarios caídos del art. 78.
   - Con `finiquito.habilitado = false`, la relación sale con el texto de §23.4.6 y deja de salir cuando se adjunta la constancia firmada.
5. **Libro de salarios (equivalente). Decidido: se agrega el desglose en la fase 1.**
   - **Trabajador:** correlativo, nombre, DPI o CUI, NIT, sexo, edad, nacionalidad, número de afiliación al IGSS, puesto (foto), fecha de ingreso (`antiguedad_desde`) y fecha de retiro.
   - **Tiempo:** período, días trabajados, horas ordinarias y extraordinarias (vacías si es destajo o tarea).
   - **Ingresos:** salario ordinario, salario extraordinario, séptimos y asuetos, vacaciones, bonificación incentivo (siempre aparte), otras bonificaciones y comisiones, aguinaldo, Bono 14, indemnización y otras prestaciones de la terminación, y total.
   - **Descuentos:** cuota laboral del IGSS, ISR, «descuentos judiciales» (sin nombrar la pensión alimenticia), anticipos y préstamos, otros descuentos, y total.
   - **Líquido**, y en la versión impresa espacio para la firma o la huella.
   - Si falta un dato, por ejemplo la nacionalidad o el número de afiliación:
     - se lee de donde esté guardado (tercero o trabajador);
     - si no existe, la columna sale vacía con un aviso, sin bloquear;
     - si el dato no se guarda en ningún lado, lo ve `arquitecto-de-datos`.
   - Nota fija: «Equivalente para control interno; no sustituye el libro autorizado por el MINTRAB cuando la empresa ocupa 10 o más trabajadores permanentes (CT art. 102)».
   - No se configura nada de lo legal. Ocultar las columnas vacías es un filtro del reporte, no una configuración.
   - Queda pendiente, sin frenar el paso, cotejar las columnas con la plantilla vigente del portal del MINTRAB. Lo hace quien tenga acceso de patrono.
6. **Pruebas. Decidido: son obligatorias en PL-12.**
   - **Alcance**, a cargo de `seguridad` y QA:
     - un usuario limitado por grupo o por localidad ve solo lo suyo;
     - otra empresa no ve nada;
     - el ISR parcial lleva su nota y no muestra lo pagado a la SAT.
   - **Cuadre del contador:**
     - un recibo pagado en un mes distinto del previsto cae en el mes del pago;
     - un recibo aprobado sin pagar no cuenta y sale en la nota;
     - un recibo `sin_pago` aprobado antes o después de su fecha cae según `greatest`;
     - si se anula un pago, su ISR sale de ese mes;
     - con `devengo`, cae en el mes de `hasta`;
     - el reporte es igual a `isr_retenido_del_mes` en cada mes;
     - las provisiones cumplen saldo inicial + provisión − pagos = saldo final;
     - las cuotas omitidas de quien no tiene IGSS dan lo mismo que un cálculo a mano con las tasas vigentes;
     - una relación terminada el año pasado sin finiquito sale en el reporte de este año.
   - **Lo laboral:**
     - el jornalero agrícola con contrato verbal no sale; el oficinista con contrato verbal de más de 60 días sí sale;
     - en el despido injustificado de un contrato a plazo salen los dos códigos;
     - el fin de plazo con `posible_contrato_indefinido` lleva indemnización;
     - el finiquito aprobado sin pagar sigue saliendo;
     - `dias_para_pagar = 5` se respeta;
     - la inamovilidad sale cuando hay `es_madre`;
     - con `finiquito.habilitado = false` sale el texto de §23.4.6;
     - en el libro, la bonificación incentivo, el aguinaldo, el Bono 14 y el IGSS van en columnas separadas.

**Configuración:**
- Nueva: solo `planilla.contingencia.naturaleza_de_avisos`, por empresa y auditada; su valor predeterminado es el catálogo del dominio.
- Se siguen usando las que ya existen: `planilla.isr.mes_de_retencion`, `planilla.finiquito.dias_para_pagar`, `finiquito.habilitado`, `finiquito.prestaciones`, `contrato_verbal_dias_max`, `relaciones.dias_sin_actividad` y la elección de C16.

Hay que corregir §34 para que diga que solo quedan pendientes lo de cuadrillas (PL-CU) y, si faltan los datos, lo de extranjeros y menores.

**Lo programado (2026-12-16):**

- **ISR por mes** (`reporte-de-isr`): la migración `0049_fecha_de_retencion_del_isr` (antes 0043 y 0047) crea `planilla.fecha_de_retencion_del_isr(por, estado_de_pago, fecha_de_devengo, fecha_de_pago, aprobada_en, fecha_del_pago)` (pura, la regla de 0034 y 0035) y rehace `isr_retenido_del_mes` para que la use; el reporte la llama sobre los recibos que el usuario ve, y por cada mes del período compara lo visible con `isr_retenido_del_mes` (toda la empresa): si algún mes difiere, el resultado es parcial. Columnas: mes, recibos, ISR retenido, ISR pagado a la SAT, diferencia y fecha del pago. La constancia anual de ISR (fase 2) debe usar la misma función. Un reporte puede ahora decidir qué columnas oculta y qué notas suma (`LecturaDeReporte`).
- **Contingencia** (`aplicacion/reportes/contingencia/`): lee a cada persona con sus relaciones y condiciones (`personasParaContingencia`) y aplica las funciones del dominio: `avisosDeContrato` (`posible_contrato_indefinido`, `contrato_verbal_no_permitido`, `antiguedad_por_revisar`), `avisosDeTrabajador` (`relacion_vencida`), `relacionSinActividad` (nueva, `dominio/relacion-sin-actividad.ts`), `avisosDeLaTerminacion` (la parte de terminaciones de `avisosDeLaRelacion`, extraída sin cambiar su orden: `debeIndemnizacion`, `terminacion_antes_del_plazo`, post mortem, inamovilidad) y `avisoDelFiniquitoPendiente` (`dominio/finiquito-pendiente.ts`). Lo que sale de los datos de la planilla sigue en SQL: empresa sin inscribir, sin IGSS, bajo el mínimo, días sin DPI, productividad, la provisión de C16 (las líneas `provision_cuotas_omitidas`, solo con `planilla.contingencia.cuotas_omitidas = provisionar`) y los avisos que el cálculo guardó en los recibos (`periodo_anterior_sin_historial`, `saldo_de_deuda_sin_cubrir` y `prestaciones_fuera_de_este_documento`, que sale como `prestaciones_excluidas`). Las cuotas omitidas se calculan con `montoDeCuotasOmitidas` (extraída de `calcularCuotasOmitidas`), la misma cuenta de la provisión de cada recibo.
- **Terminaciones**: salen las del período (`fecha_de_fin` entre `desde` y `hasta`); la fila lleva todos sus códigos y es `obligacion` si alguno lo es.
- **Finiquito pendiente**: una relación terminada cuya `fecha_de_fin + dias_para_pagar <= hasta` sin finiquito liquidado sale como `relacion_terminada_sin_finiquito`; con el finiquito aprobado y sin pagar, como `finiquito_sin_pagar`. La ficha conserva su regla (avisa pasados los días, `hoy > fin + días`); el reporte usa la de esta decisión (`fin + días <= corte`).
- **Libro de salarios**: las columnas de la decisión 5. «Otras bonificaciones y comisiones» y «otros descuentos» son lo que el recibo devengó o descontó de más sobre lo nombrado, así el total cuadra. Las horas ordinarias son los días trabajados por las horas de la jornada de la condición. La nacionalidad se muestra como su código (`GT`). Ocultar columnas vacías no se programó (es un filtro de pantalla, PL-12c).
- **Configuración nueva**: `planilla.contingencia.naturaleza_de_avisos` (empresa e instalación, auditada; predeterminado `NATURALEZA_SUGERIDA` de `dominio/contingencia-laboral.ts`).
- **No hay `despido_indirecto`**: `CAUSAS_DE_FIN` no lo tiene; si se agrega, `debeIndemnizacion` es el único lugar que cambia.
- **Pruebas**: unitarias del dominio y de los reportes; de API, `planilla-reportes-isr`, `planilla-reportes-alcance`, `planilla-reportes-contingencia` y `planilla-reportes-cuotas`.

### 34.2 Corrección de PL-12 tras la segunda revisión de Opus (2026-12-16)

**Respuesta del representante del usuario (2026-12-16), PL-12: retiros abiertos y observaciones de la revisión**

Resumen de los dictámenes:
- **Abogado laboral: correcto con ajustes.** Lo que salió del banco y no llegó al trabajador con firma o huella no es salario pagado (CT arts. 4, 92 y 102). Si el patrono no puede probar el pago, cae en falta (CT arts. 269 a 272).
  - Recomienda poner los retiros abiertos como sección propia del reporte, con aviso a los 15 días (el art. 92).
  - La foto al corte, los días sin DPI y la columna «Días trabajados» están mal.
  - La nota de los menores es falsa.
- **Contador: correcto con ajustes.**
  - El retiro abierto es efectivo de la empresa en custodia, no pago de salario. Va en una sección que no se suma (NIIF para las PYMES, sección 11), con aviso a los 3 días.
  - El ISR va neto, con las devoluciones (LAT art. 79), y «parcial» se decide por el alcance del usuario.
  - La contingencia es a la fecha de corte (sección 21).
  - Confirma el criterio `sin_pago` (ya resuelto con la 0043).
- **Seguridad:** no ve inyección SQL ni fuga entre empresas, y da por cerrada la revisión del SQL. Recomienda:
  - pedir `trabajadores.ver` para exportar el libro de salarios y el resumen del IGSS;
  - poner límite al GET de los reportes;
  - quitar `execute` a PUBLIC en `fecha_de_retencion_del_isr`;
  - aplicar la misma regla del motivo bajo el mínimo en el DTO y en el reporte.

Con estos dictámenes quedan cumplidas las confirmaciones de especialista que pedían §34 y la revisión.

1. **Retiros abiertos (hallazgo medio). Decidido: sección propia dentro de «Sueldos pagados y por pagar», que no se suma a los totales de las planillas.** Se deja sin efecto la nota de §34 «reporte aparte si el dueño lo pide».
   - **Una fila por retiro `abierto` a la fecha `hasta`:**
     - número, fecha y custodio;
     - monto, repartido a recibos, entregado (firma o huella), repartido sin entregar y sin repartir;
     - días que lleva abierto.
   - **Cuadre:** monto = entregado + repartido sin entregar + sin repartir (+ sobrante depositado + faltante, si ya se liquidó).
   - **En las filas de efectivo de un retiro**, «pagado» es solo lo entregado con constancia. Lo repartido y sin entregar sale en «Por pagar: pendiente de entrega (en custodia)». Esta regla es fija porque la manda la ley (CT arts. 88, 92 y 102).
   - **Nota fija:** «El efectivo en custodia no es salario pagado; concílielo con un arqueo».
   - **Alcance:**
     - quien ve la empresa entera ve el retiro completo;
     - con alcance parcial, solo ve lo repartido a los recibos que puede ver, con la nota «Parcial» (el mismo criterio de §34.1, punto 1);
     - la sección exige además `planilla.pagos.ver`.
   - **Configuración nueva:** `planilla.retiros.dias_para_aviso`, por empresa y por instalación, auditada.
     - Por omisión, **3 días** (la práctica de control del contador). Acepta de 1 a 15; 15 es el tope legal de la quincena del CT art. 92.
     - Pasado ese plazo, el retiro sale resaltado y la contingencia da el aviso `salario_retirado_sin_entregar`, con naturaleza `obligacion`.
   - Que la sección salga no se configura, porque es control.
   - Por qué: lo pide §13, los dos especialistas coinciden y no hace falta tabla nueva.
2. **ISR por mes. Decidido.**
   - Tres columnas:
     - «ISR retenido» (líneas mayores que 0);
     - «Devoluciones o ajustes» (líneas menores que 0, LAT art. 79);
     - «Neto a enterar», que debe ser igual a `isr_retenido_del_mes`.
   - **«Parcial» lo decide el alcance del usuario, no comparar cifras.** Si alguien con la empresa entera obtiene una suma distinta de la función, sale un aviso de descuadre y no se oculta nada.
   - Prueba obligatoria: el reporte igual a la función en cada mes, con un mes que tenga una línea negativa.
   - No hay configuración nueva. Se quita de los pendientes el criterio `sin_pago`: ya está resuelto con la 0043.
3. **Foto al corte de la contingencia. Decidido: se corrige en PL-12, sin configuración.**
   - La relación es vigente si `fecha_de_inicio <= hasta` y (`fecha_de_fin` es nula o `fecha_de_fin > hasta`).
   - Se toma la última novedad con fecha `<= hasta`.
   - El finiquito cuenta como liquidado con `aprobada_en <= hasta` y un pago vigente fechado `<= hasta` (§34.1, punto 4).
4. **Relaciones terminadas antes de usar Arrancar o liquidadas fuera del sistema. Decidido: se agrega a la fila PL-FTa.**
   - Marca «liquidada fuera del sistema», con fecha de liquidación y motivo, auditada.
   - Si la relación terminó antes del corte de la carga inicial (saldos iniciales), el adjunto es **opcional**.
   - Si terminó después, la constancia firmada es **obligatoria**.
   - La nota «posible prescripción» a los 24 meses (§34.1, punto 4) se mantiene: no borra el aviso.
   - Sin configuración.
5. **Libro de salarios. Decidido.**
   - «Días trabajados» = `dias_laborados`.
   - `dias_pagados` va en una columna aparte, «Días pagados».
   - Sin configuración: es formato legal (CT art. 102, AM 124-2019).
   - El cotejo con la plantilla del MINTRAB sigue pendiente.
6. **Días pagados sin DPI. Decidido: se cuentan en el año calendario de la fecha de corte**, con la misma cuenta del control P-15 y de `planilla.sin_dpi.dias_por_anio`, que ya existe (30 por omisión).
   - Se suma el aviso «altas sin documento», con el número de personas, que remite al reporte «Datos incompletos».
   - Sigo al abogado porque la variable es anual. El título cambia a «en el año».
7. **DPI, NIT y afiliación en el libro de salarios y en el resumen del IGSS. Decidido.**
   - En pantalla basta con `planilla.reportes.ver` + `planilla.montos.ver`.
   - Para **exportar** esos dos reportes se exige además `planilla.trabajadores.ver`.
   - Es control de acceso, así que no se configura. Aplica el principio de que ver una lista no da derecho a llevársela entera.
   - Cada exportación queda en el rastro.
8. **`motivo_bajo_minimo`. Decidido: sigue visible.** La ayuda del campo dice «No escriba cifras». La regla es una sola para el DTO y el reporte. No se configura.
9. **Seguridad. Decidido en PL-12.**
   - El `GET /planilla/reportes/<clave>` usa `limitarImpresos` con 60 por minuto por usuario. Es un valor de instalación.
   - A `planilla.fecha_de_retencion_del_isr` se le quita `execute` para PUBLIC y se le da a `arrancar_app`:
     - en la 0043 si todavía no está en `main`;
     - si ya está, en una migración nueva.
10. **Textos. Decidido.**
    - La nota de la contingencia dice: «La empresa no admite menores de 18 años (P-13); por eso no hay avisos de menores».
    - Se corrige «Sin migración» en el encabezado de §34 (PL-12 trae la 0043) y la lista de pendientes.
    - «Datos incompletos» lleva NOTA_DE_ALCANCE.
11. **Confirmado por contador-guatemala (2026-12-16): correcto con ajustes (A, B y C)** (ajuste de «Sueldos no deducibles», LAT art. 23 f; §36.1). Los literales de los arts. 258 a 264 y 272 del CT se cotejan en el texto oficial.

- **Por qué:** sigo la recomendación de los especialistas cuando coinciden. Cuando difieren, elegí:
  - el umbral del contador como valor predeterminado, con el tope legal del abogado como máximo;
  - el año calendario del abogado, por coherencia con P-15.

  Nada de esto cambia reportes cerrados ni registros hechos: solo corrige cómo se presentan, según §13 y §34.1.
- **Estado:** decidida, no se escala al dueño. Al revisar, el dueño puede fijarse sobre todo en el umbral de 3 días y en exigir `trabajadores.ver` para exportar.

**Lo programado (2026-12-16):**

- **Migración**: al traer la base (`6e735dbc`) la 0043 de PL-12 chocó con `0043_descuentos_programados`; se borró y se volvió a generar como **`0049_fecha_de_retencion_del_isr`** detrás de la 0048 (la 0047 y la 0048 son de PL-FTc). El `REVOKE … FROM PUBLIC` y el `GRANT … TO arrancar_app` de `fecha_de_retencion_del_isr` van en la misma 0049 (no estaba en `main`, así que no hizo falta otra migración).
- **Retiros abiertos**: `sueldosPagadosYPorPagar` cuenta como pagado solo el efectivo de un retiro con `entregado_en` (firma o huella) y suma la fila «Por pagar: pendiente de entrega (en custodia)»; la sección «Retiros abiertos» (`SeccionDeReporte`, hoja propia del Excel, fuera de `totales`) sale con `planilla.pagos.ver`, y el aviso `salario_retirado_sin_entregar` de la contingencia también. La consulta es `retiros-abiertos.drizzle.ts` (lee `retiros_de_efectivo` abiertos con fecha hasta el corte; lo repartido y entregado suma solo los recibos que el usuario ve). «Parcial» sale de `veLaEmpresaEntera()` (`app.alcance_total` con localidades y grupos de pago). Limitación: no hay fecha de liquidación del retiro, así que «abierto a la fecha» es el estado actual con fecha del retiro hasta el corte; el cuadre «+ sobrante + faltante» solo aplica a retiros liquidados, que no salen en la sección. Configuración: `planilla.retiros.dias_para_aviso` (3; 1 a 15; empresa e instalación; auditada) en `configuracion-de-pagos.ts`.
- **ISR**: columnas mes, recibos, retenido, devoluciones o ajustes, neto, pagado, diferencia (neto menos pagado) y fecha de pago; la diferencia y lo pagado se ocultan si el usuario no tiene alcance total; el descuadre de quien ve todo sale como nota.
- **Contingencia**: la relación se lee como estaba al corte (`alCorte`), la última novedad y la condición, hasta el corte, y el finiquito con `aprobada_en` en hora de Guatemala; los días sin DPI son del año calendario del corte con el límite `planilla.sin_dpi.dias_por_anio`; nuevo aviso `altas_sin_documento` (`posible`) y `salario_retirado_sin_entregar` (`obligacion`); la nota de menores se corrigió.
- **Libro de salarios**: «Días trabajados» (`diasLaborados`) y «Días pagados» (`diasPagados`).
- **Seguridad**: `DefinicionDeReporte.permisoParaExportar` (`planilla.trabajadores.ver` en el libro y el IGSS); la exportación de esos dos queda en la auditoría con la acción nueva `exportar` (recurso `planilla.reportes`, `anterior` con el reporte, el período y el número de filas, nunca los datos); límite de 60 por minuto por usuario en las consultas.
- **`motivo_bajo_minimo`**: se muestra tal cual en el DTO de la planilla y en el reporte (misma regla); la ayuda del campo pide no escribir cifras.
- **Pendiente para otros pasos**: PL-FTa (marca «liquidada fuera del sistema», punto 4); PL-12c (pantallas: mostrar la sección de retiros y las columnas nuevas); PDF de los reportes; cotejo del libro con la plantilla del MINTRAB; cotejo del art. 23 f (la confirmación del contador ya está, §36.1).
- **Pruebas**: unitarias de `retiros-abiertos`, del ISR, del libro y de la auditoría de exportaciones; de API, `planilla-reportes` (exportar con `trabajadores.ver`, límite de 60), `planilla-reportes-isr` (línea negativa), `planilla-reportes-retiros` y `planilla-reportes-contingencia-corte`.

## 35. PL-FTc programado (cliente, 2026-12-15)

Pantallas del finiquito sobre el servidor de PL-FT. Todo lo que depende de la configuración lo decide el servidor; el cliente
solo oculta lo que no procede.

- **Planillas → «Nueva planilla de finiquito»** (`VentanaDeFiniquitoNuevo`, `usarFiniquitoNuevo`). El botón sale solo con el
  permiso `planilla.planillas.crear` y si `planilla.finiquito.habilitado` (pública) no es falso; el servidor vuelve a validarlo
  (`finiquito_deshabilitado`). Se elige el grupo (con uno solo activo ya viene puesto) y el rango de «último día de trabajo»
  (por omisión el último mes hasta hoy); la fecha de pago vacía la pone el servidor. Antes de crear, una confirmación resume lo
  que va a pasar; al crear se muestra la `advertencia` del servidor (embargo judicial) y se abre la ficha. El cliente no revisa
  el máximo de 31 días del rango: lo dice el servidor.
- **Ficha de una planilla de finiquito**: pestaña **Cómputo** (solo si el tipo es `finiquito`; `ComputosDelFiniquito`), por
  persona y por prestación: días, período computado, ventana, método, salario usado y el que perdió el `max`, divisor, días de
  derecho y gozados, lo ya pagado con su parte por condición y por saldo inicial, el pendiente del saldo inicial, la leyenda del
  **período saldado** (`cerradoAlCorte`) y lo calculado. Sin `montos.ver` quedan los días y las fechas. Botón **Constancia** por
  recibo y «Constancias de todos» (PDF, `GET …/constancias.pdf`), solo con `montos.ver` y con la planilla calculada o más
  adelante; si el servidor la rechaza, su mensaje sale tal cual. La ficha se partió: `PanelesDeLaPlanilla` lleva el contenido de
  las pestañas y la sugerencia del siguiente paso salió a `sugerencia-de-la-planilla.ts` (la página volvió a quedar bajo 120
  líneas).
- **Trabajadores → «Terminar temporada»** (`TerminarTemporada`, ruta `planilla.trabajadores.terminar-temporada`, permiso
  `planilla.trabajadores.editar`): último día, causa del lote (por omisión fin del plazo o de la obra), filtro por grupo y
  buscador, casillas por persona con «Marcar todas» y «Quitar marcas» sobre lo que se ve, una **casilla de inamovilidad por
  lote** (con el texto del abogado) y una confirmación con el resumen. Si el servidor responde
  `causa_no_corresponde_al_contrato` (`detalles.trabajadores`), la pantalla lista a esas personas **sin terminar a nadie** y deja
  elegir otra causa por persona (`causasPorTrabajador`) o quitarlas del lote. Al terminar muestra cuántas relaciones se
  cerraron, quiénes ya estaban terminadas y los avisos por persona, y lleva a Planillas si se puede liquidar. La ayuda
  recomienda pactar los contratos de temporada «por hecho» («hasta concluir la cosecha de …»).
- **Textos de los avisos** (`avisos-de-finiquito.ts`): `prestacion_mensualizada_riesgo_salarial`,
  `prestacion_por_condicion_por_revisar`, `posible_contrato_indefinido`, `indemnizacion_fuera_del_sistema`,
  `terminacion_con_posible_inamovilidad` y los demás de la liquidación, con la gravedad de cada uno. Los avisos que piden una
  decisión salen como «por revisar» y cuentan en la pestaña Avisos.
- **Pruebas** (cliente): `edicion-de-finiquito`, `edicion-de-temporada`, `sugerencia-de-la-planilla`, pestañas y textos de
  avisos.

**Corregido tras la revisión de Opus (2026-12-16), con las decisiones de abajo.** Lo programado:

- **(a) Marca de proyecto.** `aplicacion/impresion/marcas-del-impreso.ts` (`MARCA_DE_PROYECTO`, `esProyectoDeImpreso`): en una planilla que no está `aprobada` ni `pagada`, cada hoja de los recibos y de las constancias lleva la marca fija arriba y en diagonal sobre toda la hoja («PROYECTO – no válido como constancia de pago, no firmar»). Reemplaza al aviso de «vista previa» anterior. No se configura. Pruebas: `generador-pdfkit-de-recibos.prueba.ts`.
- **(b) Reimpresiones.** Cada impresión de la constancia de una planilla `aprobada` o `pagada` se cuenta en `planilla.emisiones_de_constancia` (una fila por recibo; `EmisionesDeConstancia.registrarImpresion`, un `insert … on conflict do update` atómico) y deja una entrada `imprimir` en `core.auditoria` con el recurso `planilla.constancias` (número de planilla, número de recibo, número de impresión y versión; sin cifras). La primera impresión es el único original; desde la segunda, el rótulo de cada hoja dice «Reimpresión, copia de la constancia emitida el dd-mm-aaaa» (la fecha de la primera impresión en hora de Guatemala) y conserva el mismo número de recibo. En proyecto no se cuenta ni se audita nada. Pruebas: `casos-uso-de-impresion.prueba.ts` y `planilla-finiquito-reglas.api.prueba.ts`.
- **(c) Versión del texto.** `VERSION_ACTUAL_DEL_TEXTO` y `VERSIONES_DEL_TEXTO` (`constancia-de-liquidacion.ts`): el texto de la constancia (leyenda, notas de avisos y detalle de cada prestación) es una función por versión. Decisión del arquitecto de datos: la versión se congela en `emisiones_de_constancia.version_del_texto`, en la **primera impresión aprobada** (la emisión), no en `computos_de_finiquito`, que se reescribe al recalcular y puede cambiar entre el cálculo y la aprobación; la reimpresión usa esa versión aunque el texto vigente cambie. La tabla lleva RLS por empresa; la aplicación solo puede insertar y subir `impresiones` (no `delete`, y `update` solo de esa columna; `restricciones-de-planilla.ts`). Cuando una palabra cambie, se copia la versión vigente, se edita la copia y se sube el número. Migraciones **`0047_emisiones_de_constancia`** (tabla, con la ordinaria citada congelada; al unir con `main` pasaron de `0043` y `0044` a `0047` y `0048`) y **`0048_auditoria_de_impresiones`** (los recursos `planilla.constancias` y `planilla.certificados-de-trabajo` en `core.recursos_de_auditoria_permanente`). Acción de auditoría nueva `imprimir` en `core/compartido/aplicacion/auditoria.ts`. Prueba: `texto-congelado-de-la-constancia.prueba.ts`.
- **Certificado de trabajo (art. 87).** Botón **«Certificado de trabajo»** en la tarjeta de cada relación **terminada** de la ficha del trabajador (no sale con la relación vigente), con `planilla.trabajadores.ver` y `planilla.montos.ver`; no depende de `finiquito.habilitado` ni de que exista un finiquito. La ventana `VentanaDeCertificado` pregunta por la eficiencia y el comportamiento (hasta 300 letras cada uno) y la causa (casilla); todo vacío por omisión, y lo vacío no viaja. El servidor deja una entrada `imprimir` en `planilla.certificados-de-trabajo` por cada impresión con los apartados que llevaba (verdadero o falso) y sin los textos. Pruebas: `edicion-de-certificado.prueba.ts`, `certificado-de-trabajo.prueba.ts` y `planilla-finiquito-certificado.api.prueba.ts`.
- **Causas del lote y renuncia o mutuo acuerdo por escrito.** Servidor: el lote solo acepta `fin_de_plazo_u_obra` (por omisión) y `despido_injustificado` (`CAUSAS_DE_LOTE`; otra causa responde `causa_no_permitida_en_el_lote`, 422); la renuncia y el mutuo acuerdo, en la terminación individual (`constaPorEscrito`) y en el lote (`constanciasPorEscrito`, la lista de personas), exigen la confirmación del escrito firmado (`constancia_escrita_requerida`, 400, con `detalles.trabajadores` en el lote) y la dejan en el detalle de la auditoría `cerrar` (`constaPorEscrito: true`). Cliente: la causa del lote se elige solo entre esas dos; cada persona marcada tiene el botón «Otra causa» que la pasa a la sección «Personas con otra causa» (`PersonasConOtraCausa`), donde se le elige la causa y, con renuncia o mutuo acuerdo, su casilla «Consta por escrito y firmado por el trabajador» (la terminación individual la lleva igual). **Arreglo de la pantalla trabada:** `conCausaDelLote` vacía `sinCalzar` cuando la causa del lote deja de ser `fin_de_plazo_u_obra` (el servidor solo rechaza esa), `pendientesDeCausa` solo exige causa propia a quienes van aparte, y elegirle a una persona la misma causa del lote la devuelve al lote en vez de dejarla pendiente. Pruebas: `edicion-de-temporada.prueba.ts`, `edicion-de-cambios-de-ficha.prueba.ts` y `planilla-terminacion-escrita.api.prueba.ts`.

### Respuesta del representante del usuario (2026-12-15): PL-FTc, hallazgos de la revisión

**Dictámenes**

- **Abogado laboral (2026-12-16).** Tal como está, PL-FTc es incorrecto. Con ajustes queda correcto.
  - Al abrir la pantalla cae la premisa con que se separó PL-FTa («mientras no haya pantalla»). Aparecen dos riesgos:
    - Una constancia impresa antes de aprobar puede firmarse con cifras que después cambian (CT arts. 30 y 17; Constitución art. 106).
    - Las reimpresiones no se distinguen del original (§26.7 punto 7).
  - El adjunto firmado, la autorización de descuento, la lista y el aviso de embargo no son obstáculo legal para que haya pantalla.
  - El certificado del art. 87 es obligatorio en toda terminación y no puede quedar «pendiente» (CT arts. 87, 269, 271 y 272).
  - La renuncia y el mutuo acuerdo son actos individuales y escritos, así que no pueden ser la causa de un lote (CT arts. 83 y 30). El fin de plazo u obra solo vale en contratos a plazo o por obra (CT arts. 25, 26 y 82).
- **Contador.** Ninguno de los tres hallazgos es de su materia. Como auditor pide no dejar circular varios «originales» de una misma constancia: que la primera impresión sea la única original, que las reimpresiones digan que son copia, que cada impresión quede en la auditoría y que el texto quede congelado. Aprobar un finiquito antes de PL-FTa no cambia lo contable (P-33). Las confirmaciones de especialista que exige el diseño quedan cumplidas con estos dictámenes.

**Decisiones**

1. **PL-FTc ya no espera a todo PL-FTa (opción B del abogado).** Se une si cumple tres condiciones, que pasan de PL-FTa a este paso:
   - **(a) Marca de proyecto.** Mientras la planilla no esté `aprobada` o `pagada`, todo PDF de constancia sale con la marca fija «PROYECTO – no válido como constancia de pago, no firmar». Esto vale para la constancia de finiquito y la de planilla ordinaria, una por una o con «Constancias de todos».
   - **(b) Reimpresiones.** Cada impresión de una constancia aprobada queda en `core.auditoria`, con su recurso en `core.recursos_de_auditoria_permanente`. Desde la segunda impresión lleva «Reimpresión, copia de la constancia emitida el dd-mm-aaaa», con el mismo número y la fecha de la primera emisión.
   - **(c) Versión del texto.** La versión del texto queda congelada; columna y lugar los decide `arquitecto-de-datos`. Se reimprime desde los datos congelados (P-14 a).

   El adjunto de la constancia firmada, la autorización de descuento, la lista de relaciones y el aviso de embargo siguen en PL-FTa. La marca y la leyenda no se pueden configurar, porque son prueba. `planilla.finiquito.habilitado` sigue en `true` por omisión.

   **Por qué:** se sigue la opción del especialista, que cierra el riesgo legal sin atrasar el trabajo diario. No se cambia un valor ya acordado. En la tabla de pasos, la dependencia de PL-FTc pasa a decir «PL-FT, PL-6c y las condiciones (a) a (c) de §26.2».

2. **Certificado de trabajo (art. 87): se programa en PL-FTc antes de unir.**
   - **Dónde y cuándo:** un botón en la relación terminada, dentro de la ficha del trabajador. No sale con la relación vigente. No depende de `finiquito.habilitado` ni de que exista un finiquito. Exige `planilla.trabajadores.ver` y `planilla.montos.ver`.
   - **Ventana:** pregunta si el trabajador pidió que consten la eficiencia y el comportamiento (en texto) y la causa (casilla). Todo vacío por omisión.
   - **Contenido:** el predeterminado es solo lo obligatorio, y no se puede configurar, porque la ley dice «únicamente».
   - **Auditoría:** cada impresión deja una entrada con quién la hizo, cuándo y qué apartados opcionales llevaba, como prueba de que el certificado se generó (no de que se entregó; corregido el 2026-12-16, ver la tercera revisión). Los textos no se guardan.
   - **Por qué:** la obligación es de toda terminación, la ruta ya existe y el especialista lo recomienda.

3. **Causa del lote en «Terminar temporada».**
   - **Causas del lote:** solo las que el patrono decide por su cuenta: fin de plazo u obra (predeterminada) y despido con responsabilidad.
   - **Causas solo por persona:** la renuncia y el mutuo acuerdo, como causa propia o en `TerminarRelacion`, con la casilla obligatoria «consta por escrito y firmado por el trabajador», que queda en el detalle de la auditoría. Las demás causas (despido justificado, muerte…) también van solo por persona.
   - **Corrección del cliente:** cuando la causa del lote deja de ser `fin_de_plazo_u_obra`, `sinCalzar` se vacía o deja de exigir causa propia. Elegirle a una persona la misma causa del lote no puede dejarla trabada. Se agrega la prueba en `edicion-de-temporada.prueba.ts`.
   - **Configuración:** no se puede configurar, porque es una regla de prueba y no una política de la empresa.
   - **Por qué:** se sigue al especialista, y así se elimina el caso que trababa la pantalla.

Nada de esto se escala al dueño: no toca dinero, no cambia una decisión suya ni contradice `docs/PLAN.md`.

**Pendiente (no hecho en este paso):**

- El adjunto de la constancia firmada (queda en PL-FTa). El certificado de trabajo del art. 87 ya está hecho en este paso.
- **Para PL-FTa (decidido el 2026-12-15, ver la respuesta del representante abajo):** el recibo de la planilla ordinaria también lleva (b) y una forma de (c): conteo de impresiones, entrada `imprimir` en `core.auditoria` con el recurso `planilla.recibos` (auditoría permanente, migración nueva), rótulo de reimpresión y texto congelado de `planilla.recibos_pdf.leyenda_de_conformidad`. El `arquitecto-de-datos` decide la tabla; el abogado, si la leyenda debe rechazar frases de renuncia. No bloquea PL-FTc.
- **Para PL-EL:** la causa «renuncia» o «mutuo acuerdo» de embarazo o lactancia se decide al diseñarlo; la casilla del escrito firmado ya está en este paso.
- Elegir de una lista las relaciones del finiquito (hoy el rango por fecha de fin) cuando PL-FTa traiga `relacion_no_terminada`.
- Mostrar en la lista de «Terminar temporada» el tipo de contrato y la fecha pactada de cada persona para anticipar a quién no le
  corresponde fin de plazo (el listado de trabajadores no trae esos datos; hoy se sabe por la respuesta del servidor).
- Ayuda de la misma recomendación («por hecho») en el formulario del contrato.
- Prueba en el navegador de punta a punta (`pruebas-qa`) de terminar temporada, crear el finiquito, calcular, aprobar e imprimir.

### Respuesta del representante del usuario (2026-12-15): PL-FTc, hallazgos de la segunda revisión

**Dictámenes**

- **Abogado laboral (2026-12-16).**
  - Hallazgo 1: el rechazo del servidor (`causa_no_corresponde_al_contrato`, 422) es correcto. El fin de plazo u obra solo vale en contratos a plazo o por obra cuya fecha de fin no caiga antes de la pactada (CT arts. 25, 26 y 82). Si el contrato es indefinido o se termina antes de tiempo, es un despido. Pide que la pantalla diga a quién rechazó el servidor y por qué. Si no lo dice, el usuario tiende a registrar un despido como fin de plazo, y eso se reclama después (arts. 82 y 84). La regla no se configura.
  - Hallazgo 2: el recibo firmado es la prueba del patrono (CT arts. 30, 102, 278 y 281; arts. 353 y 354; Constitución art. 106).
    - (a) Ya está aplicada.
    - (b) Sí para el recibo ordinario, en PL-FTa. Usa el mismo mecanismo que la constancia, con un recurso propio de auditoría permanente.
    - (c) Solo si el recibo lleva alguna declaración.
    - Nada de esto se configura. No bloquea PL-FTc.
- **Contador (auditor).**
  - Hallazgo 1: no es de su materia. Pide que la persona rechazada quede marcada con el mensaje del servidor.
  - Hallazgo 2: no es mandato de ley, sino buena práctica de control interno.
    - (b) Para todo recibo de una planilla `aprobada` o `pagada`. Tener un comprobante que se cuenta y otro que no es incoherente ante un inspector.
    - (c) Solo si hay texto declarativo.
    - La primera impresión conserva «Original / Copia de la empresa».
    - No se configura. Va en PL-FTa y no bloquea la unión.

Las confirmaciones de especialista que exige el diseño quedan cumplidas con estos dictámenes.

**Decisiones**

1. **«Terminar temporada»: la pantalla dice a quién rechazó el servidor y por qué. Se corrige antes de unir PL-FTc.**
   - La regla del servidor no cambia y no se configura.
   - En el cliente, toda persona que esté en `sinCalzar` se marca en la lista, sea cual sea la causa del lote y aunque ya tenga una causa propia de fin de plazo. Junto a su nombre va el motivo: «contrato indefinido» o «la fecha de fin es anterior a la pactada».
   - Si el servidor no identifica a las personas, se muestra al menos su mensaje. Nunca queda un error vacío ni un reintento que falla igual.
   - La pantalla no cambia sola ni la fecha ni la causa. Sugiere revisar el contrato o elegir para esa persona la causa que corresponda.
   - El caso se agrega a `edicion-de-temporada.prueba.ts`.
   - **Por qué:** lo recomiendan los especialistas. Un bloqueo es correcto cuando hay dinero en juego (indemnización), pero tiene que explicarse.
2. **Recibo de la planilla ordinaria: también lleva (b) y una forma de (c). Se programa en PL-FTa y no bloquea la unión de PL-FTc.**
   - **(b) Reimpresiones.**
     - Se cuenta cada impresión del recibo de una planilla `aprobada` o `pagada`, impreso solo o con «Constancias de todos».
     - Cada impresión deja una entrada `imprimir` en `core.auditoria` con el recurso `planilla.recibos`. La entrada lleva planilla, número de recibo y número de impresión, sin cifras.
     - Ese recurso se suma a `core.recursos_de_auditoria_permanente` en una migración nueva.
     - La primera impresión es el único original y conserva «Original / Copia de la empresa». Desde la segunda, las dos hojas dicen «Reimpresión, copia del recibo emitido el dd-mm-aaaa», con el mismo número y la fecha de la primera emisión en hora de Guatemala.
     - En proyecto no se cuenta nada.
     - El `arquitecto-de-datos` decide la tabla: la misma `emisiones_de_constancia` o una paralela, con una fila por recibo.
   - **(c) Texto congelado.**
     - El recibo ordinario lleva una declaración: la leyenda `planilla.recibos_pdf.leyenda_de_conformidad`, que la empresa puede cambiar.
     - Por eso, el texto de esa leyenda queda congelado en la primera impresión aprobada, y las reimpresiones lo usan aunque la configuración cambie después.
     - No hacen falta versiones de texto como en la constancia, porque las cifras ya quedan congeladas al aprobar.
   - **Configuración:** ni (b) ni (c) se configuran, porque son prueba y no política de la empresa. El texto de la leyenda sigue siendo configurable como ya estaba.
   - **Para el abogado en PL-FTa:** si esa leyenda configurable debe rechazar frases de renuncia («nada se me adeuda», «renuncio»), como ya las evita la constancia.
   - **Por qué:** lo recomiendan los dos especialistas. Que haya un solo original por pago no cambia documentos ya entregados y es coherente con la constancia de finiquito. La marca de proyecto (a) ya cubre el riesgo principal, así que puede esperar a PL-FTa.

Nada de esto se escala al dueño: no toca dinero, no cambia una decisión suya, no contradice `docs/PLAN.md` y los especialistas coinciden.

**Hecho en PL-FTc (2026-12-16):** «Terminar temporada» marca en «Personas con otra causa» a cada persona que el servidor rechazó, con el motivo y la sugerencia, sea cual sea la causa del lote; si el servidor no dice quiénes, se muestra su mensaje. Sigue sin poderse enviar mientras esa persona conserve fin de plazo u obra.

### Respuesta del representante del usuario (2026-12-16): PL-FTc, hallazgos de la tercera revisión

**Dictámenes**

- **Abogado laboral (2026-12-16). Correcto con ajustes.**
  - Hallazgo medio. La constancia firmada es la prueba principal del pago (CT arts. 30 y 102). Si esa constancia se presenta como «copia» de un original que nunca existió, se puede impugnar. Certeza media: el juez valora la prueba en conciencia.
    - En el certificado del art. 87, la auditoría no puede decir «entregado» cuando el PDF no se generó. Debe decir «generado», y solo cuando el PDF existe. La entrega se prueba con el recibido firmado del trabajador.
    - Una impresión cuenta solo si el PDF se generó. Es regla fija.
  - Bajos de su materia:
    - (a) La v1 del texto depende de constantes que se pueden editar, y eso rompe la condición (c). Pide cerrarlo en este paso con una prueba de instantánea o de hash. Un cambio de texto crea una v2. Certeza alta.
    - (b) La frase «se pagan en la planilla ordinaria N/AAAA» se recalcula al reimprimir, y eso rompe P-14 a. Hay que congelarla en la primera emisión; `arquitecto-de-datos` decide dónde. Certeza alta.
    - (c) Los dos motivos llevan a remedios distintos: indefinido (CT arts. 26 y 82) y fecha anterior a la pactada (CT art. 84). El servidor debe devolver el motivo por persona. No bloquea, pero va antes de PL-QA.
  - Pendientes:
    - El certificado del art. 87 es obligatorio en toda terminación, va siempre disponible y sus opcionales vienen apagados.
    - La ayuda «por hecho» (CT art. 25 b) también va en el formulario del contrato.
    - Mostrar el tipo de contrato y la fecha pactada es una prevención que conviene, pero no bloquea.
  - Nada de esto se configura.
- **Contador (auditor). Correcto con ajustes.**
  - La bitácora solo registra hechos que ocurrieron (buena práctica de control interno, NIA 230 y 500; no es un artículo de ley).
    - El original nace cuando el PDF se generó sin error. Lo que falla antes no cuenta, no se audita y no fija la fecha del original.
    - Si la descarga se corta después de generar el PDF, el original sí existió, y la siguiente impresión es reimpresión.
    - Vale igual para el certificado de trabajo.
  - Pide una prueba: si el generador falla (cola llena o pdfkit), `impresiones` no sube, no queda entrada en la auditoría, y la siguiente impresión sale como original con su fecha.
  - La v1 debe quedar inmutable, con una prueba de instantánea.
  - El número de la ordinaria se congela en la primera emisión. Si esa ordinaria se anula, la copia no cambia. Pregunta si basta un aviso en pantalla (a) o si además va una nota al pie (b); recomienda (a).
  - Separar los dos motivos (CT arts. 82 y 84) no bloquea.
  - Nada se configura por empresa.

Las confirmaciones de especialista que exige el diseño quedan cumplidas con estos dictámenes.

**Decisiones**

1. **Una impresión cuenta solo si el PDF se generó. Se corrige antes de unir PL-FTc.**
   - Aplica a la constancia de liquidación (`generar-constancias-de-liquidacion.ts`) y al certificado de trabajo (`generar-certificado-de-trabajo.ts`). Se suben `impresiones`, se escribe la entrada `imprimir` y se fija la fecha del original solo cuando el generador terminó sin error.
   - Si el generador falla, no queda conteo, ni auditoría, ni fecha. El siguiente intento sale como original.
   - Si la descarga se corta con el PDF ya generado, ese PDF fue el original, y lo siguiente es reimpresión.
   - El mecanismo lo elige `arquitecto-de-datos` con el programador. Puede ser generar el PDF dentro de la misma unidad de trabajo, para que el fallo la deshaga, o reservar el turno del generador antes de registrar. Las dos cumplen. Si se genera dentro de la transacción, se cuida que no quede abierta más de lo razonable con «Constancias de todos».
   - La entrada de auditoría del certificado prueba que se **generó**, no que se entregó. Se corrige la frase «como prueba de la entrega» de la decisión 2 del 2026-12-15. La entrega se prueba con el recibido firmado del trabajador.
   - Prueba obligatoria: con un generador que falla, no sube `impresiones`, no queda entrada en `core.auditoria` y la impresión siguiente sale como original con su fecha. Se prueba en los dos documentos.
   - **No se configura:** es integridad del registro y prueba ante el MINTRAB o un juez, igual para cualquier rubro y régimen.
   - **Por qué:** los dos especialistas coinciden. Es la condición (b) de §26.2 que ya se había decidido, y un registro de algo que no ocurrió rompe un control.
2. **La v1 del texto queda inmutable. Se hace antes de unir.**
   - `NOTA_DEL_AVISO`, `LINEA_DE_EMBARGO_EN_LA_TERMINACION`, las notas de `armarBoleta` que usa la constancia y `NOMBRE_DE_LA_PRESTACION` se copian dentro de la versión 1, o la versión 1 las fija.
   - `texto-congelado-de-la-constancia.prueba.ts` suma una instantánea o un hash del texto completo de la v1, con datos fijos.
   - Toda edición de redacción crea una v2, que usan solo las emisiones nuevas. La v1 no se edita.
   - Si más adelante la empresa personaliza leyendas, esas leyendas también quedan dentro de lo congelado.
   - **No se configura.**
   - **Por qué:** es la condición (c) ya decidida, la piden los dos especialistas y sale barata.
3. **El número de la planilla ordinaria citada se congela en la primera emisión. Se hace antes de unir.**
   - La frase «se pagan en la planilla ordinaria N/AAAA», o su número, se guarda en la emisión, junto con la versión y la fecha del original. El lugar lo decide `arquitecto-de-datos`; lo natural es `emisiones_de_constancia`.
   - La reimpresión usa ese dato y no recalcula `ordinariasDelGrupo`.
   - Si después esa ordinaria se anula o cambia, la copia repite lo que decía el original: **opción (a) del contador**. Solo en pantalla (la ficha o el botón Constancia) se avisa que la planilla citada fue anulada y que la constancia necesita corrección. La corrección se hace con el trámite que corresponda (finiquito corregido o constancia nueva). No se agrega nota al pie en el PDF.
   - El aviso en pantalla puede ir en PL-FTa si necesita una consulta nueva, pero siempre antes de PL-QA. El congelado del número no puede esperar.
   - **No se configura.**
   - **Por qué:** P-14 a dice «cifras solo de lo congelado». Se elige lo conservador: no alterar un documento ya emitido.
4. **Motivo concreto por persona en «Terminar temporada». No bloquea la unión; va en PL-FTa, antes de PL-QA.**
   - En `causa_no_corresponde_al_contrato`, el servidor devuelve el código del motivo de cada persona: `contrato_indefinido` o `fin_anterior_a_lo_pactado`.
   - La pantalla muestra el motivo de cada persona en lugar del texto combinado, con la sugerencia propia de cada caso:
     - Contrato indefinido: otra causa (CT arts. 26 y 82).
     - Fecha anterior a la pactada: revisar la fecha o asumir la terminación anticipada (CT art. 84).
   - En el mismo trabajo se muestran en la lista el tipo de contrato y la fecha pactada de cada persona, para prevenir el rechazo. El servidor sigue rechazando como hoy.
   - **No se configura.**
   - **Por qué:** cumple la decisión 1 de la segunda revisión. Los dos especialistas la ven útil y no bloqueante, y el texto combinado actual ya evita que la pantalla se trabe.
5. **`actualizado_en` y `actualizado_por` en la reimpresión. Se hace en este paso.**
   - El `set` del `onConflictDoUpdate` de `EmisionesDeConstanciaDrizzle` los pone a mano.
   - Una prueba confirma que cambian en cada reimpresión.
   - Si la restricción de columnas (`restricciones-de-planilla.ts`) solo deja actualizar `impresiones`, se suman esas dos columnas a las permitidas.
   - **Por qué:** es una corrección técnica y barata, y la autoría es un control del proyecto.
6. **Pendientes de la fila.**
   - El botón «Certificado de trabajo» ya está programado en este paso (§34). El pendiente que dice lo contrario quedó viejo y se quita de la lista.
   - La ayuda «pactar la temporada por hecho» (CT art. 25 b) también va en el formulario del contrato. Es una ayuda y no se configura. Va en este paso si cabe, si no en PL-FTa.
   - Siguen en PL-FTa el adjunto de la constancia firmada y la elección de relaciones de una lista.
   - La prueba de punta a punta en el navegador (`pruebas-qa`) y la suite completa al integrar (coordinador) siguen como estaban.

Nada de esto se escala al dueño: no toca dinero, no cambia una decisión suya, no contradice `docs/PLAN.md` y los especialistas coinciden. La única corrección a una decisión anterior es a una del representante: «prueba de la entrega» pasa a «prueba de que se generó».

**Hecho en PL-FTc (2026-12-16, tercera revisión):**

- **Una impresión cuenta solo si el PDF se generó.** Mecanismo: el PDF se genera dentro de la misma unidad de trabajo que registra la emisión (constancia) o antes de dejar el rastro (certificado); si falla, la transacción se deshace y no queda conteo, auditoría ni fecha. La transacción dura lo que dura la fila del generador (de a una generación por vez, con tope de la fila y de recibos por solicitud). Pruebas: `casos-uso-de-impresion.prueba.ts` (con una unidad de trabajo que deshace) y `certificado-de-trabajo.prueba.ts`.
- **Texto v1 inmutable.** `texto-v1-de-la-constancia.ts` guarda copias propias de las leyendas, las notas de avisos, el embargo, el nombre de las prestaciones y las notas del IGSS; `texto-congelado-de-la-constancia.prueba.ts` fija el hash del texto completo con datos fijos (el mismo hash que daba el código anterior a este cambio). Toda edición de redacción es una v2.
- **Ordinaria citada congelada** en `emisiones_de_constancia.ordinaria_citada_numero` y `ordinaria_citada_anio` (nulas si no había), fijadas en la primera emisión; la reimpresión las usa y no recalcula. Migración `0047_emisiones_de_constancia`.
- **Autoría:** el upsert pone `actualizado_en` y `actualizado_por` a mano; la restricción de columnas ya los permitía. Probado en `planilla-finiquito-reglas.api.prueba.ts`.
- **Ayuda «por hecho»** en el formulario de la relación (`CamposDeRelacion.vue`).
- **Pendiente (PL-FTa, antes de PL-QA):** el motivo por persona (`contrato_indefinido` / `fin_anterior_a_lo_pactado`) en `causa_no_corresponde_al_contrato`, con el tipo de contrato y la fecha pactada en la lista de «Terminar temporada»; el aviso en pantalla de que la ordinaria citada fue anulada y la constancia necesita corrección (opción a, sin nota al pie); el adjunto de la constancia firmada y la elección de relaciones de una lista.

## 34. PL-12 programado, servidor (2026-12-15)

Los reportes de §13 bajo `/planilla/reportes/<clave>` y `…/exportar`. Leen lo que ya guardan PL-6 a PL-10. **Trae la migración `0049_fecha_de_retencion_del_isr`** (la función `planilla.fecha_de_retencion_del_isr` y el `isr_retenido_del_mes` que la usa; se renumeró de 0043 a 0047 al traer la base, §34.2, y de 0047 a 0049 al unirse detrás de las 0047 y 0048 de PL-FTc, 2026-12-16).

**Hecho:**

- **Diez reportes**, uno por clave: `libro-de-salarios`, `resumen-del-igss`, `datos-incompletos`, `sueldos-no-deducibles`,
  `contingencia-laboral`, `costo-de-la-mano-de-obra`, `saldos-de-provisiones`, `sueldos-pagados-y-por-pagar`,
  `isr-retenido-por-mes` y `finiquitos-del-periodo` (§23.4.7). «Planilla del período» y los recibos siguen en PL-7.
- **Forma común** (`aplicacion/dto/reporte.dto.ts`): cada reporte devuelve `columnas` (clave, título, tipo `texto|entero|dinero|fecha`),
  `filas`, `totales` (suma en centavos enteros de las columnas de dinero que se suman), `notas`, empresa y período. El Excel
  (`aplicacion/reportes/hojas-de-reporte.ts`) es de dos hojas, «Reporte» con la fila de totales y «Datos». Cada reporte es una
  `DefinicionDeReporte` del `CATALOGO_DE_REPORTES` y sus filas salen de `ConsultasDeReportesDrizzle` (SQL de Planilla, dentro de la
  transacción; la base limita por empresa, localidad y grupo de pago).
- **Período**: `?desde=&hasta=` (opcionales; por omisión, del 1 de enero del año de hoy a hoy; máximo 366 días, si no
  `rango_de_reporte_invalido`). Cada reporte filtra por el fin del período del recibo (`periodo_hasta`); el resumen del IGSS y los
  sueldos no deducibles, por el `mes_de_seguridad_social` de la planilla; los pagos y los finiquitos, por el `hasta` de la planilla.
  Solo cuentan recibos vigentes de planillas aprobadas o pagadas.
- **Permisos**: ver exige `planilla.reportes.ver`; exportar, `planilla.reportes.exportar` y un límite de 10 por minuto por usuario y
  reporte (S17). Los reportes con `conMontos` (todos menos `datos-incompletos` y `contingencia-laboral`) responden 400
  `montos_sin_permiso` sin `planilla.montos.ver`; esos dos salen sin las columnas de dinero (la contingencia sin sus cuotas). La
  prueba de contrato de montos recorre las rutas nuevas.
- **Contingencia laboral**: corregida en §34.1 (sus avisos salen de las reglas del dominio, no de SQL repetido).

**Decisiones:**

- **Lo que ve el usuario, no la empresa entera.** A diferencia de la declaración del IGSS (PL-10, toda la empresa), los reportes
  respetan el alcance de localidad y grupo del usuario, y cada reporte lo dice en sus `notas`. El pago a la SAT del ISR es de toda la
  empresa: con alcance parcial, lo retenido puede salir menor que lo pagado (también anotado).
- **ISR por mes**: corregido en §34.1: usa el mismo criterio de la declaración (migraciones 0034, 0035 y 0049), no la fecha prevista de la planilla.
- **Saldos de provisiones**: saldo inicial + provisiones de las líneas − lo pagado por las líneas de aguinaldo, Bono 14, vacaciones
  gozadas o compensadas e indemnización, hasta la fecha final. «Descuentos» es lo no descontado por falta de neto
  (`pendiente_no_descontado`); el saldo por préstamo llega con los descuentos programados.
- **Sueldos pagados y por pagar**: una fila por planilla y forma de pago (con quien pagó en «efectivo sin banco») y una «Por pagar» con
  el neto de los recibos pendientes.

## 36. PL-12c programado (cliente, 2026-12-16)

Pantallas de los diez reportes de §34 sobre el servidor de PL-12. Lo que depende de la configuración, del alcance o de los permisos lo decide el servidor (columnas, notas, secciones, «Parcial»); el cliente dibuja lo que llega y no adivina reglas.

**Hecho:**

- **Lista** `/planilla/reportes` (menú Reportes, `planilla.reportes.ver`): tarjetas en dos grupos («Personas y obligaciones» y «Dinero»), más «Planilla del período» (PL-7c). Sin `planilla.montos.ver` solo se ofrecen «Datos incompletos» y «Contingencia laboral» (los dos que el servidor entrega sin dinero) y una línea dice por qué faltan los demás.
- **Un reporte** `/planilla/reportes/:clave` (una sola página para los diez; una clave que no existe muestra un estado vacío con el camino de vuelta). Filtro de período con «Desde», «Hasta» y atajos (este mes, mes pasado, este año, año pasado) que arman el reporte con un toque; por omisión, del 1 de enero a hoy, igual que el servidor. El cliente solo revisa que estén las dos fechas y que no vayan al revés; el máximo de 366 días lo dice el servidor con su mensaje.
- **Tabla genérica** por las columnas del servidor (`texto`, `entero`, `dinero`, `fecha` con los formatos de la empresa), primera columna fija al deslizar en el celular (la página no se mueve), fila de totales, nombre accesible con el conteo. «Ocultar las N columnas sin datos» (el filtro de pantalla que §34 dejó para PL-12c; la primera columna nunca se oculta). Los avisos y la naturaleza de la contingencia se muestran con palabras («Obligación (se provisiona)», «Posible (solo se revela)»); un código nuevo del servidor se lee con espacios.
- **Notas** del servidor siempre visibles (también sin datos y en papel), y **secciones** aparte con su título y notas que no se suman a los totales (los retiros abiertos de «Sueldos pagados y por pagar», visibles solo con `planilla.pagos.ver` porque así los manda el servidor).
- **Excel**: botón con `planilla.reportes.exportar`; el libro de salarios y el resumen del IGSS piden además `planilla.trabajadores.ver` (como el servidor). Exporta el período que se está viendo, no lo que haya quedado escrito en el filtro, y el botón se bloquea mientras se genera. **Imprimir** con el encabezado de la empresa y el período.
- **Pruebas**: `edicion-de-reportes.prueba.ts` (períodos, atajos, columnas vacías, textos) y `catalogo-de-reportes.prueba.ts` (diez claves, permisos de ver y de exportar).
- **Unión con PL-FTc**: las pruebas de API de PL-12 que terminaban relaciones por renuncia ahora marcan `constaPorEscrito` (PL-FTa lo exige); la migración de PL-12 quedó como `0049` (§34).

**Pendiente (anotado, no hecho):**

- **Prueba en el navegador** de punta a punta (`pruebas-qa`): no se levantó la app en este paso.
- **PDF** de los reportes (hoy Excel e impresión del navegador), **cuadrillas** y los avisos de PL-CU, el aviso de extranjeros sin permiso de trabajo y el cotejo del libro con la plantilla del MINTRAB (§34).
- **Confirmación del contador** del ajuste de «Sueldos no deducibles» (LAT art. 23 f): Confirmado por contador-guatemala (2026-12-16): correcto con ajustes (A, B y C) (§36.1); el reporte se muestra con su nota corregida.
- Una búsqueda por texto dentro de un reporte largo no se programó: los totales son del reporte entero y filtrar filas los haría confusos; se decide con el uso real.
- La ayuda de los reportes (texto de cada columna) queda para la pasada de ayudas.

### 36.1 Confirmación del ajuste de «Sueldos no deducibles»

**Respuesta del representante del usuario (2026-12-16), PL-12c: «Sueldos no deducibles por falta de planilla del IGSS» (D22-20)**

Dictámenes:
- **contador-guatemala:** «correcto con ajustes». Confirma el fondo de D22-20. Según la LAT (Decreto 10-2012, arts. 21 num. 4, 22 y 23 f), la remuneración que no se acredita con la planilla presentada al IGSS no es deducible. Es un ajuste de la conciliación del ISR (costo o gasto no deducible) y no un asiento. Está bien contarlo por `mes_de_seguridad_social` con los recibos sin `cotiza_igss`, y la provisión de cuotas omitidas contra un gasto no deducible (C16) es correcta. Pide tres ajustes. A: que la nota quede condicionada al Régimen sobre las Utilidades, porque en el Régimen Opcional Simplificado, en una empresa exenta o en una entidad no lucrativa no hay conciliación. B: avisar que el reporte no detecta los meses calculados pero no presentados al IGSS. C: desglosar por concepto como mejora. Falta cotejar el texto literal del art. 23 f.
- **abogado-laboral-guatemala:** «correcto con ajustes». El reporte puede salir antes porque solo informa. Señala que el art. 23 f también alcanza a las prestaciones laborales, y deja como preguntas los meses `en_tramite`, el patrono no obligado al IGSS («cuando proceda») y la planilla presentada pero sin pagar. Pide cambiar la nota, que hoy da por hecho un criterio fiscal.

Decisiones:
1. **La confirmación queda cumplida.** El dictamen del contador cierra la condición «antes de PL-12c» de la fila PL-12, de §34 punto 11 y de §36. En esos tres lugares: «Confirmado por contador-guatemala (2026-12-16): correcto con ajustes (A, B y C)». En D22-20 (§22.1): «solo Régimen sobre las Utilidades».
2. **Nota del reporte. Se cambia antes de unir y es obligatorio.** El texto queda así: «Si la empresa tributa en el Régimen sobre las Utilidades, este monto se suma como gasto no deducible en la conciliación del ISR (LAT art. 23 f). En el Régimen Opcional Simplificado no aplica, pero muestra una contingencia ante el IGSS. No incluye los meses en que la planilla del IGSS se calculó pero no se presentó o no se pagó; revíselos con su contador contra las planillas presentadas». La ayuda no cita el art. 23 f entre comillas hasta cotejarlo en el Diario de Centro América. **Hecho.**
3. **Régimen del ISR.** Por ahora basta la nota condicional. Leer `regimenIsr` de los datos fiscales de la empresa para mostrar la nota que corresponde queda para la pasada de reportes. Arquitecto-de-datos decide si se lee con `usaTablasDe: ['libro-de-compras']` o si los datos fiscales pasan a core. No se crea una opción nueva, porque el régimen es un dato fiscal de la empresa.
4. **Qué cuenta el reporte.** El valor predeterminado es el conservador, como hace la SAT: toda la remuneración de quien no está en la planilla del IGSS. En la pasada de reportes, sin frenar PL-12c, se agregan las columnas «Afecto al IGSS», «Bonificación incentivo» y «Otros», y las prestaciones (aguinaldo, Bono 14, vacaciones, indemnización y finiquitos) por separado. También se agrega una columna o marca para los meses en que la empresa estaba `en_tramite`, y la nota de que el patrono no obligado al IGSS lo revisa con su contador («cuando proceda»). Es solo presentación y no lleva configuración.
5. **Lo que decide el contador de cada empresa.** Si los meses `en_tramite`, los sueldos del patrono no obligado o una planilla presentada pero sin pagar son deducibles se decide fuera del sistema. El reporte da los datos y no da nada por hecho.

Dictámenes de los especialistas, en resumen:
- **Contador:** las seis observaciones de la revisión son correctas. Lo del ISR ya está decidido en §32.3 y §33. La contingencia es un saldo a una fecha de corte, no lo que pasó en el período. No hace falta ninguna configuración nueva.
- **Abogado laboral:** «correcto con ajustes». El art. 27 del CT permite el contrato verbal en el campo, así que no se marca a todos los que no tienen contrato escrito. Las terminaciones salen de una sola fuente (`debeIndemnizacion`). El libro de salarios necesita el desglose de los arts. 61 a) y 102 y del AM 124-2019.

Con esos dictámenes quedan cumplidas las confirmaciones de especialista que el diseño pedía.

1. **ISR retenido por mes (hallazgo alto). Decidido.**
   - Se corrige; no se deja como «diferencia».
   - Usa la misma función o vista que las migraciones 0034/0035, no un SQL aparte:
     - con el criterio `pago`, cuenta la fecha del pago vigente de cada recibo;
     - los recibos `sin_pago` cuentan por `greatest(fecha_de_pago, aprobada_en)`, con la hora de Guatemala;
     - con `devengo`, cuenta el mes de `hasta`;
     - no se agrega la opción «fecha prevista» (§32.3).
   - Columnas: mes, ISR retenido, ISR pagado a la SAT (`pagos_de_isr_retenido`) y diferencia.
   - Aparte va una nota, que no suma, con los recibos aprobados con ISR que todavía no se pagan: «se verán en el mes en que se paguen».
   - La constancia anual usa el mismo criterio.
   - **Quien solo ve parte de la empresa:** opción **a**. Ve solo lo que le toca, con la nota «Parcial: no use este total para declarar». Las columnas de ISR pagado a la SAT y de diferencia solo las ve quien tiene la empresa entera.
   - Por qué: es el mismo criterio de §31 para los totales parciales y no muestra cifras de fuera de su alcance.
   - No hay configuración nueva. Se sigue usando `planilla.isr.mes_de_retencion`, que ya existe.
   - Hay que corregir la nota de §34.
2. **Avisos que faltan en la contingencia. Decidido: se programan en PL-12.**
   - Entran:
     - `posible_contrato_indefinido`, `antiguedad_por_revisar`, `contrato_verbal_no_permitido`, `terminacion_con_posible_inamovilidad`, `finiquito_sin_pagar` y `saldo_de_deuda_sin_cubrir`;
     - `relacion_vencida` y `relacion_sin_actividad` (§13);
     - `periodo_anterior_sin_historial` (§26);
     - quienes tienen prestaciones excluidas (`finiquito.prestaciones`);
     - la provisión de cuotas omitidas (C16, con `calcularCuotasOmitidas`), solo si la empresa eligió hacer esa provisión.
   - Quedan pendientes, con su motivo:
     - lo de cuadrillas (`posible_intermediario` y jornadas sin repartir), que va con PL-CU;
     - extranjeros sin permiso y menores con jornada completa, solo si Planilla no guarda la nacionalidad, el permiso o la fecha de nacimiento. Si los guarda, entran ahora.
   - Que estos avisos salgan **no se configura**: protegen al patrono.
   - Sí se configura lo que ya existe: `contrato_verbal_dias_max`, `relaciones.dias_sin_actividad` (30), `finiquito.dias_para_pagar` (0), `finiquito.prestaciones` y la elección de C16.
   - **Columna «naturaleza»:** se agrega, con `obligacion` (se provisiona) o `posible` (solo se revela), según la sección 21 de la NIIF para las PYMES.
     - El valor predeterminado de cada aviso viene de un catálogo del dominio, con su prueba.
     - Es criterio profesional del contador de cada empresa, así que se puede cambiar por empresa en `planilla.contingencia.naturaleza_de_avisos`: mapa de aviso a naturaleza, auditado y con motivo.
     - El reporte dice «clasificación sugerida; confírmela con su contador».
3. **Reglas repetidas en SQL. Decidido: hay una sola fuente, el dominio.** La ficha, la constancia y la contingencia leen las mismas funciones del dominio (o una lectura común): `avisos-de-contrato`, `avisos-de-trabajador`, `avisos-de-la-liquidacion` y `debeIndemnizacion`.
   - (a) Se quita `sin_contrato_escrito`.
     - Solo sale `contrato_verbal_no_permitido`: puesto que no es `domestico`, actividad que no es `agricola` y más días que `contrato_verbal_dias_max`.
     - El jornalero con contrato verbal válido no sale; es lo que pasa en la finca de referencia.
     - En la ficha va una nota informativa sobre la constancia de inicio del art. 27. No es una fila de la contingencia.
   - (b) Terminaciones. Una fila puede llevar varios códigos, sin cifras de indemnización:
     - despido injustificado o indirecto de un contrato indefinido: `indemnizacion_fuera_del_sistema`;
     - despido injustificado de un contrato a plazo, antes del plazo: `terminacion_antes_del_plazo` **e** `indemnizacion_fuera_del_sistema`;
     - fin de plazo de una relación con `posible_contrato_indefinido`, o de una que siguió después del plazo pactado: `indemnizacion_fuera_del_sistema`;
     - fallecimiento: `prestacion_post_mortem_fuera_del_sistema`.
4. **Relaciones terminadas sin finiquito. Decidido.**
   - Es una foto a la fecha `hasta`. Entra toda relación con `fecha_de_fin + dias_para_pagar <= hasta` que no tenga un finiquito **liquidado**, sin límite por `desde`.
   - **Liquidado** quiere decir una de dos cosas:
     - un recibo de finiquito vigente en una planilla aprobada, con un pago vigente fechado hasta el corte;
     - o un recibo `sin_pago` aprobado.
   - Un finiquito en borrador o calculado no cuenta como liquidado. Uno aprobado y sin pagar sale como «finiquito aprobado sin pagar».
   - No se quitan las que pudieran estar prescritas, porque la prescripción hay que alegarla (contador). Lo conservador es seguir mostrándolas.
     - Una columna dice los meses desde el fin.
     - Pasados 24 meses, una nota dice «posible prescripción (CT arts. 260 y 264): consulte a su abogado».
   - Se usa `planilla.finiquito.dias_para_pagar`: 0 por omisión, de 0 a 30, por empresa. La nota dice que ese margen no detiene los salarios caídos del art. 78.
   - Con `finiquito.habilitado = false`, la relación sale con el texto de §23.4.6 y deja de salir cuando se adjunta la constancia firmada.
5. **Libro de salarios (equivalente). Decidido: se agrega el desglose en la fase 1.**
   - **Trabajador:** correlativo, nombre, DPI o CUI, NIT, sexo, edad, nacionalidad, número de afiliación al IGSS, puesto (foto), fecha de ingreso (`antiguedad_desde`) y fecha de retiro.
   - **Tiempo:** período, días trabajados, horas ordinarias y extraordinarias (vacías si es destajo o tarea).
   - **Ingresos:** salario ordinario, salario extraordinario, séptimos y asuetos, vacaciones, bonificación incentivo (siempre aparte), otras bonificaciones y comisiones, aguinaldo, Bono 14, indemnización y otras prestaciones de la terminación, y total.
   - **Descuentos:** cuota laboral del IGSS, ISR, «descuentos judiciales» (sin nombrar la pensión alimenticia), anticipos y préstamos, otros descuentos, y total.
   - **Líquido**, y en la versión impresa espacio para la firma o la huella.
   - Si falta un dato, por ejemplo la nacionalidad o el número de afiliación:
     - se lee de donde esté guardado (tercero o trabajador);
     - si no existe, la columna sale vacía con un aviso, sin bloquear;
     - si el dato no se guarda en ningún lado, lo ve `arquitecto-de-datos`.
   - Nota fija: «Equivalente para control interno; no sustituye el libro autorizado por el MINTRAB cuando la empresa ocupa 10 o más trabajadores permanentes (CT art. 102)».
   - No se configura nada de lo legal. Ocultar las columnas vacías es un filtro del reporte, no una configuración.
   - Queda pendiente, sin frenar el paso, cotejar las columnas con la plantilla vigente del portal del MINTRAB. Lo hace quien tenga acceso de patrono.
6. **Pruebas. Decidido: son obligatorias en PL-12.**
   - **Alcance**, a cargo de `seguridad` y QA:
     - un usuario limitado por grupo o por localidad ve solo lo suyo;
     - otra empresa no ve nada;
     - el ISR parcial lleva su nota y no muestra lo pagado a la SAT.
   - **Cuadre del contador:**
     - un recibo pagado en un mes distinto del previsto cae en el mes del pago;
     - un recibo aprobado sin pagar no cuenta y sale en la nota;
     - un recibo `sin_pago` aprobado antes o después de su fecha cae según `greatest`;
     - si se anula un pago, su ISR sale de ese mes;
     - con `devengo`, cae en el mes de `hasta`;
     - el reporte es igual a `isr_retenido_del_mes` en cada mes;
     - las provisiones cumplen saldo inicial + provisión − pagos = saldo final;
     - las cuotas omitidas de quien no tiene IGSS dan lo mismo que un cálculo a mano con las tasas vigentes;
     - una relación terminada el año pasado sin finiquito sale en el reporte de este año.
   - **Lo laboral:**
     - el jornalero agrícola con contrato verbal no sale; el oficinista con contrato verbal de más de 60 días sí sale;
     - en el despido injustificado de un contrato a plazo salen los dos códigos;
     - el fin de plazo con `posible_contrato_indefinido` lleva indemnización;
     - el finiquito aprobado sin pagar sigue saliendo;
     - `dias_para_pagar = 5` se respeta;
     - la inamovilidad sale cuando hay `es_madre`;
     - con `finiquito.habilitado = false` sale el texto de §23.4.6;
     - en el libro, la bonificación incentivo, el aguinaldo, el Bono 14 y el IGSS van en columnas separadas.

**Configuración:**
- Nueva: solo `planilla.contingencia.naturaleza_de_avisos`, por empresa y auditada; su valor predeterminado es el catálogo del dominio.
- Se siguen usando las que ya existen: `planilla.isr.mes_de_retencion`, `planilla.finiquito.dias_para_pagar`, `finiquito.habilitado`, `finiquito.prestaciones`, `contrato_verbal_dias_max`, `relaciones.dias_sin_actividad` y la elección de C16.

Hay que corregir §34 para que diga que solo quedan pendientes lo de cuadrillas (PL-CU) y, si faltan los datos, lo de extranjeros y menores.

**Lo programado (2026-12-16):**

- **ISR por mes** (`reporte-de-isr`): la migración `0047_fecha_de_retencion_del_isr` (antes 0043) crea `planilla.fecha_de_retencion_del_isr(por, estado_de_pago, fecha_de_devengo, fecha_de_pago, aprobada_en, fecha_del_pago)` (pura, la regla de 0034 y 0035) y rehace `isr_retenido_del_mes` para que la use; el reporte la llama sobre los recibos que el usuario ve, y por cada mes del período compara lo visible con `isr_retenido_del_mes` (toda la empresa): si algún mes difiere, el resultado es parcial. Columnas: mes, recibos, ISR retenido, ISR pagado a la SAT, diferencia y fecha del pago. La constancia anual de ISR (fase 2) debe usar la misma función. Un reporte puede ahora decidir qué columnas oculta y qué notas suma (`LecturaDeReporte`).
- **Contingencia** (`aplicacion/reportes/contingencia/`): lee a cada persona con sus relaciones y condiciones (`personasParaContingencia`) y aplica las funciones del dominio: `avisosDeContrato` (`posible_contrato_indefinido`, `contrato_verbal_no_permitido`, `antiguedad_por_revisar`), `avisosDeTrabajador` (`relacion_vencida`), `relacionSinActividad` (nueva, `dominio/relacion-sin-actividad.ts`), `avisosDeLaTerminacion` (la parte de terminaciones de `avisosDeLaRelacion`, extraída sin cambiar su orden: `debeIndemnizacion`, `terminacion_antes_del_plazo`, post mortem, inamovilidad) y `avisoDelFiniquitoPendiente` (`dominio/finiquito-pendiente.ts`). Lo que sale de los datos de la planilla sigue en SQL: empresa sin inscribir, sin IGSS, bajo el mínimo, días sin DPI, productividad, la provisión de C16 (las líneas `provision_cuotas_omitidas`, solo con `planilla.contingencia.cuotas_omitidas = provisionar`) y los avisos que el cálculo guardó en los recibos (`periodo_anterior_sin_historial`, `saldo_de_deuda_sin_cubrir` y `prestaciones_fuera_de_este_documento`, que sale como `prestaciones_excluidas`). Las cuotas omitidas se calculan con `montoDeCuotasOmitidas` (extraída de `calcularCuotasOmitidas`), la misma cuenta de la provisión de cada recibo.
- **Terminaciones**: salen las del período (`fecha_de_fin` entre `desde` y `hasta`); la fila lleva todos sus códigos y es `obligacion` si alguno lo es.
- **Finiquito pendiente**: una relación terminada cuya `fecha_de_fin + dias_para_pagar <= hasta` sin finiquito liquidado sale como `relacion_terminada_sin_finiquito`; con el finiquito aprobado y sin pagar, como `finiquito_sin_pagar`. La ficha conserva su regla (avisa pasados los días, `hoy > fin + días`); el reporte usa la de esta decisión (`fin + días <= corte`).
- **Libro de salarios**: las columnas de la decisión 5. «Otras bonificaciones y comisiones» y «otros descuentos» son lo que el recibo devengó o descontó de más sobre lo nombrado, así el total cuadra. Las horas ordinarias son los días trabajados por las horas de la jornada de la condición. La nacionalidad se muestra como su código (`GT`). Ocultar columnas vacías no se programó (es un filtro de pantalla, PL-12c).
- **Configuración nueva**: `planilla.contingencia.naturaleza_de_avisos` (empresa e instalación, auditada; predeterminado `NATURALEZA_SUGERIDA` de `dominio/contingencia-laboral.ts`).
- **No hay `despido_indirecto`**: `CAUSAS_DE_FIN` no lo tiene; si se agrega, `debeIndemnizacion` es el único lugar que cambia.
- **Pruebas**: unitarias del dominio y de los reportes; de API, `planilla-reportes-isr`, `planilla-reportes-alcance`, `planilla-reportes-contingencia` y `planilla-reportes-cuotas`.

### 34.2 Corrección de PL-12 tras la segunda revisión de Opus (2026-12-16)

**Respuesta del representante del usuario (2026-12-16), PL-12: retiros abiertos y observaciones de la revisión**

Resumen de los dictámenes:
- **Abogado laboral: correcto con ajustes.** Lo que salió del banco y no llegó al trabajador con firma o huella no es salario pagado (CT arts. 4, 92 y 102). Si el patrono no puede probar el pago, cae en falta (CT arts. 269 a 272).
  - Recomienda poner los retiros abiertos como sección propia del reporte, con aviso a los 15 días (el art. 92).
  - La foto al corte, los días sin DPI y la columna «Días trabajados» están mal.
  - La nota de los menores es falsa.
- **Contador: correcto con ajustes.**
  - El retiro abierto es efectivo de la empresa en custodia, no pago de salario. Va en una sección que no se suma (NIIF para las PYMES, sección 11), con aviso a los 3 días.
  - El ISR va neto, con las devoluciones (LAT art. 79), y «parcial» se decide por el alcance del usuario.
  - La contingencia es a la fecha de corte (sección 21).
  - Confirma el criterio `sin_pago` (ya resuelto con la 0043).
- **Seguridad:** no ve inyección SQL ni fuga entre empresas, y da por cerrada la revisión del SQL. Recomienda:
  - pedir `trabajadores.ver` para exportar el libro de salarios y el resumen del IGSS;
  - poner límite al GET de los reportes;
  - quitar `execute` a PUBLIC en `fecha_de_retencion_del_isr`;
  - aplicar la misma regla del motivo bajo el mínimo en el DTO y en el reporte.

Con estos dictámenes quedan cumplidas las confirmaciones de especialista que pedían §34 y la revisión.

1. **Retiros abiertos (hallazgo medio). Decidido: sección propia dentro de «Sueldos pagados y por pagar», que no se suma a los totales de las planillas.** Se deja sin efecto la nota de §34 «reporte aparte si el dueño lo pide».
   - **Una fila por retiro `abierto` a la fecha `hasta`:**
     - número, fecha y custodio;
     - monto, repartido a recibos, entregado (firma o huella), repartido sin entregar y sin repartir;
     - días que lleva abierto.
   - **Cuadre:** monto = entregado + repartido sin entregar + sin repartir (+ sobrante depositado + faltante, si ya se liquidó).
   - **En las filas de efectivo de un retiro**, «pagado» es solo lo entregado con constancia. Lo repartido y sin entregar sale en «Por pagar: pendiente de entrega (en custodia)». Esta regla es fija porque la manda la ley (CT arts. 88, 92 y 102).
   - **Nota fija:** «El efectivo en custodia no es salario pagado; concílielo con un arqueo».
   - **Alcance:**
     - quien ve la empresa entera ve el retiro completo;
     - con alcance parcial, solo ve lo repartido a los recibos que puede ver, con la nota «Parcial» (el mismo criterio de §34.1, punto 1);
     - la sección exige además `planilla.pagos.ver`.
   - **Configuración nueva:** `planilla.retiros.dias_para_aviso`, por empresa y por instalación, auditada.
     - Por omisión, **3 días** (la práctica de control del contador). Acepta de 1 a 15; 15 es el tope legal de la quincena del CT art. 92.
     - Pasado ese plazo, el retiro sale resaltado y la contingencia da el aviso `salario_retirado_sin_entregar`, con naturaleza `obligacion`.
   - Que la sección salga no se configura, porque es control.
   - Por qué: lo pide §13, los dos especialistas coinciden y no hace falta tabla nueva.
2. **ISR por mes. Decidido.**
   - Tres columnas:
     - «ISR retenido» (líneas mayores que 0);
     - «Devoluciones o ajustes» (líneas menores que 0, LAT art. 79);
     - «Neto a enterar», que debe ser igual a `isr_retenido_del_mes`.
   - **«Parcial» lo decide el alcance del usuario, no comparar cifras.** Si alguien con la empresa entera obtiene una suma distinta de la función, sale un aviso de descuadre y no se oculta nada.
   - Prueba obligatoria: el reporte igual a la función en cada mes, con un mes que tenga una línea negativa.
   - No hay configuración nueva. Se quita de los pendientes el criterio `sin_pago`: ya está resuelto con la 0043.
3. **Foto al corte de la contingencia. Decidido: se corrige en PL-12, sin configuración.**
   - La relación es vigente si `fecha_de_inicio <= hasta` y (`fecha_de_fin` es nula o `fecha_de_fin > hasta`).
   - Se toma la última novedad con fecha `<= hasta`.
   - El finiquito cuenta como liquidado con `aprobada_en <= hasta` y un pago vigente fechado `<= hasta` (§34.1, punto 4).
4. **Relaciones terminadas antes de usar Arrancar o liquidadas fuera del sistema. Decidido: se agrega a la fila PL-FTa.**
   - Marca «liquidada fuera del sistema», con fecha de liquidación y motivo, auditada.
   - Si la relación terminó antes del corte de la carga inicial (saldos iniciales), el adjunto es **opcional**.
   - Si terminó después, la constancia firmada es **obligatoria**.
   - La nota «posible prescripción» a los 24 meses (§34.1, punto 4) se mantiene: no borra el aviso.
   - Sin configuración.
5. **Libro de salarios. Decidido.**
   - «Días trabajados» = `dias_laborados`.
   - `dias_pagados` va en una columna aparte, «Días pagados».
   - Sin configuración: es formato legal (CT art. 102, AM 124-2019).
   - El cotejo con la plantilla del MINTRAB sigue pendiente.
6. **Días pagados sin DPI. Decidido: se cuentan en el año calendario de la fecha de corte**, con la misma cuenta del control P-15 y de `planilla.sin_dpi.dias_por_anio`, que ya existe (30 por omisión).
   - Se suma el aviso «altas sin documento», con el número de personas, que remite al reporte «Datos incompletos».
   - Sigo al abogado porque la variable es anual. El título cambia a «en el año».
7. **DPI, NIT y afiliación en el libro de salarios y en el resumen del IGSS. Decidido.**
   - En pantalla basta con `planilla.reportes.ver` + `planilla.montos.ver`.
   - Para **exportar** esos dos reportes se exige además `planilla.trabajadores.ver`.
   - Es control de acceso, así que no se configura. Aplica el principio de que ver una lista no da derecho a llevársela entera.
   - Cada exportación queda en el rastro.
8. **`motivo_bajo_minimo`. Decidido: sigue visible.** La ayuda del campo dice «No escriba cifras». La regla es una sola para el DTO y el reporte. No se configura.
9. **Seguridad. Decidido en PL-12.**
   - El `GET /planilla/reportes/<clave>` usa `limitarImpresos` con 60 por minuto por usuario. Es un valor de instalación.
   - A `planilla.fecha_de_retencion_del_isr` se le quita `execute` para PUBLIC y se le da a `arrancar_app`:
     - en la 0043 si todavía no está en `main`;
     - si ya está, en una migración nueva.
10. **Textos. Decidido.**
    - La nota de la contingencia dice: «La empresa no admite menores de 18 años (P-13); por eso no hay avisos de menores».
    - Se corrige «Sin migración» en el encabezado de §34 (PL-12 trae la 0043) y la lista de pendientes.
    - «Datos incompletos» lleva NOTA_DE_ALCANCE.
11. **Sigue pendiente, sin frenar la unión:** que el contador confirme el ajuste de «Sueldos no deducibles» (LAT art. 23 f) antes de PL-12c. Los literales de los arts. 258 a 264 y 272 del CT se cotejan en el texto oficial.

- **Por qué:** sigo la recomendación de los especialistas cuando coinciden. Cuando difieren, elegí:
  - el umbral del contador como valor predeterminado, con el tope legal del abogado como máximo;
  - el año calendario del abogado, por coherencia con P-15.

  Nada de esto cambia reportes cerrados ni registros hechos: solo corrige cómo se presentan, según §13 y §34.1.
- **Estado:** decidida, no se escala al dueño. Al revisar, el dueño puede fijarse sobre todo en el umbral de 3 días y en exigir `trabajadores.ver` para exportar.

**Lo programado (2026-12-16):**

- **Migración**: al traer la base (`6e735dbc`) la 0043 de PL-12 chocó con `0043_descuentos_programados`; se borró y se volvió a generar como **`0047_fecha_de_retencion_del_isr`** detrás de la 0046. El `REVOKE … FROM PUBLIC` y el `GRANT … TO arrancar_app` de `fecha_de_retencion_del_isr` van en la misma 0047 (no estaba en `main`, así que no hizo falta otra migración). Al unir con PL-FTc (2026-12-16), que trajo sus `0047` y `0048`, el coordinador la renumeró a **`0049`** con el mismo SQL.
- **Retiros abiertos**: `sueldosPagadosYPorPagar` cuenta como pagado solo el efectivo de un retiro con `entregado_en` (firma o huella) y suma la fila «Por pagar: pendiente de entrega (en custodia)»; la sección «Retiros abiertos» (`SeccionDeReporte`, hoja propia del Excel, fuera de `totales`) sale con `planilla.pagos.ver`, y el aviso `salario_retirado_sin_entregar` de la contingencia también. La consulta es `retiros-abiertos.drizzle.ts` (lee `retiros_de_efectivo` abiertos con fecha hasta el corte; lo repartido y entregado suma solo los recibos que el usuario ve). «Parcial» sale de `veLaEmpresaEntera()` (`app.alcance_total` con localidades y grupos de pago). Limitación: no hay fecha de liquidación del retiro, así que «abierto a la fecha» es el estado actual con fecha del retiro hasta el corte; el cuadre «+ sobrante + faltante» solo aplica a retiros liquidados, que no salen en la sección. Configuración: `planilla.retiros.dias_para_aviso` (3; 1 a 15; empresa e instalación; auditada) en `configuracion-de-pagos.ts`.
- **ISR**: columnas mes, recibos, retenido, devoluciones o ajustes, neto, pagado, diferencia (neto menos pagado) y fecha de pago; la diferencia y lo pagado se ocultan si el usuario no tiene alcance total; el descuadre de quien ve todo sale como nota.
- **Contingencia**: la relación se lee como estaba al corte (`alCorte`), la última novedad y la condición, hasta el corte, y el finiquito con `aprobada_en` en hora de Guatemala; los días sin DPI son del año calendario del corte con el límite `planilla.sin_dpi.dias_por_anio`; nuevo aviso `altas_sin_documento` (`posible`) y `salario_retirado_sin_entregar` (`obligacion`); la nota de menores se corrigió.
- **Libro de salarios**: «Días trabajados» (`diasLaborados`) y «Días pagados» (`diasPagados`).
- **Seguridad**: `DefinicionDeReporte.permisoParaExportar` (`planilla.trabajadores.ver` en el libro y el IGSS); la exportación de esos dos queda en la auditoría con la acción nueva `exportar` (recurso `planilla.reportes`, `anterior` con el reporte, el período y el número de filas, nunca los datos); límite de 60 por minuto por usuario en las consultas.
- **`motivo_bajo_minimo`**: se muestra tal cual en el DTO de la planilla y en el reporte (misma regla); la ayuda del campo pide no escribir cifras.
- **Pendiente para otros pasos**: PL-FTa (marca «liquidada fuera del sistema», punto 4); PL-12c (pantallas: mostrar la sección de retiros y las columnas nuevas); PDF de los reportes; cotejo del libro con la plantilla del MINTRAB; confirmación del contador de «Sueldos no deducibles» (LAT art. 23 f).
- **Pruebas**: unitarias de `retiros-abiertos`, del ISR, del libro y de la auditoría de exportaciones; de API, `planilla-reportes` (exportar con `trabajadores.ver`, límite de 60), `planilla-reportes-isr` (línea negativa), `planilla-reportes-retiros` y `planilla-reportes-contingencia-corte`.

Por qué: el reporte solo informa. No genera partidas ni cambia lo declarado, ni reportes o registros ya cerrados. El especialista confirmó el fondo, y se acepta su recomendación. Arrancar sirve a cualquier régimen fiscal, así que la nota no puede suponer el Régimen sobre las Utilidades. El dueño puede cambiar esta respuesta.

#### Respuesta del representante del usuario (2026-12-16): PL-8f, embargos, anticipos y descuentos programados en el finiquito

_Decidida con el criterio del dueño; él puede revisarla y cambiarla. Antecedentes que mandan: §22.13 PE-1 a PE-3 (manda la orden; no retener menos de lo ordenado), §23.7.2 P-32 (según el art. 99), §31.1.1 punto 9 (primero se ofrece descontar el saldo en la liquidación y después condonar), §31.3 y §31.4 (condonar está controlado y lleva el aviso `condonacion_puede_ser_salario`)._

**Resumen del dictamen (abogado-laboral-guatemala, 2026-12-16).**
- Lo que hay en main es incorrecto.
  - `recalcularCuotasDeFiniquito` devuelve `avisosDeEmbargos` vacío y no lee `descuentos_programados`. Si el patrono paga en el finiquito la parte que alcanza una orden de alimentos («salario y prestaciones»), responde ante el juzgado por lo que debió retener (CT art. 97). Hallazgo alto.
  - El saldo de un anticipo no se descuenta y el patrono pierde, sin enterarse, el derecho del art. 99.
  - `limitarDescuentosDelFiniquito` deja que un préstamo de un tercero tome el 100 % de las vacaciones compensadas, cuando solo puede tomar la proporción del art. 96. Hallazgo medio.
- Está bien y se conserva:
  - la parte salarial del último tramo se paga y se embarga en la ordinaria (§23.4.1 a);
  - IGSS e ISR van primero y el neto queda ≥ 0;
  - la cuota sindical queda fuera;
  - aguinaldo y Bono 14 nunca responden por un anticipo sin autorización.

**Decisión 1. Los embargos corren en el finiquito (ley, no configurable).**
- Se usa la misma prelación del motor ordinario: IGSS e ISR → alimentos → comunes → anticipo y deuda con el patrono → préstamos de terceros y otros voluntarios.
- La base es la de PE-3, con las líneas que alcanza la orden.
- Límites: los parámetros `embargo_alimentos_max_pct`, `embargo_comun_max_pct` y `planilla.embargos.combinacion`, como en la ordinaria.
- Con base `literal`, quien gana el salario mínimo o menos no sufre embargo común. Se mide con el salario diario de la última condición.
- Con `total_con_piso`, el piso es el mínimo diario × los días de vacaciones compensadas.
- `monto_mensual` solo toma lo que falta para el tope del mes, sumando lo que ya retuvo la ordinaria.
- Un embargo fijado a mano por encima del tope bloquea la aprobación del finiquito (§31.1.1 punto 1).
- No habrá opción para apagar los embargos en el finiquito: el patrono pagaría dos veces.

**Decisión 2. Qué responde por cada clase de descuento.**

| Rubro | Alimentos | Embargo común | Anticipo o deuda con el patrono | Préstamo de tercero u otro voluntario |
|---|---|---|---|---|
| Vacaciones compensadas y novedades salariales con `afecta_base_embargable` | Sí, según la orden | Sí, según la orden | Sí, hasta lo disponible | Hasta el límite del art. 96 |
| Aguinaldo y Bono 14 proporcionales | Solo con `alcanza_aguinaldo_y_bono14` | Ídem | Solo con la autorización guardada (PL-FTa) y `anticipo_contra_aguinaldo_y_bono14 = con_autorizacion` | Nunca |
| Indemnización | Solo con `alcanza_indemnizacion` (art. 82 en relación con el 97) | Nunca | **Nunca, ni con autorización** (art. 82; CT art. 12; Constitución art. 106) | Nunca |

La última fila precisa P-32: P-32 permitía tocar la indemnización con autorización. La ley lo impide, así que la regla queda más estricta, nunca más amplia.

Las novedades de descuento que el usuario agrega a mano se clasifican por la naturaleza de su concepto y siguen la regla de su clase.

**Decisión 3. Cómo se mide cada orden en el finiquito.**
- Dato nuevo `en_la_liquidacion` en `planilla.descuentos_programados`, con cuatro valores: `no_alcanza`, `porcentaje_de_la_orden`, `hasta_el_limite` o `monto_ordenado`.
  - Obligatorio en las dos clases de embargo y nulo en las demás.
  - **En el formulario se pide sin valor propuesto**, para que el operador lea la orden. Es lo único que evita retener de menos o de más (pregunta 3 del abogado).
  - La migración rellena lo existente: `porcentaje` → `porcentaje_de_la_orden` y los demás → `no_alcanza`. No hay clientes, así que el relleno no afecta datos reales.
- `monto_en_la_liquidacion`: obligatorio solo con `monto_ordenado` y mayor que 0.
- `alcanza_indemnizacion boolean default false`: solo con alimentos. Reemplaza la suma automática de la indemnización a la base de alimentos, también en la ordinaria. Ningún reporte cerrado cambia, porque hoy no hay líneas de indemnización.
- Las tres columnas entran en el disparador que impide cambiarlas con líneas aprobadas, en el Excel y en el DTO.

**Decisión 4. Saldo del anticipo o del préstamo al terminar.**
- `anticipo` y `deuda_con_el_patrono`:
  - se descuenta el **saldo completo** después de los embargos, hasta lo disponible (P-32, art. 99);
  - lo que no alcance queda vigente, con el aviso `saldo_de_deuda_sin_cubrir`;
  - **nunca se condona solo**. Condonar sigue pidiendo `planilla.anticipos.condonar`, motivo y el aviso `condonacion_puede_ser_salario` (§31.3 y §31.4);
  - el saldo también se puede cobrar en la próxima temporada si la persona se recontrata, o por la vía civil.
- `prestamo_de_tercero` y `otro_voluntario`: solo hasta el límite del art. 96. Para el resto, aviso `saldo_de_deuda_sin_cubrir`, para que el patrono informe al tercero.
- `cuota_sindical`: no se descuenta en el finiquito.
- Embargo con saldo: aviso `embargo_activo_en_terminacion` («informe al juzgado la terminación»), aunque se retenga 0. Si la persona se recontrata, la ficha avisa que hay un embargo de una relación anterior para que se confirme con el juzgado.

**Decisión 5. Configuración (`definirConfiguracion`, niveles empresa e instalación, todas `auditada: true`).**

| Clave | Predeterminado | Alternativa |
|---|---|---|
| `planilla.finiquito.saldo_de_anticipos` | `descontar` (P-32, §31.1.1 punto 9) | `conservar`: queda vigente para la próxima temporada, con aviso. Sirve a fincas con temporeros recontratados (el anticipo de la época muerta se recupera en la zafra). En cada recibo se puede ajustar la línea |
| `planilla.finiquito.anticipo_contra_aguinaldo_y_bono14` | `con_autorizacion` (se comporta como `nunca` mientras no esté PL-FTa) | `nunca` |
| `planilla.finiquito.limite_de_voluntarios_pct` | nulo, que significa usar `embargo_comun_max_pct` | Porcentaje menor. Tope de instalación: nunca más que `embargo_comun_max_pct` |
| `planilla.embargos.al_terminar_la_relacion` | `conservar`: terminarlo solo no libera al patrono si el juzgado no levantó la orden | `terminar`: se termina al aprobar el finiquito, con el motivo «fin de la relación» y su auditoría |

Queda fijo porque es ley:
- que los embargos corran según la orden;
- los topes y la prelación;
- que la indemnización no se compense;
- el límite del art. 96 para los préstamos de terceros;
- IGSS e ISR primero y neto ≥ 0;
- el bloqueo del embargo fijado por encima del tope.

Los porcentajes siguen siendo parámetros de Soporte.

**Paso nuevo de la tabla de pasos.**

| Paso | Qué | Tipo | Depende de | Validación |
|---|---|---|---|---|
| PL-8f | Embargos y descuentos programados en el finiquito (esta respuesta) | backend, con el ajuste del formulario de embargos para pedir `en_la_liquidacion` (en PL-8c o en una PL-8fc) | PL-8 y PL-FT (en main). La parte de aguinaldo y Bono 14 con autorización, de PL-FTa; sin ella rige `nunca`. Pagar la retención al juzgado es de PL-8b y no lo bloquea | `arquitecto-de-datos` (columnas, disparador y migración); abogado (cotejo de los arts. 82, 96, 97, 99 y 100 con el DCA, ya pendiente, no bloquea) |

Contenido de PL-8f:
1. **Motor.** `limitarDescuentosDelFiniquito` se reemplaza por `calcularEmbargos` y los pasos 4 a 6 en modo finiquito. `avisosDeEmbargos` deja de ir vacío y lleva `embargo_sin_margen`, `embargo_excede_limite`, `embargo_fijado_excede_limite`, `embargo_activo_en_terminacion` y `saldo_de_deuda_sin_cubrir`.
2. **Aprobación.**
   - Aplicaciones y saldos como en la ordinaria; con `monto_total` cubierto, el descuento termina.
   - `descuentos_cambiados_despues_de_calcular` también rige en el finiquito.
   - Con `al_terminar_la_relacion = terminar`, los embargos de la relación se terminan con su auditoría.
3. **Constancia en una versión nueva del texto** (la v1 queda congelada).
   - Cada descuento va como línea; el número de expediente del embargo solo se ve con `planilla.embargos.ver`.
   - El saldo pendiente del anticipo va como dato informativo, sin la frase «nada se adeuda».
   - Se quita la línea fija que manda retener a mano cuando el sistema ya retuvo.
4. **Pruebas obligatorias:** las 12 de la §5 del dictamen.

**Siguen pendientes (no bloquean PL-8f):**
- el cotejo con el DCA;
- R5: si los Decretos 76-78 y 42-92 tienen una regla propia de inembargabilidad del aguinaldo y el Bono 14;
- el artículo del Código Civil sobre la compensación en perjuicio de terceros;
- el dictamen del contador sobre el IGSS y el ISR de lo condonado.

### 26.8 PL-NX: Excel de novedades de aguinaldo y Bono 14 (2026-12-21)

- **Qué hay.** `GET /api/planilla/novedades/exportar` (todos los pagos vigentes), `GET /api/planilla/planillas/:planillaId/novedades-excel/plantilla` y `POST /api/planilla/planillas/:planillaId/novedades-excel/importar?ensayo=true|false` (las filas quedan **en esa planilla**), con el motor de `core/intercambio` (todo o nada, máximo 5,000 filas). Permisos `planilla.novedades.importar` (también para la plantilla) y `planilla.novedades.exportar`; además cada ruta pide `planilla.montos.ver` (guardia al final de la cadena, como en descuentos y saldos iniciales).
- **Columnas:** Persona (nombre o código), Concepto (solo los de naturaleza `aguinaldo` o `bono_14`), Fecha del pago, Monto, Período de la prestación (opcional), Observaciones y Planilla (informativa; vacía en las filas nuevas). Al exportar salen además «Planilla» (número de la planilla que ya tomó el pago) y «Estado». La clase siempre es `monto`.
- **Período vacío:** `RegistrarNovedadDePrestacion` lo propone con la regla de §26.7 punto 2 b (`dominio/periodo-de-prestacion.ts`, misma tabla que la del cliente; no es configurable, la fija la ley). Luego delega en `RegistrarNovedades`, así que cada fila tiene las mismas reglas, topes y rastro en la auditoría (`planilla.novedades`, acción `crear`) que la captura de la pantalla.
- **Pruebas:** `periodo-de-prestacion.prueba.ts`, `registrar-novedad-de-prestacion.prueba.ts`, `lo-debido-de-la-prestacion.prueba.ts` y `planilla-novedades-excel.api.prueba.ts`.

#### Respuesta del representante del usuario (2026-12-21) a los hallazgos de la revisión de PL-NX (Excel de pagos de aguinaldo y Bono 14)

**Dictámenes consultados**
- `abogado-laboral-guatemala`, del 2026-12-21: «correcto con ajustes».
- `contador-guatemala`, del 2026-12-21: «correcto con ajustes».

Los dos coinciden en lo de fondo:
- Lo importado tiene que quedar en una planilla que se pague. Si no, la empresa cree que pagó y en realidad cae en mora (Decreto 76-78, art. 2; Decreto 42-92; CT arts. 12, 102, 271 y 272).
- Un pago doble es dinero difícil de recuperar (CT arts. 97 y 99) y además deja mal la exención de ISR del período (Decreto 10-2012, art. 72).
- Los avisos de §26.7 nº 2 b también valen para el Excel.

La numeración de los artículos sigue pendiente del cotejo con el DCA (§23.7.7 nº 9). Ninguno de los tres puntos es configurable: son controles de dinero o fechas que fija la ley. Nada se escala al dueño. Los tres se corrigen **antes de unir PL-NX**.

**1. Las filas importadas quedan en la planilla de la ficha (decisión del programador nº 1 de §26.8: se reemplaza)**
- La importación se abre desde la ficha de una planilla y usa su `planillaId`. Cada fila nueva queda con ese `planillaId` y se ve en la pestaña Novedades de esa planilla.
- Si la planilla está en un estado que no admite capturar novedades en pantalla, se rechaza todo el archivo.
- Errores por fila, en el ensayo y al guardar:
  - la persona no pertenece al grupo de la planilla;
  - la fecha del pago no cae en el período de la planilla (en una complementaria, en sus fechas propias).
- **Fecha anterior a la planilla.** Mensaje: «Esa fecha corresponde a una planilla ya cerrada. Si el pago se olvidó, cárguelo en una complementaria de ese período; si ya se pagó fuera de Arrancar, regístrelo como saldo inicial (`aguinaldo_pagado_del_periodo` / `bono14_pagado_del_periodo`)».
- **Pago olvidado en una planilla aprobada o pagada.** La complementaria ya existe (§3.7, PL-6): se crea desde la ordinaria y se importa desde la ficha de la complementaria. Una planilla aprobada no cambia.
- **Pago tardío de un período anterior.** Se puede cargar: lleva una fecha dentro de la planilla abierta, y la columna «Período de la prestación» dice a qué período corresponde.
- El texto de la ventana se ajusta: «Las filas quedan en esta planilla».
- Pruebas:
  - fila con la persona de otro grupo;
  - fila con fecha fuera del período;
  - importación sobre una planilla que no admite novedades;
  - las filas importadas entran en el cálculo de esa planilla.

**2. Control de pagos repetidos**
- **Duplicado exacto: error en la fila.**
  - Cuándo: ya existe una novedad vigente con la misma persona, concepto, período de la prestación, fecha y monto, o la fila se repite dentro del mismo archivo.
  - Se revisa en el ensayo y otra vez en la transacción que guarda.
  - No se bloquea por «persona + concepto + período», porque hay dos pagos legítimos del mismo período: el 50 % de diciembre y el 50 % de enero, o un anticipo y su saldo.
  - Si de verdad son dos pagos iguales el mismo día, el segundo se captura en la pantalla.
- **Exceso sobre lo que corresponde: aviso (`pago_de_prestacion_excede_lo_debido`), no bloquea.**
  - Cuándo: lo pagado de esa persona, concepto y período de la prestación pasa de lo que corresponde en ese período (un salario promedio, proporcional al tiempo trabajado).
  - Lo pagado suma tres cosas: las novedades vigentes, el saldo inicial (`*_pagado_del_periodo`) y lo pagado en el finiquito.
  - Pagar de más es liberalidad del patrono, pero tiene que verse antes de confirmar.
  - Usa el mismo cálculo de lo que corresponde que ya tienen la provisión y el finiquito. Si no hay una función de dominio reutilizable, el programador lo consulta antes de escribir una nueva.
- **Exportación.** Lleva las columnas informativas «Planilla» (número) y «Estado», solo al exportar. Si al importar la columna «Planilla» viene llena, la fila da error «ya registrada en la planilla N». Así, el archivo exportado no se puede volver a cargar tal cual.
- Pruebas:
  - volver a importar el archivo exportado (todas las filas con error);
  - la misma fila dos veces en un archivo;
  - las dos mitades del aguinaldo, con fechas distintas, se aceptan;
  - el aviso de exceso con un saldo inicial.

**3. Avisos del período en el Excel (§26.7 nº 2 b; la pregunta abierta de §26.8 se cierra)**
- §26.7 ya decía que «sale un aviso», así que no se reabre. El Excel es otro camino para capturar la misma novedad.
- `anticipo_de_prestacion`, `pago_tardio_de_prestacion` y `periodo_de_prestacion_antiguo` salen **por fila** en el informe del ensayo y en la respuesta del guardado. Son avisos y no bloquean.
- Los calcula el servidor con la misma función de dominio que propone el período (`dominio/periodo-de-prestacion.ts`), para que la pantalla y el Excel usen una sola regla.
- No hace falta cambiar `core/intercambio`: el motor ya devuelve `avisos` por fila (`AvisoDeImportacion` en `resultado-de-importacion.ts`). No se consulta a `arquitecto-de-datos`.
- Prueba: un anticipo, un pago tardío y un período antiguo dan cada uno su aviso en el ensayo, en la fila y columna que corresponden.

**Preguntas del contador**
- nº 1: sí, la importación se ata a la planilla de la ficha.
- nº 2: la complementaria ya existe; el mensaje de error remite a ella.
- nº 3: el exceso sobre lo que corresponde es un aviso.
- nº 4: no hace falta ampliar el core.

#### Lo programado (2026-12-21, correcciones de la revisión)

- **Planilla de la ficha.** La plantilla y la importación cuelgan de la planilla (`/planilla/planillas/:planillaId/novedades-excel/...`); `ExigirPlanillaParaNovedades` rechaza el archivo entero si no es un borrador (422 `planilla_no_editable`). `RegistrarNovedades` ya revisaba grupo y período por fila; el mensaje de una fecha anterior a la planilla (monto) es el de la complementaria y el saldo inicial (`PagoDeUnaPlanillaCerrada`, mismo código `novedad_fuera_del_periodo`, también en la captura de la pantalla). El cliente arma el Excel con la planilla de la ficha (`ApiNovedades.intercambioDeLaPlanilla`) y el aviso de la ventana dice que las filas quedan en esa planilla.
- **Repetidos.** `ConsultasDePagosDePrestacion.existeIgual` (persona, concepto, período de la prestación, fecha y monto, solo vigentes). Como cada fila se crea dentro de la misma transacción del ensayo y del guardado, la fila repetida del mismo archivo encuentra a la primera y recibe el error `pago_de_prestacion_repetido`. «Planilla» llena da `pago_ya_registrado_en_planilla` (columna Planilla). «Estado» sale solo al exportar («Pendiente de calcular» o el estado de la planilla que tomó el pago).
- **Avisos.** `avisosDelPeriodo` pasó al dominio del servidor (misma regla que la ventana del cliente). `AvisosDePagoDePrestacion` los devuelve por fila, en la columna del período, y el de exceso en la del monto. **Único cambio al core:** `avisarDeFila` admite una lista de avisos por fila (una fila puede tener, por ejemplo, un pago tardío y un período antiguo a la vez); no cambia el resultado ni la forma de la respuesta.
- **Lo que corresponde (exceso).** Reusa `computoDelPeriodo` del finiquito: `LoDebidoDeLaPrestacion` arma la entrada con los mismos lectores (cadena de relaciones, historial, saldo inicial, política y cifras; `leerCifrasDeFiniquito` se extrajo del calculador y `entradaDeFiniquito` acepta solo lo de la relación que usa) cortado en la fecha del pago, el fin del período o el fin de la relación, la más temprana (respuesta del 2026-12-21 a los hallazgos de la segunda revisión, abajo). Lo pagado = recibos y saldo inicial del cómputo (incluido el finiquito) más las novedades vigentes del período que ninguna planilla aprobada o pagada tomó (`pendientesDelPeriodo`). Si no hay relación que cubra el período, falta una cifra de la ley o no hay base (ni recibos ni salario: cálculo en cero), no hay aviso: nunca impide cargar. (La «decisión del programador» de calcular siempre el período completo se reemplazó: ver abajo.)
- **Pruebas:** unitarias de dominio y casos de uso (la persona de otro grupo, fechas anterior y posterior, planilla que no es borrador, repetidos, avisos, exceso con el doble de lo debido y `LoDebidoDeLaPrestacion` con saldo inicial) y de API (ensayo y guardado, pestaña de la planilla, rastro en la auditoría, reimportar lo exportado, «Planilla» llena, misma fila dos veces, las dos mitades, avisos por fila y columna, fecha anterior y posterior, concepto o monto inválidos, calcular y planilla ya calculada, permisos).
- **Pendiente:** el cotejo de la numeración de los artículos con el DCA (§23.7.7 nº 9). No quedó nada para otra fila.

#### Respuesta del representante del usuario (2026-12-21) a los hallazgos de la segunda revisión de PL-NX (aviso de exceso)

**Dictámenes consultados**
- `abogado-laboral-guatemala` (2026-12-21): «correcto con ajustes». El hallazgo 2 procede. Con el período abierto, lo que corresponde se corta en la fecha del pago (Decreto 76-78, arts. 1, 2 y 4; Decreto 42-92, arts. 2 y 3). Lo que se paga de más es un anticipo que solo se recupera en el finiquito o con los límites de CT arts. 96, 97 y 99. La regla de lo pagado está bien: cada pago cuenta una sola vez.
- `contador-guatemala` (2026-12-21): «correcto con ajustes». Pide los mismos cambios. El aviso `anticipo_de_prestacion` no basta, porque dice que el pago se adelanta pero no si el monto pasa de lo ganado. El contador da los montos de las pruebas.
- La numeración de los artículos sigue pendiente del cotejo con el DCA (§23.7.7 nº 9).

Nada se escala al dueño. No cambia ninguna decisión suya: se cumple lo que ya decía §26.8 punto 2. Todo se corrige **antes de unir PL-NX**.

**1. Corte del cómputo de lo que corresponde (se reemplaza la «decisión del programador» de §26.8)**
- La fecha de corte es la más temprana de tres: la **fecha del pago** de la fila, el fin del período de la prestación y el fin de la relación.
- Se usa la fecha del pago y no la de la planilla porque el riesgo nace el día que sale el dinero.
- Base: la misma de `computoDelPeriodo`, con los días y salarios devengados hasta el corte. Respeta `planilla.finiquito.base_de_aguinaldo_y_bono14`.
- Lo pagado suma **todo el período**, sin cortarlo por fecha: recibos aprobados o pagados, saldo inicial `*_pagado_del_periodo` (incluido el finiquito), novedades vigentes que ninguna planilla aprobada o pagada tomó, y la fila que se importa. Si hubo un segundo anticipo, también se suma.
  - Una novedad que tomó una planilla anulada o devuelta a borrador cuenta como pendiente mientras siga vigente.
  - Una novedad anulada no cuenta.
- Tolerancia: solo el redondeo a centavos.
- Si falta la relación, una cifra o la base, no hay aviso, como ya está programado.
- El corte no se configura. Es un control de dinero que sale de la ley, y como solo es un aviso no estorba a quien adelanta pagos a propósito.

**2. Un solo aviso con dos mensajes (no bloquea)**
- El código sigue siendo `pago_de_prestacion_excede_lo_debido`, en la columna Monto. No cambia el contrato de la API.
- Período abierto: «El pago pasa de lo ganado a la fecha (Q X de Q Y). Si la persona se va antes del [fin del período], la diferencia es un anticipo que se descuenta en el finiquito (CT art. 99).»
- Período cerrado o relación terminada: «Lo pagado pasa de lo que corresponde al período (Q X de Q Y). Pagar de más es liberalidad de la empresa. Si su empresa paga más por pacto o contrato, ignore este aviso.»
- Se prefirió un solo código (como recomienda el contador) en vez de dos (como propone el abogado). Es un solo control: si lo pagado pasa del total proyectado al cierre, también pasa de lo devengado, y no hace falta avisar dos veces.

**3. Último mes del período (configurable)**
- Si el pago cae en el último mes calendario del período, se compara con el período completo. Ejemplos: aguinaldo pagado en noviembre o Bono 14 pagado a fines de junio. Lo que falta devengar es menos de un mes y el finiquito lo ajusta. Así no salen avisos que nadie atiende.
- Configuración `planilla.prestaciones.tolerar_ultimo_mes_del_periodo`: booleana, niveles empresa e instalación, predeterminado `true`. Con `false`, el aviso sale siempre que se pase de lo devengado a la fecha.

**4. Prestación mayor que la de ley por pacto, reglamento o contrato**
- Queda para una fase posterior. Hoy no existe una política por empresa con un aguinaldo o Bono 14 mayor; `aguinaldo_pct` y `bono_14_pct` son cifras legales de instalación.
- Mientras tanto, el mensaje de período cerrado lo menciona.
- Cuando se planifique, se consulta al abogado (CT arts. 12, 49 y 57) y al arquitecto.

**5. Pruebas (hallazgo 1, con la base real)**
- Prueba de API en `planilla-novedades-excel.api.prueba.ts`. Salario Q3,650, período cerrado, corresponde Q3,650:
  - A: saldo inicial Q2,000 + fila Q1,650 → sin aviso.
  - B: saldo inicial Q2,000 + fila Q2,000 → aviso en la fila y en la columna Monto.
  - C: saldo inicial Q2,000 + novedad ya tomada por una planilla aprobada Q1,000 + fila Q600 → sin aviso. Si sale, se contó dos veces.
  - D: lo mismo que C con fila Q700 → aviso.
  - Además: una novedad de una planilla anulada cuenta como pendiente.
- Casos de la regla, para la prueba de unidad y la de API. Ingreso el 2025-12-01, aguinaldo del 2025-12-01 al 2026-11-30:
  - anticipo de Q3,650 el 2026-05-31: corresponde Q1,820 → aviso de período abierto (hoy no sale);
  - anticipo de Q1,000 el 2026-05-31 → solo `anticipo_de_prestacion`;
  - 100 % el 2026-12-10 → sin aviso;
  - 50 % el 2026-12-10 + 50 % el 2027-01-20 → sin aviso;
  - relación terminada el 2026-05-31 y pago posterior de Q2,000 → aviso de período cerrado;
  - pago en noviembre de 2026 con la tolerancia encendida y con ella apagada.
- Estas pruebas cubren las consultas `LectorDeRelacionDeLaPersonaDrizzle.queCubre` y `ConsultasDePagosDePrestacionDrizzle.pendientesDelPeriodo`.

**Preguntas de los especialistas**
- Abogado nº 1: se corta en la fecha del pago.
- Abogado nº 2: sí, con la excepción del último mes, que es configurable y viene encendida.
- Abogado nº 3: queda para después; el mensaje lo menciona.
- Contador nº 1: sí.
- Contador nº 2: el mismo código con dos mensajes.

No hay cambios de datos: solo una clave de configuración y textos. No se consulta a `arquitecto-de-datos`.

#### Lo programado (2026-12-21, segunda revisión)

- **Corte.** `dominio/corte-de-lo-debido.ts` (`corteDeLoDebido`: la fecha del pago, el fin del período o el fin de la relación, la más temprana; con la tolerancia, el último mes calendario del período se compara con el período completo). `LoDebidoDeLaPrestacion` recibe la fecha del pago y la política `PoliticaDePrestaciones` (`infraestructura/politica-de-prestaciones-en-configuracion.ts`), y devuelve además si el período sigue abierto y su fin; `AvisosDePagoDePrestacion` elige entre los dos mensajes. Configuración `planilla.prestaciones.tolerar_ultimo_mes_del_periodo` en `configuracion-de-finiquito.ts` (empresa e instalación, `true`, sin auditar: solo cambia un aviso). El cliente no cambia: el aviso de exceso solo sale del servidor en la respuesta de la importación.
- **Pruebas:** `corte-de-lo-debido.prueba.ts`, `avisos-de-exceso-de-prestacion.prueba.ts` (los casos de la regla), `lo-debido-de-la-prestacion.prueba.ts` y, con la base real, `planilla-novedades-excel-exceso.api.prueba.ts` (A, B, C, D, novedad de planilla anulada, mayo, noviembre con la tolerancia encendida y apagada, y relación terminada). El caso «relación terminada y pago posterior» se prueba con el pago el último día de la relación, porque el sistema no admite pagos con fecha posterior al fin de la relación.
- **Pendiente (fase posterior, §26.8 nº 4):** aguinaldo o Bono 14 mayor que el de ley por pacto, reglamento o contrato; se planifica con el abogado y el arquitecto.
- **Pendiente:** el cotejo de la numeración de los artículos con el DCA (§23.7.7 nº 9).
