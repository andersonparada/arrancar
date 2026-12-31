import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { enviarDocumento } from '../../core/compartido/http/enviar-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularPorFacturar } from '../aplicacion/casos-uso/entradas-por-facturar/anular-por-facturar.js';
import type { CompletarPrecioDeLaEntrada } from '../aplicacion/casos-uso/entradas-por-facturar/completar-precio.js';
import type { ConsultarEntradasPorFacturar } from '../aplicacion/casos-uso/entradas-por-facturar/consultar-entradas-por-facturar.js';
import type { DevolverAntesDeLaFactura } from '../aplicacion/casos-uso/entradas-por-facturar/devolver-antes-de-la-factura.js';
import type {
  AbrirFotoDelVale,
  SubirFotoDelVale,
} from '../aplicacion/casos-uso/entradas-por-facturar/foto-del-vale.js';
import type { RegistrarEntradaPorFacturar } from '../aplicacion/casos-uso/entradas-por-facturar/registrar-entrada-por-facturar.js';
import type * as Solicitado from './entradas-por-facturar.esquemas-http.js';
import type { AnulacionSolicitada, ParamsDocumento } from './movimientos.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoPorFacturar {
  registrar: RegistrarEntradaPorFacturar;
  completarPrecio: CompletarPrecioDeLaEntrada;
  devolver: DevolverAntesDeLaFactura;
  anularEntrada: AnularPorFacturar;
  anularDevolucion: AnularPorFacturar;
  consultar: ConsultarEntradasPorFacturar;
  subirFoto: SubirFotoDelVale;
  abrirFoto: AbrirFotoDelVale;
}

type DeUna<Cuerpo = unknown> = FastifyRequest<{ Params: ParamsDocumento; Body: Cuerpo }>;

/** Traduce las peticiones HTTP de «Me llegó» a casos de uso; no contiene reglas de negocio. */
export class EntradasPorFacturarControlador {
  constructor(private readonly casosDeUso: CasosDeUsoPorFacturar) {}

  listar = (solicitud: FastifyRequest<{ Querystring: Solicitado.FiltrosPorFacturarSolicitados }>) =>
    this.casosDeUso.consultar.listar(operadorDe(solicitud), solicitud.query, vistaDe(solicitud));

  obtener = (solicitud: DeUna) =>
    this.casosDeUso.consultar.obtener(operadorDe(solicitud), solicitud.params.documentoId, vistaDe(solicitud));

  opciones = (solicitud: FastifyRequest) => this.casosDeUso.consultar.opciones(operadorDe(solicitud));

  proveedoresPorLigar = (solicitud: FastifyRequest) =>
    this.casosDeUso.consultar.proveedoresPorLigar(operadorDe(solicitud));

  registrar = async (
    solicitud: FastifyRequest<{ Body: Solicitado.EntradaPorFacturarSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const entrada = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body, vistaDe(solicitud));
    return respuesta.code(201).send(entrada);
  };

  completarPrecio = (solicitud: DeUna<Solicitado.PrecioDeEntradaSolicitado>) =>
    this.casosDeUso.completarPrecio.ejecutar(
      operadorDe(solicitud),
      { documentoId: solicitud.params.documentoId, solicitud: solicitud.body },
      vistaDe(solicitud),
    );

  devolver = async (solicitud: DeUna<Solicitado.DevolucionPorFacturarSolicitada>, respuesta: FastifyReply) => {
    const documento = await this.casosDeUso.devolver.ejecutar(
      operadorDe(solicitud),
      { documentoId: solicitud.params.documentoId, solicitud: solicitud.body },
      vistaDe(solicitud),
    );
    return respuesta.code(201).send(documento);
  };

  anularEntrada = (solicitud: DeUna<AnulacionSolicitada>) => this.anular(this.casosDeUso.anularEntrada, solicitud);

  anularDevolucion = (solicitud: DeUna<AnulacionSolicitada>) =>
    this.anular(this.casosDeUso.anularDevolucion, solicitud);

  subirFoto = async (
    solicitud: FastifyRequest<{ Params: ParamsDocumento; Querystring: Solicitado.MotivoDeLaFotoSolicitado }>,
  ) => {
    const archivo = await leerDocumentoDeSolicitud(solicitud);
    const { documentoId } = solicitud.params;
    const foto = { ...archivo, documentoId, motivo: solicitud.query.motivo ?? null };
    return this.casosDeUso.subirFoto.ejecutar(operadorDe(solicitud), foto, vistaDe(solicitud));
  };

  abrirFoto = async (solicitud: DeUna, respuesta: FastifyReply) => {
    const { documentoId } = solicitud.params;
    const archivo = await this.casosDeUso.abrirFoto.ejecutar(operadorDe(solicitud), documentoId, vistaDe(solicitud));
    return enviarDocumento(respuesta, archivo);
  };

  private anular(caso: AnularPorFacturar, solicitud: DeUna<AnulacionSolicitada>) {
    const pedido = { documentoId: solicitud.params.documentoId, motivo: solicitud.body.motivo };
    return caso.ejecutar(operadorDe(solicitud), pedido, vistaDe(solicitud));
  }
}
