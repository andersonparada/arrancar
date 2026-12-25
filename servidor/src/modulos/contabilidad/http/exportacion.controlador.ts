import type { FastifyReply, FastifyRequest } from 'fastify';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ExportarBalanceDeComprobacion } from '../aplicacion/casos-uso/exportacion/exportar-balance-de-comprobacion.js';
import type { ExportarBalanceGeneral } from '../aplicacion/casos-uso/exportacion/exportar-balance-general.js';
import type { ExportarDiario } from '../aplicacion/casos-uso/exportacion/exportar-diario.js';
import type { ExportarEstadoDeResultados } from '../aplicacion/casos-uso/exportacion/exportar-estado-de-resultados.js';
import type { ExportarMayor } from '../aplicacion/casos-uso/exportacion/exportar-mayor.js';
import type { FiltroDeUnRangoSolicitado, FiltroDelBalanceGeneralSolicitado } from './estados.esquemas-http.js';
import type {
  FiltroDelBalanceSolicitado,
  FiltroDelDiarioSolicitado,
  FiltroDelMayorSolicitado,
} from './reportes.esquemas-http.js';

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface CasosDeUsoDeExportacion {
  diario: ExportarDiario;
  mayor: ExportarMayor;
  balance: ExportarBalanceDeComprobacion;
  balanceGeneral: ExportarBalanceGeneral;
  resultados: ExportarEstadoDeResultados;
}

/** Contesta con el archivo; el nombre lleva el reporte y el día. */
function descarga<Filtro>(archivo: string, exportar: (operador: Operador, filtro: Filtro) => Promise<Buffer>) {
  return async (solicitud: FastifyRequest<{ Querystring: Filtro }>, respuesta: FastifyReply) => {
    const contenido = await exportar(operadorDe(solicitud), solicitud.query as Filtro);
    const fecha = fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);
    return respuesta
      .header('Content-Type', TIPO_EXCEL)
      .header('Content-Disposition', `attachment; filename="${archivo}-${fecha}.xlsx"`)
      .send(contenido);
  };
}

/** Traduce las peticiones de Excel a casos de uso; la paginación de la pantalla no se toma en cuenta. */
export class ExportacionControlador {
  constructor(private readonly casos: CasosDeUsoDeExportacion) {}

  diario = descarga<FiltroDelDiarioSolicitado>('libro-diario', (operador, { pagina: _p, limite: _l, ...filtro }) =>
    this.casos.diario.ejecutar(operador, filtro),
  );

  mayor = descarga<FiltroDelMayorSolicitado>('libro-mayor', (operador, { pagina: _p, limite: _l, ...filtro }) =>
    this.casos.mayor.ejecutar(operador, filtro),
  );

  balance = descarga<FiltroDelBalanceSolicitado>('balance-de-saldos', (operador, filtro) =>
    this.casos.balance.ejecutar(operador, filtro),
  );

  balanceGeneral = descarga<FiltroDelBalanceGeneralSolicitado>('balance-general', (operador, filtro) =>
    this.casos.balanceGeneral.ejecutar(operador, filtro),
  );

  resultados = descarga<FiltroDeUnRangoSolicitado>('estado-de-resultados', (operador, filtro) =>
    this.casos.resultados.ejecutar(operador, filtro),
  );
}
