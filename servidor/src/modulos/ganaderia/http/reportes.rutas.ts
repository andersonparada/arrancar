import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { limitarConsultasDeReportes, limitarExportacionesDeReportes } from './limite-de-reportes.js';
import type { ClaveDeReporte, DefinicionDeReporte } from './reportes.definiciones.js';
import { REPORTES } from './reportes.definiciones.js';
import type { ReportesControlador } from './reportes.controlador.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];
type Intercambio = OpcionesDeIntercambio['intercambio'];

/** Los Excel de cada reporte: el mismo caso de uso que la pantalla, con su filtro, aplanado en filas. */
export type ExcelDeReportes = Record<ClaveDeReporte, Intercambio>;

const etiquetas = ['Ganadería'];
const PREFIJO = '/ganaderia/reportes';

const fechaDeLaConsulta = (clave: DefinicionDeReporte['fechaDelNombre']) => (consulta: Record<string, unknown>) => {
  const valor = clave ? consulta[clave] : undefined;
  return typeof valor === 'string' ? valor : undefined;
};

const datosDeLaRuta = ({ filtro, params }: DefinicionDeReporte) => ({
  querystring: filtro,
  ...(params ? { params } : {}),
});

type DatosDeUnReporte = { definicion: DefinicionDeReporte; controlador: ReportesControlador; excel: Intercambio };

function rutaDeConsulta(app: Aplicacion, ruta: string, { definicion, controlador }: DatosDeUnReporte) {
  app.get(ruta, {
    schema: { tags: etiquetas, ...datosDeLaRuta(definicion) },
    preHandler: [
      proteger({ permiso: 'ganaderia.reportes.ver' }),
      ...(definicion.pesado ? [limitarConsultasDeReportes(app)] : []),
    ],
    handler: controlador.consultar(definicion.clave) as never,
  });
}

/** Un reporte: se ve con `reportes.ver` y se exporta con `reportes.exportar`; ninguno se importa. */
function rutaDeReporte(app: Aplicacion, datos: DatosDeUnReporte) {
  const { definicion, excel } = datos;
  const ruta = `${PREFIJO}/${definicion.ruta}`;
  rutaDeConsulta(app, ruta, datos);
  rutasDeIntercambio(app, {
    ...{ ruta, archivo: definicion.archivo, intercambio: excel, filtro: definicion.filtro },
    permisos: { exportar: 'ganaderia.reportes.exportar' },
    ...(definicion.params ? { params: definicion.params } : {}),
    guardiasDeExportar: [limitarExportacionesDeReportes(app)],
    fechaDelNombre: fechaDeLaConsulta(definicion.fechaDelNombre),
  });
}

/** Las rutas de los reportes de Ganadería (§13): solo lectura, con su Excel y límite de solicitudes por usuario. */
export function rutasReportes(controlador: ReportesControlador, excel: ExcelDeReportes): FastifyPluginAsyncZod {
  return async (app) => {
    for (const definicion of REPORTES) rutaDeReporte(app, { definicion, controlador, excel: excel[definicion.clave] });
  };
}
