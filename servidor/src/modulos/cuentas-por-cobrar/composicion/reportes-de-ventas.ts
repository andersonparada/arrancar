import type { FastifyPluginAsync } from 'fastify';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import {
  GenerarReporteDeVentas,
  type DependenciasDeReportesDeVentas,
} from '../aplicacion/casos-uso/reportes-de-ventas/generar-reporte-de-ventas.js';
import type { DefinicionDeReporte } from '../aplicacion/reportes-de-ventas/definicion-de-reporte.js';
import { reportesDeAuditoria } from '../aplicacion/reportes-de-ventas/reportes-de-auditoria.js';
import { reportesDeFacturas } from '../aplicacion/reportes-de-ventas/reportes-de-facturas.js';
import { reportesDeCaja } from '../aplicacion/reportes-de-ventas/reportes-de-caja.js';
import { reportesDeVentas } from '../aplicacion/reportes-de-ventas/reportes-de-ventas.js';
import { rutasDeReportesDeVentas, type ReporteDeVentas } from '../http/reportes-de-ventas.rutas.js';
import { entradasDeAuditoria } from '../infraestructura/persistencia/reportes-de-ventas/auditoria-de-ventas.consulta.js';
import {
  consultasDeCajaParaReportes,
  consultasDeVentasParaReportes,
} from '../infraestructura/persistencia/reportes-de-ventas/consultas-de-reportes.drizzle.js';
import { consultasDeFacturasParaReportes } from '../infraestructura/persistencia/reportes-de-ventas/facturas-electronicas.consulta.js';
import { nombresDelFiltro } from '../infraestructura/persistencia/reportes-de-ventas/nombres-del-filtro.consulta.js';
import { ventanasDeFunciones } from '../infraestructura/persistencia/reportes-de-ventas/ventanas-de-funciones.consulta.js';
import { guardiaDeFunciones } from './funciones.js';
import { definicionesDePendientesDeFactura, responderVentasSinFacturaAlCerrar } from './pendientes-de-factura.js';

function reporte(definicion: DefinicionDeReporte, dependencias: DependenciasDeReportesDeVentas): ReporteDeVentas {
  const caso = new GenerarReporteDeVentas(definicion, dependencias);
  return {
    ruta: definicion.ruta,
    titulo: definicion.titulo,
    permiso: definicion.permisoDeLaRuta ?? 'reportes-de-ventas.ver',
    ejecutar: (operador, solicitud) => caso.ejecutar(operador, solicitud),
  };
}

/** La tasa es una sola para todo el sistema: la define Libro de compras. */
const tasaDeIva = async ({ cuentaId, empresaId }: Operador) =>
  String(await configuracion.lector.obtener<number>('libro-de-compras.iva.tasa', { cuentaId, empresaId }));

/** Raíz de composición de los reportes de ventas, caja y auditoría (VCJ-7). */
export function rutasDeReportesDeVentasComponidas(): FastifyPluginAsync {
  const dependencias: DependenciasDeReportesDeVentas = {
    guardia: guardiaDeFunciones(),
    reloj: dependenciasCompartidas().reloj,
    permisos: permisosDeUsuario,
    filtros: { nombres: nombresDelFiltro },
    modulos: new ModulosActivosDeLaCuentaEnRegistro(),
  };
  responderVentasSinFacturaAlCerrar();
  const definiciones = [
    ...definicionesDePendientesDeFactura(),
    ...reportesDeVentas(consultasDeVentasParaReportes(), tasaDeIva),
    ...reportesDeCaja(consultasDeCajaParaReportes()),
    ...reportesDeFacturas(consultasDeFacturasParaReportes()),
    ...reportesDeAuditoria({ entradas: entradasDeAuditoria, ventanas: ventanasDeFunciones }),
  ];
  return rutasDeReportesDeVentas(definiciones.map((definicion) => reporte(definicion, dependencias)));
}
