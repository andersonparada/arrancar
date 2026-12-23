import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { Cobro } from '../../../dominio/cobros/cobro.js';
import { SaldoAFavorDesaplicado } from '../../../dominio/eventos-de-saldo.js';
import type { AplicacionVigente } from '../../puertos/puertos-de-anulacion.js';
import { anularElAjuste } from '../ajustes/anular-el-ajuste.js';
import { anularElCruce } from '../saldo-a-favor/anular-el-cruce.js';
import type { DependenciasDeRechazar } from './dependencias-de-rechazos.js';

export interface ReciboConSusAplicaciones {
  recibo: Cobro;
  aplicaciones: AplicacionVigente[];
}

export interface BajaDeConcesiones {
  motivo: string;
  fecha: string;
}

/** Ninguna reversa sale antes de lo que revierte. */
export const laMayor = (una: string, otra: string) => (una > otra ? una : otra);

/**
 * Deshace lo que cada recibo concedió o aplicó después de registrado (diferencias menores, cruces y saldo a favor),
 * con auditoría, y devuelve un evento por cada una: lo publicado no se corrige después.
 */
export async function anularLoConcedido(
  piezas: DependenciasDeRechazar,
  operador: Operador,
  { recibos, ...baja }: BajaDeConcesiones & { recibos: readonly ReciboConSusAplicaciones[] },
): Promise<EventoDominio[]> {
  const eventos: EventoDominio[] = [];
  for (const recibo of recibos) {
    eventos.push(...(await anularDiferencias(piezas, operador, { ...baja, cobroId: recibo.recibo.id })));
    eventos.push(...(await desaplicarSaldoAFavor(piezas, operador, { ...baja, ...recibo })));
  }
  return eventos;
}

async function anularDiferencias(
  piezas: DependenciasDeRechazar,
  operador: Operador,
  { cobroId, motivo, fecha }: BajaDeConcesiones & { cobroId: string },
): Promise<EventoDominio[]> {
  const eventos: EventoDominio[] = [];
  for (const ajuste of await piezas.ajustes.vigentesDelCobro(cobroId)) {
    const desde = laMayor(fecha, ajuste.fecha);
    eventos.push(await anularElAjuste(piezas, operador, { ajuste, motivo, fecha: desde }));
  }
  return eventos;
}

async function desaplicarSaldoAFavor(
  piezas: DependenciasDeRechazar,
  operador: Operador,
  { recibo, aplicaciones, motivo, fecha }: BajaDeConcesiones & ReciboConSusAplicaciones,
): Promise<EventoDominio[]> {
  const eventos: EventoDominio[] = [];
  const delSaldo = aplicaciones.filter(({ delSaldoAFavor }) => delSaldoAFavor);
  for (const { cruceId, cargoId, montoCentavos, fecha: aplicada } of delSaldo) {
    if (cruceId) await anularElCruce(piezas, operador, { cruceId, motivo });
    const { empresaId } = operador;
    const datos = { empresaId, clienteId: recibo.clienteId, cobroId: recibo.id, cargoId, montoCentavos, cruceId };
    eventos.push(new SaldoAFavorDesaplicado({ ...datos, fecha: laMayor(fecha, aplicada) }));
  }
  return eventos;
}
