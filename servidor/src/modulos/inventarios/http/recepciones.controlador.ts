import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDocumento } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import type { DescartarResto } from '../aplicacion/casos-uso/recepciones/descartar-resto.js';
import type { DevolverResto } from '../aplicacion/casos-uso/recepciones/devolver-resto.js';
import type { ListarSaldosParaLaNota } from '../aplicacion/casos-uso/recepciones/listar-saldos-para-la-nota.js';
import type { VerOpcionesDeLaLinea } from '../aplicacion/casos-uso/recepciones/opciones-de-la-linea.js';
import type { DescartarLinea } from '../aplicacion/casos-uso/recepciones/descartar-linea.js';
import type { DevolverLineaALaBandeja } from '../aplicacion/casos-uso/recepciones/devolver-linea-a-la-bandeja.js';
import type { ListarDescartadas } from '../aplicacion/casos-uso/recepciones/listar-descartadas.js';
import type { ListarPorRecibir } from '../aplicacion/casos-uso/recepciones/listar-por-recibir.js';
import type { ListarRecepcionesDeUnaFactura } from '../aplicacion/casos-uso/recepciones/listar-recepciones-de-una-factura.js';
import type { RecibirLineas } from '../aplicacion/casos-uso/recepciones/recibir-lineas.js';
import type { RegistrarDevolucionAProveedor } from '../aplicacion/casos-uso/recepciones/registrar-devolucion.js';
import type { RegistrarRebajaDeCosto } from '../aplicacion/casos-uso/recepciones/registrar-rebaja.js';
import type {
  DescarteSolicitado,
  DevolucionSolicitada,
  FiltrosDeDescartadasSolicitados,
  FiltrosDePorRecibirSolicitados,
  FiltrosDeRecepcionesSolicitados,
  ParamsLinea,
  ParamsResto,
  RestoSolicitado,
  RebajaSolicitada,
  RecepcionSolicitada,
} from './recepciones.esquemas-http.js';
import type { AnulacionSolicitada, ParamsDocumento } from './movimientos.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeRecepciones {
  listar: ListarPorRecibir;
  listarDescartadas: ListarDescartadas;
  listarDeUnaFactura: ListarRecepcionesDeUnaFactura;
  recibir: RecibirLineas;
  devolver: RegistrarDevolucionAProveedor;
  rebajar: RegistrarRebajaDeCosto;
  descartar: DescartarLinea;
  devolverALaBandeja: DevolverLineaALaBandeja;
  opciones: VerOpcionesDeLaLinea;
  saldosDeLaNota: ListarSaldosParaLaNota;
  descartarResto: DescartarResto;
  devolverResto: DevolverResto;
  anularRecepcion: AnularDocumento;
  anularDevolucion: AnularDocumento;
  anularRebaja: AnularDocumento;
}

type Anulacion = FastifyRequest<{ Params: ParamsDocumento; Body: AnulacionSolicitada }>;

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class RecepcionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRecepciones) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDePorRecibirSolicitados }>) => {
    const { desde, hasta, ...resto } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      ...resto,
      desde: desde ?? undefined,
      hasta: hasta ?? undefined,
    });
  };

  listarDescartadas = (solicitud: FastifyRequest<{ Querystring: FiltrosDeDescartadasSolicitados }>) => {
    const { desde, hasta, ...resto } = solicitud.query;
    return this.casosDeUso.listarDescartadas.ejecutar(operadorDe(solicitud), {
      ...resto,
      desde: desde ?? undefined,
      hasta: hasta ?? undefined,
    });
  };

  listarDeUnaFactura = (solicitud: FastifyRequest<{ Querystring: FiltrosDeRecepcionesSolicitados }>) =>
    this.casosDeUso.listarDeUnaFactura.ejecutar(
      operadorDe(solicitud),
      solicitud.query.documentoDeCompraId,
      vistaDe(solicitud),
    );

  recibir = async (solicitud: FastifyRequest<{ Body: RecepcionSolicitada }>, respuesta: FastifyReply) => {
    const documentos = await this.casosDeUso.recibir.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDe(solicitud),
    );
    return respuesta.status(201).send({ documentos });
  };

  devolver = async (solicitud: FastifyRequest<{ Body: DevolucionSolicitada }>, respuesta: FastifyReply) => {
    const documento = await this.casosDeUso.devolver.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDe(solicitud),
    );
    return respuesta.status(201).send(documento);
  };

  rebajar = async (solicitud: FastifyRequest<{ Body: RebajaSolicitada }>, respuesta: FastifyReply) => {
    const documento = await this.casosDeUso.rebajar.ejecutar(operadorDe(solicitud), solicitud.body, vistaDe(solicitud));
    return respuesta.status(201).send(documento);
  };

  descartar = (solicitud: FastifyRequest<{ Params: ParamsLinea; Body: DescarteSolicitado }>) =>
    this.casosDeUso.descartar.ejecutar(operadorDe(solicitud), {
      lineaId: solicitud.params.lineaId,
      motivo: solicitud.body.motivo,
      causa: solicitud.body.causa,
    });

  devolverALaBandeja = (solicitud: FastifyRequest<{ Params: ParamsLinea }>) =>
    this.casosDeUso.devolverALaBandeja.ejecutar(operadorDe(solicitud), solicitud.params.lineaId);

  verOpciones = (solicitud: FastifyRequest<{ Params: ParamsLinea }>) =>
    this.casosDeUso.opciones.ejecutar(operadorDe(solicitud), solicitud.params.lineaId);

  listarSaldosDeLaNota = (solicitud: FastifyRequest<{ Params: ParamsLinea }>) =>
    this.casosDeUso.saldosDeLaNota.ejecutar(operadorDe(solicitud), solicitud.params.lineaId, vistaDe(solicitud));

  descartarResto = (solicitud: FastifyRequest<{ Params: ParamsLinea; Body: RestoSolicitado }>) =>
    this.casosDeUso.descartarResto.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      lineaId: solicitud.params.lineaId,
    });

  devolverResto = (solicitud: FastifyRequest<{ Params: ParamsResto }>) =>
    this.casosDeUso.devolverResto.ejecutar(operadorDe(solicitud), solicitud.params.restoId);

  anularRecepcion = (solicitud: Anulacion) => this.anular(this.casosDeUso.anularRecepcion, solicitud);

  anularDevolucion = (solicitud: Anulacion) => this.anular(this.casosDeUso.anularDevolucion, solicitud);

  anularRebaja = (solicitud: Anulacion) => this.anular(this.casosDeUso.anularRebaja, solicitud);

  private anular(caso: AnularDocumento, solicitud: Anulacion) {
    return caso.ejecutar(
      operadorDe(solicitud),
      { documentoId: solicitud.params.documentoId, motivo: solicitud.body.motivo },
      vistaDe(solicitud),
    );
  }
}
