/**
 * Lo que en cada período habría tomado la orden como pensión de alimentos y no se retuvo (§43.19): solo se informa al
 * juzgado, nunca se le descuenta al trabajador.
 */
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { OrdenParaMedir } from '../../../dominio/calculo/orden-para-medir.js';
import { rehacerLineas, type LineaRehecha } from '../../../dominio/embargos/recibos-rehechos.js';
import type { RetencionesDeUnaPersona } from '../../../dominio/embargos/retencion.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { retencionesDeLaOrden } from './medir-lo-de-mas.js';

/** Lo que decide cuánto toman unos alimentos. */
export interface AlimentosSupuestos {
  alimentosAtrasadosDesde: string | null;
  alcanzaIndemnizacion: boolean;
}

export interface Faltante {
  lineas: {
    lineaId: string;
    periodoDesde: string;
    periodoHasta: string;
    retenido: string;
    leTocaba: string;
    falto: string;
  }[];
  total: string;
}

/** Las órdenes de cada recibo, con la que se revisa vista como alimentos. */
function comoAlimentos(persona: RetencionesDeUnaPersona, descuentoId: string, supuestos: AlimentosSupuestos) {
  const vista = (orden: OrdenParaMedir): OrdenParaMedir =>
    orden.descuento.id !== descuentoId
      ? orden
      : { ...orden, descuento: { ...orden.descuento, ...supuestos, clase: 'embargo_alimentos' } };
  const paraMedir = new Map([...persona.paraMedir].map(([reciboId, ordenes]) => [reciboId, ordenes.map(vista)]));
  return { ...persona, paraMedir };
}

const falto = ({ linea, rehecho }: LineaRehecha): number =>
  Math.max(0, (rehecho[linea.descuentoId] ?? 0) - linea.monto);

export async function faltanteDeAlimentos(
  dependencias: DependenciasDeEmbargos,
  descuentoId: string,
  supuestos: AlimentosSupuestos,
): Promise<Faltante> {
  const { persona } = await retencionesDeLaOrden(dependencias, descuentoId);
  if (!persona) return { lineas: [], total: deCentavos(0) };
  const conFalta = rehacerLineas(comoAlimentos(persona, descuentoId, supuestos), descuentoId).filter(
    (rehecha) => falto(rehecha) > 0,
  );
  const lineas = conFalta.map((rehecha) => {
    const { lineaId, periodoDesde, periodoHasta, monto } = rehecha.linea;
    const leTocaba = deCentavos(rehecha.rehecho[descuentoId]!);
    return {
      lineaId,
      periodoDesde,
      periodoHasta,
      retenido: deCentavos(monto),
      leTocaba,
      falto: deCentavos(falto(rehecha)),
    };
  });
  return { lineas, total: deCentavos(conFalta.reduce((suma, rehecha) => suma + falto(rehecha), 0)) };
}
