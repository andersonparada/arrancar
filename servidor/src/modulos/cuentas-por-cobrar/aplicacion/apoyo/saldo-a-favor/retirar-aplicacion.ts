import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { exigirQueNoSeaDeCompensacion } from '../../../dominio/cobros/anulacion.js';
import { SaldoAFavorDesaplicado } from '../../../dominio/eventos-de-saldo.js';
import type { AplicacionDeSaldo } from '../../puertos/puertos-de-saldo-a-favor.js';
import { anularElAjuste } from '../ajustes/anular-el-ajuste.js';
import { anularElCruce } from './anular-el-cruce.js';
import { RECURSO_DE_APLICACIONES_DE_COBROS, type DependenciasDeSaldoAFavor } from './dependencias-de-saldo-a-favor.js';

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
 * diferencia menor que ese cobro perdonó en el mismo cargo, con rastro de todo. Lo que publica lleva el día en que se
 * quita: no cambia el período en que se había aplicado.
 *
 * El recibo de una compensación no se suelta por aquí: ni a mano ni al anular su factura.
 *
 * @returns los eventos que se publican.
 * @throws CobroDeCompensacion
 */
export async function retirarAplicacion(
  piezas: PiezasParaRetirar,
  operador: Operador,
  retiro: Retiro,
): Promise<EventoDominio[]> {
  const { aplicacion, motivo } = retiro;
  const cobro = await piezas.saldos.bloquear(aplicacion.cobroId);
  if (cobro) exigirQueNoSeaDeCompensacion(cobro);
  await piezas.auditoria.registrar({
    recurso: RECURSO_DE_APLICACIONES_DE_COBROS,
    registroId: aplicacion.id,
    accion: 'quitar',
    anterior: { ...aplicacion, montoCentavos: undefined, monto: deCentavos(aplicacion.montoCentavos) },
    motivo,
  });
  await piezas.saldos.desactivarAplicacion(aplicacion.id);
  if (aplicacion.cruceId) await anularElCruce(piezas, operador, { cruceId: aplicacion.cruceId, motivo });
  const fecha = await piezas.reloj.hoy(operador);
  const perdonadas = await anularLoPerdonado(piezas, operador, { ...retiro, fecha });
  const { vigente: _vigente, id: _id, ...datos } = aplicacion;
  return [new SaldoAFavorDesaplicado({ empresaId: operador.empresaId, ...datos, fecha }), ...perdonadas];
}

async function anularLoPerdonado(
  piezas: PiezasParaRetirar,
  operador: Operador,
  { aplicacion, motivo, fecha }: Retiro & { fecha: string },
): Promise<EventoDominio[]> {
  const delCobro = await piezas.ajustes.vigentesDelCobro(aplicacion.cobroId);
  const eventos: EventoDominio[] = [];
  for (const ajuste of delCobro.filter(({ documentoId }) => documentoId === aplicacion.cargoId)) {
    eventos.push(await anularElAjuste(piezas, operador, { ajuste, motivo, fecha }));
  }
  return eventos;
}
