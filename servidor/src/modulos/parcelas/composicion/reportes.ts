import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import type { DependenciasDeReportes } from '../aplicacion/casos-uso/reportes/dependencias-de-reportes.js';
import { ReporteDeCalendarioDeRentas } from '../aplicacion/casos-uso/reportes/reporte-de-calendario-de-rentas.js';
import { ReporteDeContratos } from '../aplicacion/casos-uso/reportes/reporte-de-contratos.js';
import { ReporteDeHistorialDeUsos } from '../aplicacion/casos-uso/reportes/reporte-de-historial-de-usos.js';
import { ReporteDeInmueblesYValores } from '../aplicacion/casos-uso/reportes/reporte-de-inmuebles-y-valores.js';
import { ReporteDeParcelasIncompletas } from '../aplicacion/casos-uso/reportes/reporte-de-parcelas-incompletas.js';
import { ReporteDeSuperficie } from '../aplicacion/casos-uso/reportes/reporte-de-superficie.js';
import {
  aFilasDeHistorialDeUsos,
  aFilasDeParcelasIncompletas,
  aFilasDeSuperficie,
  columnasDeHistorialDeUsos,
  columnasDeParcelasIncompletas,
  columnasDeSuperficie,
} from '../http/reportes-de-parcelas.columnas.js';
import {
  aFilasDeCalendarioDeRentas,
  aFilasDeContratos,
  columnasDeCalendarioDeRentas,
  columnasDeContratos,
} from '../http/reportes-de-contratos.columnas.js';
import { aFilasDeInmueblesYValores, columnasDeInmueblesYValores } from '../http/reportes-de-inmuebles.columnas.js';
import { ReportesControlador } from '../http/reportes.controlador.js';
import { rutasDeReportes, type ClaveDeReporte, type Intercambio } from '../http/reportes.rutas.js';
import { ConfiguracionDeParcelasEnConfiguracion } from '../infraestructura/configuracion-de-parcelas-en-configuracion.js';
import { ConsultasContratosDrizzle } from '../infraestructura/persistencia/consultas-contratos.drizzle.js';
import { ConsultasCuotasDrizzle } from '../infraestructura/persistencia/consultas-cuotas.drizzle.js';
import { LecturasDeReportesDeParcelasDrizzle } from '../infraestructura/persistencia/lecturas-de-reportes-de-parcelas.drizzle.js';
import { LecturasDeReportesDeTenenciaDrizzle } from '../infraestructura/persistencia/lecturas-de-reportes-de-tenencia.drizzle.js';

const noSeImporta = () => {
  throw new Error('Los reportes no se importan.');
};

/** El Excel de un reporte siempre lleva el filtro de la pantalla: las rutas lo validan antes. */
function conFiltro<Filtro>(filtro: Filtro | undefined): Filtro {
  if (filtro === undefined) throw new Error('El reporte necesita su filtro.');
  return filtro;
}

/** Cómo se llama el Excel de un reporte, qué columnas lleva y cómo pasa el reporte a filas. */
interface DescripcionDeExcel<Reporte, Fila> {
  nombre: string;
  columnas: Columna[];
  aFilas: (reporte: Reporte) => Fila[];
}

/** El Excel de un reporte con el mismo filtro que la pantalla. */
function intercambioDe<Reporte, Fila extends object, Filtro>(
  reporte: { ejecutar(operador: Operador, filtro: Filtro): Promise<Reporte> },
  descripcion: DescripcionDeExcel<Reporte, Fila>,
) {
  return crearIntercambio<Fila, never, Filtro>({
    nombre: descripcion.nombre,
    columnas: descripcion.columnas,
    validar: () => ({ errores: [] }),
    listar: async (operador, filtro) => descripcion.aFilas(await reporte.ejecutar(operador, conFiltro(filtro))),
    soloExportar: true,
    crear: noSeImporta,
  });
}

function dependenciasDeReportes(): DependenciasDeReportes {
  const { unidadDeTrabajo, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    reloj,
    configuracion: new ConfiguracionDeParcelasEnConfiguracion(),
    lecturasDeParcelas: new LecturasDeReportesDeParcelasDrizzle(),
    lecturasDeTenencia: new LecturasDeReportesDeTenenciaDrizzle(),
    consultasDeContratos: new ConsultasContratosDrizzle(),
    consultasDeCuotas: new ConsultasCuotasDrizzle(),
  };
}

function casosDeUso(dependencias: DependenciasDeReportes) {
  return {
    superficie: new ReporteDeSuperficie(dependencias),
    historialDeUsos: new ReporteDeHistorialDeUsos(dependencias),
    contratos: new ReporteDeContratos(dependencias),
    calendarioDeRentas: new ReporteDeCalendarioDeRentas(dependencias),
    inmueblesYValores: new ReporteDeInmueblesYValores(dependencias),
    parcelasIncompletas: new ReporteDeParcelasIncompletas(dependencias),
  };
}

const EXCEL = {
  superficie: { nombre: 'Superficie por localidad y uso', columnas: columnasDeSuperficie, aFilas: aFilasDeSuperficie },
  historialDeUsos: {
    nombre: 'Historial de usos',
    columnas: columnasDeHistorialDeUsos,
    aFilas: aFilasDeHistorialDeUsos,
  },
  contratos: { nombre: 'Contratos de tenencia', columnas: columnasDeContratos, aFilas: aFilasDeContratos },
  calendarioDeRentas: {
    nombre: 'Calendario de rentas',
    columnas: columnasDeCalendarioDeRentas,
    aFilas: aFilasDeCalendarioDeRentas,
  },
  inmueblesYValores: {
    nombre: 'Inmuebles y valores',
    columnas: columnasDeInmueblesYValores,
    aFilas: aFilasDeInmueblesYValores,
  },
  parcelasIncompletas: {
    nombre: 'Parcelas incompletas',
    columnas: columnasDeParcelasIncompletas,
    aFilas: aFilasDeParcelasIncompletas,
  },
};

function excelDeLosReportes(reportes: ReturnType<typeof casosDeUso>): Record<ClaveDeReporte, Intercambio> {
  return {
    superficie: intercambioDe(reportes.superficie, EXCEL.superficie),
    historialDeUsos: intercambioDe(reportes.historialDeUsos, EXCEL.historialDeUsos),
    contratos: intercambioDe(reportes.contratos, EXCEL.contratos),
    calendarioDeRentas: intercambioDe(reportes.calendarioDeRentas, EXCEL.calendarioDeRentas),
    inmueblesYValores: intercambioDe(reportes.inmueblesYValores, EXCEL.inmueblesYValores),
    parcelasIncompletas: intercambioDe(reportes.parcelasIncompletas, EXCEL.parcelasIncompletas),
  };
}

/** Raíz de composición de los reportes de Parcelas (solo lectura), cada uno con su Excel. */
export function rutasDeReportesDeParcelas() {
  const reportes = casosDeUso(dependenciasDeReportes());
  return rutasDeReportes(new ReportesControlador(reportes), excelDeLosReportes(reportes));
}
