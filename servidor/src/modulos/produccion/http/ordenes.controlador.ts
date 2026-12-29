import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularOrden } from '../aplicacion/casos-uso/ordenes/anular-orden.js';
import type { ListarOrdenes, ObtenerOrden } from '../aplicacion/casos-uso/ordenes/consultar-ordenes.js';
import type { RegistrarOrden } from '../aplicacion/casos-uso/ordenes/registrar-orden.js';
import type {
  AnulacionDeOrdenSolicitada,
  FiltrosDeOrdenesSolicitados,
  OrdenSolicitada,
  ParamsOrden,
} from './ordenes.esquemas-http.js';
import { vistaDe } from './vista-de-costos.js';

export interface CasosDeUsoDeOrdenes {
  listar: ListarOrdenes;
  obtener: ObtenerOrden;
  registrar: RegistrarOrden;
  anular: AnularOrden;
}

/** Lo que se puede hacer con las pérdidas sale de los permisos de la sesión, nunca de la petición. */
const permisosDePerdidas = (solicitud: FastifyRequest) => {
  const { permisos } = contextoDe(solicitud);
  return {
    puedeAprobar: permisos.has('inventarios.ajustes.aprobar'),
    puedeAnular: permisos.has('inventarios.ajustes.anular'),
  };
};

export class OrdenesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeOrdenes) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeOrdenesSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsOrden }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      ordenId: solicitud.params.ordenId,
      vista: vistaDe(solicitud),
    });

  registrar = async (solicitud: FastifyRequest<{ Body: OrdenSolicitada }>, respuesta: FastifyReply) => {
    const registrada = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDe(solicitud),
      permisos: permisosDePerdidas(solicitud),
    });
    return respuesta.status(201).send(registrada);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsOrden; Body: AnulacionDeOrdenSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      ...{ ordenId: solicitud.params.ordenId, motivo: solicitud.body.motivo },
      vista: vistaDe(solicitud),
      permisos: permisosDePerdidas(solicitud),
    });
}
