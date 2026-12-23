import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { SaldoAFavorDesaplicado } from '../../../dominio/eventos-de-saldo.js';
import type { AplicacionDeSaldo } from '../../puertos/puertos-de-saldo-a-favor.js';
import { anularElAjuste } from '../ajustes/anular-el-ajuste.js';
import {
  RECURSO_DE_APLICACIONES_DE_COBROS,
  RECURSO_DE_CRUCES,
  type DependenciasDeSaldoAFavor,
} from './dependencias-de-saldo-a-favor.js';

export type PiezasParaRetirar = Pick<
  DependenciasDeSaldoAFavor,
  'saldos' | 'cruces' | 'ajustes' | 'auditoria' | 'reloj'
>;

export interface Retiro {
  aplicacion: AplicacionDeSaldo;
  motivo: string;
}

/**
 * Deja sin vigencia la aplicación de un recibo (ya bloqueado) a un cargo y anula con ella el cruce que la autorizó y la
 * diferencia menor que ese cobro perdonó en el mismo cargo, con rastro de todo.
 *
 * @returns los eventos que se publican.
 */
export async function retirarAplicacion(
  piezas: PiezasParaRetirar,
  operador: Operador,
  retiro: Retiro,
): Promise<EventoDominio[]> {
  const { aplicacion, motivo } = retiro;
  await piezas.auditoria.registrar({
    recurso: RECURSO_DE_APLICACIONES_DE_COBROS,
    registroId: aplicacion.id,
    accion: 'quitar',
    anterior: { ...aplicacion, montoCentavos: undefined, monto: deCentavos(aplicacion.montoCentavos) },
    motivo,
  });
  await piezas.saldos.desactivarAplicacion(aplicacion.id);
  if (aplicacion.cruceId) await anularElCruce(piezas, operador, { cruceId: aplicacion.cruceId, motivo });
  const perdonadas = await anularLoPerdonado(piezas, operador, retiro);
  const { vigente: _vigente, id: _id, ...datos } = aplicacion;
  return [new SaldoAFavorDesaplicado({ empresaId: operador.empresaId, ...datos }), ...perdonadas];
}

async function anularLoPerdonado(
  piezas: PiezasParaRetirar,
  operador: Operador,
  { aplicacion, motivo }: Retiro,
): Promise<EventoDominio[]> {
  const delCobro = await piezas.ajustes.vigentesDelCobro(aplicacion.cobroId);
  const fecha = await piezas.reloj.hoy(operador);
  const eventos: EventoDominio[] = [];
  for (const ajuste of delCobro.filter(({ documentoId }) => documentoId === aplicacion.cargoId)) {
    eventos.push(await anularElAjuste(piezas, operador, { ajuste, motivo, fecha }));
  }
  return eventos;
}

async function anularElCruce(
  { cruces, auditoria }: PiezasParaRetirar,
  operador: Operador,
  { cruceId, motivo }: { cruceId: string; motivo: string },
): Promise<void> {
  const cruce = await cruces.buscar(cruceId);
  if (!cruce || cruce.estado !== 'vigente') return;
  const { montoCentavos, ...datos } = cruce;
  await auditoria.registrar({
    recurso: RECURSO_DE_CRUCES,
    registroId: cruceId,
    accion: 'anular',
    anterior: { ...datos, monto: deCentavos(montoCentavos) },
    motivo,
  });
  await cruces.anular(cruceId, { anuladoPor: operador.usuarioId, motivo });
}
