import type { FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { enviarDocumento } from '../../core/compartido/http/enviar-documento.js';
import type { AbrirConstancia } from '../aplicacion/casos-uso/bandeja/abrir-constancia.js';
import type { ConfirmarAnulacionConConstancia } from '../aplicacion/casos-uso/bandeja/confirmar-anulacion.js';
import type { ConsultarAviso } from '../aplicacion/casos-uso/bandeja/consultar-aviso.js';
import type { ListarSolicitudes, ObtenerSolicitud } from '../aplicacion/casos-uso/bandeja/consultar-bandeja.js';
import type { RegistrarEnSuMes } from '../aplicacion/casos-uso/bandeja/registrar-en-su-mes.js';
import type { ReenviarSolicitud } from '../aplicacion/casos-uso/bandeja/reenviar-solicitud.js';
import type { ReintentarSolicitud } from '../aplicacion/casos-uso/bandeja/reintentar-solicitud.js';
import type { SubirXmlCertificado } from '../aplicacion/casos-uso/bandeja/subir-xml.js';
import type {
  esquemaAnulacionConfirmada,
  esquemaConsultaDeBandeja,
  esquemaMesDeclarado,
  esquemaParamsSolicitud,
  esquemaReenvio,
  esquemaXmlSubido,
} from './bandeja.esquemas-http.js';

export interface CasosDeUsoDeLaBandeja {
  listar: ListarSolicitudes;
  obtener: ObtenerSolicitud;
  reintentar: ReintentarSolicitud;
  reenviar: ReenviarSolicitud;
  subirXml: SubirXmlCertificado;
  registrarEnSuMes: RegistrarEnSuMes;
  aviso: ConsultarAviso;
  confirmarAnulacion: ConfirmarAnulacionConConstancia;
  constancia: AbrirConstancia;
}

type Parametros = z.output<typeof esquemaParamsSolicitud>;
type DeUna = FastifyRequest<{ Params: Parametros }>;

export class BandejaControlador {
  constructor(private readonly casos: CasosDeUsoDeLaBandeja) {}

  listar = (solicitud: FastifyRequest<{ Querystring: z.output<typeof esquemaConsultaDeBandeja> }>) =>
    this.casos.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  aviso = (solicitud: FastifyRequest) => this.casos.aviso.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: DeUna) => this.casos.obtener.ejecutar(operadorDe(solicitud), solicitud.params);

  reintentar = async (solicitud: DeUna, respuesta: FastifyReply) => {
    await this.casos.reintentar.ejecutar(operadorDe(solicitud), solicitud.params);
    return respuesta.status(204).send();
  };

  reenviar = async (
    solicitud: FastifyRequest<{ Params: Parametros; Body: z.output<typeof esquemaReenvio> }>,
    respuesta: FastifyReply,
  ) => {
    await this.casos.reenviar.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params });
    return respuesta.status(204).send();
  };

  registrarEnSuMes = async (
    solicitud: FastifyRequest<{ Params: Parametros; Body: z.output<typeof esquemaMesDeclarado> }>,
    respuesta: FastifyReply,
  ) => {
    await this.casos.registrarEnSuMes.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params });
    return respuesta.status(204).send();
  };

  subirXml = async (
    solicitud: FastifyRequest<{ Params: Parametros; Body: z.output<typeof esquemaXmlSubido> }>,
    respuesta: FastifyReply,
  ) => {
    const { xml, motivo } = solicitud.body;
    const pedido = { ...solicitud.params, motivo, xml: Buffer.from(xml, 'base64') };
    await this.casos.subirXml.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.status(204).send();
  };

  constancia = async (solicitud: DeUna, respuesta: FastifyReply) =>
    enviarDocumento(
      respuesta,
      await this.casos.constancia.ejecutar(operadorDe(solicitud), solicitud.params.solicitudId),
    );

  confirmarAnulacion = async (
    solicitud: FastifyRequest<{ Params: Parametros; Body: z.output<typeof esquemaAnulacionConfirmada> }>,
    respuesta: FastifyReply,
  ) => {
    const { constancia, nombre, motivo } = solicitud.body;
    const archivo = { contenido: Buffer.from(constancia, 'base64'), nombre: nombre ?? null };
    const pedido = { ...solicitud.params, motivo, constancia: archivo };
    await this.casos.confirmarAnulacion.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.status(204).send();
  };
}
