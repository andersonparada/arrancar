import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { DeshacerEntregaDeRecibo } from '../aplicacion/casos-uso/pagos/deshacer-entrega-de-recibo.js';
import type { CorregirPago } from '../aplicacion/casos-uso/pagos/corregir-pago.js';
import type { AnularPago } from '../aplicacion/casos-uso/pagos/anular-pago.js';
import type { ListarPagos, ObtenerPago } from '../aplicacion/casos-uso/pagos/consultas-de-pagos.js';
import type { GenerarArchivoDeBanca } from '../aplicacion/casos-uso/pagos/generar-archivo-de-banca.js';
import type { PagarConCheques } from '../aplicacion/casos-uso/pagos/pagar-con-cheques.js';
import type { PagarPorTransferencia } from '../aplicacion/casos-uso/pagos/pagar-por-transferencia.js';
import type { PagarSinBanco } from '../aplicacion/casos-uso/pagos/pagar-sin-banco.js';
import type { MarcarEntregado } from '../aplicacion/casos-uso/retiros/marcar-entregado.js';
import { vistaDeMontosDe } from './planillas.controlador.js';
import { PERMISO_CUENTA_BANCARIA } from './trabajadores.controlador.js';
import type {
  AnulacionDePagoSolicitada,
  ChequesSolicitados,
  ConsultaDePagos,
  CorreccionDePagoSolicitada,
  EntregaPorDeshacer,
  EntregasSolicitadas,
  PagoSinBancoSolicitado,
  ParamsPago,
  TransferenciaSolicitada,
} from './pagos.esquemas-http.js';

export interface CasosDeUsoDePagos {
  listar: ListarPagos;
  obtener: ObtenerPago;
  transferencia: PagarPorTransferencia;
  cheques: PagarConCheques;
  sinBanco: PagarSinBanco;
  anular: AnularPago;
  corregir: CorregirPago;
  entregar: MarcarEntregado;
  deshacerEntrega: DeshacerEntregaDeRecibo;
  archivoDeBanca: GenerarArchivoDeBanca;
}

/** Los pagos de planilla; traduce HTTP a casos de uso sin reglas de negocio. Con dinero, nunca se guarda en caché. */
export class PagosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePagos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDePagos }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtro: solicitud.query,
      vista: vistaDeMontosDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsPago }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      pagoId: solicitud.params.pagoId,
      vista: vistaDeMontosDe(solicitud),
    });

  transferencia = async (solicitud: FastifyRequest<{ Body: TransferenciaSolicitada }>, respuesta: FastifyReply) => {
    const pago = await this.casosDeUso.transferencia.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(pago);
  };

  cheques = async (solicitud: FastifyRequest<{ Body: ChequesSolicitados }>, respuesta: FastifyReply) => {
    const pagos = await this.casosDeUso.cheques.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(pagos);
  };

  sinBanco = async (solicitud: FastifyRequest<{ Body: PagoSinBancoSolicitado }>, respuesta: FastifyReply) => {
    const pago = await this.casosDeUso.sinBanco.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(pago);
  };

  deshacerEntrega = (solicitud: FastifyRequest<{ Params: ParamsPago; Body: EntregaPorDeshacer }>) =>
    this.casosDeUso.deshacerEntrega.ejecutar(operadorDe(solicitud), {
      pagoId: solicitud.params.pagoId,
      ...solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsPago; Body: AnulacionDePagoSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      pagoId: solicitud.params.pagoId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });

  corregir = (solicitud: FastifyRequest<{ Params: ParamsPago; Body: CorreccionDePagoSolicitada }>) =>
    this.casosDeUso.corregir.ejecutar(operadorDe(solicitud), {
      pagoId: solicitud.params.pagoId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
      puedePagar: contextoDe(solicitud).permisos.has('planilla.pagos.pagar'),
    });

  entregar = (solicitud: FastifyRequest<{ Params: ParamsPago; Body: EntregasSolicitadas }>) =>
    this.casosDeUso.entregar.ejecutar(operadorDe(solicitud), {
      pagoId: solicitud.params.pagoId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });

  archivoDeBanca = (solicitud: FastifyRequest<{ Params: ParamsPago }>, respuesta: FastifyReply) =>
    this.casosDeUso.archivoDeBanca
      .ejecutar(operadorDe(solicitud), {
        pagoId: solicitud.params.pagoId,
        vista: vistaDeMontosDe(solicitud),
        verCuentas: contextoDe(solicitud).permisos.has(PERMISO_CUENTA_BANCARIA),
      })
      .then((archivo) => respuesta.header('Cache-Control', 'private, no-store').send(archivo));
}
