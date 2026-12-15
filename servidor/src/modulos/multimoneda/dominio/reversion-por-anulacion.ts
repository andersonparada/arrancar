import type { PartidaEnMonedaExtranjera } from '../../core/contratos/multimoneda.contratos.js';

/** La partida sin la liquidación de clase `anulacion` (y con el saldo final que tendría sin ella); `null` si no la tiene. */
export function sinLaAnulacion(partida: PartidaEnMonedaExtranjera): PartidaEnMonedaExtranjera | null {
  const liquidaciones = partida.liquidaciones ?? [];
  const anuladas = liquidaciones.filter(({ clase }) => clase === 'anulacion');
  if (anuladas.length === 0) return null;
  const montoAnulado = anuladas.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  return {
    ...partida,
    liquidaciones: liquidaciones.filter(({ clase }) => clase !== 'anulacion'),
    saldoAlFinalCentavos: partida.saldoAlFinalCentavos + montoAnulado,
  };
}
