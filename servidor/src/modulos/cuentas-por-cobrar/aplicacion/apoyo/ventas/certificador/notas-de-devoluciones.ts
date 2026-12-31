import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudDelDocumento } from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { atascoDeLaAnulacion } from '../../../../dominio/atasco-de-la-anulacion.js';
import type { FacturaElectronicaDto, NotaDeDevolucion } from '../../../../dominio/factura-electronica.js';
import type { NotasDeDevoluciones } from '../../../puertos/puertos-de-factura-electronica.js';
import type { TramitesFel } from '../../../puertos/puertos-de-tramites-fel.js';

export interface DependenciasDeNotas {
  tramites: Pick<TramitesFel, 'ultimoDeLaVenta' | 'conNotaDeLaVenta'>;
  notas: NotasDeDevoluciones;
}

/** La nota que rechazó el certificador se puede descartar una vez; la cancelada sin salir no pide nada. */
function descarteDe(solicitud: SolicitudDelDocumento | null): { descartable?: true; descartada?: true } {
  if (solicitud?.estado !== 'rechazada') return {};
  return solicitud.atendida ? { descartada: true } : { descartable: true };
}

/** La nota pedida que no terminó: esperando a la SAT, por completar o rechazada. */
async function pendienteDe({ tramites, notas }: DependenciasDeNotas, operador: Operador, ventaId: string) {
  const tramite = await tramites.ultimoDeLaVenta(ventaId, 'devolver');
  if (!tramite || tramite.estado === 'hecho') return undefined;
  const { id, estado, porQueFalta } = tramite;
  if (estado === 'rechazado') return { estado, porQueFalta, ...descarteDe(await notas.deLaNota(operador, id)) };
  const atasco = estado === 'en_tramite' ? atascoDeLaAnulacion(await notas.deLaNota(operador, id)) : null;
  return { estado, porQueFalta, ...(atasco && { atasco }) };
}

async function emitidas(
  { tramites, notas }: DependenciasDeNotas,
  operador: Operador,
  ventaId: string,
): Promise<NotaDeDevolucion[]> {
  const lista: NotaDeDevolucion[] = [];
  for (const { id } of await tramites.conNotaDeLaVenta(ventaId)) {
    const solicitud = await notas.deLaNota(operador, id);
    if (!solicitud?.serie) continue;
    const { serie, numero, tienePdf, tieneXml } = solicitud;
    lista.push({ tramiteId: id, documento: `${serie}-${numero}`, tienePdf, tieneXml });
  }
  return lista;
}

/** Lo de las devoluciones con nota, para la ficha; vacío en las ventas que no las tienen. */
export async function devolucionesDeLaFactura(
  dependencias: DependenciasDeNotas,
  operador: Operador,
  ventaId: string,
): Promise<Pick<FacturaElectronicaDto, 'devolucion' | 'notas'>> {
  const devolucion = await pendienteDe(dependencias, operador, ventaId);
  const notas = await emitidas(dependencias, operador, ventaId);
  return { ...(devolucion && { devolucion }), ...(notas.length > 0 && { notas }) };
}
