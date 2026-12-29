import { crearArchivosXml } from '../../core/archivos/infraestructura/documentos-protegidos.js';
import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { ListarSolicitudes, ObtenerSolicitud } from '../aplicacion/casos-uso/bandeja/consultar-bandeja.js';
import { ReenviarSolicitud } from '../aplicacion/casos-uso/bandeja/reenviar-solicitud.js';
import { ReintentarSolicitud } from '../aplicacion/casos-uso/bandeja/reintentar-solicitud.js';
import { SubirXmlCertificado } from '../aplicacion/casos-uso/bandeja/subir-xml.js';
import { RepositorioDeBandejaDrizzle } from '../infraestructura/persistencia/repositorio-de-bandeja.drizzle.js';
import { RepositorioDeConexionesDrizzle } from '../infraestructura/persistencia/repositorio-de-conexiones.drizzle.js';
import { RepositorioDeSolicitudesDrizzle } from '../infraestructura/persistencia/repositorio-de-solicitudes.drizzle.js';
import { RepositorioDelEnvioDrizzle } from '../infraestructura/persistencia/repositorio-del-envio.drizzle.js';
import { PoliticaDeEnvioEnConfiguracion } from '../infraestructura/servicios-del-envio.js';
import { QuienesResuelvenEnIdentidad } from '../infraestructura/quienes-resuelven-en-identidad.js';
import { LectorDeXmlConXmldom } from '../infraestructura/xml/lector-de-xml.xmldom.js';
import { despertadorDelEnvio as despertador } from './despertador.js';

export function casosDeBandeja({ unidadDeTrabajo, auditoria }: DependenciasCompartidas) {
  const comunes = { unidadDeTrabajo, auditoria, despertador, bandeja: new RepositorioDeBandejaDrizzle() };
  return {
    listar: new ListarSolicitudes(comunes),
    obtener: new ObtenerSolicitud(comunes),
    reintentar: new ReintentarSolicitud(comunes),
    reenviar: new ReenviarSolicitud({
      ...comunes,
      solicitudes: new RepositorioDeSolicitudesDrizzle(),
      conexiones: new RepositorioDeConexionesDrizzle(),
      resuelven: new QuienesResuelvenEnIdentidad(),
      politica: new PoliticaDeEnvioEnConfiguracion(configuracion.lector),
    }),
    subirXml: new SubirXmlCertificado({
      ...comunes,
      envio: new RepositorioDelEnvioDrizzle(),
      conexiones: new RepositorioDeConexionesDrizzle(),
      resuelven: new QuienesResuelvenEnIdentidad(),
      archivos: crearArchivosXml(),
      lector: new LectorDeXmlConXmldom(),
    }),
  };
}
