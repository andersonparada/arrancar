import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { deCentavosDecimales } from '../documento/calculo.js';
import { ESPACIOS_DE_NOMBRES } from './estructura.js';
import { nodo, type NodoXml } from './nodo.js';

const complemento = (nombre: string, prefijo: string, contenido: NodoXml) =>
  nodo('dte:Complemento', { NombreComplemento: nombre, URIComplemento: ESPACIOS_DE_NOMBRES[prefijo] }, [contenido]);

function referencia({ notaSobre }: DocumentoNeutral): NodoXml[] {
  if (!notaSobre) return [];
  const contenido = nodo('cno:ReferenciasNota', {
    Version: '0.1',
    NumeroAutorizacionDocumentoOrigen: notaSobre.autorizacion.toUpperCase(),
    SerieDocumentoOrigen: notaSobre.serie,
    NumeroDocumentoOrigen: notaSobre.numero,
    FechaEmisionDocumentoOrigen: notaSobre.fechaDeEmision,
    MotivoAjuste: notaSobre.motivo,
  });
  return [complemento('ReferenciasNota', 'cno', contenido)];
}

function abonos(documento: DocumentoNeutral): NodoXml[] {
  if (documento.abonos.length === 0) return [];
  const hijos = documento.abonos.map((abono) =>
    nodo('cfc:Abono', {}, [
      nodo('cfc:NumeroAbono', {}, String(abono.numero)),
      nodo('cfc:FechaVencimiento', {}, abono.venceEl),
      nodo('cfc:MontoAbono', {}, deCentavosDecimales(abono.montoCentavos)),
    ]),
  );
  const contenido = nodo('cfc:AbonosFacturaCambiaria', { Version: '1' }, hijos);
  return [complemento('AbonosFacturaCambiaria', 'cfc', contenido)];
}

export function armarComplementos(documento: DocumentoNeutral): NodoXml[] {
  const lista = [...referencia(documento), ...abonos(documento)];
  return lista.length > 0 ? [nodo('dte:Complementos', {}, lista)] : [];
}
