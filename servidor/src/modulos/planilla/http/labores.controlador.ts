import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { InactivarLabor, ReactivarLabor } from '../aplicacion/casos-uso/labores/cambiar-estado-de-labor.js';
import type { ListarLabores, ObtenerLabor } from '../aplicacion/casos-uso/labores/consultar-labores.js';
import type { CrearLabor } from '../aplicacion/casos-uso/labores/crear-labor.js';
import type { EditarLabor } from '../aplicacion/casos-uso/labores/editar-labor.js';
import type { EliminarLabor } from '../aplicacion/casos-uso/labores/eliminar-labor.js';
import type { TraerLaboresDeCultivos } from '../aplicacion/casos-uso/labores/traer-labores-de-cultivos.js';
import type { VerEnlacesDeLabores } from '../aplicacion/casos-uso/labores/ver-enlaces-de-labores.js';
import type { VistaDeLabores } from '../aplicacion/dto/labor.dto.js';
import type { LaborSolicitada, ParamsLabor } from './labores.esquemas-http.js';

/** El precio de una labor se ve con `montos.ver` o con `precios-de-labor.ver` (§8.3). */
export const vistaDeLabores = (solicitud: FastifyRequest): VistaDeLabores => {
  const { permisos } = contextoDe(solicitud);
  return { verPrecios: permisos.has('planilla.montos.ver') || permisos.has('planilla.precios-de-labor.ver') };
};

export interface CasosDeUsoDeLabores {
  listar: ListarLabores;
  obtener: ObtenerLabor;
  crear: CrearLabor;
  editar: EditarLabor;
  inactivar: InactivarLabor;
  reactivar: ReactivarLabor;
  eliminar: EliminarLabor;
  traerDeCultivos: TraerLaboresDeCultivos;
  enlaces: VerEnlacesDeLabores;
}

type ConLabor = FastifyRequest<{ Params: ParamsLabor }>;

export class LaboresControlador {
  constructor(private readonly casos: CasosDeUsoDeLabores) {}

  listar = (solicitud: FastifyRequest) => this.casos.listar.ejecutar(operadorDe(solicitud), vistaDeLabores(solicitud));

  traerDeCultivos = (solicitud: FastifyRequest) =>
    this.casos.traerDeCultivos.ejecutar(operadorDe(solicitud), {
      puedeEditar: contextoDe(solicitud).permisos.has('planilla.labores.editar'),
    });

  enlaces = (solicitud: FastifyRequest) => this.casos.enlaces.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: ConLabor) =>
    this.casos.obtener.ejecutar(operadorDe(solicitud), solicitud.params.laborId, vistaDeLabores(solicitud));

  crear = async (solicitud: FastifyRequest<{ Body: LaborSolicitada }>, respuesta: FastifyReply) => {
    const labor = await this.casos.crear.ejecutar(operadorDe(solicitud), solicitud.body, vistaDeLabores(solicitud));
    return respuesta.status(201).send(labor);
  };

  editar = (solicitud: FastifyRequest<{ Params: ParamsLabor; Body: LaborSolicitada }>) =>
    this.casos.editar.ejecutar(operadorDe(solicitud), {
      laborId: solicitud.params.laborId,
      solicitud: solicitud.body,
      vista: vistaDeLabores(solicitud),
    });

  inactivar = (solicitud: ConLabor) =>
    this.casos.inactivar.ejecutar(operadorDe(solicitud), {
      laborId: solicitud.params.laborId,
      vista: vistaDeLabores(solicitud),
    });

  reactivar = (solicitud: ConLabor) =>
    this.casos.reactivar.ejecutar(operadorDe(solicitud), {
      laborId: solicitud.params.laborId,
      vista: vistaDeLabores(solicitud),
    });

  eliminar = async (solicitud: ConLabor, respuesta: FastifyReply) => {
    await this.casos.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.laborId);
    return respuesta.status(204).send();
  };
}
