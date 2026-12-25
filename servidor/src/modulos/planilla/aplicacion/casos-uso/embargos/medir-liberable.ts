import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { loLiberable, type Liberable } from '../../../dominio/embargos/lo-liberable.js';
import { LineaSinAprobar } from '../../../dominio/embargos/errores-de-liberacion.js';
import type { LineaRetenida } from '../../../dominio/embargos/retencion.js';
import type { ResolucionRegistrada } from '../../puertos/puertos-de-embargos.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';

export interface LineaLiberable extends Liberable {
  linea: LineaRetenida;
}

export interface PedidoSobreUnaLinea {
  lineaDeReciboId: string;
  resolucion: ResolucionRegistrada;
}

/** Las órdenes que la resolución nombra, incluida la de su ficha (R1). */
export const nombradasPor = ({ descuentoId, otrasOrdenes }: ResolucionRegistrada): string[] => [
  descuentoId,
  ...otrasOrdenes.map((otra) => otra.descuentoId),
];

/** Lo que hoy suelta esa resolución de la línea, medido dentro de la transacción en curso. @throws LineaSinAprobar */
export async function medirLiberable(
  { retenciones, politicas }: DependenciasDeEmbargos,
  operador: Operador,
  { lineaDeReciboId, resolucion }: PedidoSobreUnaLinea,
): Promise<LineaLiberable> {
  const { personas } = await retenciones.leer({ conEmbargos: true });
  const persona = personas.find(({ lineas }) => lineas.some(({ lineaId }) => lineaId === lineaDeReciboId));
  if (!persona) throw new LineaSinAprobar();
  const siempre = await politicas.frenaSiempreLosAlimentos(operador);
  const pedido = { lineaId: lineaDeReciboId, nombradas: nombradasPor(resolucion), siempre };
  const linea = persona.lineas.find(({ lineaId }) => lineaId === lineaDeReciboId)!;
  return { ...loLiberable(persona, pedido)!, linea };
}
