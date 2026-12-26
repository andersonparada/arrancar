import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { DatosDelOficio } from '../../../dominio/embargos/datos-de-orden.js';
import { validarOficio } from '../../../dominio/embargos/datos-del-oficio.js';
import { FaltaQueTraeElOficio, OficioConNuevoTotal } from '../../../dominio/embargos/errores-de-embargo.js';
import type { DescuentoDto, SolicitudDeDescuento } from '../../dto/descuento.dto.js';
import type { OrdenDelMismoExpediente, RepositorioDeOrdenesDeEmbargo } from '../../puertos/puertos-de-ordenes.js';

type Pedido = {
  descuento: DescuentoProgramado;
  solicitud: SolicitudDeDescuento;
  /** Al corregir, la ficha de antes. */
  antes?: DescuentoDto | undefined;
  /** Al registrar una continuación, que todavía no está guardada. */
  oficioHasta?: string | undefined;
};

const resta = (nuevo: string, otro: string): number => Math.round((Number(nuevo) - Number(otro)) * 10_000) / 10_000;

/** Los puntos porcentuales que aumenta. */
function puntosDeMas(nuevo: string | null | undefined, otro: string | null): string | null {
  const puntos = nuevo && otro ? resta(nuevo, otro) : 0;
  return puntos > 0 ? `${puntos} por ciento` : null;
}

function quetzalesDeMas(nuevo: string | null | undefined, otro: string | null): string | null {
  const centavos = nuevo && otro ? aCentavos(nuevo) - aCentavos(otro) : 0;
  return centavos > 0 ? `Q${deCentavos(centavos)}` : null;
}

/** Lo que aumenta frente a la otra orden, solo si las dos tienen la misma forma. */
function diferencia(solicitud: SolicitudDeDescuento, otra: OrdenDelMismoExpediente): string | null {
  const { forma, cuota, porcentaje } = solicitud;
  if (forma !== otra.forma) return null;
  return forma === 'porcentaje' ? puntosDeMas(porcentaje, otra.porcentaje) : quetzalesDeMas(cuota, otra.cuota);
}

/** Lo contestado; al corregir sin cambiar de expediente, lo que ya se había dicho vale. */
function respuestaSobreElExpediente({ solicitud }: Pedido, anterior: DescuentoDto | null) {
  return solicitud.queTraeElOficio ?? anterior?.orden?.queTraeElOficio ?? null;
}

/** Con otra orden vigente del mismo expediente, hay que decir qué trae el oficio nuevo (§43.6). */
async function queTrae(ordenes: RepositorioDeOrdenesDeEmbargo, pedido: Pedido) {
  const { descuento, solicitud, antes } = pedido;
  const { id, trabajadorId, expediente } = descuento.instantanea();
  const otra = await ordenes.delMismoExpediente({ trabajadorId, expediente: expediente!, exceptoId: id.valor });
  if (!otra) return null;
  const anterior = antes?.expediente === expediente ? antes! : null;
  const respuesta = respuestaSobreElExpediente(pedido, anterior);
  if (respuesta === 'nuevo_total') throw new OficioConNuevoTotal(diferencia(solicitud, otra));
  if (respuesta === null && anterior === null) {
    throw new FaltaQueTraeElOficio();
  }
  return respuesta;
}

/**
 * Los datos del oficio que se guardan con el embargo; `null` en lo demás.
 * @throws DescuentoInvalido u OficioConNuevoTotal
 */
export async function oficioDelEmbargo(
  ordenes: RepositorioDeOrdenesDeEmbargo,
  pedido: Pedido,
): Promise<DatosDelOficio | null> {
  const instantanea = pedido.descuento.instantanea();
  const guardado = esEmbargo(instantanea.clase) ? await ordenes.oficioHasta(instantanea.id.valor) : null;
  const oficioHasta = pedido.oficioHasta ?? guardado;
  const oficio = validarOficio(soloElOficio(pedido.solicitud), { ...instantanea, oficioHasta });
  if (oficio === null) return null;
  return { ...oficio, queTraeElOficio: await queTrae(ordenes, pedido) };
}

const CAMPOS_DEL_OFICIO = [
  'oficioNumero',
  'oficioSinNumero',
  'oficioFecha',
  'recibidaPor',
  'recibidaALas',
  'origenDeLaHora',
  'entregaOrdenada',
  'receptorOrdenado',
  'cuentaDeEntrega',
  'queTraeElOficio',
  'inicioSegunElOficio',
  'rigeDesde',
  'traeAtrasos',
  'montoDeAtrasos',
  'alcanzaLoRetenido',
] as const;

const soloElOficio = (
  solicitud: SolicitudDeDescuento,
): Pick<SolicitudDeDescuento, (typeof CAMPOS_DEL_OFICIO)[number]> =>
  Object.fromEntries(CAMPOS_DEL_OFICIO.map((campo) => [campo, solicitud[campo]]));
