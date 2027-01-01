import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { KardexDelArticulo } from '../aplicacion/casos-uso/movimientos/kardex-del-articulo.js';
import type { CasoDeReporte, DependenciasDeReportes } from '../aplicacion/reportes/dependencias-de-reportes.js';
import { ExportarReporte } from '../aplicacion/reportes/exportar-reporte.js';
import { ReporteDeAjustesYFaltantes } from '../aplicacion/reportes/reporte-de-ajustes-y-faltantes.js';
import { ReporteDeArticulosPorVencer } from '../aplicacion/reportes/reporte-de-articulos-por-vencer.js';
import { ReporteDeConsumosPorDestino } from '../aplicacion/reportes/reporte-de-consumos-por-destino.js';
import { ReporteDeCuadreDelKardex } from '../aplicacion/reportes/reporte-de-cuadre-del-kardex.js';
import { ReporteDeLoConsumidoSinFactura } from '../aplicacion/reportes/reporte-de-lo-consumido-sin-factura.js';
import { ReporteDeLoRecibidoSinFactura } from '../aplicacion/reportes/reporte-de-lo-recibido-sin-factura.js';
import { ReporteDeFaltantesEnConteos } from '../aplicacion/reportes/reporte-de-faltantes-en-conteos.js';
import { ReporteDeExistenciasValuadas } from '../aplicacion/reportes/reporte-de-existencias-valuadas.js';
import { ReporteDeKardex } from '../aplicacion/reportes/reporte-de-kardex.js';
import { ReporteDeRotacion } from '../aplicacion/reportes/reporte-de-rotacion.js';
import { ReporteDelLibroDeInventarios } from '../aplicacion/reportes/reporte-del-libro.js';
import { ReporteSemestral } from '../aplicacion/reportes/reporte-semestral.js';
import { ReportesControlador, type CasosDeUnReporte } from '../http/reportes.controlador.js';
import type { ClaveDeReporteHttp } from '../http/reportes.esquemas-http.js';
import { rutasDeReportes } from '../http/reportes.rutas.js';
import { DiasDeAvisoEnConfiguracion } from '../infraestructura/dias-de-aviso-en-configuracion.js';
import { EscritorDeReporteExceljs } from '../infraestructura/escritor-de-reporte.exceljs.js';
import { AlmacenDelKardexDrizzle } from '../infraestructura/persistencia/almacen-del-kardex.drizzle.js';
import { LecturasDeLoSinFacturaDrizzle } from '../infraestructura/persistencia/lecturas-de-lo-sin-factura.drizzle.js';
import { RepositorioDeMetodosDrizzle } from '../infraestructura/persistencia/repositorio-de-metodos.drizzle.js';
import { ProcesosEnMediador } from '../infraestructura/procesos-en-mediador.js';
import { ConsultasDelKardexDrizzle } from '../infraestructura/persistencia/consultas-del-kardex.drizzle.js';
import { LecturasDeCuadreDrizzle } from '../infraestructura/persistencia/lecturas-de-cuadre.drizzle.js';
import { LecturasDeExistenciasValuadasDrizzle } from '../infraestructura/persistencia/lecturas-de-existencias-valuadas.drizzle.js';
import { LecturasDeFaltantesEnConteosDrizzle } from '../infraestructura/persistencia/lecturas-de-faltantes-en-conteos.drizzle.js';
import { LecturasDeLibroYSemestralDrizzle } from '../infraestructura/persistencia/lecturas-de-libro-y-semestral.drizzle.js';
import { CorreccionesDePesoEnMediador } from '../infraestructura/correcciones-de-peso-en-mediador.js';
import {
  LecturasDeAjustesDelReporteDrizzle,
  LecturasDeConsumosDrizzle,
  LecturasDeVencimientosDrizzle,
} from '../infraestructura/persistencia/lecturas-de-periodo.drizzle.js';
import { LecturasDeRotacionDrizzle } from '../infraestructura/persistencia/lecturas-de-rotacion.drizzle.js';
import { RepositorioDeCierresDrizzle } from '../infraestructura/persistencia/repositorio-de-cierres.drizzle.js';

