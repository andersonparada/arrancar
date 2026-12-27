import type { CobroDirectoDelRango } from '../../puertos/puertos-del-efectivo-directo.js';

export const RANGO = { desde: '2026-02-01', hasta: '2026-02-28' };
export const SIN_SALDO = { porDepositarCentavos: 0, devueltoEnEfectivoCentavos: 0, sinReciboCentavos: 0 };
export const ANULACION = {
  fecha: '2026-02-02',
  motivo: 'Error',
  anuladoPor: 'Ana',
  autorizadoPor: 'Berta',
  sinOtraPersona: false,
};
export const SIN_MOVIMIENTOS = {
  depositadoCentavos: 0,
  depositosAnterioresAnuladosCentavos: 0,
  devueltoCentavos: 0,
  devolucionesAnterioresAnuladasCentavos: 0,
};
export const SIN_DIFERENCIAS = { faltantes: { cantidad: 0, centavos: 0 }, sobrantes: { cantidad: 0, centavos: 0 } };
export const BASE = {
  devoluciones: [],
  origenes: new Map(),
  antes: SIN_SALDO,
  alFinal: SIN_SALDO,
  movimientos: SIN_MOVIMIENTOS,
  contado: [],
  devueltoDelContado: [],
  diferencias: SIN_DIFERENCIAS,
  parcial: false,
  ultimoCambioDelTope: null,
  topeCentavos: 0,
};

/** Un cobro directo como lo lee el reporte; sin `baja`, anulado antes del corte. */
export function fila(
  { fecha, medio, montoCentavos }: { fecha: string; medio: 'efectivo' | 'transferencia'; montoCentavos: number },
  baja: Pick<CobroDirectoDelRango, 'contabaAlHasta' | 'anulacion'> = { contabaAlHasta: false, anulacion: ANULACION },
): CobroDirectoDelRango {
  const rechazadoPor = null;
  return {
    cobro: {
      id: crypto.randomUUID(),
      clienteId: 'cliente',
      numeracionId: null,
      numero: 1,
      anioDeNumero: 2026,
      numeroImpreso: null,
      forma: 'directo',
      medio,
      fecha,
      montoCentavos,
      movimientoId: null,
      referencia: null,
      bancoDelCheque: null,
      estado: baja.anulacion ? 'anulado' : 'vigente',
      anticipo: null,
      depositoDeEfectivoId: null,
      claseDeRecibo: 'cobro',
      grupoDePagoId: null,
      saldoAnteriorCentavos: null,
      saldoNuevoCentavos: null,
      rechazo: null,
    },
    clienteNombre: 'Cliente',
    registradoPor: 'Ana',
    aplicadoCentavos: 0,
    retenidoCentavos: 0,
    devueltoCentavos: 0,
    saldoAFavorCentavos: 0,
    rechazadoPor,
    autorizacion: null,
    ...baja,
  };
}
