import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { DteEmitido, type DatosDelDte } from '../dominio/bandeja/dte-emitido.js';

/** Una factura del 10 de marzo a un cliente con NIT, de Q112.00 con IVA de Q12.00, tal como la dejaría la importación. */
export const DATOS_DE_PRUEBA: DatosDelDte = {
  autorizacionFel: '6f1f3b0e-1c1a-4b57-9d33-0a1b2c3d4e5f',
  tipoDte: 'FACT',
  serie: 'A',
  numero: '1',
  fechaEmision: '2026-03-10',
  nitEmisor: '12345679',
  codigoDeEstablecimiento: 1,
  tipoDeIdentificacion: 'nit',
  nitReceptor: '576937K',
  nombreReceptor: 'Distribuidora Quiroa',
  total: '112.00',
  iva: '12.00',
  otrosImpuestos: '0.00',
  otrosImpuestosDetalle: {},
  moneda: 'GTQ',
  filaOriginal: {},
  estadoSat: 'vigente',
  anuladoEnLaSatEl: null,
};

/** Una fila nueva de la bandeja con una autorización propia; `cambios` ajusta los datos de la SAT. */
export function filaDePrueba(cambios: Partial<DatosDelDte> = {}, empresaId?: string): DteEmitido {
  return DteEmitido.crear({
    empresaId: empresaId ? Identificador.desde<'Empresa'>(empresaId) : Identificador.nuevo<'Empresa'>(),
    loteId: crypto.randomUUID(),
    datos: { ...DATOS_DE_PRUEBA, autorizacionFel: crypto.randomUUID(), ...cambios },
  });
}
