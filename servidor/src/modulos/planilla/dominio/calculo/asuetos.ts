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
  pago: { monto: number; semanaDesde: string; fechaDelAsueto: string; fecha: string | null },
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
  const { asueto, asuetoPorFecha } = contexto.entrada.yaPagado;
  if (caso === 'no_se_paga' && !asuetoPorFecha.has(fecha) && !asueto.has(semana)) {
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

/** Lo ya pagado: primero lo de ese día y después lo guardado sin día, que solo se sabe de qué semana es. */
interface CuentasDeLoPagado {
  porFecha: CuentaDeLoPagado;
  porSemana: CuentaDeLoPagado;
}

function loQueFalta(cuentas: CuentasDeLoPagado, pago: { fecha: string; semana: string; monto: number }) {
  const delDia = cuentas.porFecha.diferencia(pago.fecha, pago.monto);
  const deLaSemana = cuentas.porSemana.diferencia(pago.semana, delDia.monto);
  return { monto: deLaSemana.monto, yaHabiaPago: delDia.yaHabiaPago || deLaSemana.yaHabiaPago };
}

/** La línea, los avisos y los días de la bonificación de un asueto. */
function anotarAsueto(
  { asueto, tramo }: { asueto: AsuetoDeCalculo; tramo: TramoDeCalculo },
  { devengado, contexto, cuentas }: { devengado: Devengado; contexto: ContextoDeCalculo; cuentas: CuentasDeLoPagado },
  resultado: LineasDeAsueto,
): void {
  const valor = valorDelAsueto({ asueto, tramo, devengado, contexto });
  const semanaDesde = inicioDeLaSemana(asueto.fecha, contexto.entrada.fechaAncla);
  const pago = { fecha: asueto.fecha, semana: semanaDesde, monto: valor.monto };
  const { monto, yaHabiaPago } = loQueFalta(cuentas, pago);
  // Lo que otra planilla ya pagó completo no se vuelve a avisar.
  const nada = monto <= 0;
  if (!(nada && yaHabiaPago)) resultado.avisos.push(...avisosDelAsueto(asueto, valor, contexto));
  if (nada) return;
  const fecha = fechaSiEstabaSuspendido(asueto.fecha, contexto);
  resultado.avisos.push(...avisosDeLaIncapacidad(fecha));
  const datos = { monto, semanaDesde, fechaDelAsueto: asueto.fecha, fecha };
  resultado.lineas.push(lineaDelAsueto(valor, datos, contexto));
  if (tramo.condicion.tipoDePago === 'sueldo' || yaHabiaPago) return;
  sumarDiasAlTramo(resultado, tramo, valor.parte);
  resultado.diasPorFecha.set(asueto.fecha, valor.parte);
}

/**
 * Una línea de asueto pagado por cada asueto del período (calendario de ley y fiesta de la localidad) dentro de la
 * relación, con el promedio de la semana anterior y nunca bajo el mínimo de su fecha; la mitad si es medio día (D22-6). A
 * sueldo por mes o quincena ya está incluido. En una complementaria paga la diferencia contra lo que las aprobadas ya
 * pagaron de ese día (el promedio cambia si se olvidó un día), y suma días a la bonificación solo si no se habían pagado
 * (§24).
 */
export function calcularAsuetos(contexto: ContextoDeCalculo, devengado: Devengado): LineasDeAsueto {
  const resultado: LineasDeAsueto = { ...sinLineas(), avisos: [] };
  const { asuetos, periodo, tramos, yaPagado } = contexto.entrada;
  const cuentas = {
    porFecha: new CuentaDeLoPagado(yaPagado.asuetoPorFecha),
    porSemana: new CuentaDeLoPagado(yaPagado.asueto),
  };
  // El que cae dentro de un goce lo paga la planilla de vacaciones.
  const delPeriodo = asuetos.filter(({ fecha }) => estaEnElRango(fecha, periodo) && !estaDeGoce(contexto, fecha));
  for (const caso of asuetosQueSePagan(delPeriodo, tramos)) {
    if (avisoDeSuspendido(caso.asueto.fecha, contexto, resultado)) continue;
    anotarAsueto(caso, { devengado, contexto, cuentas }, resultado);
  }
  return resultado;
}
