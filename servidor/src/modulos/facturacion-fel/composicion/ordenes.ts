import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import { crearArchivosXml } from '../../core/archivos/infraestructura/documentos-protegidos.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { CancelarSolicitud } from '../aplicacion/casos-uso/solicitudes/cancelar-solicitud.js';
import { ObtenerEstadoDeSolicitud } from '../aplicacion/casos-uso/solicitudes/obtener-estado.js';
import { SolicitarAnulacion } from '../aplicacion/casos-uso/solicitudes/solicitar-anulacion.js';
import { SolicitarEmision } from '../aplicacion/casos-uso/solicitudes/solicitar-emision.js';
import { PreparadorDeDocumento } from '../aplicacion/preparar-documento.js';
import { HistorialFiscalDrizzle } from '../infraestructura/persistencia/historial-fiscal.drizzle.js';
import { RepositorioDeConexionesDrizzle } from '../infraestructura/persistencia/repositorio-de-conexiones.drizzle.js';
import { RepositorioDeResolucionesDrizzle } from '../infraestructura/persistencia/repositorio-de-resoluciones.drizzle.js';
import { RepositorioDeSolicitudesDrizzle } from '../infraestructura/persistencia/repositorio-de-solicitudes.drizzle.js';
import { NitDeLaEmpresaDrizzle } from '../infraestructura/servicios-de-conexion.js';
import { LectorDeXmlConXmldom } from '../infraestructura/xml/lector-de-xml.xmldom.js';
import { despertadorDelEnvio as despertador } from './despertador.js';

export function casosDeSolicitudes({ unidadDeTrabajo, auditoria }: DependenciasCompartidas) {
  const lector = new LectorDeXmlConXmldom();
  const solicitudes = new RepositorioDeSolicitudesDrizzle();
  const conexiones = new RepositorioDeConexionesDrizzle();
  const preparador = new PreparadorDeDocumento({
    historial: new HistorialFiscalDrizzle(),
    resoluciones: new RepositorioDeResolucionesDrizzle(),
    lector,
  });
  const comunes = { unidadDeTrabajo, solicitudes, conexiones, despertador };
  return {
    emitir: new SolicitarEmision({ ...comunes, nit: new NitDeLaEmpresaDrizzle(), preparador }),
    anular: new SolicitarAnulacion({ ...comunes, archivos: crearArchivosXml(), lector }),
    cancelar: new CancelarSolicitud({ unidadDeTrabajo, solicitudes, auditoria }),
    estado: new ObtenerEstadoDeSolicitud({ unidadDeTrabajo, solicitudes }),
  };
}

/** Las órdenes que da Factura electrónica a los módulos que emiten. */
export function atenderOrdenes(compartidas: DependenciasCompartidas): void {
  const { emitir, anular, cancelar, estado } = casosDeSolicitudes(compartidas);
  const modulo = 'facturacion-fel';
  mediador.atender(modulo, 'facturacion-fel.solicitar_emision', (datos, operador) => emitir.ejecutar(operador, datos));
  mediador.atender(modulo, 'facturacion-fel.solicitar_anulacion', (datos, operador) =>
    anular.ejecutar(operador, datos),
  );
  mediador.atender(modulo, 'facturacion-fel.cancelar', (datos, operador) => cancelar.ejecutar(operador, datos));
  mediador.atender(modulo, 'facturacion-fel.estado', (datos, operador) => estado.ejecutar(operador, datos));
}
