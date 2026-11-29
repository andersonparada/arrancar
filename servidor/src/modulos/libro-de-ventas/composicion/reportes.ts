import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearLibroDeExcel } from '../../core/intercambio/contexto.js';
import {
  ConsultarReporte,
  ExportarReporte,
  type DependenciasDeReportes,
} from '../aplicacion/casos-uso/reportes/consultar-reporte.js';
import { debitoFiscal } from '../aplicacion/casos-uso/reportes/debito-fiscal.js';
import type { DefinicionDeReporte } from '../aplicacion/casos-uso/reportes/definicion-de-reporte.js';
import { retencionesRecibidas } from '../aplicacion/casos-uso/reportes/retenciones-recibidas.js';
import { retencionesSinConstancia } from '../aplicacion/casos-uso/reportes/retenciones-sin-constancia.js';
import { ventasDeActivosFijos } from '../aplicacion/casos-uso/reportes/ventas-de-activos-fijos.js';
import { ventasDelAnioDelPequenoContribuyente } from '../aplicacion/casos-uso/reportes/ventas-del-anio-del-pequeno-contribuyente.js';
import { ventasPorCliente } from '../aplicacion/casos-uso/reportes/ventas-por-cliente.js';
import { ventasPorConcepto } from '../aplicacion/casos-uso/reportes/ventas-por-concepto.js';
import type { ReportePublicado } from '../http/reportes.controlador.js';
import { rutasDeReportes } from '../http/reportes.rutas.js';
import { LimitesAnualesEnConfiguracion } from '../infraestructura/limites-anuales-en-configuracion.js';
import { ConsultasDeReportesDeRetencionesDrizzle } from '../infraestructura/persistencia/consultas-de-reportes-de-retenciones.drizzle.js';
import { ConsultasDeReportesDeVentasDrizzle } from '../infraestructura/persistencia/consultas-de-reportes-de-ventas.drizzle.js';

function publicar<P, A, D>(
  definicion: DefinicionDeReporte<P, A, D>,
  dependencias: DependenciasDeReportes,
): ReportePublicado {
  return {
    ruta: definicion.clave,
    consultar: new ConsultarReporte(dependencias, definicion),
    exportar: new ExportarReporte({ ...dependencias, excel: crearLibroDeExcel() }, definicion),
  };
}

/** Raíz de composición de los reportes de ventas (el libro del período tiene su propia ruta). */
export function rutasDeReportesComponidas() {
  const compartidas = dependenciasCompartidas();
  const dependencias: DependenciasDeReportes = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    reloj: compartidas.reloj,
    ventas: new ConsultasDeReportesDeVentasDrizzle(),
    retenciones: new ConsultasDeReportesDeRetencionesDrizzle(),
    limites: new LimitesAnualesEnConfiguracion(),
  };
  return rutasDeReportes([
    publicar(debitoFiscal, dependencias),
    publicar(retencionesRecibidas, dependencias),
    publicar(retencionesSinConstancia, dependencias),
    publicar(ventasPorCliente, dependencias),
    publicar(ventasPorConcepto, dependencias),
    publicar(ventasDeActivosFijos, dependencias),
    publicar(ventasDelAnioDelPequenoContribuyente, dependencias),
  ]);
}
