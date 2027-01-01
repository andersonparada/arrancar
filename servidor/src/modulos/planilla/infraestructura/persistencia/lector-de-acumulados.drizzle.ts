import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AcumuladosDeLaPersona,
  LectorDeAcumulados,
  PlanillaParaLeer,
} from '../../aplicacion/puertos/puertos-de-calculo.js';
import { CONCEPTO_DEL_PRIMER_DIA } from '../../dominio/calculo/primer-dia.js';
import type { CondicionDeOtraFecha } from '../../dominio/calculo/entrada.js';
import { SIN_COMPLEMENTOS } from '../../dominio/calculo/ya-pagado.js';
import {
  DIAS_PREVIOS,
  DIAS_PREVIOS_DE_SUSPENSION,
  primerDiaDelMes,
  sumarDias,
  ultimoDiaDelMes,
} from '../../dominio/periodos-de-planilla.js';

/** Como `septimo_y_asueto_ya_pagados` llama al asueto que se pagó dentro de una suspensión, por su fecha. */
const CLAVE_DEL_ASUETO_EN_SUSPENSION = 'asueto_en_suspension';
/** Como llama al asueto cuya línea dice qué día paga: va por esa fecha y no por semana. */
const CLAVE_DEL_ASUETO_POR_FECHA = 'asueto_de_fecha';
/** Como llama a la parte del séptimo que pagó una planilla de vacaciones, además de la suma de todo. */
const CLAVE_DEL_SEPTIMO_EN_VACACIONES = 'septimo_en_vacaciones';

/** Un rango de fechas del período de los recibos que se suman. */
interface Rango {
  desde: string;
  hasta: string;
}

/** Una fila de `condiciones_de_otras_fechas` como la usa el motor. */
export function condicionDeLaFila(fila: Record<string, unknown>): CondicionDeOtraFecha {
  return {
    desde: String(fila.vigente_desde).slice(0, 10),
    hasta: String(fila.vigente_hasta).slice(0, 10),
    tipoDePago: fila.tipo_de_pago as CondicionDeOtraFecha['tipoDePago'],
    unidadDelSalario: fila.unidad_del_salario as CondicionDeOtraFecha['unidadDelSalario'],
    pagada: fila.pagada === true,
    fechaAncla: fila.fecha_ancla ? String(fila.fecha_ancla).slice(0, 10) : null,
  };
}

/**
 * Corre una de las funciones `planilla.*` que suman los recibos de las otras planillas de las personas sin limitar por
 * alcance de localidad y grupo: un tope del mes o el control de días sin DPI debe contar todo lo que la persona recibió,
 * lo vea o no quien calcula.
 */
