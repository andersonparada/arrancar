import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { VerBalanceGeneral } from '../aplicacion/casos-uso/estados/ver-balance-general.js';
import { VerEstadoDeResultados } from '../aplicacion/casos-uso/estados/ver-estado-de-resultados.js';
import { ExportadorDeReportes } from '../aplicacion/casos-uso/exportacion/exportador-de-reportes.js';
import { ExportarBalanceDeComprobacion } from '../aplicacion/casos-uso/exportacion/exportar-balance-de-comprobacion.js';
import { ExportarBalanceGeneral } from '../aplicacion/casos-uso/exportacion/exportar-balance-general.js';
import { ExportarDiario } from '../aplicacion/casos-uso/exportacion/exportar-diario.js';
import { ExportarEstadoDeResultados } from '../aplicacion/casos-uso/exportacion/exportar-estado-de-resultados.js';
import { ExportarMayor } from '../aplicacion/casos-uso/exportacion/exportar-mayor.js';
import { VerBalanceDeComprobacion } from '../aplicacion/casos-uso/reportes/ver-balance-de-comprobacion.js';
import { VerDiario } from '../aplicacion/casos-uso/reportes/ver-diario.js';
import { VerMayor } from '../aplicacion/casos-uso/reportes/ver-mayor.js';
import { ExportacionControlador } from '../http/exportacion.controlador.js';
import { rutasExportacion } from '../http/exportacion.rutas.js';
import { EscritorDeHojaExceljs } from '../infraestructura/escritor-de-hoja.exceljs.js';
import { IdentidadDeLaEmpresaEnMediador } from '../infraestructura/identidad-de-la-empresa-en-mediador.js';
import { ConsultasDeSaldosDrizzle } from '../infraestructura/persistencia/consultas-de-saldos.drizzle.js';
import { ConsultasDelDiarioDrizzle } from '../infraestructura/persistencia/consultas-del-diario.drizzle.js';
import { dependenciasDeEstados } from './estados.js';

/** Raíz de composición del Excel de los reportes: los mismos casos de lectura de las pantallas y un escritor. */
export function rutasDeExportacion() {
  const compartidas = dependenciasCompartidas();
  const exportador = new ExportadorDeReportes({
    identidad: new IdentidadDeLaEmpresaEnMediador(),
    escritor: new EscritorDeHojaExceljs(),
    reloj: compartidas.reloj,
  });
  const lectura = { unidadDeTrabajo: compartidas.unidadDeTrabajo, saldos: new ConsultasDeSaldosDrizzle() };
  const diario = new VerDiario({ ...lectura, diario: new ConsultasDelDiarioDrizzle() });
  const estados = dependenciasDeEstados();
  return rutasExportacion(
    new ExportacionControlador({
      diario: new ExportarDiario(diario, exportador),
      mayor: new ExportarMayor(new VerMayor(lectura), exportador),
      balance: new ExportarBalanceDeComprobacion(new VerBalanceDeComprobacion(lectura), exportador),
      balanceGeneral: new ExportarBalanceGeneral(new VerBalanceGeneral(estados), exportador),
      resultados: new ExportarEstadoDeResultados(new VerEstadoDeResultados(estados), exportador),
    }),
  );
}
