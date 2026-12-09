import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CambiarIdentificacion } from '../aplicacion/casos-uso/animales/cambiar-identificacion.js';
import type { CambiarPropiedad } from '../aplicacion/casos-uso/animales/cambiar-propiedad.js';
import type { DarDeAltaAnimal } from '../aplicacion/casos-uso/animales/dar-de-alta-animal.js';
import type { EditarAnimal } from '../aplicacion/casos-uso/animales/editar-animal.js';
import type { EliminarAnimal } from '../aplicacion/casos-uso/animales/eliminar-animal.js';
import type { ListarAnimales } from '../aplicacion/casos-uso/animales/listar-animales.js';
import type { ObtenerAnimal } from '../aplicacion/casos-uso/animales/obtener-animal.js';
import type { ProponerCategoria } from '../aplicacion/casos-uso/animales/proponer-categoria.js';
import type { ReclasificarAnimal } from '../aplicacion/casos-uso/animales/reclasificar-animal.js';
import type { RegistrarFierro } from '../aplicacion/casos-uso/animales/registrar-fierro.js';
import type {
  AltaDeAnimalSolicitada,
  CambioDeIdentificacionSolicitado,
  CambioDePropiedadSolicitado,
  EdicionDeAnimalSolicitada,
  FiltroDeAnimalesSolicitado,
  FierroDeAnimalSolicitado,
  ParamsAnimal,
  ReclasificacionSolicitada,
} from './animales.esquemas-http.js';

export interface CasosDeUsoDeAnimales {
  listar: ListarAnimales;
  obtener: ObtenerAnimal;
  proponerCategoria: ProponerCategoria;
  darDeAlta: DarDeAltaAnimal;
  editar: EditarAnimal;
  cambiarIdentificacion: CambiarIdentificacion;
  reclasificar: ReclasificarAnimal;
  registrarFierro: RegistrarFierro;
  cambiarPropiedad: CambiarPropiedad;
  eliminar: EliminarAnimal;
}

type ConId<Cuerpo = never> = FastifyRequest<{ Params: ParamsAnimal; Body: Cuerpo }>;

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class AnimalesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAnimales) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeAnimalesSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  cabezasPorCategoria = (solicitud: FastifyRequest<{ Querystring: FiltroDeAnimalesSolicitado }>) =>
    this.casosDeUso.listar.cabezasPorCategoria(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: ConId) => this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.animalId);

  categoriaPropuesta = (solicitud: ConId) =>
    this.casosDeUso.proponerCategoria.ejecutar(operadorDe(solicitud), solicitud.params.animalId);

  crear = async (solicitud: FastifyRequest<{ Body: AltaDeAnimalSolicitada }>, respuesta: FastifyReply) => {
    const alta = await this.casosDeUso.darDeAlta.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(alta);
  };

  actualizar = (solicitud: ConId<EdicionDeAnimalSolicitada>) =>
    this.casosDeUso.editar.ejecutar(operadorDe(solicitud), {
      animalId: solicitud.params.animalId,
      solicitud: solicitud.body,
    });

  cambiarIdentificacion = (solicitud: ConId<CambioDeIdentificacionSolicitado>) =>
    this.casosDeUso.cambiarIdentificacion.ejecutar(operadorDe(solicitud), {
      animalId: solicitud.params.animalId,
      solicitud: solicitud.body,
    });

  reclasificar = (solicitud: ConId<ReclasificacionSolicitada>) =>
    this.casosDeUso.reclasificar.ejecutar(operadorDe(solicitud), {
      animalId: solicitud.params.animalId,
      solicitud: solicitud.body,
    });

  registrarFierro = (solicitud: ConId<FierroDeAnimalSolicitado>) =>
    this.casosDeUso.registrarFierro.ejecutar(operadorDe(solicitud), {
      animalId: solicitud.params.animalId,
      solicitud: solicitud.body,
    });

  cambiarPropiedad = (solicitud: ConId<CambioDePropiedadSolicitado>) =>
    this.casosDeUso.cambiarPropiedad.ejecutar(operadorDe(solicitud), {
      animalId: solicitud.params.animalId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: ConId, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.animalId);
    return respuesta.status(204).send();
  };
}
