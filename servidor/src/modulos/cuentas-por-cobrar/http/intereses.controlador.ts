import type { FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  CalcularInteresesDelCliente,
  ReporteDeInteresesCorridos,
} from '../aplicacion/casos-uso/intereses/calculo-de-intereses.js';
import type {
  ApagarIntereses,
  EncenderIntereses,
  ObtenerEstadoDeIntereses,
} from '../aplicacion/casos-uso/intereses/encendido-de-intereses.js';
import type {
  CondonarInteres,
  DocumentarIntereses,
} from '../aplicacion/casos-uso/intereses/liquidacion-de-intereses.js';
import type {
  AbrirPactoFirmado,
  ListarPactosDeInteres,
  RegistrarPactoDeInteres,
  SubirPactoFirmado,
  TerminarPactoDeInteres,
} from '../aplicacion/casos-uso/intereses/pactos-de-interes.js';
import type { ReservaDeInteresesDelRecibo } from '../aplicacion/casos-uso/intereses/reserva-de-intereses-del-recibo.js';
import {
  condonacionDe,
  documentacionDe,
  type esquemaCondonacion,
  type esquemaConMotivo,
  type esquemaConsultaDePactos,
  type esquemaCorte,
  type esquemaDocumentacion,
  type esquemaEncendido,
  type esquemaPacto,
} from './intereses.esquemas-http.js';

export interface CasosDeUsoDeIntereses {
  estado: ObtenerEstadoDeIntereses;
  encender: EncenderIntereses;
  apagar: ApagarIntereses;
  pactos: ListarPactosDeInteres;
  pactar: RegistrarPactoDeInteres;
  terminar: TerminarPactoDeInteres;
  subir: SubirPactoFirmado;
  abrir: AbrirPactoFirmado;
  calcular: CalcularInteresesDelCliente;
  corridos: ReporteDeInteresesCorridos;
  documentar: DocumentarIntereses;
  condonar: CondonarInteres;
  reserva: ReservaDeInteresesDelRecibo;
}

type Cuerpo<Esquema extends z.ZodType> = FastifyRequest<{ Body: z.infer<Esquema> }>;
type ConId = { id: string };

/** Traduce las peticiones HTTP del interés por mora a casos de uso; no contiene reglas de negocio. */
export class InteresesControlador {
  constructor(private readonly casos: CasosDeUsoDeIntereses) {}

  estado = (solicitud: FastifyRequest) => this.casos.estado.ejecutar(operadorDe(solicitud));

  encender = (solicitud: Cuerpo<typeof esquemaEncendido>) =>
    this.casos.encender.ejecutar(operadorDe(solicitud), solicitud.body);

  apagar = (solicitud: Cuerpo<typeof esquemaConMotivo>) =>
    this.casos.apagar.ejecutar(operadorDe(solicitud), solicitud.body);

  pactos = (solicitud: FastifyRequest<{ Querystring: z.infer<typeof esquemaConsultaDePactos> }>) =>
    this.casos.pactos.ejecutar(operadorDe(solicitud), solicitud.query);

  pactar = async (solicitud: Cuerpo<typeof esquemaPacto>, respuesta: FastifyReply) =>
    respuesta.status(201).send(await this.casos.pactar.ejecutar(operadorDe(solicitud), solicitud.body));

  terminar = async (
    solicitud: FastifyRequest<{ Params: ConId; Body: z.infer<typeof esquemaConMotivo> }>,
    respuesta: FastifyReply,
  ) => {
    const { params, body } = solicitud;
    await this.casos.terminar.ejecutar(operadorDe(solicitud), { id: params.id, motivo: body.motivo });
    return respuesta.status(204).send();
  };

  subir = async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const archivo = await leerDocumentoDeSolicitud(solicitud);
    return respuesta.status(201).send(await this.casos.subir.ejecutar(operadorDe(solicitud), archivo));
  };

  abrir = async (solicitud: FastifyRequest<{ Params: ConId }>, respuesta: FastifyReply) => {
    const archivo = await this.casos.abrir.ejecutar(operadorDe(solicitud), solicitud.params.id);
    return respuesta
      .header('Content-Type', archivo.tipoMime)
      .header('Content-Disposition', `inline; filename="${archivo.nombre}"`)
      .header('Cache-Control', 'private, no-store')
      .send(archivo.contenido);
  };

  calcular = (
    solicitud: FastifyRequest<{ Params: { clienteId: string }; Querystring: z.infer<typeof esquemaCorte> }>,
  ) => this.casos.calcular.ejecutar(operadorDe(solicitud), { ...solicitud.params, ...solicitud.query });

  corridos = (solicitud: FastifyRequest<{ Querystring: z.infer<typeof esquemaCorte> }>) =>
    this.casos.corridos.ejecutar(operadorDe(solicitud), solicitud.query);

  documentar = async (solicitud: Cuerpo<typeof esquemaDocumentacion>, respuesta: FastifyReply) => {
    await this.casos.documentar.ejecutar(operadorDe(solicitud), documentacionDe(solicitud.body));
    return respuesta.status(204).send();
  };

  condonar = async (solicitud: Cuerpo<typeof esquemaCondonacion>, respuesta: FastifyReply) => {
    await this.casos.condonar.ejecutar(operadorDe(solicitud), condonacionDe(solicitud.body));
    return respuesta.status(204).send();
  };

  reserva = (solicitud: FastifyRequest<{ Params: { cobroId: string } }>) =>
    this.casos.reserva.ejecutar(operadorDe(solicitud), solicitud.params.cobroId);
}
