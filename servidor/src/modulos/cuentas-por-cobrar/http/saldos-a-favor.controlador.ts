import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularCobro } from '../aplicacion/casos-uso/cobros/anular-cobro.js';
import type { AplicarSaldoAFavor } from '../aplicacion/casos-uso/saldo-a-favor/aplicar-saldo-a-favor.js';
import type { CruzarSaldo } from '../aplicacion/casos-uso/saldo-a-favor/cruzar-saldo.js';
import type { ObtenerSaldoAFavor } from '../aplicacion/casos-uso/saldo-a-favor/obtener-saldo-a-favor.js';
import type { QuitarAplicacionDeCobro } from '../aplicacion/casos-uso/saldo-a-favor/quitar-aplicacion-de-cobro.js';
import type {
  AnularCobroSolicitado,
  AplicarSaldoSolicitado,
  CruzarSaldoSolicitado,
  MotivoSolicitado,
  ParamsDeCliente,
  ParamsDeId,
} from './saldos.esquemas-http.js';

const PERMISO_DE_DIAS_ANTERIORES = 'cuentas-por-cobrar.pagos.anular-turno-cerrado';

export interface CasosDeUsoDeSaldoAFavor {
  ver: ObtenerSaldoAFavor;
  aplicar: AplicarSaldoAFavor;
  quitar: QuitarAplicacionDeCobro;
  cruzar: CruzarSaldo;
  anular: AnularCobro;
}

type ConId<Cuerpo> = FastifyRequest<{ Params: ParamsDeId; Body: Cuerpo }>;

/** El saldo a favor de los recibos y la anulación de un cobro; sin reglas de negocio. */
export class SaldosAFavorControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeSaldoAFavor) {}

  ver = (solicitud: FastifyRequest<{ Params: ParamsDeCliente }>) =>
    this.casosDeUso.ver.ejecutar(operadorDe(solicitud), solicitud.params.clienteId);

  aplicar = (solicitud: ConId<AplicarSaldoSolicitado>) =>
    this.casosDeUso.aplicar.ejecutar(operadorDe(solicitud), { ...solicitud.body, cobroId: solicitud.params.id });

  cruzar = (solicitud: ConId<CruzarSaldoSolicitado>) =>
    this.casosDeUso.cruzar.ejecutar(operadorDe(solicitud), { ...solicitud.body, cobroId: solicitud.params.id });

  anular = (solicitud: ConId<AnularCobroSolicitado>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      cobroId: solicitud.params.id,
      puedeAnularDelPasado: contextoDe(solicitud).permisos.has(PERMISO_DE_DIAS_ANTERIORES),
    });

  quitar = async (solicitud: ConId<MotivoSolicitado>, respuesta: FastifyReply) => {
    await this.casosDeUso.quitar.ejecutar(operadorDe(solicitud), {
      aplicacionId: solicitud.params.id,
      motivo: solicitud.body.motivo,
    });
    return respuesta.code(204).send();
  };
}
