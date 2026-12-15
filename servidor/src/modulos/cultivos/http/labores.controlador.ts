import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularLabor } from '../aplicacion/casos-uso/labores/anular-labor.js';
import type { ListarLabores } from '../aplicacion/casos-uso/labores/listar-labores.js';
import type { ObtenerCamposRecientes } from '../aplicacion/casos-uso/labores/obtener-campos-recientes.js';
import type { ObtenerCostosDelCiclo } from '../aplicacion/casos-uso/labores/obtener-costos-del-ciclo.js';
import type { ObtenerLabor } from '../aplicacion/casos-uso/labores/obtener-labor.js';
import type { RegistrarLabor } from '../aplicacion/casos-uso/labores/registrar-labor.js';
import type { ParamsCiclo } from './ciclos.esquemas-http.js';
import type {
  AnulacionDeLaborSolicitada,
  FiltrosDeLaboresSolicitados,
  LaborSolicitada,
  ParamsLabor,
} from './labores.esquemas-http.js';
import { puedeVerContratosDe, vistaDeCostosDe } from './vista-de-costos.js';

export interface CasosDeUsoDeLabores {
  listar: ListarLabores;
  obtener: ObtenerLabor;
  registrar: RegistrarLabor;
  anular: AnularLabor;
  recientes: ObtenerCamposRecientes;
  costos: ObtenerCostosDelCiclo;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class LaboresControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeLabores) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeLaboresSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtros: solicitud.query,
      vista: vistaDeCostosDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsLabor }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      laborId: solicitud.params.laborId,
      vista: vistaDeCostosDe(solicitud),
    });

  registrar = async (solicitud: FastifyRequest<{ Body: LaborSolicitada }>, respuesta: FastifyReply) => {
    const labor = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeCostosDe(solicitud),
    });
    return respuesta.status(201).send(labor);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsLabor; Body: AnulacionDeLaborSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      laborId: solicitud.params.laborId,
      motivo: solicitud.body.motivo,
      vista: vistaDeCostosDe(solicitud),
    });

  recientes = (solicitud: FastifyRequest) =>
    this.casosDeUso.recientes.ejecutar(operadorDe(solicitud), vistaDeCostosDe(solicitud));

  costos = (solicitud: FastifyRequest<{ Params: ParamsCiclo }>) =>
    this.casosDeUso.costos.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      vista: vistaDeCostosDe(solicitud),
      verContratos: puedeVerContratosDe(solicitud),
    });
}
