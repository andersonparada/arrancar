import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { CLASE_EN_DESCANSO } from '../datos-de-novedad.js';
import { centavosDeTexto, numeroDeTexto, parteDeTexto } from './dinero.js';
import type { ConceptoDeCalculo, NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { ConceptoSinCalcular, ValorDeConceptoFaltante } from './errores-de-calculo.js';
import { aEntero, aTexto, por, type Fraccion } from './fraccion.js';
import { baseDeLaHoraExtra, textoDePrecio } from './piso-de-la-hora-extra.js';
import { precioEscrito, valorPactado } from './tarifas.js';

/** Una novedad ya valuada con la tarifa de la condición que regía en su fecha. */
export interface NovedadValuada {
  novedad: NovedadDeCalculo;
  concepto: ConceptoDeCalculo;
  tramo: TramoDeCalculo;
  /** Centavos. */
  monto: number;
  cantidad: string | null;
  valor: string | null;
}

/**
 * Las horas extra y las trabajadas en descanso o asueto (CT art. 128) pagan el recargo del parámetro
 * `recargo_hora_extra_pct`; otras horas (nocturnas) no.
 */
const esHoraExtra = (novedad: NovedadDeCalculo, concepto: ConceptoDeCalculo): boolean =>
  novedad.clase === CLASE_EN_DESCANSO ||
  (novedad.clase === 'horas' && concepto.naturaleza === 'salario_extraordinario');

/**
 * El precio copiado en la novedad manda sobre el pactado y sobre el salario (PL-DIA); la hora extra, además, nunca baja de
 * su piso.
 */
function tarifaDe(
  { novedad, concepto, tramo }: { novedad: NovedadDeCalculo; concepto: ConceptoDeCalculo; tramo: TramoDeCalculo },
  { convencion }: ContextoDeCalculo,
) {
  const copiado = novedad.precio || null;
  if (esHoraExtra(novedad, concepto)) {
    const referencia = { condicion: tramo.condicion, minimoDiario: novedad.minimoDiario ?? null, convencion };
    const base = baseDeLaHoraExtra(copiado ?? precioEscrito(concepto, tramo), referencia);
    if (base === null) throw new ValorDeConceptoFaltante(concepto.codigo);
    return base;
  }
  return copiado === null
    ? valorPactado(concepto, tramo, convencion)
    : { texto: copiado, centavos: centavosDeTexto(copiado) };
}

function montoPorCantidad(novedad: NovedadDeCalculo, concepto: ConceptoDeCalculo, contexto: ContextoDeCalculo) {
  const tramo = tramoDeLaFecha(contexto.entrada.tramos, novedad.fecha);
  if (tramo === undefined) throw new ConceptoSinCalcular(concepto.codigo);
  const tarifa = tarifaDe({ novedad, concepto, tramo }, contexto);
  // Los días pueden ser una parte escrita con cuatro decimales; horas y unidades se leen tal cual.
  const leer = novedad.clase === 'dias' ? parteDeTexto : numeroDeTexto;
  const cantidad: Fraccion = leer(novedad.cantidad ?? '0');
  const bruto = por(tarifa.centavos, cantidad);
  const monto = aEntero(esHoraExtra(novedad, concepto) ? por(bruto, contexto.recargoDeHorasExtra) : bruto);
  // Del descanso o asueto se anota siempre el precio de la hora: con él se revisa el recargo (PL-ASU §27.1).
  const valor = novedad.clase === CLASE_EN_DESCANSO ? (tarifa.texto ?? textoDePrecio(tarifa.centavos)) : tarifa.texto;
  return { tramo, monto, valor, cantidad: aTexto(cantidad) };
}

/**
 * Lo que vale una novedad de días, horas, unidades o monto (`null` para las ausencias, que bajan días y no pagan). Se usa
 * también con las novedades previas, para el séptimo y el promedio de los asuetos.
 * @throws ConceptoSinCalcular si el concepto de la novedad no está en el catálogo.
 * @throws ValorDeConceptoFaltante si no hay tarifa.
 */
export function valuarNovedad(novedad: NovedadDeCalculo, contexto: ContextoDeCalculo): NovedadValuada | null {
  if (novedad.clase === 'ausencia') return null;
  const concepto = contexto.conceptoPorId.get(novedad.conceptoId ?? '');
  if (concepto === undefined) throw new ConceptoSinCalcular(novedad.conceptoId ?? 'sin concepto');
  if (novedad.clase === 'monto') {
    const tramo = tramoDeLaFecha(contexto.entrada.tramos, novedad.fecha);
    if (tramo === undefined) throw new ConceptoSinCalcular(concepto.codigo);
    const monto = aEntero(centavosDeTexto(novedad.monto ?? '0'));
    return { novedad, concepto, tramo, monto, cantidad: null, valor: null };
  }
  return { novedad, concepto, ...montoPorCantidad(novedad, concepto, contexto) };
}
