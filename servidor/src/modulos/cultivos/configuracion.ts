import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { COSECHAS_APARTE } from './configuracion-de-cosechas.js';
import { RENTA_EN_ESPECIE } from './configuracion-de-renta.js';
import { REPORTES } from './configuracion-de-reportes.js';

const montoOpcional = z.number().positive().multipleOf(0.01).nullable();
const porcentaje = z.number().min(0).max(100).multipleOf(0.01);

/**
 * Jornales de campo (`docs/modulos/diseno-cultivos.md` §10.4 y §22.1). La carga laboral se calcula sobre el salario
 * sin la bonificación: las prestaciones a todos los trabajadores y las cuotas patronales solo a los afiliados al IGSS.
 */
const JORNALES: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.jornales.tarifa_diaria',
    descripcion:
      'Tarifa diaria (en quetzales) que se propone en cada labor. Con el salario mínimo agrícola vigente y su bonificación incentivo como referencia.',
    esquema: montoOpcional,
    predeterminado: null,
    niveles: ['empresa'],
    requeridaParaOperar: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.origen',
    descripcion: 'De dónde salen los jornales: de Cultivos, o de Planilla cuando esté disponible.',
    esquema: z.enum(['cultivos', 'planilla']),
    predeterminado: 'cultivos',
    // Sin niveles mientras no exista el enlace con Planilla (PL-11): no se lista ni se puede fijar, y un «planilla» ya
    // guardado se ignora y rige «cultivos». PL-11 le devuelve el nivel `empresa`.
    niveles: [],
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.factor_de_prestaciones',
    descripcion:
      'Porcentaje de prestaciones (aguinaldo, bono 14, vacaciones e indemnización) sobre el salario sin bonificación, para todo trabajador. Referencia: 30.55. Lo fija la empresa con su contador.',
    esquema: porcentaje,
    predeterminado: 0,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.factor_de_cuotas_patronales',
    descripcion:
      'Porcentaje de cuotas patronales (IGSS, IRTRA e INTECAP) sobre el salario sin bonificación, solo para los trabajadores afiliados al IGSS. Referencia: 12.67. Lo fija la empresa con su contador.',
    esquema: porcentaje,
    predeterminado: 0,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.bonificacion_diaria',
    descripcion:
      'Parte de la tarifa diaria (en quetzales) que es bonificación incentivo y no entra en la base de la carga laboral. Se exige cuando algún factor es mayor que 0.',
    esquema: montoOpcional,
    predeterminado: null,
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.salario_minimo_agricola_diario',
    descripcion:
      'Salario mínimo agrícola diario (en quetzales, sin bonificación). Con valor, se avisa cuando la tarifa sin bonificación queda por debajo.',
    esquema: montoOpcional,
    predeterminado: null,
    niveles: ['empresa', 'instalacion'],
  }),
  definirConfiguracion({
    clave: 'cultivos.jornales.cuotas_de_referencia',
    descripcion:
      'Porcentaje de cuotas patronales con que el reporte «Jornales sin IGSS» estima la cuota que no se paga cuando la empresa no fijó su factor.',
    esquema: porcentaje,
    predeterminado: 12.67,
    niveles: ['instalacion'],
  }),
];

/** Cosecha y reparto de costos comunes (§3.6, §10.4). */
const COSECHA_Y_REPARTO: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.cosecha.valuacion',
    descripcion:
      'Cómo se valúa la cosecha al entrar a bodega. Por ahora solo al costo; el valor razonable queda reservado.',
    esquema: z.enum(['costo']),
    predeterminado: 'costo',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.cosecha.costo_provisional',
    descripcion:
      'Costo con que entra la cosecha antes de cerrar el ciclo: el estimado (presupuesto entre producción esperada) o el acumulado a la fecha.',
    esquema: z.enum(['estimado', 'acumulado']),
    predeterminado: 'estimado',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.reparto.base',
    descripcion:
      'Base con que se reparten los costos comunes de la finca: la superficie útil por días, o solo lo sembrado (con aviso de la NIIF para PYMES 13.9).',
    esquema: z.enum(['superficie_util_por_dias', 'solo_sembrado']),
    predeterminado: 'superficie_util_por_dias',
    niveles: ['empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.carencia.bloquear_cosecha',
    descripcion: 'Con sí, cosechar antes de que pase la carencia del último insumo aplicado es un error y no un aviso.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
  }),
];

