import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LineaSinAprobar, ReasignacionNoCorresponde } from '../../../dominio/embargos/errores-de-liberacion.js';
import { loReasignable } from '../../../dominio/embargos/lo-reasignable.js';
import type { ResolucionRegistrada } from '../../puertos/puertos-de-embargos.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { nombradasPor } from './medir-liberable.js';

export interface PedidoDeTraslado {
  lineaDeReciboId: string;
  destinoId: string;
  resolucion: ResolucionRegistrada;
}

const lineasDe = async ({ retenciones }: DependenciasDeEmbargos, lineaId: string) => {
  const { personas } = await retenciones.leer({ conEmbargos: true });
  const persona = personas.find(({ lineas }) => lineas.some((linea) => linea.lineaId === lineaId));
  const linea = persona?.lineas.find((otra) => otra.lineaId === lineaId);
  if (!persona || !linea) throw new LineaSinAprobar();
  return { persona, linea };
};

/** La de alimentos que pierde ante una común mientras todavía cuenta. */
async function cedeAlimentos(
  { consultas }: DependenciasDeEmbargos,
  { origenId, destinoId }: { origenId: string; destinoId: string },
): Promise<boolean> {
  const origen = await consultas.obtener(origenId);
  if (origen.clase !== 'embargo_alimentos' || origen.estado !== 'vigente') return false;
  return (await consultas.obtener(destinoId)).clase === 'embargo_comun';
}

/**
 * Lo más que hoy se puede pasar de la línea a la orden favorecida, medido dentro de la transacción en curso.
 * @throws LineaSinAprobar o ReasignacionNoCorresponde.
 */
export async function medirReasignable(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  { lineaDeReciboId, destinoId, resolucion }: PedidoDeTraslado,
): Promise<number> {
  const { persona, linea } = await lineasDe(dependencias, lineaDeReciboId);
  const { liberaciones, politicas } = dependencias;
  const destino = await liberaciones.destinoDeReasignacion({
    destinoId,
    reciboId: linea.reciboId,
    reciboHasta: linea.periodoHasta,
  });
  const medido = loReasignable(persona, {
    lineaId: lineaDeReciboId,
    destinoId,
    nombradas: nombradasPor(resolucion),
    siempre: await politicas.frenaSiempreLosAlimentos(operador),
    topeDelDestino: destino.topeCentavos,
    yaDelDestino: destino.yaCentavos,
    alimentosACedidos: await cedeAlimentos(dependencias, { origenId: linea.descuentoId, destinoId }),
  });
  if (!medido || 'impedimento' in medido) throw new ReasignacionNoCorresponde();
  return medido.maximo;
}
