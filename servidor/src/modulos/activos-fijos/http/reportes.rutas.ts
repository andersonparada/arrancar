import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ReportesControlador } from './reportes.controlador.js';
import * as esquemas from './reportes.esquemas-http.js';

type Intercambio = OpcionesDeIntercambio['intercambio'];
type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const PREFIJO = '/activos-fijos/reportes';
const etiquetas = ['Activos fijos'];

/** Los Excel de cada reporte: uno por reporte, con el mismo filtro que la pantalla. */
export interface ExcelDeReportes {
  registro: Intercambio;
  depreciacion: Intercambio;
  cuadro: Intercambio;
  porUbicacion: Intercambio;
  movimientos: Intercambio;
  totalmenteDepreciados: Intercambio;
  obras: Intercambio;
  existencias: Intercambio;
  enBodega: Intercambio;
  responsiva: Intercambio;
}

interface DefinicionDeReporte {
  /** Su caso de uso en el controlador y su Excel. */
  clave: keyof ExcelDeReportes;
  ruta: string;
  archivo: string;
  filtro: z.ZodType;
  /** Qué parte del filtro pone la fecha en el nombre del archivo: `corte` o `hasta`. */
  fechaDelNombre?: 'corte' | 'hasta';
}

const REPORTES: readonly DefinicionDeReporte[] = [
  {
    ...{ clave: 'registro', ruta: 'registro-de-activos', archivo: 'registro-de-activos' },
    ...{ filtro: esquemas.esquemaFiltroDeRegistro, fechaDelNombre: 'corte' },
  },
  {
    ...{ clave: 'depreciacion', ruta: 'depreciacion-del-periodo', archivo: 'depreciacion-del-periodo' },
    ...{ filtro: esquemas.esquemaFiltroDeDepreciacion, fechaDelNombre: 'hasta' },
  },
  {
    ...{ clave: 'cuadro', ruta: 'cuadro-fiscal-y-contable', archivo: 'cuadro-fiscal-y-contable' },
    ...{ filtro: esquemas.esquemaFiltroDelCuadro, fechaDelNombre: 'corte' },
  },
  {
    ...{ clave: 'movimientos', ruta: 'movimientos-del-periodo', archivo: 'movimientos-del-periodo' },
    ...{ filtro: esquemas.esquemaFiltroDeMovimientos, fechaDelNombre: 'hasta' },
  },
  {
    ...{ clave: 'totalmenteDepreciados', ruta: 'totalmente-depreciados', archivo: 'totalmente-depreciados' },
    ...{ filtro: esquemas.esquemaFiltroDeRevision, fechaDelNombre: 'corte' },
  },
  {
    ...{ clave: 'obras', ruta: 'obras-en-construccion', archivo: 'obras-en-construccion' },
    ...{ filtro: esquemas.esquemaFiltroDeRevision, fechaDelNombre: 'corte' },
  },
  {
    ...{ clave: 'porUbicacion', ruta: 'activos-por-localidad-y-responsable' },
    ...{ archivo: 'activos-por-localidad-y-responsable', filtro: esquemas.esquemaFiltroPorUbicacion },
  },
  {
    ...{ clave: 'existencias', ruta: 'existencias-de-bienes-de-uso', archivo: 'existencias-de-bienes-de-uso' },
    ...{ filtro: esquemas.esquemaFiltroDeExistencias },
  },
  {
    ...{ clave: 'enBodega', ruta: 'en-bodega', archivo: 'en-bodega-o-sin-asignar' },
    ...{ filtro: esquemas.esquemaFiltroDeBodega },
  },
  {
    ...{ clave: 'responsiva', ruta: 'responsiva', archivo: 'responsiva-por-responsable' },
    ...{ filtro: esquemas.esquemaFiltroDeResponsiva },
  },
];

interface OrigenDeReporte {
  definicion: DefinicionDeReporte;
  controlador: ReportesControlador;
  excel: Intercambio;
}

/** El nombre del archivo lleva el mes de corte o el último día del reporte, si el filtro lo trae. */
const fechaDeLaConsulta = (clave: 'corte' | 'hasta' | undefined) => (consulta: Record<string, unknown>) => {
  const valor = clave ? consulta[clave] : undefined;
  return typeof valor === 'string' ? valor : undefined;
};

/** Cada reporte se ve con `reportes.ver` y se exporta con `reportes.exportar`; ninguno se importa. */
function rutaDeReporte(app: Aplicacion, { definicion, controlador, excel }: OrigenDeReporte) {
  const ruta = `${PREFIJO}/${definicion.ruta}`;
  app.get(ruta, {
    schema: { tags: etiquetas, querystring: definicion.filtro },
    preHandler: proteger({ permiso: 'activos-fijos.reportes.ver' }),
    handler: controlador[definicion.clave] as never,
  });
  rutasDeIntercambio(app, {
    ruta,
    archivo: definicion.archivo,
    permisos: { exportar: 'activos-fijos.reportes.exportar' },
    intercambio: excel,
    filtro: definicion.filtro,
    fechaDelNombre: fechaDeLaConsulta(definicion.fechaDelNombre),
  });
}

/** Las rutas de los reportes de Activos fijos (§13 y AFI-7): solo lectura, con su Excel. */
export function rutasReportes(controlador: ReportesControlador, excel: ExcelDeReportes): FastifyPluginAsyncZod {
  return async (app) => {
    for (const definicion of REPORTES) {
      rutaDeReporte(app, { definicion, controlador, excel: excel[definicion.clave] });
    }
  };
}