/** Avisos de seguimiento del presupuesto y de los ciclos (§10.4). */
const SEGUIMIENTO: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.presupuesto.porcentaje_de_desviacion',
    descripcion: 'Porcentaje sobre el presupuesto a partir del cual se resalta un rubro que se pasa.',
    esquema: z.number().min(0).max(1000).multipleOf(0.01),
    predeterminado: 10,
    niveles: ['empresa', 'instalacion'],
  }),
  definirConfiguracion({
    clave: 'cultivos.ciclos.dias_para_cerrar',
    descripcion: 'Días después de la última cosecha tras los cuales se avisa que el ciclo sigue sin cerrar.',
    esquema: z.number().int().min(1).max(3650),
    predeterminado: 60,
    niveles: ['empresa', 'instalacion'],
  }),
  definirConfiguracion({
    clave: 'cultivos.cierre.avisar_subproducto_pendiente',
    descripcion:
      'Al cerrar un ciclo cuyo cultivo tiene subproductos (el rastrojo, la broza) sin que el ciclo haya registrado su cosecha, pregunta si ya salió ese subproducto, para que lo registre antes de cerrar si lo va a vender. No bloquea el cierre.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['cuenta', 'empresa'],
  }),
  definirConfiguracion({
    clave: 'cultivos.cierre.fecha_sugerida',
    descripcion:
      'La fecha que la pantalla propone al cerrar un ciclo: la del último movimiento (cosecha, pérdida o costo del ciclo) o la de hoy. La regla del corte no se configura: el cierre solo liquida costos con fecha del hecho hasta la fecha del cierre.',
    esquema: z.enum(['ultimo_movimiento', 'hoy']),
    predeterminado: 'ultimo_movimiento',
    niveles: ['cuenta', 'empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.cierre.reabrir_con_parcela_ocupada',
    descripcion:
      'Reabrir un ciclo anual cuya parcela ya tiene otro ciclo o plantación: por_fechas_reales lo permite si el área no queda doble medida de la siembra a la fecha del cierre revertido (con aviso si hay traslape, como en una siembra en relevo); rechazar no deja reabrir ningún ciclo anual con otro ocupante posterior en la parcela. La formación perdida con otra plantación en su parcela nunca se reabre.',
    esquema: z.enum(['por_fechas_reales', 'rechazar']),
    predeterminado: 'por_fechas_reales',
    niveles: ['cuenta', 'empresa'],
    auditada: true,
  }),
];

/** Dividir un ciclo (§22.3). */
const DIVISIONES: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.divisiones.copiar_presupuesto_al_nuevo',
    descripcion:
      'Estado inicial del interruptor «Copiar al ciclo nuevo su parte del presupuesto» al dividir un ciclo. El presupuesto del origen se rebaja siempre; con sí el nuevo recibe lo rebajado, con no nace sin presupuesto (por ejemplo, cuando lleva labores propias).',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['cuenta', 'empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'cultivos.divisiones.costo_anterior_a_la_division',
    descripcion:
      'Qué pasa con un costo que llega tarde a un ciclo dividido (anulación, recálculo o registro con fecha anterior a la división): repartirlo entre los dos ciclos en proporción al área, o dejarlo entero en el ciclo de origen. Rige para las divisiones que se hagan después del cambio.',
    esquema: z.enum(['repartir', 'al_origen']),
    predeterminado: 'repartir',
    niveles: ['empresa', 'instalacion'],
    auditada: true,
  }),
];

/** Qué pasa con los cargos por depreciación cuando Activos fijos reabre un mes (§22.4, CU-6f). */
const DEPRECIACION: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.depreciacion.al_reabrir_activos_fijos',
    descripcion:
      'Qué pasa cuando Activos fijos reabre un mes con depreciación ya cargada a ciclos o a la bolsa: «bloquear» no deja reabrir hasta anular esos cargos en Cultivos; «anular_cargos» los anula todos en el mismo momento (si quien reabre puede anularlos y ningún ciclo está cerrado ni la bolsa repartida).',
    esquema: z.enum(['bloquear', 'anular_cargos']),
    predeterminado: 'bloquear',
    niveles: ['empresa', 'instalacion'],
    auditada: true,
    requiereModulo: 'activos-fijos',
  }),
];

/**
 * Avisos al asignar costos y al cargar depreciación a un ciclo (`docs/modulos/diseno-cultivos.md`, §3.4, «CU-CT:
 * hallazgos de la revisión» y «CU-CT: cuarta revisión»).
 */
const ASIGNACIONES: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'cultivos.asignaciones.avisar_origen_anterior_al_inicio',
    descripcion:
      'Avisa al asignar a un ciclo un costo cuyo documento (compra o movimiento) es anterior a la fecha de inicio de la contabilidad, y al cargarle la depreciación de un mes anterior a esa fecha: si el costo de ese ciclo ya se cargó en la apertura, asignarlo o cargarlo de nuevo lo duplicaría. Solo es un aviso; no impide asignar ni cargar.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa', 'instalacion'],
    requiereModulo: 'contabilidad',
  }),
];

export const configuracionDeCultivos: readonly DefinicionConfiguracion[] = [
  ...JORNALES,
  ...DIVISIONES,
  ...COSECHA_Y_REPARTO,
  ...COSECHAS_APARTE,
  ...SEGUIMIENTO,
  ...REPORTES,
  ...RENTA_EN_ESPECIE,
  ...DEPRECIACION,
  ...ASIGNACIONES,
];
