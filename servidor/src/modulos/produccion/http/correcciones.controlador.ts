import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AprobarCorreccion } from '../aplicacion/casos-uso/correcciones/aprobar-correccion.js';
import type { AbrirBoleta, SubirBoleta } from '../aplicacion/casos-uso/correcciones/boleta-de-correccion.js';
import type {
  ListarCorrecciones,
  ObtenerCorreccion,
} from '../aplicacion/casos-uso/correcciones/consultar-correcciones.js';
import type { PedirCorreccion } from '../aplicacion/casos-uso/correcciones/pedir-correccion.js';
import type { PosibilidadDeCorregir } from '../aplicacion/casos-uso/correcciones/posibilidad-de-corregir.js';
import type {
  RechazarCorreccion,
  RetirarCorreccion,
} from '../aplicacion/casos-uso/correcciones/resolver-correccion.js';
import type {
  AprobacionDeCorreccionHttp,
  FiltrosDeCorrecciones,
  MotivoDeCorreccion,
  ParamsCorreccion,
  ParamsLoteACorregir,
  SolicitudDeCorreccionHttp,
} from './correcciones.esquemas-http.js';
import { vistaDe } from './vista-de-costos.js';

export interface CasosDeUsoDeCorrecciones {
  listar: ListarCorrecciones;
  obtener: ObtenerCorreccion;
  pedir: PedirCorreccion;
  posibilidad: PosibilidadDeCorregir;
  aprobar: AprobarCorreccion;
  rechazar: RechazarCorreccion;
  retirar: RetirarCorreccion;
  subirBoleta: SubirBoleta;
  abrirBoleta: AbrirBoleta;
}

/** Lo que se ve y se puede sale de la sesión, nunca de la petición. */
const vista = (solicitud: FastifyRequest) => ({
  ...vistaDe(solicitud),
  veTodasLasBodegas: contextoDe(solicitud).recursosAlcanceTotal?.includes('inventarios.bodegas') ?? false,
});

const EXTENSIONES: Record<string, string> = { 'application/pdf': 'pdf', 'image/webp': 'webp' };

type ConId = FastifyRequest<{ Params: ParamsCorreccion }>;
type ConMotivo = FastifyRequest<{ Params: ParamsCorreccion; Body: MotivoDeCorreccion }>;

const resolucion = (solicitud: ConMotivo) => ({
  correccionId: solicitud.params.correccionId,
  motivo: solicitud.body.motivo,
});

export class CorreccionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCorrecciones) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeCorrecciones }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query, vista(solicitud));

  obtener = (solicitud: ConId) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.correccionId, vista(solicitud));

  posibilidad = (solicitud: FastifyRequest<{ Params: ParamsLoteACorregir }>) =>
    this.casosDeUso.posibilidad.ejecutar(operadorDe(solicitud), solicitud.params.ordenId);

  pedir = async (
    solicitud: FastifyRequest<{ Params: ParamsLoteACorregir; Body: SolicitudDeCorreccionHttp }>,
    respuesta: FastifyReply,
  ) => {
    const pedida = { ...solicitud.body, ordenId: solicitud.params.ordenId };
    const creada = await this.casosDeUso.pedir.ejecutar(operadorDe(solicitud), pedida, vista(solicitud));
    return respuesta.status(201).send(creada);
  };

  aprobar = (solicitud: FastifyRequest<{ Params: ParamsCorreccion; Body: AprobacionDeCorreccionHttp }>) =>
    this.casosDeUso.aprobar.ejecutar(
      operadorDe(solicitud),
      { correccionId: solicitud.params.correccionId, ...solicitud.body },
      vista(solicitud),
    );

  rechazar = (solicitud: ConMotivo) =>
    this.casosDeUso.rechazar.ejecutar(operadorDe(solicitud), resolucion(solicitud), vista(solicitud));

  retirar = (solicitud: ConMotivo) =>
    this.casosDeUso.retirar.ejecutar(operadorDe(solicitud), resolucion(solicitud), vista(solicitud));

  subirBoleta = async (solicitud: ConId) => {
    const { contenido, nombre } = await leerDocumentoDeSolicitud(solicitud);
    const boleta = { correccionId: solicitud.params.correccionId, contenido, nombre };
    return this.casosDeUso.subirBoleta.ejecutar(operadorDe(solicitud), boleta, vista(solicitud));
  };

  abrirBoleta = async (solicitud: ConId, respuesta: FastifyReply) => {
    const boleta = await this.casosDeUso.abrirBoleta.ejecutar(operadorDe(solicitud), solicitud.params.correccionId);
    return respuesta
      .header('Content-Type', boleta.tipoMime)
      .header('Content-Disposition', `inline; filename="boleta.${EXTENSIONES[boleta.tipoMime] ?? 'bin'}"`)
      .header('Cache-Control', 'private, no-store')
      .send(boleta.contenido);
  };
}
