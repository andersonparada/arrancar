import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { exigirLibroDeCompras } from './exigir-libro-de-compras.js';
import type { ReportesControlador } from './reportes.controlador.js';
import { esquemasDeReportes, type ClaveDeReporteHttp } from './reportes.esquemas-http.js';

const tags = ['Inventarios'];
const PREFIJO = '/inventarios/reportes';

/** Cada reporte: su clave en el código, su dirección y el nombre de su archivo. */
export const REPORTES_DE_INVENTARIOS: ReadonlyArray<{ clave: ClaveDeReporteHttp; ruta: string }> = [
  { clave: 'kardex', ruta: 'kardex' },
  { clave: 'existenciasValuadas', ruta: 'existencias-valuadas' },
  { clave: 'semestral', ruta: 'semestral' },
  { clave: 'libroDeInventarios', ruta: 'libro-de-inventarios' },
  { clave: 'articulosPorVencer', ruta: 'articulos-por-vencer' },
  { clave: 'rotacion', ruta: 'rotacion' },
  { clave: 'consumosPorDestino', ruta: 'consumos-por-destino' },
  { clave: 'ajustesYFaltantes', ruta: 'ajustes-y-faltantes' },
  { clave: 'cuadreDelKardex', ruta: 'cuadre-del-kardex' },
  { clave: 'recibidoSinFactura', ruta: 'recibido-sin-factura' },
  { clave: 'consumidoSinFactura', ruta: 'consumido-sin-factura' },
  { clave: 'faltantesEnConteos', ruta: 'faltantes-en-conteos' },
];

/** Los de «Me llegó» solo existen con Libro de compras. */
const DEL_LIBRO_DE_COMPRAS: ReadonlySet<ClaveDeReporteHttp> = new Set(['recibidoSinFactura', 'consumidoSinFactura']);

const guardias = (clave: ClaveDeReporteHttp, permiso: string) =>
  [proteger({ permiso }), ...(DEL_LIBRO_DE_COMPRAS.has(clave) ? [exigirLibroDeCompras] : [])].flat();

/** Los reportes se ven con `reportes.ver` y se llevan a Excel con `reportes.exportar` (ver no da derecho a llevárselo). */
export function rutasDeReportes(controlador: ReportesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    for (const { clave, ruta } of REPORTES_DE_INVENTARIOS) {
      const querystring = esquemasDeReportes[clave];
      app.get(`${PREFIJO}/${ruta}`, {
        schema: { tags, querystring },
        preHandler: guardias(clave, 'inventarios.reportes.ver'),
        handler: controlador.ver(clave),
      });
      app.get(`${PREFIJO}/${ruta}/exportar`, {
        schema: { tags, querystring },
        preHandler: guardias(clave, 'inventarios.reportes.exportar'),
        handler: controlador.exportar(clave, ruta),
      });
    }
  };
}
