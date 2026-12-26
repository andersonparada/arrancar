import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LineaSinAprobar, ReasignacionNoCorresponde } from '../../../dominio/embargos/errores-de-liberacion.js';
import { loReasignable } from '../../../dominio/embargos/lo-reasignable.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from '../../../dominio/embargos/retencion.js';
import type { ResolucionRegistrada } from '../../puertos/puertos-de-embargos.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { nombradasPor } from './medir-liberable.js';

export interface PedidoDeTraslado {
  lineaDeReciboId: string;
  destinoId: string;
  resolucion: ResolucionRegistrada;
  /** Al pagar: se mide como antes de este traslado ya autorizado. */
  sinEste?: { autorizacionId: string; montoCentavos: number } | undefined;
}

export type DependenciasDeTraslados = Pick<
  DependenciasDeEmbargos,
  'retenciones' | 'politicas' | 'liberaciones' | 'consultas'
>;

/** La persona como antes del traslado que se va a pagar. */
function sinElTraslado(
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  { autorizacionId, montoCentavos }: NonNullable<PedidoDeTraslado['sinEste']>,
): RetencionesDeUnaPersona {
  const antes = {
    ...linea,
    pagadoLiberado: linea.pagadoLiberado - montoCentavos,
    reasignado: linea.reasignado - montoCentavos,
    liberaciones: linea.liberaciones.filter(({ reasignacionId }) => reasignacionId !== autorizacionId),
  };
  return { ...persona, lineas: persona.lineas.map((otra) => (otra.lineaId === linea.lineaId ? antes : otra)) };
}

const lineasDe = async ({ retenciones }: DependenciasDeTraslados, lineaId: string) => {
  const { personas } = await retenciones.leer({ conEmbargos: true });
  const persona = personas.find(({ lineas }) => lineas.some((linea) => linea.lineaId === lineaId));
  const linea = persona?.lineas.find((otra) => otra.lineaId === lineaId);
  if (!persona || !linea) throw new LineaSinAprobar();
  return { persona, linea };
};

/** La de alimentos que pierde ante una común mientras todavía cuenta. */
async function cedeAlimentos(
  { consultas }: DependenciasDeTraslados,
  { origenId, destinoId }: { origenId: string; destinoId: string },
): Promise<boolean> {
  const origen = await consultas.obtener(origenId);
  if (origen.clase !== 'embargo_alimentos' || origen.estado !== 'vigente') return false;
  return (await consultas.obtener(destinoId)).clase === 'embargo_comun';
}

/** La persona y lo que topa a la orden que recibe, ya sin el traslado que se va a pagar. */
async function loQueHayHoy(
  dependencias: DependenciasDeTraslados,
  { lineaDeReciboId, destinoId, sinEste }: PedidoDeTraslado,
) {
  const { persona, linea } = await lineasDe(dependencias, lineaDeReciboId);
  const destino = await dependencias.liberaciones.destinoDeReasignacion({
    destinoId,
    reciboId: linea.reciboId,
    reciboHasta: linea.periodoHasta,
  });
  const propio = sinEste?.montoCentavos ?? 0;
  return {
    linea,
    persona: sinEste ? sinElTraslado(persona, linea, sinEste) : persona,
    topeDelDestino: destino.topeCentavos === null ? null : destino.topeCentavos + propio,
    yaDelDestino: destino.yaCentavos - propio,
  };
}

/**
 * Lo más que hoy se puede pasar de la línea a la orden favorecida, medido dentro de la transacción en curso.
 * @throws LineaSinAprobar o ReasignacionNoCorresponde.
 */
export async function medirReasignable(
  dependencias: DependenciasDeTraslados,
  operador: Operador,
  pedido: PedidoDeTraslado,
): Promise<number> {
  const { persona, linea, ...topes } = await loQueHayHoy(dependencias, pedido);
  const { lineaDeReciboId, destinoId, resolucion } = pedido;
  const medido = loReasignable(persona, {
    lineaId: lineaDeReciboId,
    destinoId,
    nombradas: nombradasPor(resolucion),
    siempre: await dependencias.politicas.frenaSiempreLosAlimentos(operador),
    ...topes,
    alimentosACedidos: await cedeAlimentos(dependencias, { origenId: linea.descuentoId, destinoId }),
  });
  if (!medido || 'impedimento' in medido) throw new ReasignacionNoCorresponde();
  return medido.maximo;
}
