import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import { precioDeLaHora } from '../dominio/asueto-a-destajo.js';
import { centavosDeTexto, numeroDeTexto } from '../dominio/calculo/dinero.js';
import { por } from '../dominio/calculo/fraccion.js';
import { ConceptoNoSirveParaLaNovedad, NovedadInvalida } from '../dominio/errores-de-novedad.js';
import type { LoProducido } from './dto/novedad.dto.js';
import type { ConsultasDeNovedades } from './puertos/puertos-de-novedades.js';

const FORMA = /^\d{1,8}(\.\d{1,2})?$/;

export interface PedidoDeValor extends LoProducido {
  condicionId: string;
  /** Las horas con recargo, en centésimas. */
  horas: number;
}

/**
 * Lo producido en unas horas con recargo (PL-MED): su precio es el pactado en la condición o el del concepto, y la hora
 * vale lo producido entre las horas. El cálculo le pone el piso de la hora mínima.
 * @throws ConceptoNoSirveParaLaNovedad si no es un concepto por unidad con precio. @throws NovedadInvalida
 */
export async function horaDeLoProducido(
  consultas: Pick<ConsultasDeNovedades, 'precioPorUnidad'>,
  { condicionId, conceptoId, cantidad, horas }: PedidoDeValor,
): Promise<{ precio: string; producido: { cantidad: string; unidad: string } }> {
  if (!FORMA.test(cantidad.trim()) || aCentavos(cantidad) <= 0) {
    throw new NovedadInvalida('Escriba lo producido como un número positivo con hasta dos decimales.');
  }
  const concepto = await consultas.precioPorUnidad(condicionId, conceptoId);
  if (!concepto) throw new ConceptoNoSirveParaLaNovedad('Elija un concepto activo con forma de cálculo por unidad.');
  if (!concepto.precio) {
    throw new ConceptoNoSirveParaLaNovedad('Ese concepto no tiene precio: escríbalo en el puesto o en «Conceptos».');
  }
  // El precio admite cuatro decimales: se multiplica exacto, sin llevarlo antes a centavos.
  const { num, den } = por(centavosDeTexto(concepto.precio), numeroDeTexto(cantidad.trim()));
  const precio = precioDeLaHora(Number(num) / Number(den), horas);
  if (Number(precio) <= 0) {
    throw new NovedadInvalida(
      'Lo producido vale muy poco para repartirlo en esas horas: revise la cantidad y el precio.',
    );
  }
  return { precio, producido: { cantidad: deCentavos(aCentavos(cantidad)), unidad: concepto.unidad ?? 'unidad' } };
}
