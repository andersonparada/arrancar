import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  AnularJornada,
  CorregirJornada,
} from '../aplicacion/casos-uso/jornadas-de-cuadrilla/anular-y-corregir-jornada.js';
import type {
  ListarJornadas,
  ObtenerJornada,
  OpcionesParaAnotarJornada,
} from '../aplicacion/casos-uso/jornadas-de-cuadrilla/consultar-jornadas.js';
import type {
  BuscarFueraDeLaFecha,
  DatosParaLasAltas,
  RevisarPosiblesDuplicados,
} from '../aplicacion/casos-uso/jornadas-de-cuadrilla/datos-para-el-reparto.js';
import type { RegistrarJornada } from '../aplicacion/casos-uso/jornadas-de-cuadrilla/registrar-jornada.js';
import type { RepartirJornada } from '../aplicacion/casos-uso/jornadas-de-cuadrilla/repartir-jornada.js';
import type { SugerirPersonas } from '../aplicacion/casos-uso/jornadas-de-cuadrilla/sugerir-personas.js';
import { vistaDeCuadrillaDe } from './cuadrillas.controlador.js';
import type {
  AnulacionSolicitada,
  ConsultaDeFuera,
  ConsultaDeJornadas,
  ConsultaDeSugeridas,
  CorreccionSolicitada,
  JornadaSolicitada,
  ParamsJornada,
  RepartoSolicitado,
  RevisionDeAltasSolicitada,
} from './jornadas-de-cuadrilla.esquemas-http.js';
import { vistaDelTrabajadorDe } from './trabajadores.controlador.js';

export interface CasosDeUsoDeJornadas {
  listar: ListarJornadas;
  obtener: ObtenerJornada;
  opciones: OpcionesParaAnotarJornada;
  registrar: RegistrarJornada;
  corregir: CorregirJornada;
  anular: AnularJornada;
  repartir: RepartirJornada;
  sugerir: SugerirPersonas;
  datosParaLasAltas: DatosParaLasAltas;
  fueraDeLaFecha: BuscarFueraDeLaFecha;
  posiblesDuplicados: RevisarPosiblesDuplicados;
}

type Con<Params = unknown, Body = unknown> = FastifyRequest<{ Params: Params; Body: Body }>;

/** Con este permiso, además de repartir, se da de alta a quien llegó sin ficha. */
const PERMISO_DE_DAR_DE_ALTA = 'planilla.trabajadores.crear';

export class JornadasDeCuadrillaControlador {
  constructor(private readonly casos: CasosDeUsoDeJornadas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeJornadas }>) =>
    this.casos.listar.ejecutar(operadorDe(solicitud), solicitud.query, vistaDeCuadrillaDe(solicitud));

  obtener = (solicitud: Con<ParamsJornada>) =>
    this.casos.obtener.ejecutar(operadorDe(solicitud), solicitud.params.jornadaId, vistaDeCuadrillaDe(solicitud));

  opciones = (solicitud: FastifyRequest) => this.casos.opciones.ejecutar(operadorDe(solicitud));

  registrar = async (solicitud: Con<unknown, JornadaSolicitada>, respuesta: FastifyReply) => {
    const vista = vistaDeCuadrillaDe(solicitud);
    const resultado = await this.casos.registrar.ejecutar(operadorDe(solicitud), solicitud.body, vista);
    return respuesta.status(201).send(resultado);
  };

  corregir = (solicitud: Con<ParamsJornada, CorreccionSolicitada>) =>
    this.casos.corregir.ejecutar(operadorDe(solicitud), {
      jornadaId: solicitud.params.jornadaId,
      solicitud: solicitud.body,
      vista: vistaDeCuadrillaDe(solicitud),
    });

  anular = (solicitud: Con<ParamsJornada, AnulacionSolicitada>) =>
    this.casos.anular.ejecutar(operadorDe(solicitud), {
      jornadaId: solicitud.params.jornadaId,
      motivo: solicitud.body.motivo,
      vista: vistaDeCuadrillaDe(solicitud),
    });

  repartir = (solicitud: Con<ParamsJornada, RepartoSolicitado>) =>
    this.casos.repartir.ejecutar(operadorDe(solicitud), {
      jornadaId: solicitud.params.jornadaId,
      solicitud: solicitud.body,
      permisos: {
        puedeDarDeAlta: contextoDe(solicitud).permisos.has(PERMISO_DE_DAR_DE_ALTA),
        vista: vistaDelTrabajadorDe(solicitud),
      },
    });

  sugerir = (solicitud: FastifyRequest<{ Params: ParamsJornada; Querystring: ConsultaDeSugeridas }>) =>
    this.casos.sugerir.ejecutar(operadorDe(solicitud), solicitud.params.jornadaId, solicitud.query.buscar ?? null);

  datosParaLasAltas = (solicitud: Con<ParamsJornada>) =>
    this.casos.datosParaLasAltas.ejecutar(operadorDe(solicitud), solicitud.params.jornadaId);

  fueraDeLaFecha = (solicitud: FastifyRequest<{ Params: ParamsJornada; Querystring: ConsultaDeFuera }>) =>
    this.casos.fueraDeLaFecha.ejecutar(operadorDe(solicitud), solicitud.params.jornadaId, solicitud.query.buscar);

  posiblesDuplicados = (solicitud: Con<ParamsJornada, RevisionDeAltasSolicitada>) =>
    this.casos.posiblesDuplicados.ejecutar(operadorDe(solicitud), solicitud.params.jornadaId, solicitud.body.personas);
}