function dependenciasDeReportes(): DependenciasDeReportes {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    reloj: compartidas.reloj,
    cierres: new RepositorioDeCierresDrizzle(),
    existenciasValuadas: new LecturasDeExistenciasValuadasDrizzle(),
    vencimientos: new LecturasDeVencimientosDrizzle(),
    rotacion: new LecturasDeRotacionDrizzle(),
    consumos: new LecturasDeConsumosDrizzle(),
    ajustes: new LecturasDeAjustesDelReporteDrizzle(),
    faltantesEnConteos: new LecturasDeFaltantesEnConteosDrizzle(),
    cuadre: new LecturasDeCuadreDrizzle(),
    libro: new LecturasDeLibroYSemestralDrizzle(),
    diasDeAviso: new DiasDeAvisoEnConfiguracion(),
    correccionesDePeso: new CorreccionesDePesoEnMediador(),
  };
}

/** Cada reporte con su Excel: el mismo reporte, escrito por el mismo escritor. */
function casosDe(reporte: CasoDeReporte<never>, escritor: EscritorDeReporteExceljs): CasosDeUnReporte {
  return { ver: reporte, exportar: new ExportarReporte(reporte, escritor) };
}

function reportesDeLoSinFactura(): Pick<
  Record<ClaveDeReporteHttp, CasoDeReporte<never>>,
  'recibidoSinFactura' | 'consumidoSinFactura'
> {
  const { unidadDeTrabajo, reloj } = dependenciasCompartidas();
  const dependencias = {
    ...{ unidadDeTrabajo, reloj },
    sinFactura: new LecturasDeLoSinFacturaDrizzle(),
    almacen: new AlmacenDelKardexDrizzle(),
    metodos: new RepositorioDeMetodosDrizzle(),
    procesos: new ProcesosEnMediador(),
  };
  return {
    recibidoSinFactura: new ReporteDeLoRecibidoSinFactura(dependencias),
    consumidoSinFactura: new ReporteDeLoConsumidoSinFactura(dependencias),
  };
}

function reportesDe(dependencias: DependenciasDeReportes): Record<ClaveDeReporteHttp, CasoDeReporte<never>> {
  const kardex = new KardexDelArticulo({
    unidadDeTrabajo: dependencias.unidadDeTrabajo,
    consultas: new ConsultasDelKardexDrizzle(),
  });
  return {
    kardex: new ReporteDeKardex(kardex),
    existenciasValuadas: new ReporteDeExistenciasValuadas(dependencias),
    semestral: new ReporteSemestral(dependencias),
    libroDeInventarios: new ReporteDelLibroDeInventarios(dependencias),
    articulosPorVencer: new ReporteDeArticulosPorVencer(dependencias),
    rotacion: new ReporteDeRotacion(dependencias),
    consumosPorDestino: new ReporteDeConsumosPorDestino(dependencias),
    ajustesYFaltantes: new ReporteDeAjustesYFaltantes(dependencias),
    cuadreDelKardex: new ReporteDeCuadreDelKardex(dependencias),
    ...reportesDeLoSinFactura(),
    faltantesEnConteos: new ReporteDeFaltantesEnConteos(dependencias),
  };
}

/** Raíz de composición de los reportes de Inventarios (§13): solo lectura, cada uno con su Excel. */
export function rutasDeReportesDeInventarios() {
  const escritor = new EscritorDeReporteExceljs();
  const reportes = reportesDe(dependenciasDeReportes());
  const casos = Object.fromEntries(Object.entries(reportes).map(([clave, caso]) => [clave, casosDe(caso, escritor)]));
  return rutasDeReportes(new ReportesControlador(casos));
}
