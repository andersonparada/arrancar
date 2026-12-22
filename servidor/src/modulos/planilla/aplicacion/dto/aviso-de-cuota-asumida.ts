import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { porcentajeDe } from '../../dominio/calculo/dinero.js';
import type { LineaDeReciboDto, ReciboDto } from './recibo.dto.js';

export const AVISO_DE_CUOTA_A_CARGO_DE_LA_EMPRESA = 'cuota_laboral_a_cargo_de_la_empresa';

const centavosDe = (monto: string | null): number => aCentavos(monto ?? '0');

/** Lo que le falta a una cuota bajada a mano para la legal, mientras el recibo no calcule la línea asumida (PL-8g). */
function faltanteDeLaAjustada(recibo: ReciboDto, cuota: LineaDeReciboDto | undefined): number {
  if (cuota?.origen !== 'ajuste_manual' || !recibo.cotizaIgss || cuota.valor === null) return 0;
  return porcentajeDe(centavosDe(recibo.baseSeguridadSocial), cuota.valor) - centavosDe(cuota.monto);
}

function cuotaACargoDeLaEmpresa(recibo: ReciboDto): number {
  const asumidas = recibo.lineas.filter(({ naturaleza }) => naturaleza === 'igss_laboral_asumida');
  if (asumidas.length > 0) return asumidas.reduce((suma, linea) => suma + centavosDe(linea.monto), 0);
  return faltanteDeLaAjustada(
    recibo,
    recibo.lineas.find(({ naturaleza }) => naturaleza === 'igss_laboral'),
  );
}

/** Cuota asumida = cuota legal − cuota descontada (§37.18, decisión 5): se dice en todo recibo, con su monto. */
export function conAvisoDeCuotaAsumida(recibo: ReciboDto): ReciboDto {
  const centavos = cuotaACargoDeLaEmpresa(recibo);
  if (centavos <= 0) return recibo;
  const aviso = { codigo: AVISO_DE_CUOTA_A_CARGO_DE_LA_EMPRESA, detalle: null, monto: deCentavos(centavos) };
  return { ...recibo, avisos: [...recibo.avisos, aviso] };
}
