import type { ContextoDelEventoDeRegistro } from '../../../dominio/datos-del-evento-de-registro.js';
import type { DocumentoResuelto } from './armado-del-documento.js';
import type { ContextoFiscal } from './cargador-de-contexto-fiscal.js';

/** Lo que el evento de documento registrado necesita saber de la empresa y de la factura que corrige una nota. */
export function contextoDelEventoDe(
  contexto: ContextoFiscal,
  resuelto: DocumentoResuelto,
): ContextoDelEventoDeRegistro {
  return {
    fechaDeInicio: contexto.fechaDeInicio,
    regimenIsr: contexto.datosDeLaEmpresa.instantanea().regimenIsr,
    emisionDeLaFacturaAfectada: resuelto.factura?.fechaEmision ?? null,
  };
}
