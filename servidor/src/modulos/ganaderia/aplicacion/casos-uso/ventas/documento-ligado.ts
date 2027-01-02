import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoLigadoDescrito } from '../../../../core/contratos/documentos-para-ligar.contratos.js';
import { diferenciasDelDocumento } from '../../../dominio/diferencias-del-documento.js';
import type { DocumentoLigadoDto, FichaDeVentaDto } from '../../dto/venta.dto.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { PERMISO_DE_LOS_MONTOS } from './permiso-de-los-montos.js';

function comoSeMuestra(ficha: FichaDeVentaDto, documento: DocumentoLigadoDescrito, conMontos: boolean) {
  const { numero, fechaEmision, cliente, clienteId, totalCentavos, moneda } = documento;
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
  return { numero, fecha: fechaEmision, cliente, ...montos, ...diferencias } satisfies DocumentoLigadoDto;
}

/** La ficha con el número, la fecha, el comprador y el total de su documento. No va a la auditoría: es de otro módulo. */
export async function conDocumentoLigado(
  { documentosDeVenta, permisos }: DependenciasDeVentas,
  operador: Operador,
  ficha: FichaDeVentaDto,
): Promise<FichaDeVentaDto> {
  const { moduloDelDocumento, documentoDeVentaId } = ficha;
  if (!moduloDelDocumento || !documentoDeVentaId) return ficha;
  const documento = await documentosDeVenta.describir(operador, moduloDelDocumento, documentoDeVentaId);
  if (!documento) return ficha;
  const conMontos = await permisos.tiene(operador, PERMISO_DE_LOS_MONTOS[moduloDelDocumento]);
  return { ...ficha, documentoLigado: comoSeMuestra(ficha, documento, conMontos) };
}
