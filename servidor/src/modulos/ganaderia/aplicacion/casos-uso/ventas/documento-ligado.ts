import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoLigadoDescrito } from '../../../../core/contratos/documentos-para-ligar.contratos.js';
import { diferenciasDelDocumento } from '../../../dominio/diferencias-del-documento.js';
import type { ModuloDeDocumentoDeVenta } from '../../../dominio/tipos-de-salida.js';
import type { DocumentoLigadoDto, VentaDto } from '../../dto/venta.dto.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { PERMISO_DE_LOS_MONTOS } from './permiso-de-los-montos.js';

function comoSeMuestra(ficha: VentaDto, documento: DocumentoLigadoDescrito, conMontos: boolean) {
  const { numero, factura, fechaEmision, cliente, clienteId, totalCentavos, moneda } = documento;
  const diferencias = diferenciasDelDocumento(
    {
      clienteId: ficha.clienteId,
      cliente: ficha.cliente,
      totalCentavos: ficha.precioTotal ? aCentavos(ficha.precioTotal) : null,
      moneda: ficha.moneda ?? null,
    },
    { clienteId, cliente, totalCentavos: conMontos ? totalCentavos : null, moneda },
  );
  const montos = conMontos ? { total: deCentavos(totalCentavos), moneda } : { total: null, moneda: null };
  return { numero, factura, fecha: fechaEmision, cliente, ...montos, ...diferencias } satisfies DocumentoLigadoDto;
}

/** Los documentos que hay que pedir, por módulo dueño. */
function idsPorModulo(ventas: readonly VentaDto[]): Partial<Record<ModuloDeDocumentoDeVenta, string[]>> {
  const ids: Partial<Record<ModuloDeDocumentoDeVenta, string[]>> = {};
  for (const { moduloDelDocumento, documentoDeVentaId } of ventas) {
    if (moduloDelDocumento && documentoDeVentaId) (ids[moduloDelDocumento] ??= []).push(documentoDeVentaId);
  }
  return ids;
}

/**
 * Las ventas (de la lista o la ficha) con el número, la fecha, el comprador y el total de su documento. Los documentos se
 * piden juntos y los permisos se leen una sola vez. No va a la auditoría: es de otro módulo.
 */
export async function conDocumentosLigados<Venta extends VentaDto>(
  { documentosDeVenta, permisos }: DependenciasDeVentas,
  operador: Operador,
  ventas: Venta[],
): Promise<(Venta & { documentoLigado?: DocumentoLigadoDto })[]> {
  const ids = idsPorModulo(ventas);
  if (Object.keys(ids).length === 0) return ventas;
  const documentos = await documentosDeVenta.describir(operador, ids);
  const porId = new Map(documentos.map((documento) => [documento.documentoId, documento]));
  const suyos = await permisos.cuales(operador, Object.values(PERMISO_DE_LOS_MONTOS));
  return ventas.map((venta) => {
    const { moduloDelDocumento, documentoDeVentaId } = venta;
    const documento = porId.get(documentoDeVentaId ?? '');
    if (!moduloDelDocumento || !documento) return venta;
    const conMontos = suyos.has(PERMISO_DE_LOS_MONTOS[moduloDelDocumento]);
    return { ...venta, documentoLigado: comoSeMuestra(venta, documento, conMontos) };
  });
}
