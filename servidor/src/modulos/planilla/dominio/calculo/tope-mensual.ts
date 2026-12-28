import { restoDelMes } from './bonificacion.js';
import type { ContextoDeCalculo } from './contexto.js';
import { gozadosEn } from './dias-de-goce.js';
import { centavosDeTexto } from './dinero.js';
import type { ConceptoDeCalculo } from './entrada.js';
import { aEntero, entre, fraccion, por } from './fraccion.js';
import { diasDelPeriodo, primerDiaDelMes, sumarDias, ultimoDiaDelMes } from '../periodos-de-planilla.js';
import { bajaConElGoce } from './rebaja-por-goce.js';
import type { LineaCalculada } from './salida.js';

/**
 * ¿Esta planilla es la última del mes de su fin y la persona estuvo en la relación todo el mes? Solo con los días reales
 * del mes (semanales, catorcenales y mensuales sin mes comercial): el reparto por días nunca da el mes exacto, así que la
 * última planilla retiene lo que falte (C10).
 */
function completaElMes(contexto: ContextoDeCalculo): boolean {
  const { periodo, tramos, trabajador } = contexto.entrada;
  const ultimo = tramos[tramos.length - 1];
  if (contexto.convencion.comercial || tramos.length !== 1 || ultimo === undefined) return false;
  const mes = periodo.hasta.slice(0, 7);
  const siguiente = sumarDias(periodo.hasta, diasDelPeriodo(periodo));
  const todoElMes = trabajador.inicioDeLaRelacion <= `${mes}-01` && ultimo.hasta === periodo.hasta;
  return todoElMes && siguiente.slice(0, 7) !== mes;
}

/** Del mensual de lo que baja con un goce, lo que no es de los días de goce del mes: la planilla que lo completa no los paga. */
function mensualSinLoGozado(mensual: number, concepto: ConceptoDeCalculo, contexto: ContextoDeCalculo): number {
  if (!bajaConElGoce(concepto)) return mensual;
  const { hasta } = contexto.entrada.periodo;
  const mes = { desde: primerDiaDelMes(hasta), hasta: ultimoDiaDelMes(hasta) };
  const dias = diasDelPeriodo(mes);
  return aEntero(entre(por(fraccion(mensual), fraccion(dias - gozadosEn(mes, contexto))), fraccion(dias)));
}

/**
 * El monto mensual (el ISR de la fase 1, C10) paga o retiene lo que corresponde a los días de cada planilla y nunca más de
 * lo que falta del mes (la última planilla del mes lo completa, ver `completaElMes`): el tope es el valor mensual menos lo
 * aplicado por otras planillas calculadas o aprobadas (no anuladas) del mismo mes. Si la persona tuvo varios tramos con el mismo concepto, el tope se reparte en el orden de las líneas.
 */
export function aplicarTopeMensual(lineas: readonly LineaCalculada[], contexto: ContextoDeCalculo): LineaCalculada[] {
  const restante = new Map<string, number>();
  const completa = completaElMes(contexto);
  return lineas.map((linea) => {
    const concepto = contexto.conceptoPorId.get(linea.conceptoId);
    if (concepto?.formaDeCalculo !== 'monto_mensual' || linea.valor === null) return linea;
    const mensual = aEntero(centavosDeTexto(linea.valor));
    const aplicado = contexto.entrada.aplicadoEnElMes.get(linea.conceptoId) ?? 0;
    const tope = completa ? mensualSinLoGozado(mensual, concepto, contexto) : mensual;
    const queda = restante.get(linea.conceptoId) ?? restoDelMes(tope, aplicado);
    const monto = completa ? queda : Math.min(linea.monto, queda);
    restante.set(linea.conceptoId, queda - monto);
    return { ...linea, monto };
  });
}
