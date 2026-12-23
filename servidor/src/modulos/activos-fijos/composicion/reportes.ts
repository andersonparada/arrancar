import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { ActivosPorLocalidadYResponsable } from '../aplicacion/casos-uso/reportes/activos-por-localidad-y-responsable.js';
import { ActivosTotalmenteDepreciados } from '../aplicacion/casos-uso/reportes/activos-totalmente-depreciados.js';
import { CuadroFiscalYContable } from '../aplicacion/casos-uso/reportes/cuadro-fiscal-y-contable.js';
import type { DependenciasDeReportes } from '../aplicacion/casos-uso/reportes/dependencias-de-reportes.js';
import { DepreciacionDelPeriodo } from '../aplicacion/casos-uso/reportes/depreciacion-del-periodo.js';
import { EnBodegaOSinAsignar } from '../aplicacion/casos-uso/reportes/en-bodega-o-sin-asignar.js';
import { ExistenciasDeBienesDeUso } from '../aplicacion/casos-uso/reportes/existencias-de-bienes-de-uso.js';
import { MovimientosDelPeriodo } from '../aplicacion/casos-uso/reportes/movimientos-del-periodo.js';
import { ObrasEnConstruccion } from '../aplicacion/casos-uso/reportes/obras-en-construccion.js';
import { RegistroDeActivos } from '../aplicacion/casos-uso/reportes/registro-de-activos.js';
import { ResponsivaPorResponsable } from '../aplicacion/casos-uso/reportes/responsiva-por-responsable.js';
import type { ExcelDeReporte, FilaPlana } from '../http/columnas-de-reporte.js';
import { ReportesControlador, type Reporte } from '../http/reportes.controlador.js';
import { excelDeBienes } from '../http/reportes-de-bienes.columnas.js';
import { excelDeLibros } from '../http/reportes-de-libros.columnas.js';
import { rutasReportes, type ExcelDeReportes } from '../http/reportes.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { MesesDeBodegaEnConfiguracion } from '../infraestructura/meses-de-bodega-en-configuracion.js';
import { NombreDeResponsivaEnConfiguracion } from '../infraestructura/nombre-de-responsiva-en-configuracion.js';
import { CierresDrizzle } from '../infraestructura/persistencia/cierres.drizzle.js';
import { ConsultasDeReportesDrizzle } from '../infraestructura/persistencia/consultas-de-reportes.drizzle.js';

const noSeImporta = () => {
  throw new Error('Los reportes no se importan.');
};

/** El Excel de un reporte: el mismo caso de uso que la pantalla, con su filtro, aplanado en filas. */
function excelDe<Filtro, Datos>(excel: ExcelDeReporte<Datos>, reporte: Reporte<Filtro, Datos>) {
  return crearIntercambio<FilaPlana, never, Filtro>({
    nombre: excel.nombre,
    columnas: excel.columnas,
    validar: () => ({ errores: [] }),
    listar: async (operador, filtro) => excel.filas(await reporte.ejecutar(operador, filtro as Filtro)),
    soloExportar: true,
    crear: noSeImporta,
  });
}

function dependenciasDeReportes(): DependenciasDeReportes {
  const { unidadDeTrabajo, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    reloj,
    cierres: new CierresDrizzle(),
    consultas: new ConsultasDeReportesDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    mesesDeBodega: new MesesDeBodegaEnConfiguracion(),
    nombreDeResponsiva: new NombreDeResponsivaEnConfiguracion(),
  };
}

function casosDeUso(d: DependenciasDeReportes) {
  return {
    registro: new RegistroDeActivos(d),
    depreciacion: new DepreciacionDelPeriodo(d),
    cuadro: new CuadroFiscalYContable(d),
    porUbicacion: new ActivosPorLocalidadYResponsable(d),
    movimientos: new MovimientosDelPeriodo(d),
    totalmenteDepreciados: new ActivosTotalmenteDepreciados(d),
    obras: new ObrasEnConstruccion(d),
    existencias: new ExistenciasDeBienesDeUso(d),
    enBodega: new EnBodegaOSinAsignar(d),
    responsiva: new ResponsivaPorResponsable(d),
  };
}

function excelDeReportes(casos: ReturnType<typeof casosDeUso>): ExcelDeReportes {
  return {
    registro: excelDe(excelDeLibros.registro, casos.registro),
    depreciacion: excelDe(excelDeLibros.depreciacion, casos.depreciacion),
    cuadro: excelDe(excelDeLibros.cuadro, casos.cuadro),
    movimientos: excelDe(excelDeLibros.movimientos, casos.movimientos),
    totalmenteDepreciados: excelDe(excelDeLibros.totalmenteDepreciados, casos.totalmenteDepreciados),
    obras: excelDe(excelDeLibros.obras, casos.obras),
    porUbicacion: excelDe(excelDeBienes.porUbicacion, casos.porUbicacion),
    existencias: excelDe(excelDeBienes.existencias, casos.existencias),
    enBodega: excelDe(excelDeBienes.enBodega, casos.enBodega),
    responsiva: excelDe(excelDeBienes.responsiva, casos.responsiva),
  };
}

/** Raíz de composición de los reportes de Activos fijos (§13 y AFI-7): solo lectura, con sus Excel. */
export function rutasDeReportes(): FastifyPluginAsync {
  const casos = casosDeUso(dependenciasDeReportes());
  return rutasReportes(new ReportesControlador(casos), excelDeReportes(casos));
}
