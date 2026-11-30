import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ReportesControlador } from './reportes.controlador.js';
import {
  esquemaFiltroDeCalendarioDeRentas,
  esquemaFiltroDeContratosDeReporte,
  esquemaFiltroDeHistorialDeUsos,
  esquemaFiltroDeInmueblesYValores,
  esquemaFiltroDeParcelasIncompletas,
  esquemaFiltroDeSuperficie,
} from './reportes.esquemas-http.js';

export type Intercambio = OpcionesDeIntercambio['intercambio'];

/** Marca en el filtro (ya validado) si quien pide puede ver contratos: el cliente no puede ponerlo por su cuenta. */
async function marcarSiVeContratos(solicitud: FastifyRequest): Promise<void> {
  const filtro = solicitud.query as { verContratos?: boolean };
  filtro.verContratos = contextoDe(solicitud).permisos.has('parcelas.contratos.ver');
}

function agregarGuardias(hijo: FastifyInstance, reporte: (typeof REPORTES)[number]): void {
  if ('ademas' in reporte) hijo.addHook('preHandler', proteger({ permiso: reporte.ademas }));
  if (reporte.clave === 'inmueblesYValores') hijo.addHook('preHandler', marcarSiVeContratos);
}

const PREFIJO = '/parcelas/reportes';
const tags = ['Parcelas'];

export type ClaveDeReporte =
  'superficie' | 'historialDeUsos' | 'contratos' | 'calendarioDeRentas' | 'inmueblesYValores' | 'parcelasIncompletas';

/** Lo que el reporte muestra y la pantalla de su origen protege con otro permiso se exige también aquí. */
const REPORTES = [
  { clave: 'superficie', ruta: 'superficie-por-localidad-y-uso', filtro: esquemaFiltroDeSuperficie },
  { clave: 'historialDeUsos', ruta: 'historial-de-usos', filtro: esquemaFiltroDeHistorialDeUsos },
  {
    clave: 'contratos',
    ruta: 'contratos-de-tenencia',
    filtro: esquemaFiltroDeContratosDeReporte,
    ademas: 'parcelas.contratos.ver',
  },
  {
    clave: 'calendarioDeRentas',
    ruta: 'calendario-de-rentas',
    filtro: esquemaFiltroDeCalendarioDeRentas,
    ademas: 'parcelas.rentas.ver',
  },
  {
    clave: 'inmueblesYValores',
    ruta: 'inmuebles-y-valores',
    filtro: esquemaFiltroDeInmueblesYValores,
    ademas: 'empresas.inmuebles.ver',
  },
  { clave: 'parcelasIncompletas', ruta: 'parcelas-incompletas', filtro: esquemaFiltroDeParcelasIncompletas },
] as const;

/**
 * Los reportes de Parcelas: se ven con `parcelas.reportes.ver` y se exportan a Excel con `parcelas.reportes.exportar`.
 * Los que muestran rentas, contratos o valores de inmuebles exigen además el permiso de verlos en su pantalla: ver
 * reportes no abre lo que el encargado de la finca no debe ver.
 */
export function rutasDeReportes(
  controlador: ReportesControlador,
  excel: Record<ClaveDeReporte, Intercambio>,
): FastifyPluginAsyncZod {
  return async (app) => {
    for (const reporte of REPORTES) {
      await app.register(async (hijo) => {
        agregarGuardias(hijo, reporte);
        const completa = `${PREFIJO}/${reporte.ruta}`;
        hijo.get(completa, {
          schema: { tags, querystring: reporte.filtro },
          preHandler: proteger({ permiso: 'parcelas.reportes.ver' }),
          handler: controlador[reporte.clave] as never,
        });
        rutasDeIntercambio(hijo, {
          ruta: completa,
          archivo: reporte.ruta,
          permisos: { exportar: 'parcelas.reportes.exportar' },
          intercambio: excel[reporte.clave],
          filtro: reporte.filtro,
        });
      });
    }
  };
}
