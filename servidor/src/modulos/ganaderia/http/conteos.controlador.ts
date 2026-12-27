import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AbrirConteo } from '../aplicacion/casos-uso/conteos/abrir-conteo.js';
import type {
  AnotarAnimalContado,
  ListarAnimalesVistosDelConteo,
  QuitarAnimalContado,
} from '../aplicacion/casos-uso/conteos/animal-contado.js';
import type { AnularConteo } from '../aplicacion/casos-uso/conteos/anular-conteo.js';
import type { CerrarConteo } from '../aplicacion/casos-uso/conteos/cerrar-conteo.js';
import type {
  ListarConteos,
  ListarFaltantesDelConteo,
  ObtenerConteo,
} from '../aplicacion/casos-uso/conteos/consultar-conteos.js';
import type { RegistrarAnimalesContados } from '../aplicacion/casos-uso/conteos/registrar-animales-contados.js';
import type { RegistrarFaltanteDelConteo } from '../aplicacion/casos-uso/conteos/registrar-faltante-del-conteo.js';
import type { RegistrarSobranteDelConteo } from '../aplicacion/casos-uso/conteos/registrar-sobrante-del-conteo.js';
import type { RegistrarLineasDeConteo } from '../aplicacion/casos-uso/conteos/registrar-lineas-de-conteo.js';
import type {
  AnimalesContadosSolicitados,
  AnulacionDeConteoSolicitada,
  ConteoSolicitado,
  FaltanteSolicitado,
  FiltroDeConteosSolicitado,
  LineasDeConteoSolicitadas,
  ParamsAnimalContado,
  ParamsConteo,
  SobranteSolicitado,
} from './conteos.esquemas-http.js';

export interface CasosDeUsoDeConteos {
  listar: ListarConteos;
  obtener: ObtenerConteo;
  abrir: AbrirConteo;
  lineas: RegistrarLineasDeConteo;
  animales: RegistrarAnimalesContados;
  anotarAnimal: AnotarAnimalContado;
  quitarAnimal: QuitarAnimalContado;
  animalesVistos: ListarAnimalesVistosDelConteo;
  cerrar: CerrarConteo;
  anular: AnularConteo;
  faltantes: ListarFaltantesDelConteo;
  faltante: RegistrarFaltanteDelConteo;
  sobrante: RegistrarSobranteDelConteo;
}

type SinCuerpo = FastifyRequest<{ Params: ParamsConteo }>;
type ConCuerpo<Cuerpo> = FastifyRequest<{ Params: ParamsConteo; Body: Cuerpo }>;

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ConteosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeConteos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeConteosSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: SinCuerpo) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.conteoId);

  abrir = async (solicitud: FastifyRequest<{ Body: ConteoSolicitado }>, respuesta: FastifyReply) => {
    const conteo = await this.casosDeUso.abrir.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(conteo);
  };

  registrarLineas = (solicitud: ConCuerpo<LineasDeConteoSolicitadas>) =>
    this.casosDeUso.lineas.ejecutar(operadorDe(solicitud), {
      conteoId: solicitud.params.conteoId,
      solicitud: solicitud.body,
    });

  registrarAnimales = (solicitud: ConCuerpo<AnimalesContadosSolicitados>) =>
    this.casosDeUso.animales.ejecutar(operadorDe(solicitud), {
      conteoId: solicitud.params.conteoId,
      solicitud: solicitud.body,
    });

  anotarAnimal = (solicitud: FastifyRequest<{ Params: ParamsAnimalContado }>) =>
    this.casosDeUso.anotarAnimal.ejecutar(operadorDe(solicitud), solicitud.params);

  animalesVistos = (solicitud: SinCuerpo) =>
    this.casosDeUso.animalesVistos.ejecutar(operadorDe(solicitud), solicitud.params.conteoId);

  quitarAnimal = (solicitud: FastifyRequest<{ Params: ParamsAnimalContado }>) =>
    this.casosDeUso.quitarAnimal.ejecutar(operadorDe(solicitud), solicitud.params);

  cerrar = (solicitud: SinCuerpo) => this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), solicitud.params.conteoId);

  anular = (solicitud: ConCuerpo<AnulacionDeConteoSolicitada>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      conteoId: solicitud.params.conteoId,
      solicitud: solicitud.body,
    });

  faltantes = (solicitud: SinCuerpo) =>
    this.casosDeUso.faltantes.ejecutar(operadorDe(solicitud), solicitud.params.conteoId);

  registrarSobrante = async (solicitud: ConCuerpo<SobranteSolicitado>, respuesta: FastifyReply) => {
    const libro = await this.casosDeUso.sobrante.ejecutar(operadorDe(solicitud), {
      conteoId: solicitud.params.conteoId,
      solicitud: solicitud.body,
    });
    return respuesta.status(201).send(libro);
  };

  registrarFaltante = async (solicitud: ConCuerpo<FaltanteSolicitado>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.faltante.ejecutar(operadorDe(solicitud), {
      conteoId: solicitud.params.conteoId,
      solicitud: solicitud.body,
    });
    return respuesta.status(201).send(resultado);
  };
}
