import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ConsultarPedidoPorLlegar } from '../aplicacion/casos-uso/reportes/consultar-pedido-por-llegar.js';
import { ConsultarReporteDeCompras } from '../aplicacion/casos-uso/reportes/consultar-reporte.js';
import { ExportarReporteDeCompras } from '../aplicacion/casos-uso/reportes/exportar-reporte.js';
import { ReportesControlador } from '../http/reportes.controlador.js';
import { rutasReportes } from '../http/reportes.rutas.js';
import { EscritorDeReporteDeComprasExceljs } from '../infraestructura/escritor-de-reporte.exceljs.js';
import { IdentidadDeLaEmpresaEnMediador } from '../infraestructura/identidad-de-la-empresa-en-mediador.js';
import { ConsultasDeReportesDrizzle } from '../infraestructura/persistencia/consultas-de-reportes.drizzle.js';

/** Raíz de composición de los reportes de órdenes y de lo que otros módulos preguntan de lo pedido. */
export function rutasDeReportesDeCompras() {
  const { unidadDeTrabajo, reloj } = dependenciasCompartidas();
  const dependencias = {
    ...{ unidadDeTrabajo, reloj, consultas: new ConsultasDeReportesDrizzle() },
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
  };
  const consultar = new ConsultarReporteDeCompras(dependencias);
  const exportar = new ExportarReporteDeCompras({
    consultar,
    identidad: new IdentidadDeLaEmpresaEnMediador(),
    escritor: new EscritorDeReporteDeComprasExceljs(),
  });
  const porLlegar = new ConsultarPedidoPorLlegar(dependencias);
  mediador.responder('compras', 'compras.pedido_por_llegar', async (_datos, operador) => ({
    filas: await porLlegar.ejecutar(operador),
  }));
  return rutasReportes(new ReportesControlador({ consultar, exportar }));
}
