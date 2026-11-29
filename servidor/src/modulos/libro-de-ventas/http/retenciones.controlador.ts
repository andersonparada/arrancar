import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AjustarRetencion } from '../aplicacion/casos-uso/retenciones/ajustar-retencion.js';
import type { AnularConstancia } from '../aplicacion/casos-uso/retenciones/anular-constancia.js';
import type { AnularRetencion } from '../aplicacion/casos-uso/retenciones/anular-retencion.js';
import type {
  AbrirArchivoDeConstancia,
  SubirArchivoDeConstancia,
} from '../aplicacion/casos-uso/retenciones/archivo-de-constancia.js';
import type { CambiarPeriodoDeAplicacion } from '../aplicacion/casos-uso/retenciones/cambiar-periodo-de-aplicacion.js';
import type {
  ListarConstancias,
  ListarRetenciones,
  ObtenerConstancia,
} from '../aplicacion/casos-uso/retenciones/consultar-retenciones.js';
import type { RegistrarConstancia } from '../aplicacion/casos-uso/retenciones/registrar-constancia.js';
import type { RegistrarRetencionInformada } from '../aplicacion/casos-uso/retenciones/registrar-retencion-informada.js';
import type {
  AjusteDeRetencionSolicitado,
  AnulacionDeConstanciaSolicitada,
  BajaDeRetencionSolicitada,
  CambioDePeriodoSolicitado,
  ConstanciaSolicitada,
  FiltroDeConstanciasSolicitado,
  FiltroDeRetencionesSolicitado,
  ParamsDeConstancia,
  ParamsDeRetencion,
  RetencionInformadaSolicitada,
} from './retenciones.esquemas-http.js';

export interface CasosDeUsoDeRetenciones {
  informar: RegistrarRetencionInformada;
  ajustar: AjustarRetencion;
  anular: AnularRetencion;
  cambiarPeriodo: CambiarPeriodoDeAplicacion;
  listar: ListarRetenciones;
  registrarConstancia: RegistrarConstancia;
  anularConstancia: AnularConstancia;
  listarConstancias: ListarConstancias;
  obtenerConstancia: ObtenerConstancia;
  subirArchivo: SubirArchivoDeConstancia;
  abrirArchivo: AbrirArchivoDeConstancia;
}

/** Traduce las peticiones HTTP de retenciones y constancias a casos de uso; no contiene reglas de negocio. */
export class RetencionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRetenciones) {}

  informar = async (solicitud: FastifyRequest<{ Body: RetencionInformadaSolicitada }>, respuesta: FastifyReply) => {
    const informada = await this.casosDeUso.informar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(informada);
  };

  ajustar = (solicitud: FastifyRequest<{ Params: ParamsDeRetencion; Body: AjusteDeRetencionSolicitado }>) =>
    this.casosDeUso.ajustar.ejecutar(operadorDe(solicitud), {
      retencionId: solicitud.params.retencionId,
      ...solicitud.body,
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeRetencion; Body: BajaDeRetencionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      retencionId: solicitud.params.retencionId,
      ...solicitud.body,
    });

  cambiarPeriodo = (solicitud: FastifyRequest<{ Params: ParamsDeRetencion; Body: CambioDePeriodoSolicitado }>) =>
    this.casosDeUso.cambiarPeriodo.ejecutar(operadorDe(solicitud), {
      retencionId: solicitud.params.retencionId,
      ...solicitud.body,
    });

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeRetencionesSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  registrarConstancia = async (solicitud: FastifyRequest<{ Body: ConstanciaSolicitada }>, respuesta: FastifyReply) => {
    const registrada = await this.casosDeUso.registrarConstancia.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(registrada);
  };

  anularConstancia = (
    solicitud: FastifyRequest<{ Params: ParamsDeConstancia; Body: AnulacionDeConstanciaSolicitada }>,
  ) =>
    this.casosDeUso.anularConstancia.ejecutar(operadorDe(solicitud), {
      constanciaId: solicitud.params.constanciaId,
      ...solicitud.body,
    });

  listarConstancias = (solicitud: FastifyRequest<{ Querystring: FiltroDeConstanciasSolicitado }>) =>
    this.casosDeUso.listarConstancias.ejecutar(operadorDe(solicitud), solicitud.query);

  obtenerConstancia = (solicitud: FastifyRequest<{ Params: ParamsDeConstancia }>) =>
    this.casosDeUso.obtenerConstancia.ejecutar(operadorDe(solicitud), solicitud.params.constanciaId);

  subirArchivo = async (solicitud: FastifyRequest<{ Params: ParamsDeConstancia }>, respuesta: FastifyReply) => {
    const { contenido, nombre } = await leerDocumentoDeSolicitud(solicitud);
    const constancia = await this.casosDeUso.subirArchivo.ejecutar(operadorDe(solicitud), {
      constanciaId: solicitud.params.constanciaId,
      contenido,
      nombre,
    });
    return respuesta.status(200).send(constancia);
  };

  abrirArchivo = async (solicitud: FastifyRequest<{ Params: ParamsDeConstancia }>, respuesta: FastifyReply) => {
    const archivo = await this.casosDeUso.abrirArchivo.ejecutar(operadorDe(solicitud), solicitud.params.constanciaId);
    return respuesta
      .header('Content-Type', archivo.tipoMime)
      .header('Content-Disposition', `inline; filename="${archivo.nombre}"`)
      .header('Cache-Control', 'private, no-store')
      .send(archivo.contenido);
  };
}
