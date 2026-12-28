import { estaEnElRango, inicioDeLaSemana } from './calendario-de-calculo.js';
import { estaDeGoce } from './dias-de-goce.js';
import type { ContextoDeCalculo } from './contexto.js';
import { pagaAsueto, type Devengado } from './devengado.js';
import { asuetoEnSuspension } from './incapacidad.js';
import type { AsuetoDeCalculo, TramoDeCalculo } from './entrada.js';
import { aEntero, aTexto } from './fraccion.js';
import { lineaDe, sinLineas, sumarDiasAlTramo, type LineasConDias } from './lineas.js';
import type { AvisoDeRecibo } from './salida.js';
import { valorDelAsueto, type ValorDelAsueto } from './valor-del-asueto.js';
import { CuentaDeLoPagado } from './ya-pagado.js';

/** Lo que se avisa del mínimo de un asueto, por fecha y sin cifras. */
export interface LineasDeAsueto extends LineasConDias {
  avisos: AvisoDeRecibo[];
}

/** Lo que hay que decir de la fecha: que se completó o no al mínimo, o que no hay mínimo con qué compararla. */
function avisosDelAsueto(asueto: AsuetoDeCalculo, { aviso }: ValorDelAsueto, contexto: ContextoDeCalculo) {
  const avisos: AvisoDeRecibo[] = aviso === null ? [] : [{ codigo: aviso, detalle: asueto.fecha }];
  if (asueto.minimoDiario === null && !contexto.entrada.localidadSinDepartamento) {
    avisos.push({ codigo: 'sin_minimo_para_la_fecha', detalle: asueto.fecha });
  }
  return avisos;
}

/** Los asuetos que caen en un tramo de la relación cuya condición los paga aparte. */
function asuetosQueSePagan(asuetos: readonly AsuetoDeCalculo[], tramos: readonly TramoDeCalculo[]) {
  return asuetos.flatMap((asueto) => {
    const tramo = tramos.find((candidato) => estaEnElRango(asueto.fecha, candidato));
    return tramo === undefined || !pagaAsueto(tramo.condicion) ? [] : [{ asueto, tramo }];
  });
}

const lineaDelAsueto = (
  { parte, diario }: ValorDelAsueto,
  pago: { monto: number; semanaDesde: string; fecha: string | null },
  contexto: ContextoDeCalculo,
) =>
  lineaDe(contexto.conceptoDeSistema('asueto_pagado'), {
    ...pago,
    origen: 'sistema',
    cantidad: aTexto(parte),
    base: aEntero(diario),
  });

/**
 * El asueto que la suspensión deja sin pagar: se avisa, salvo que ya lo haya pagado una planilla aprobada o que (a
 * sueldo, el primer día) vaya dentro del sueldo.
 */
function avisoDeSuspendido(fecha: string, contexto: ContextoDeCalculo, resultado: LineasDeAsueto): boolean {
  const caso = asuetoEnSuspension(fecha, contexto);
  if (caso === 'fuera' || caso === 'se_paga') return false;
  const semana = inicioDeLaSemana(fecha, contexto.entrada.fechaAncla);
  if (caso === 'no_se_paga' && !contexto.entrada.yaPagado.asueto.has(semana)) {
    resultado.avisos.push({ codigo: 'asueto_en_suspension', detalle: fecha });
  }
  return true;
}

/**
 * La fecha se guarda solo en el asueto pagado dentro de una suspensión: así el promedio de las prestaciones sabe que ese
 * día no estuvo suspendido sin pago.
 */
const fechaSiEstabaSuspendido = (fecha: string, contexto: ContextoDeCalculo): string | null =>
  asuetoEnSuspension(fecha, contexto) === 'se_paga' ? fecha : null;

/** Es de los primeros días de una incapacidad: la regla es de enfermedad y quien calcula tiene que confirmarlo. */
const avisosDeLaIncapacidad = (fecha: string | null): AvisoDeRecibo[] =>
  fecha === null ? [] : [{ codigo: 'asueto_en_incapacidad_pagado', detalle: fecha }];

/**
 * Una línea de asueto pagado por cada asueto del período (calendario de ley y fiesta de la localidad) dentro de la
 * relación, con el promedio de la semana anterior y nunca bajo el mínimo de su fecha; la mitad si es medio día (D22-6). A
 * sueldo por mes o quincena ya está incluido. En una complementaria paga la diferencia contra el asueto que la planilla
 * aprobada ya pagó esa semana (el promedio cambia si se olvidó un día), y suma días a la bonificación solo si no se
 * habían pagado (§24).
 */
export function calcularAsuetos(contexto: ContextoDeCalculo, devengado: Devengado): LineasDeAsueto {
  const resultado: LineasDeAsueto = { ...sinLineas(), avisos: [] };
  const { asuetos, periodo, tramos, yaPagado } = contexto.entrada;
  const cuenta = new CuentaDeLoPagado(yaPagado.asueto);
  for (const { asueto, tramo } of asuetosQueSePagan(
    // El que cae dentro de un goce lo paga la planilla de vacaciones.
    asuetos.filter(({ fecha }) => estaEnElRango(fecha, periodo) && !estaDeGoce(contexto, fecha)),
    tramos,
  )) {
    if (avisoDeSuspendido(asueto.fecha, contexto, resultado)) continue;
    const valor = valorDelAsueto({ asueto, tramo, devengado, contexto });
    const semanaDesde = inicioDeLaSemana(asueto.fecha, contexto.entrada.fechaAncla);
    const { monto, yaHabiaPago } = cuenta.diferencia(semanaDesde, valor.monto);
    // Lo que otra planilla ya pagó completo no se vuelve a avisar.
    const nada = monto <= 0;
    if (!(nada && yaHabiaPago)) resultado.avisos.push(...avisosDelAsueto(asueto, valor, contexto));
    if (nada) continue;
    const fecha = fechaSiEstabaSuspendido(asueto.fecha, contexto);
    resultado.avisos.push(...avisosDeLaIncapacidad(fecha));
    resultado.lineas.push(lineaDelAsueto(valor, { monto, semanaDesde, fecha }, contexto));
    if (tramo.condicion.tipoDePago === 'sueldo' || yaHabiaPago) continue;
    sumarDiasAlTramo(resultado, tramo, valor.parte);
    resultado.diasPorFecha.set(asueto.fecha, valor.parte);
  }
  return resultado;
}
