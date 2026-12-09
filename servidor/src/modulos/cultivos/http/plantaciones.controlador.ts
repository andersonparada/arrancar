import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CrearPlantacion } from '../aplicacion/casos-uso/plantaciones/crear-plantacion.js';
import type { EditarPlantacion } from '../aplicacion/casos-uso/plantaciones/editar-plantacion.js';
import type { EliminarPlantacion } from '../aplicacion/casos-uso/plantaciones/eliminar-plantacion.js';
import type { ListarPlantaciones } from '../aplicacion/casos-uso/plantaciones/listar-plantaciones.js';
import type { ObtenerPlantacion } from '../aplicacion/casos-uso/plantaciones/obtener-plantacion.js';
import type {
  EdicionDePlantacionSolicitada,
  FiltrosDePlantacionesSolicitados,
  ParamsPlantacion,
  PlantacionSolicitada,
} from './plantaciones.esquemas-http.js';

export interface CasosDeUsoDePlantaciones {
  listar: ListarPlantaciones;
  obtener: ObtenerPlantacion;
  crear: CrearPlantacion;
  editar: EditarPlantacion;
  eliminar: EliminarPlantacion;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PlantacionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePlantaciones) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDePlantacionesSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsPlantacion }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.plantacionId);

  crear = async (solicitud: FastifyRequest<{ Body: PlantacionSolicitada }>, respuesta: FastifyReply) => {
    const plantacion = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(plantacion);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsPlantacion; Body: EdicionDePlantacionSolicitada }>) =>
    this.casosDeUso.editar.ejecutar(operadorDe(solicitud), {
      plantacionId: solicitud.params.plantacionId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsPlantacion }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.plantacionId);
    return respuesta.status(204).send();
  };
}
