import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { Cobro } from '../../../dominio/cobros/cobro.js';
import { SaldoAFavorDesaplicado } from '../../../dominio/eventos-de-saldo.js';
import type { LineaPorAnular } from '../../puertos/puertos-de-anulacion.js';
import { anularElAjuste } from '../ajustes/anular-el-ajuste.js';
import { anularElCruce } from '../saldo-a-favor/anular-el-cruce.js';
import type { DependenciasDeRechazar } from './dependencias-de-rechazos.js';

export type AplicacionConCruce = LineaPorAnular & { cruceId: string | null };

export interface ReciboConSusCruces {
  recibo: Cobro;
  aplicaciones: AplicacionConCruce[];
}

export interface BajaDeConcesiones {
  motivo: string;
  fecha: string;
}

/**
 * Anula lo que cada recibo concedió (sus diferencias menores y sus cruces), con auditoría, y devuelve un evento por
 * cada una: lo publicado no se corrige después.
 */
export async function anularLoConcedido(
  piezas: DependenciasDeRechazar,
  operador: Operador,
  { recibos, ...baja }: BajaDeConcesiones & { recibos: readonly ReciboConSusCruces[] },
): Promise<EventoDominio[]> {
  const eventos: EventoDominio[] = [];
  for (const recibo of recibos) {
    eventos.push(...(await anularDiferencias(piezas, operador, { ...baja, cobroId: recibo.recibo.id })));
    eventos.push(...(await anularCruces(piezas, operador, { ...baja, ...recibo })));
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
    eventos.push(await anularElAjuste(piezas, operador, { ajuste, motivo, fecha }));
  }
  return eventos;
}

async function anularCruces(
  piezas: DependenciasDeRechazar,
  operador: Operador,
  { recibo, aplicaciones, motivo, fecha }: BajaDeConcesiones & ReciboConSusCruces,
): Promise<EventoDominio[]> {
  const eventos: EventoDominio[] = [];
  for (const { cruceId, cargoId, montoCentavos } of aplicaciones) {
    if (!cruceId) continue;
    await anularElCruce(piezas, operador, { cruceId, motivo });
    const { empresaId } = operador;
    const datos = { empresaId, clienteId: recibo.clienteId, cobroId: recibo.id, cargoId, montoCentavos };
    eventos.push(new SaldoAFavorDesaplicado({ ...datos, fecha, cruceId }));
  }
  return eventos;
}
