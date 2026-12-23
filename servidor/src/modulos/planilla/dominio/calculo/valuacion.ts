import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { centavosDeTexto, numeroDeTexto } from './dinero.js';
import type { ConceptoDeCalculo, NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { ConceptoSinCalcular } from './errores-de-calculo.js';
import { aEntero, aTexto, por, type Fraccion } from './fraccion.js';
import { valorPactado } from './tarifas.js';

/** El precio copiado en la novedad manda sobre el pactado y sobre el salario (PL-DIA). */
const tarifaDe = (novedad: NovedadDeCalculo, ...pactado: Parameters<typeof valorPactado>) =>
  novedad.precio ? { texto: novedad.precio, centavos: centavosDeTexto(novedad.precio) } : valorPactado(...pactado);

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

/** Las horas extra pagan el recargo del parámetro `recargo_hora_extra_pct`; otras horas (nocturnas) no. */
const pagaRecargo = (concepto: ConceptoDeCalculo): boolean => concepto.naturaleza === 'salario_extraordinario';

function montoPorCantidad(novedad: NovedadDeCalculo, concepto: ConceptoDeCalculo, contexto: ContextoDeCalculo) {
  const tramo = tramoDeLaFecha(contexto.entrada.tramos, novedad.fecha);
  if (tramo === undefined) throw new ConceptoSinCalcular(concepto.codigo);
  const tarifa = tarifaDe(novedad, concepto, tramo, contexto.convencion);
  const cantidad: Fraccion = numeroDeTexto(novedad.cantidad ?? '0');
  const recargo = novedad.clase === 'horas' && pagaRecargo(concepto) ? contexto.recargoDeHorasExtra : undefined;
  const bruto = por(tarifa.centavos, cantidad);
  const monto = aEntero(recargo === undefined ? bruto : por(bruto, recargo));
  return { tramo, monto, valor: tarifa.texto, cantidad: aTexto(cantidad) };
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
