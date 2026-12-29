import { crearArchivosXml } from '../../core/archivos/infraestructura/documentos-protegidos.js';
import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import { ClienteHttpsSaliente } from '../../core/compartido/infraestructura/cliente-http-saliente.https.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { mediador } from '../../core/mediador/contexto.js';
import { cifradorDeSecretos as cifrador } from '../../core/secretos/contexto.js';
import type { DependenciasDelMotor } from '../aplicacion/motor/dependencias.js';
import { CertificadoresDeLaInstalacion } from '../infraestructura/certificadores/certificadores-de-la-instalacion.js';
import { crearCertificadores } from '../infraestructura/certificadores/indice.js';
import { RepositorioDeConexionesDrizzle } from '../infraestructura/persistencia/repositorio-de-conexiones.drizzle.js';
import { RepositorioDelEnvioDrizzle } from '../infraestructura/persistencia/repositorio-del-envio.drizzle.js';
import { NitDeLaEmpresaDrizzle } from '../infraestructura/servicios-de-conexion.js';
import {
  AvisoAlDuenoPorMediador,
  PdfDeFacturaProtegido,
  PoliticaDeEnvioEnConfiguracion,
} from '../infraestructura/servicios-del-envio.js';
import { LectorDeXmlConXmldom } from '../infraestructura/xml/lector-de-xml.xmldom.js';

/** Las piezas reales del motor; las pruebas cambian una por el constructor. */
export function dependenciasDelMotor(
  compartidas: DependenciasCompartidas,
  alFallar: DependenciasDelMotor['alFallar'],
): DependenciasDelMotor {
  const { unidadDeTrabajo, auditoria, documentos } = compartidas;
  const programados = crearCertificadores(new ClienteHttpsSaliente());
  return {
    unidadDeTrabajo,
    auditoria,
    cifrador,
    alFallar,
    envio: new RepositorioDelEnvioDrizzle(),
    conexiones: new RepositorioDeConexionesDrizzle(),
    certificadores: new CertificadoresDeLaInstalacion(programados, configuracion.lector),
    nit: new NitDeLaEmpresaDrizzle(),
    politica: new PoliticaDeEnvioEnConfiguracion(configuracion.lector),
    archivos: crearArchivosXml(),
    lector: new LectorDeXmlConXmldom(),
    dueno: new AvisoAlDuenoPorMediador(mediador),
    pdf: new PdfDeFacturaProtegido({ documentos, unidadDeTrabajo }),
  };
}
