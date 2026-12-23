import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { enviarDocumento } from '../../core/compartido/http/enviar-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularContrato } from '../aplicacion/casos-uso/contratos/anular-contrato.js';
import type {
  AbrirDocumentoDeContrato,
  SubirDocumentoDeContrato,
} from '../aplicacion/casos-uso/contratos/documento-del-contrato.js';
import type { ContratosQueCubren } from '../aplicacion/casos-uso/contratos/contratos-que-cubren.js';
import type { EditarContrato } from '../aplicacion/casos-uso/contratos/editar-contrato.js';
import type { EliminarContrato } from '../aplicacion/casos-uso/contratos/eliminar-contrato.js';
import type { ListarContratos } from '../aplicacion/casos-uso/contratos/listar-contratos.js';
import type { ObtenerContrato } from '../aplicacion/casos-uso/contratos/obtener-contrato.js';
import type { RegistrarContrato } from '../aplicacion/casos-uso/contratos/registrar-contrato.js';
import type { TerminarContrato } from '../aplicacion/casos-uso/contratos/terminar-contrato.js';
import type {
  AnulacionDeContratoSolicitada,
  CambioDeContratoSolicitado,
  ContratoSolicitado,
  FiltrosDeContratosSolicitados,
  ParamsContrato,
  ParamsParcelaCubierta,
  TerminacionDeContratoSolicitada,
} from './contratos.esquemas-http.js';

export interface CasosDeUsoDeContratos {
  listar: ListarContratos;
  obtener: ObtenerContrato;
  queCubren: ContratosQueCubren;
  registrar: RegistrarContrato;
  editar: EditarContrato;
  terminar: TerminarContrato;
  anular: AnularContrato;
  eliminar: EliminarContrato;
  subirDocumento: SubirDocumentoDeContrato;
  abrirDocumento: AbrirDocumentoDeContrato;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ContratosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeContratos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeContratosSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsContrato }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.contratoId);

  queCubren = (solicitud: FastifyRequest<{ Params: ParamsParcelaCubierta }>) =>
    this.casosDeUso.queCubren.ejecutar(operadorDe(solicitud), solicitud.params.parcelaId);

  registrar = async (solicitud: FastifyRequest<{ Body: ContratoSolicitado }>, respuesta: FastifyReply) => {
    const ficha = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(ficha);
  };

  editar = (solicitud: FastifyRequest<{ Params: ParamsContrato; Body: CambioDeContratoSolicitado }>) =>
    this.casosDeUso.editar.ejecutar(operadorDe(solicitud), {
      contratoId: solicitud.params.contratoId,
      solicitud: solicitud.body,
    });

  terminar = (solicitud: FastifyRequest<{ Params: ParamsContrato; Body: TerminacionDeContratoSolicitada }>) =>
    this.casosDeUso.terminar.ejecutar(operadorDe(solicitud), {
      contratoId: solicitud.params.contratoId,
      solicitud: solicitud.body,
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsContrato; Body: AnulacionDeContratoSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      contratoId: solicitud.params.contratoId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsContrato }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.contratoId);
    return respuesta.status(204).send();
  };

  subirDocumento = async (solicitud: FastifyRequest<{ Params: ParamsContrato }>) => {
    const { contenido, nombre } = await leerDocumentoDeSolicitud(solicitud);
    return this.casosDeUso.subirDocumento.ejecutar(operadorDe(solicitud), {
      contratoId: solicitud.params.contratoId,
      contenido,
      nombre,
    });
  };

  abrirDocumento = async (solicitud: FastifyRequest<{ Params: ParamsContrato }>, respuesta: FastifyReply) =>
    enviarDocumento(
      respuesta,
      await this.casosDeUso.abrirDocumento.ejecutar(operadorDe(solicitud), solicitud.params.contratoId),
    );
}
