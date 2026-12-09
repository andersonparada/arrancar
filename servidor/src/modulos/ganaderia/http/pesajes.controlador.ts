import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { EditarPesaje } from '../aplicacion/casos-uso/pesajes/editar-pesaje.js';
import type { EliminarPesaje } from '../aplicacion/casos-uso/pesajes/eliminar-pesaje.js';
import type {
  HistorialDePesosDelAnimal,
  ListarPesajes,
  ObtenerPesaje,
} from '../aplicacion/casos-uso/pesajes/consultar-pesajes.js';
import type { RegistrarPesaje } from '../aplicacion/casos-uso/pesajes/registrar-pesaje.js';
import type { RegistrarPesajes } from '../aplicacion/casos-uso/pesajes/registrar-pesajes.js';
import type {
  EdicionDePesajeSolicitada,
  FiltroDePesajesSolicitado,
  ParamsPesaje,
  ParamsPesosDelAnimal,
  PesajeSolicitado,
  PesajesEnSerieSolicitados,
} from './pesajes.esquemas-http.js';

export interface CasosDeUsoDePesajes {
  listar: ListarPesajes;
  obtener: ObtenerPesaje;
  historial: HistorialDePesosDelAnimal;
  registrar: RegistrarPesaje;
  registrarEnSerie: RegistrarPesajes;
  editar: EditarPesaje;
  eliminar: EliminarPesaje;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PesajesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePesajes) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDePesajesSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsPesaje }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.pesajeId);

  historial = (solicitud: FastifyRequest<{ Params: ParamsPesosDelAnimal }>) =>
    this.casosDeUso.historial.ejecutar(operadorDe(solicitud), solicitud.params.animalId);

  /** 201 si creó el pesaje; 200 si era el reintento de uno ya guardado. */
  registrar = async (solicitud: FastifyRequest<{ Body: PesajeSolicitado }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  registrarEnSerie = async (
    solicitud: FastifyRequest<{ Body: PesajesEnSerieSolicitados }>,
    respuesta: FastifyReply,
  ) => {
    const registrados = await this.casosDeUso.registrarEnSerie.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send({ pesajes: registrados });
  };

  editar = (solicitud: FastifyRequest<{ Params: ParamsPesaje; Body: EdicionDePesajeSolicitada }>) =>
    this.casosDeUso.editar.ejecutar(operadorDe(solicitud), solicitud.params.pesajeId, solicitud.body);

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsPesaje }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.pesajeId);
    return respuesta.status(204).send();
  };
}
