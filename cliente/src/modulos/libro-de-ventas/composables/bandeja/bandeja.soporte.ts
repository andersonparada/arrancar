import type { DteEmitido, PropuestaDeDte } from '../../servicios/dte-emitidos.api';

/** Una propuesta de prueba, con todo lo que el servidor propone. */
export function propuesta(cambios: Partial<PropuestaDeDte> = {}): PropuestaDeDte {
  return {
    clienteId: 'c1',
    conceptoDeIngresoId: 'k1',
    tipoDeLinea: 'bien',
    claseFiscal: 'gravada',
    localidadId: null,
    ...cambios,
  };
}

/** Una fila pendiente de prueba con cliente y propuesta completos; lo que se pase pisa lo de omisión. */
export function filaDte(cambios: Partial<DteEmitido> = {}): DteEmitido {
  return {
    id: 'f1',
    autorizacionFel: 'AAAA-1111',
    tipoDte: 'FACT',
    serie: 'A',
    numero: '123',
    fechaEmision: '2026-10-12',
    nitEmisor: '1234567',
    codigoDeEstablecimiento: 1,
    tipoDeIdentificacion: 'nit',
    nitReceptor: '7654321',
    nombreReceptor: 'Lácteos del Norte',
    total: '112.00',
    iva: '12.00',
    otrosImpuestos: '0.00',
    otrosImpuestosDetalle: {},
    moneda: 'GTQ',
    estadoSat: 'vigente',
    anuladoEnLaSatEl: null,
    loteId: 'l1',
    estado: 'pendiente',
    documentoId: null,
    motivoDeDescarte: null,
    descartadoEn: null,
    motivoDeBloqueo: null,
    restaurable: false,
    borrador: {
      clienteId: null,
      conceptoDeIngresoId: null,
      tipoDeLinea: null,
      claseFiscal: null,
      destino: null,
      documentoAfectadoId: null,
    },
    propuesta: propuesta(),
    ...cambios,
  };
}
