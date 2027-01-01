/** Qué se busca para preguntar «¿es la factura de una venta ya anotada?» y qué queda escrito de la respuesta. */
import type {
  BusquedaDeVentasPorLigar,
  LigaPreparada,
  PeticionDeLiga,
  VentasPorLigar,
} from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import { mesDeLaFacturaDelDia, puedeSerLaDelDia } from '../../../dominio/factura-del-dia.js';
import { LigaNoValida, mesPropuesto } from '../../../dominio/liga-con-ventas.js';
import type { SolicitudDeDocumentoDeVenta } from '../../dto/solicitud-de-documento.js';

export function busquedaDe(documento: DocumentoDeVenta): BusquedaDeVentasPorLigar {
  const { clienteId, fechaEmision, totales, localidadId } = documento;
  return {
    ...{ clienteId, localidadId, totalCentavos: totales.total, fecha: fechaEmision },
    diaDeLasVentas: puedeSerLaDelDia(documento) ? fechaEmision : null,
  };
}

export function exigirRespuestaCoherente({ esOtraVenta, liquidacion }: SolicitudDeDocumentoDeVenta): void {
  if (esOtraVenta) throw new LigaNoValida('Diga que es de esas ventas o que es otra venta, no las dos.');
  if (liquidacion?.length) {
    throw new LigaNoValida('Lo de una venta ya anotada no se vuelve a cobrar: quite cómo se liquida.');
  }
}

export function peticionDe(solicitud: SolicitudDeDocumentoDeVenta): PeticionDeLiga {
  const { ventasAnotadas, clienteId, fechaEmision, localidadId, facturaDelDia } = solicitud;
  return {
    ...{ ventaIds: ventasAnotadas!, clienteId, fecha: fechaEmision },
    ...(facturaDelDia && { delDia: { motivo: solicitud.motivoDeLaFacturaDelDia ?? null, localidadId } }),
  };
}

/** Las ventas fiadas trasladan su deuda, salvo en la factura del día; y el mes del impuesto es el de la entrega. */
export function conLoQueImponenLasVentas(
  solicitud: SolicitudDeDocumentoDeVenta,
  preparada: LigaPreparada,
): SolicitudDeDocumentoDeVenta {
  const { fechaEmision } = solicitud;
  const destino = preparada.cargoIds.length > 0 ? ('cuentas-por-cobrar' as const) : ('ninguno' as const);
  const propuesto = () =>
    preparada.delDia ? mesDeLaFacturaDelDia(preparada, fechaEmision) : mesPropuesto(preparada.ventas, fechaEmision);
  return { ...solicitud, destino, fechaDelImpuesto: solicitud.fechaDelImpuesto ?? propuesto() };
}

export const hayQuePreguntar = ({ ventas, delDia }: VentasPorLigar): boolean =>
  ventas.length > 0 || Boolean(delDia?.cuantas);

/** Lo que quien contestó «es otra venta» tenía a la vista; nulo si no se había encontrado nada. */
export function queSeHabiaEncontrado({ ventas, delDia }: VentasPorLigar): string | null {
  if (ventas.length === 0) {
    return delDia?.cuantas ? `es_otra_venta: ${delDia.cuantas} ventas sin factura del ${delDia.dia}` : null;
  }
  const ningunaSePuede = ventas.every(({ motivo }) => motivo !== null);
  const motivo = ningunaSePuede ? 'corresponde a ventas que no se pueden ligar' : 'es_otra_venta';
  return `${motivo}: ${ventas.map(({ numero }) => numero).join(', ')}`;
}
