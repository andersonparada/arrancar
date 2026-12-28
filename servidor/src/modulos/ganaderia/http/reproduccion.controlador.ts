import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularParto } from '../aplicacion/casos-uso/reproduccion/anular-parto.js';
import type {
  ListarDiagnosticos,
  ListarPartos,
  ListarServicios,
  ObtenerDiagnostico,
  ObtenerParto,
  ObtenerServicio,
} from '../aplicacion/casos-uso/reproduccion/consultar-reproduccion.js';
import type {
  EliminarDiagnostico,
  EliminarServicio,
} from '../aplicacion/casos-uso/reproduccion/eliminar-eventos-de-reproduccion.js';
import type { AnularDesteteDeCamada } from '../aplicacion/casos-uso/reproduccion/anular-destete-de-camada.js';
import type { RegistrarDesteteDeCamada } from '../aplicacion/casos-uso/reproduccion/registrar-destete-de-camada.js';
import type { RegistrarCamada } from '../aplicacion/casos-uso/reproduccion/registrar-camada.js';
import type { RegistrarDestete } from '../aplicacion/casos-uso/reproduccion/registrar-destete.js';
import type { RegistrarDiagnostico } from '../aplicacion/casos-uso/reproduccion/registrar-diagnostico.js';
import type { RegistrarParto } from '../aplicacion/casos-uso/reproduccion/registrar-parto.js';
import type { RegistrarSecado } from '../aplicacion/casos-uso/reproduccion/registrar-secado.js';
import type { RegistrarServicio } from '../aplicacion/casos-uso/reproduccion/registrar-servicio.js';
import type { PendientesDeReproduccion } from '../aplicacion/casos-uso/reproduccion/pendientes-de-reproduccion.js';
import type { ReproduccionDeLaHembra } from '../aplicacion/casos-uso/reproduccion/reproduccion-de-la-hembra.js';
import type {
  AnulacionDePartoSolicitada,
  CamadaSolicitada,
  DesteteDeCamadaSolicitado,
  ParamsDesteteDeCamada,
  DesteteSolicitado,
  DiagnosticoSolicitado,
  FiltroDeEventosSolicitado,
  FiltroDePartosSolicitado,
  ParamsAnimalConReproduccion,
  ParamsDiagnostico,
  ParamsParto,
  ParamsServicio,
  PartoSolicitado,
  SecadoSolicitado,
  ServicioSolicitado,
} from './reproduccion.esquemas-http.js';

