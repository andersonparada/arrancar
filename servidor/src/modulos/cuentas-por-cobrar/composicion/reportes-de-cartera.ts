import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { ReporteDeAntiguedad } from '../aplicacion/casos-uso/reportes-de-cartera/reporte-de-antiguedad.js';
import { ReporteDeEstadoDeCuentaDelCliente } from '../aplicacion/casos-uso/reportes-de-cartera/reporte-de-estado-de-cuenta.js';
import {
  ReporteDeDocumentosPorVencer,
  ReporteDeSaldosAFavor,
  ReporteDeSaldosPorCliente,
} from '../aplicacion/casos-uso/reportes-de-cartera/reportes-al-corte.js';
import { ReporteDeAnticiposSinFactura } from '../aplicacion/casos-uso/reportes-de-cartera/reporte-de-anticipos-sin-factura.js';
import {
  ReporteDeCastigos,
  ReporteDeCobrosRealizados,
} from '../aplicacion/casos-uso/reportes-de-cartera/reportes-del-periodo.js';
import { excelDeReporte, type HojaDeReporte } from '../http/excel-de-reporte-de-cartera.js';
import {
  hojaDeAntiguedad,
  hojaDePorVencer,
  hojaDeSaldosAFavor,
  hojaDeSaldosPorCliente,
} from '../http/hojas-al-corte.js';
import { hojaDeAnticipos } from '../http/hoja-de-anticipos.js';
import { hojaDeCastigos, hojaDeCobrosRealizados, hojaDeEstadoDeCuenta } from '../http/hojas-del-periodo.js';
import {
  esquemaAlCorte,
  esquemaDeAnticipos,
  esquemaDeAntiguedad,
  esquemaDeCobrosRealizados,
  esquemaDeEstadoDeCuenta,
  esquemaDelPeriodo,
  esquemaDePorVencer,
} from '../http/reportes-de-cartera.esquemas-http.js';
import { rutasDeReportesDeCartera, type ReporteDeCartera } from '../http/reportes-de-cartera.rutas.js';
import { ConsultasDeReportesDeCarteraDrizzle } from '../infraestructura/persistencia/consultas-de-reportes-de-cartera.drizzle.js';
import { EntornoDelCobroEnElSistema } from '../infraestructura/entorno-y-configuracion-del-cobro.js';
import { ReferenciasDeFormaDrizzle } from '../infraestructura/persistencia/referencias-de-forma.drizzle.js';
import { ReportesDeCarteraEnConfiguracion } from '../infraestructura/reportes-de-cartera-en-configuracion.js';
import { guardiaDeFunciones } from './funciones.js';

interface Definicion<Filtro, Salida> {
  ruta: string;
  nombre: string;
  filtro: z.ZodType<Filtro>;
  caso: { ejecutar(operador: Operador, entrada: Filtro): Promise<Salida> };
  hoja: (salida: Salida) => HojaDeReporte;
  fecha: ReporteDeCartera['fecha'];
  /** Lo que el Excel pide además de la pantalla (sin tope de líneas y con los pares entre clases). */
  alExportar?: { sinTope: boolean; conPares?: boolean };
}

/** La pantalla y el Excel de un reporte salen del mismo caso de uso, con el mismo filtro. */
function reporte<Filtro, Salida>(definicion: Definicion<Filtro, Salida>): ReporteDeCartera {
  const { ruta, nombre, filtro, caso, hoja, fecha, alExportar } = definicion;
  return {
    ruta,
    filtro,
    fecha,
    consultar: (solicitud: FastifyRequest) => caso.ejecutar(operadorDe(solicitud), solicitud.query as Filtro),
    excel: excelDeReporte<Filtro>(nombre, async (operador, pedido) =>
      hoja(await caso.ejecutar(operador, { ...pedido, ...alExportar })),
    ),
  };
}

function base() {
  const { reloj } = dependenciasCompartidas();
  return { guardia: guardiaDeFunciones(), reloj, consultas: new ConsultasDeReportesDeCarteraDrizzle() };
}

function reportesAlCorte(dependencias: ReturnType<typeof base>): ReporteDeCartera[] {
  const antiguedad = new ReporteDeAntiguedad({
    ...dependencias,
    configuracion: new ReportesDeCarteraEnConfiguracion(),
  });
  const saldos = { filtro: esquemaAlCorte, fecha: 'corte' as const };
  return [
    reporte({
      ...{ ruta: 'antiguedad', nombre: 'Antigüedad de saldos', fecha: 'corte' },
      ...{ filtro: esquemaDeAntiguedad, caso: antiguedad, hoja: hojaDeAntiguedad },
    }),
    reporte({
      ...{ ...saldos, ruta: 'saldos-por-cliente', nombre: 'Saldos por cliente' },
      ...{ caso: new ReporteDeSaldosPorCliente(dependencias), hoja: hojaDeSaldosPorCliente },
    }),
    reporte({
      ...{ ruta: 'documentos-por-vencer', nombre: 'Documentos por vencer', fecha: 'corte' },
      ...{ filtro: esquemaDePorVencer, caso: new ReporteDeDocumentosPorVencer(dependencias), hoja: hojaDePorVencer },
    }),
    reporte({
      ...{ ...saldos, ruta: 'saldos-a-favor', nombre: 'Saldos a favor de clientes' },
      ...{ caso: new ReporteDeSaldosAFavor(dependencias), hoja: hojaDeSaldosAFavor },
    }),
  ];
}

function reportesDelPeriodo(dependencias: ReturnType<typeof base>): ReporteDeCartera[] {
  return [
    reporte({
      ...{ ruta: 'estado-de-cuenta', nombre: 'Estado de cuenta', fecha: 'hasta', filtro: esquemaDeEstadoDeCuenta },
      ...{ caso: new ReporteDeEstadoDeCuentaDelCliente(dependencias), hoja: hojaDeEstadoDeCuenta },
      alExportar: { sinTope: true, conPares: true },
    }),
    reporte({
      ...{ ruta: 'cobros-realizados', nombre: 'Cobros realizados', fecha: 'hasta', filtro: esquemaDeCobrosRealizados },
      ...{
        caso: new ReporteDeCobrosRealizados({ ...dependencias, entorno: new EntornoDelCobroEnElSistema() }),
        hoja: hojaDeCobrosRealizados,
      },
      alExportar: { sinTope: true },
    }),
    reporte({
      ...{ ruta: 'castigos', nombre: 'Castigos y recuperaciones', fecha: 'hasta', filtro: esquemaDelPeriodo },
      ...{ caso: new ReporteDeCastigos(dependencias), hoja: hojaDeCastigos },
    }),
  ];
}

function reporteDeAnticipos(dependencias: ReturnType<typeof base>): ReporteDeCartera {
  const inscripcion = new ReferenciasDeFormaDrizzle();
  return reporte({
    ...{ ruta: 'anticipos-de-servicio-vencidos', nombre: 'Anticipos sin factura', fecha: 'corte' },
    ...{ filtro: esquemaDeAnticipos, caso: new ReporteDeAnticiposSinFactura({ ...dependencias, inscripcion }) },
    hoja: hojaDeAnticipos,
  });
}

/** Raíz de composición de los reportes de cartera (CXC-7): solo lectura, con Excel y límite de solicitudes. */
export function rutasDeReportesDeCarteraComponidas(): FastifyPluginAsync {
  const dependencias = base();
  return rutasDeReportesDeCartera([
    ...reportesAlCorte(dependencias),
    ...reportesDelPeriodo(dependencias),
    reporteDeAnticipos(dependencias),
  ]);
}
