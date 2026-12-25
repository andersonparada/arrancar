import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AuxiliarPorTercero, AuxiliarSinTercero } from '../../servicios/reportes.api';

const conLado = (saldo: string): string =>
  `${formatearMonto(saldo.replace('-', ''))} al ${Number(saldo) < 0 ? 'Haber' : 'Debe'}`;

/** El Debe y el Haber del rango, cada uno por separado (dos montos opuestos darían un saldo en cero) y lo anterior. */
function montosDe({ debe, haber, saldoAnterior }: AuxiliarSinTercero): string {
  const delRango = [
    Number(debe) ? `${formatearMonto(debe)} al Debe` : '',
    Number(haber) ? `${formatearMonto(haber)} al Haber` : '',
  ].filter(Boolean);
  if (!Number(saldoAnterior) && delRango.length === 0) {
    return 'anteriores a este rango, con Debe y Haber que se anulan entre sí';
  }
  if (!Number(saldoAnterior)) return `por ${delRango.join(' y ')}`;
  if (delRango.length === 0) return `anteriores a este rango, con un saldo de ${conLado(saldoAnterior)}`;
  return `por ${delRango.join(' y ')}, más un saldo anterior de ${conLado(saldoAnterior)}`;
}

/** El aviso de una cuenta que pide tercero y tiene movimientos sin él; `null` si no hay nada que avisar. */
export function avisoSinTercero(reporte: Pick<AuxiliarPorTercero, 'pideTercero' | 'sinTercero'>): string | null {
  const { pideTercero, sinTercero } = reporte;
  if (!pideTercero || !sinTercero?.porAsignar) return null;
  return `Hay movimientos sin tercero ${montosDe(sinTercero)}. El saldo de cada tercero puede no ser lo que debe o se le debe.`;
}

/** Cómo se llama el saldo de cada tercero: «asignado» mientras haya algo sin asignar. */
export const nombreDelSaldo = (reporte: Pick<AuxiliarPorTercero, 'pideTercero' | 'sinTercero'>): string =>
  avisoSinTercero(reporte) ? 'Saldo asignado' : 'Saldo final';

/**
 * El reporte de movimientos de Bancos con las fechas de lo que falta asignar: las del rango, o desde siempre si hay un
 * saldo sin tercero de antes. Sin esto abriría en el mes actual y no se vería ninguno.
 */
export const destinoDeSinTercero = (
  sinTercero: Pick<AuxiliarSinTercero, 'saldoAnterior'>,
  { desde, hasta }: { desde: string; hasta: string },
) => ({
  path: '/bancos/movimientos',
  query: { desde: Number(sinTercero.saldoAnterior) ? '' : desde, hasta },
});