export interface CasosDeUsoDeReproduccion {
  listarServicios: ListarServicios;
  obtenerServicio: ObtenerServicio;
  registrarServicio: RegistrarServicio;
  eliminarServicio: EliminarServicio;
  listarDiagnosticos: ListarDiagnosticos;
  obtenerDiagnostico: ObtenerDiagnostico;
  registrarDiagnostico: RegistrarDiagnostico;
  eliminarDiagnostico: EliminarDiagnostico;
  listarPartos: ListarPartos;
  obtenerParto: ObtenerParto;
  registrarParto: RegistrarParto;
  anularParto: AnularParto;
  registrarCamada: RegistrarCamada;
  destetarCamada: RegistrarDesteteDeCamada;
  anularDesteteDeCamada: AnularDesteteDeCamada;
  secar: RegistrarSecado;
  destetar: RegistrarDestete;
  deLaHembra: ReproduccionDeLaHembra;
  pendientes: PendientesDeReproduccion;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ReproduccionControlador {
  constructor(private readonly casos: CasosDeUsoDeReproduccion) {}

  listarServicios = (solicitud: FastifyRequest<{ Querystring: FiltroDeEventosSolicitado }>) =>
    this.casos.listarServicios.ejecutar(operadorDe(solicitud), solicitud.query);

  obtenerServicio = (solicitud: FastifyRequest<{ Params: ParamsServicio }>) =>
    this.casos.obtenerServicio.ejecutar(operadorDe(solicitud), solicitud.params.servicioId);

  /** 201 si creó el servicio; 200 si era el reintento de uno ya guardado. */
  registrarServicio = async (solicitud: FastifyRequest<{ Body: ServicioSolicitado }>, respuesta: FastifyReply) => {
    const resultado = await this.casos.registrarServicio.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  eliminarServicio = async (solicitud: FastifyRequest<{ Params: ParamsServicio }>, respuesta: FastifyReply) => {
    await this.casos.eliminarServicio.ejecutar(operadorDe(solicitud), solicitud.params.servicioId);
    return respuesta.status(204).send();
  };

  listarDiagnosticos = (solicitud: FastifyRequest<{ Querystring: FiltroDeEventosSolicitado }>) =>
    this.casos.listarDiagnosticos.ejecutar(operadorDe(solicitud), solicitud.query);

  obtenerDiagnostico = (solicitud: FastifyRequest<{ Params: ParamsDiagnostico }>) =>
    this.casos.obtenerDiagnostico.ejecutar(operadorDe(solicitud), solicitud.params.diagnosticoId);

  /** 201 si creó el diagnóstico; 200 si era el reintento de uno ya guardado. */
  registrarDiagnostico = async (
    solicitud: FastifyRequest<{ Body: DiagnosticoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const resultado = await this.casos.registrarDiagnostico.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  eliminarDiagnostico = async (solicitud: FastifyRequest<{ Params: ParamsDiagnostico }>, respuesta: FastifyReply) => {
    await this.casos.eliminarDiagnostico.ejecutar(operadorDe(solicitud), solicitud.params.diagnosticoId);
    return respuesta.status(204).send();
  };

  listarPartos = (solicitud: FastifyRequest<{ Querystring: FiltroDePartosSolicitado }>) =>
    this.casos.listarPartos.ejecutar(operadorDe(solicitud), solicitud.query);

  obtenerParto = (solicitud: FastifyRequest<{ Params: ParamsParto }>) =>
    this.casos.obtenerParto.ejecutar(operadorDe(solicitud), solicitud.params.partoId);

  registrarParto = async (solicitud: FastifyRequest<{ Body: PartoSolicitado }>, respuesta: FastifyReply) => {
    const resultado = await this.casos.registrarParto.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  registrarCamada = async (solicitud: FastifyRequest<{ Body: CamadaSolicitada }>, respuesta: FastifyReply) => {
    const resultado = await this.casos.registrarCamada.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  destetarCamada = async (solicitud: FastifyRequest<{ Body: DesteteDeCamadaSolicitado }>, respuesta: FastifyReply) => {
    const resultado = await this.casos.destetarCamada.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  anularDesteteDeCamada = (
    solicitud: FastifyRequest<{ Params: ParamsDesteteDeCamada; Body: AnulacionDePartoSolicitada }>,
  ) =>
    this.casos.anularDesteteDeCamada.ejecutar(operadorDe(solicitud), {
      desteteId: solicitud.params.desteteId,
      solicitud: solicitud.body,
    });

  anularParto = (solicitud: FastifyRequest<{ Params: ParamsParto; Body: AnulacionDePartoSolicitada }>) =>
    this.casos.anularParto.ejecutar(operadorDe(solicitud), {
      partoId: solicitud.params.partoId,
      solicitud: solicitud.body,
    });

  secar = (solicitud: FastifyRequest<{ Params: ParamsAnimalConReproduccion; Body: SecadoSolicitado }>) =>
    this.casos.secar.ejecutar(operadorDe(solicitud), solicitud.params.animalId, solicitud.body);

  destetar = (solicitud: FastifyRequest<{ Params: ParamsAnimalConReproduccion; Body: DesteteSolicitado }>) =>
    this.casos.destetar.ejecutar(operadorDe(solicitud), solicitud.params.animalId, solicitud.body);

  deLaHembra = (solicitud: FastifyRequest<{ Params: ParamsAnimalConReproduccion }>) =>
    this.casos.deLaHembra.ejecutar(operadorDe(solicitud), solicitud.params.animalId);

  pendientes = (solicitud: FastifyRequest) => this.casos.pendientes.ejecutar(operadorDe(solicitud));
}
