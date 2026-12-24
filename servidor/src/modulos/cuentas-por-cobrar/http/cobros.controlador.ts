import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ReporteDeCobrosDirectos } from '../aplicacion/casos-uso/cobros/reporte-de-cobros-directos.js';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ListarAntecedentesDeRetenciones } from '../aplicacion/casos-uso/cobros/listar-antecedentes-de-retenciones.js';
import type { ListarCobros, ObtenerCobro, ObtenerReciboDeCobro } from '../aplicacion/casos-uso/cobros/leer-cobros.js';
import type { ObtenerClaseDeReciboSugerida } from '../aplicacion/casos-uso/cobros/obtener-clase-de-recibo-sugerida.js';
import type { RegistrarChequeRechazado } from '../aplicacion/casos-uso/cobros/registrar-cheque-rechazado.js';
import type { PrepararRechazo } from '../aplicacion/casos-uso/cobros/preparar-rechazo.js';
import type { QuitarRetencionDeCobro } from '../aplicacion/casos-uso/cobros/quitar-retencion-de-cobro.js';
import type { RegistrarCobro } from '../aplicacion/casos-uso/cobros/registrar-cobro.js';
import type {
  ListarCobrosSolicitado,
  ParamsDeCobro,
  ParamsDeRetencionAplicada,
  QuitarRetencionSolicitado,
  RechazarChequeSolicitado,
  RangoDelReporteSolicitado,
  RegistrarCobroSolicitado,
} from './cobros.esquemas-http.js';

const PERMISO_DEL_DIRECTO = 'cuentas-por-cobrar.cobros.directo';

export interface CasosDeUsoDeCobros {
  registrar: RegistrarCobro;
  rechazar: RegistrarChequeRechazado;
  prepararRechazo: PrepararRechazo;
  quitarRetencion: QuitarRetencionDeCobro;
  listar: ListarCobros;
  obtener: ObtenerCobro;
  recibo: ObtenerReciboDeCobro;
  claseSugerida: ObtenerClaseDeReciboSugerida;
  antecedentes: ListarAntecedentesDeRetenciones;
  reporteDeDirectos: ReporteDeCobrosDirectos;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CobrosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCobros) {}

  registrar = async (solicitud: FastifyRequest<{ Body: RegistrarCobroSolicitado }>, respuesta: FastifyReply) => {
    const { permisos } = contextoDe(solicitud);
    const cobro = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      puedeCobrarDirecto: permisos.has(PERMISO_DEL_DIRECTO),
      puedeAjustar: permisos.has('cuentas-por-cobrar.ajustes.crear'),
    });
    return respuesta.code(201).send(cobro);
  };

  rechazar = (solicitud: FastifyRequest<{ Params: ParamsDeCobro; Body: RechazarChequeSolicitado }>) =>
    this.casosDeUso.rechazar.ejecutar(operadorDe(solicitud), { ...solicitud.body, cobroId: solicitud.params.id });

  prepararRechazo = (solicitud: FastifyRequest<{ Params: ParamsDeCobro }>) =>
    this.casosDeUso.prepararRechazo.ejecutar(operadorDe(solicitud), solicitud.params.id);

  quitarRetencion = (
    solicitud: FastifyRequest<{ Params: ParamsDeRetencionAplicada; Body: QuitarRetencionSolicitado }>,
  ) =>
    this.casosDeUso.quitarRetencion.ejecutar(operadorDe(solicitud), {
      retencionAplicadaId: solicitud.params.retencionAplicadaId,
      motivo: solicitud.body.motivo,
    });

  listar = (solicitud: FastifyRequest<{ Querystring: ListarCobrosSolicitado }>) => {
    const { pagina, limite, ...filtro } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { filtro, paginacion: { pagina, limite } });
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeCobro }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  recibo = (solicitud: FastifyRequest<{ Params: ParamsDeCobro }>) =>
    this.casosDeUso.recibo.ejecutar(operadorDe(solicitud), solicitud.params.id);

  claseSugerida = (solicitud: FastifyRequest) => this.casosDeUso.claseSugerida.ejecutar(operadorDe(solicitud));

  antecedentesDeRetenciones = (solicitud: FastifyRequest<{ Querystring: { clienteId: string } }>) =>
    this.casosDeUso.antecedentes.ejecutar(operadorDe(solicitud), solicitud.query.clienteId);

  verDirectos = (operador: Operador, rango: RangoDelReporteSolicitado) =>
    this.casosDeUso.reporteDeDirectos.ejecutar(operador, rango);
}
