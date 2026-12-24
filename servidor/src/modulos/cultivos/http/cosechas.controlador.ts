import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularCosecha } from '../aplicacion/casos-uso/cosechas/anular-cosecha.js';
import type { ListarCosechas } from '../aplicacion/casos-uso/cosechas/listar-cosechas.js';
import type { ObtenerCosecha } from '../aplicacion/casos-uso/cosechas/obtener-cosecha.js';
import type { RegistrarCosecha } from '../aplicacion/casos-uso/cosechas/registrar-cosecha.js';
import type { VistaDeCosechas } from '../aplicacion/dto/cosecha.dto.js';
import type {
  AnulacionDeCosechaSolicitada,
  CosechaSolicitada,
  FiltrosDeCosechasSolicitados,
  ParamsCosecha,
} from './cosechas.esquemas-http.js';
import { PERMISO_VER_COSTOS, puedeVerContratosDe } from './vista-de-costos.js';

export interface CasosDeUsoDeCosechas {
  listar: ListarCosechas;
  obtener: ObtenerCosecha;
  registrar: RegistrarCosecha;
  anular: AnularCosecha;
}

/** Sin `cultivos.costos.ver` la cosecha sale sin dinero; sin ver contratos, sin hablar de la renta. */
const vistaDe = (solicitud: FastifyRequest): VistaDeCosechas => ({
  verCostos: contextoDe(solicitud).permisos.has(PERMISO_VER_COSTOS),
  verContratos: puedeVerContratosDe(solicitud),
});

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CosechasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCosechas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeCosechasSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { filtros: solicitud.query, vista: vistaDe(solicitud) });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsCosecha }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      cosechaId: solicitud.params.cosechaId,
      vista: vistaDe(solicitud),
    });

  registrar = async (solicitud: FastifyRequest<{ Body: CosechaSolicitada }>, respuesta: FastifyReply) => {
    const cosecha = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDe(solicitud),
    });
    return respuesta.status(201).send(cosecha);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsCosecha; Body: AnulacionDeCosechaSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      cosechaId: solicitud.params.cosechaId,
      motivo: solicitud.body.motivo,
      vista: vistaDe(solicitud),
    });
}