async function sumasPorPersona(
  funcion:
    | 'aplicado_en_el_mes'
    | 'dias_sin_documento_del_anio'
    | 'dias_cubiertos_de_suspension'
    | 'inicio_de_suspension_cubierta'
    | 'septimo_y_asueto_ya_pagados'
    | 'complementos_ya_pagados'
    | 'condiciones_de_otras_fechas',
  datos: { planilla: PlanillaParaLeer; trabajadorIds: string[]; rango: Rango },
): Promise<Record<string, string>[]> {
  const { planilla, trabajadorIds, rango } = datos;
  const ids = sql.join(
    trabajadorIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  // El asueto se resta solo de su grupo; va aparte porque la complementaria simulada todavía no existe en la base.
  const grupo = funcion === 'septimo_y_asueto_ya_pagados' ? sql`, ${planilla.grupoDePagoId}::uuid` : sql``;
  const consulta = sql`select * from ${sql.raw(`planilla.${funcion}`)}(${planilla.planillaId}::uuid, array[${ids}]::uuid[], ${rango.desde}::date, ${rango.hasta}::date${grupo})`;
  return (await transaccionEnCurso().execute<Record<string, string>>(consulta)).rows;
}

/** El período y los días anteriores cuyas novedades también lee el cálculo. */
const conLosDiasPrevios = (planilla: PlanillaParaLeer): Rango => ({
  desde: sumarDias(planilla.desde, -DIAS_PREVIOS),
  hasta: planilla.hasta,
});

const anioDe = (planilla: PlanillaParaLeer): Rango => ({
  desde: `${planilla.hasta.slice(0, 4)}-01-01`,
  hasta: `${planilla.hasta.slice(0, 4)}-12-31`,
});

const anotar = (
  resultado: Map<string, AcumuladosDeLaPersona>,
  trabajadorId: string | undefined,
  datos: Partial<Record<keyof AcumuladosDeLaPersona, string | null | undefined>>,
): void => {
  const acumulado = resultado.get(trabajadorId ?? '');
  if (acumulado) Object.assign(acumulado, { ...datos });
};

const vacio = (): AcumuladosDeLaPersona => ({
  aplicadoEnElMes: new Map(),
  diasSinDocumentoPrevios: '0',
  diasYaCubiertos: '0',
  inicioDeLaSuspension: null,
  condicionesDeOtrasFechas: [],
  yaPagado: {
    septimo: new Map(),
    septimoEnVacaciones: new Map(),
    asueto: new Map(),
    asuetoPorFecha: new Map(),
    primerDia: new Map(),
    asuetosEnSuspension: new Set(),
    complementos: new Map(),
  },
});

type Filtro = { planilla: PlanillaParaLeer; trabajadorIds: string[] };

/** La condición de cada fecha, también las de otros grupos de pago: con ella se sabe si sus días acreditan. */
async function anotarCondiciones(resultado: Map<string, AcumuladosDeLaPersona>, filtro: Filtro): Promise<void> {
  const { planilla } = filtro;
  const rango = conLosDiasPrevios(planilla);
  for (const fila of await sumasPorPersona('condiciones_de_otras_fechas', { ...filtro, rango })) {
    resultado.get(fila.trabajador_id ?? '')?.condicionesDeOtrasFechas.push(condicionDeLaFila(fila));
  }
}

/** Lo aplicado en el mes por concepto, de las otras planillas de cada persona. */
async function anotarAplicado(resultado: Map<string, AcumuladosDeLaPersona>, filtro: Filtro): Promise<void> {
  const { planilla } = filtro;
  const rango = { desde: primerDiaDelMes(planilla.hasta), hasta: ultimoDiaDelMes(planilla.hasta) };
  for (const fila of await sumasPorPersona('aplicado_en_el_mes', { ...filtro, rango })) {
    const monto = aCentavos(fila.monto ?? '0');
    resultado.get(fila.trabajador_id ?? '')?.aplicadoEnElMes.set(fila.concepto_id ?? '', monto);
  }
}

type YaPagadoLeido = AcumuladosDeLaPersona['yaPagado'];

/** El primer día de incapacidad y el asueto en suspensión son de una fecha, no de una semana. */
function anotarDiaDeLaRacha(pagado: YaPagadoLeido, fila: Record<string, string>): void {
  const fecha = String(fila.semana_desde).slice(0, 10);
  if (fila.clave === CLAVE_DEL_ASUETO_EN_SUSPENSION) pagado.asuetosEnSuspension.add(fecha);
  else pagado.primerDia.set(fecha, aCentavos(fila.monto ?? '0'));
}

/** Anota el séptimo (monto y días laborados), un asueto o un día de incapacidad ya pagado; la fecha va en `semana_desde`. */
function anotarSemana(pagado: YaPagadoLeido | undefined, fila: Record<string, string>): void {
  if (!pagado) return;
  const semana = String(fila.semana_desde).slice(0, 10);
  const monto = aCentavos(fila.monto ?? '0');
  const septimo = { monto, laborados: fila.cantidad ?? '0' };
  if (fila.clave === 'septimo_dia') pagado.septimo.set(semana, septimo);
  else if (fila.clave === CLAVE_DEL_SEPTIMO_EN_VACACIONES) pagado.septimoEnVacaciones.set(semana, septimo);
  else if (fila.clave === 'asueto_pagado') pagado.asueto.set(semana, monto);
  else if (fila.clave === CLAVE_DEL_ASUETO_POR_FECHA) pagado.asuetoPorFecha.set(semana, monto);
  else anotarDiaDeLaRacha(pagado, fila);
}

const esSeptimoAnterior = (fila: Record<string, string>, planilla: PlanillaParaLeer): boolean =>
  fila.clave === 'septimo_dia' && String(fila.semana_desde).slice(0, 10) < planilla.desde;

/**
 * El séptimo y el asueto que las planillas aprobadas ya pagaron, por semana: la complementaria paga la diferencia (§24).
 * La ordinaria solo necesita el séptimo de la semana que empezó antes de su período (pudo pagarlo otro grupo, PL-RANGO) y
 * el que haya completado una planilla de vacaciones.
 */
async function anotarYaPagado(resultado: Map<string, AcumuladosDeLaPersona>, filtro: Filtro): Promise<void> {
  const { planilla } = filtro;
  if (planilla.tipo === 'finiquito') return;
  const rango = { desde: planilla.desde, hasta: planilla.hasta };
  for (const fila of await sumasPorPersona('septimo_y_asueto_ya_pagados', { ...filtro, rango })) {
    const siempre = planilla.tipo === 'complementaria' || fila.clave === CLAVE_DEL_SEPTIMO_EN_VACACIONES;
    if (!siempre && !esSeptimoAnterior(fila, planilla)) continue;
    anotarSemana(resultado.get(fila.trabajador_id ?? '')?.yaPagado, fila);
  }
}

/**
 * Los asuetos y séptimos de antes del período que las planillas aprobadas ya pagaron: el promedio de un asueto los toma por
 * lo que de verdad se pagó (CT art. 129).
 */
async function anotarPagadoAntes(resultado: Map<string, AcumuladosDeLaPersona>, filtro: Filtro): Promise<void> {
  const { planilla } = filtro;
  if (planilla.tipo === 'finiquito') return;
  const rango = { desde: sumarDias(planilla.desde, -DIAS_PREVIOS), hasta: sumarDias(planilla.desde, -1) };
  for (const fila of await sumasPorPersona('septimo_y_asueto_ya_pagados', { ...filtro, rango })) {
    if (fila.clave !== CLAVE_DEL_ASUETO_POR_FECHA && fila.clave !== 'septimo_dia') continue;
    anotarSemana(resultado.get(fila.trabajador_id ?? '')?.yaPagado, fila);
  }
}

/**
 * Los primeros días de incapacidad y asuetos en suspensión ya pagados, también los posteriores al período hasta donde puede seguir la racha: el
 * comienzo anotado tarde no se paga si ya se pagó más adelante.
 */
async function anotarPrimerosDias(resultado: Map<string, AcumuladosDeLaPersona>, filtro: Filtro): Promise<void> {
  const { planilla } = filtro;
  if (planilla.tipo === 'finiquito') return;
  const rango = { desde: planilla.desde, hasta: sumarDias(planilla.hasta, DIAS_PREVIOS_DE_SUSPENSION) };
  for (const fila of await sumasPorPersona('septimo_y_asueto_ya_pagados', { ...filtro, rango })) {
    if (fila.clave !== CONCEPTO_DEL_PRIMER_DIA && fila.clave !== CLAVE_DEL_ASUETO_EN_SUSPENSION) continue;
    anotarSemana(resultado.get(fila.trabajador_id ?? '')?.yaPagado, fila);
  }
}

/** Anota lo que ya se pagó de uno de los dos complementos en una fecha. */
function anotarFecha(pagado: AcumuladosDeLaPersona['yaPagado'] | undefined, fila: Record<string, string>): void {
  const fecha = String(fila.fecha).slice(0, 10);
  const deLaFecha = pagado?.complementos.get(fecha) ?? { ...SIN_COMPLEMENTOS };
  const [monto, perdido] = [aCentavos(fila.monto ?? '0'), aCentavos(fila.tiempo_perdido ?? '0')];
  if (fila.clave === 'complemento_al_jornal') Object.assign(deLaFecha, { jornal: monto, perdidoJornal: perdido });
  else Object.assign(deLaFecha, { minimo: monto, perdidoMinimo: perdido });
  pagado?.complementos.set(fecha, deLaFecha);
}

/** Los complementos que las planillas aprobadas ya pagaron, por fecha trabajada: la complementaria paga la diferencia. */
async function anotarComplementos(resultado: Map<string, AcumuladosDeLaPersona>, filtro: Filtro): Promise<void> {
  const { planilla } = filtro;
  if (planilla.tipo !== 'complementaria') return;
  const rango = conLosDiasPrevios(planilla);
  for (const fila of await sumasPorPersona('complementos_ya_pagados', { ...filtro, rango })) {
    anotarFecha(resultado.get(fila.trabajador_id ?? '')?.yaPagado, fila);
  }
}

/** Los días sin DPI del año y los de suspensión ya cubiertos, por persona. */
async function anotarDias(
  resultado: Map<string, AcumuladosDeLaPersona>,
  filtro: Filtro & { diasDeLaMismaSuspension: number },
): Promise<void> {
  const { planilla, diasDeLaMismaSuspension } = filtro;
  const ventana = { desde: sumarDias(planilla.desde, -diasDeLaMismaSuspension), hasta: sumarDias(planilla.desde, -1) };
  const sinDocumento = await sumasPorPersona('dias_sin_documento_del_anio', { ...filtro, rango: anioDe(planilla) });
  const cubiertos = await sumasPorPersona('dias_cubiertos_de_suspension', { ...filtro, rango: ventana });
  const inicios = await sumasPorPersona('inicio_de_suspension_cubierta', { ...filtro, rango: ventana });
  for (const fila of sinDocumento) anotar(resultado, fila.trabajador_id, { diasSinDocumentoPrevios: fila.dias });
  for (const fila of cubiertos) anotar(resultado, fila.trabajador_id, { diasYaCubiertos: fila.dias });
  for (const fila of inicios)
    anotar(resultado, fila.trabajador_id, { inicioDeLaSuspension: String(fila.inicio).slice(0, 10) });
}

/** Lo que las otras planillas dicen de cada persona: topes del mes, días sin DPI del año y suspensión ya cubierta. */
export class LectorDeAcumuladosDrizzle implements LectorDeAcumulados {
  async de(
    planilla: PlanillaParaLeer,
    { trabajadorIds, diasDeLaMismaSuspension }: { trabajadorIds: string[]; diasDeLaMismaSuspension: number },
  ): Promise<Map<string, AcumuladosDeLaPersona>> {
    const resultado = new Map<string, AcumuladosDeLaPersona>(trabajadorIds.map((id) => [id, vacio()]));
    if (trabajadorIds.length === 0) return resultado;
    await anotarAplicado(resultado, { planilla, trabajadorIds });
    await anotarYaPagado(resultado, { planilla, trabajadorIds });
    await anotarPagadoAntes(resultado, { planilla, trabajadorIds });
    await anotarPrimerosDias(resultado, { planilla, trabajadorIds });
    await anotarComplementos(resultado, { planilla, trabajadorIds });
    await anotarCondiciones(resultado, { planilla, trabajadorIds });
    await anotarDias(resultado, { planilla, trabajadorIds, diasDeLaMismaSuspension });
    return resultado;
  }
}
