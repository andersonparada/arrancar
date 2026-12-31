import { crearArchivosXml } from '../../core/archivos/infraestructura/documentos-protegidos.js';
import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import { ClienteHttpsSaliente } from '../../core/compartido/infraestructura/cliente-http-saliente.https.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { CancelarSolicitud } from '../aplicacion/casos-uso/solicitudes/cancelar-solicitud.js';
import { ResolverRechazada } from '../aplicacion/casos-uso/solicitudes/resolver-rechazada.js';
import { CerrarSolicitudDelDocumento } from '../aplicacion/casos-uso/solicitudes/cerrar-solicitud-del-documento.js';
import { EmitirDeNuevo } from '../aplicacion/casos-uso/solicitudes/emitir-de-nuevo.js';
import { EnviarFacturaDePrueba } from '../aplicacion/casos-uso/solicitudes/enviar-factura-de-prueba.js';
import { ObtenerEstadoDeSolicitud } from '../aplicacion/casos-uso/solicitudes/obtener-estado.js';
import { SolicitarAnulacion } from '../aplicacion/casos-uso/solicitudes/solicitar-anulacion.js';
import { SolicitarEmision } from '../aplicacion/casos-uso/solicitudes/solicitar-emision.js';
import { PreparadorDeDocumento } from '../aplicacion/preparar-documento.js';
import { CertificadoresDeLaInstalacion } from '../infraestructura/certificadores/certificadores-de-la-instalacion.js';
import { crearCertificadores } from '../infraestructura/certificadores/indice.js';
import { HistorialFiscalDrizzle } from '../infraestructura/persistencia/historial-fiscal.drizzle.js';
import { RepositorioDeConexionesDrizzle } from '../infraestructura/persistencia/repositorio-de-conexiones.drizzle.js';
import { RepositorioDeResolucionesDrizzle } from '../infraestructura/persistencia/repositorio-de-resoluciones.drizzle.js';
import { RepositorioDeSolicitudesDrizzle } from '../infraestructura/persistencia/repositorio-de-solicitudes.drizzle.js';
import { NitDeLaEmpresaDrizzle, nombreDeLaEmpresaEnCurso } from '../infraestructura/servicios-de-conexion.js';
import { LectorDeXmlConXmldom } from '../infraestructura/xml/lector-de-xml.xmldom.js';
import { despertadorDelEnvio as despertador } from './despertador.js';

/** Lo que comparten los casos de uso que encolan. */
function piezas() {
  const lector = new LectorDeXmlConXmldom();
  const solicitudes = new RepositorioDeSolicitudesDrizzle();
  const conexiones = new RepositorioDeConexionesDrizzle();
  const historial = new HistorialFiscalDrizzle();
  const resoluciones = new RepositorioDeResolucionesDrizzle();
  const preparador = new PreparadorDeDocumento({ historial, resoluciones, lector });
  return { lector, solicitudes, conexiones, historial, preparador, nit: new NitDeLaEmpresaDrizzle() };
}

export function casosDeSolicitudes({ unidadDeTrabajo, auditoria }: DependenciasCompartidas) {
  const { lector, ...resto } = piezas();
  const programados = crearCertificadores(new ClienteHttpsSaliente());
  const certificadores = new CertificadoresDeLaInstalacion(programados, configuracion.lector);
  const comunes = { ...resto, unidadDeTrabajo, despertador };
  const { solicitudes } = resto;
  const emitir = new SolicitarEmision(comunes);
  return {
    emitir,
    emitirDeNuevo: new EmitirDeNuevo({ unidadDeTrabajo, solicitudes, emitir }),
    anular: new SolicitarAnulacion({ ...comunes, archivos: crearArchivosXml(), lector }),
    cancelar: new CancelarSolicitud({ unidadDeTrabajo, solicitudes, auditoria }),
    cerrarDelDocumento: new CerrarSolicitudDelDocumento({ unidadDeTrabajo, solicitudes, auditoria }),
    resolverRechazada: new ResolverRechazada({ unidadDeTrabajo, solicitudes }),
    estado: new ObtenerEstadoDeSolicitud({ unidadDeTrabajo, solicitudes }),
    prueba: new EnviarFacturaDePrueba({
      ...comunes,
      certificadores,
      nombreDeLaEmpresa: nombreDeLaEmpresaEnCurso,
      ahora: () => new Date(),
    }),
  };
}
