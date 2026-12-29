import {
  crearArchivosXml,
  crearDocumentosProtegidos,
} from '../../core/archivos/infraestructura/documentos-protegidos.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioDeBandeja } from '../aplicacion/puertos/repositorio-de-bandeja.js';
import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { AbrirConstancia } from '../aplicacion/casos-uso/bandeja/abrir-constancia.js';
import { ConfirmarAnulacionConConstancia } from '../aplicacion/casos-uso/bandeja/confirmar-anulacion.js';
import { ConsultarAviso } from '../aplicacion/casos-uso/bandeja/consultar-aviso.js';
import { ListarSolicitudes, ObtenerSolicitud } from '../aplicacion/casos-uso/bandeja/consultar-bandeja.js';
import { ReenviarSolicitud } from '../aplicacion/casos-uso/bandeja/reenviar-solicitud.js';
import { RegistrarEnSuMes } from '../aplicacion/casos-uso/bandeja/registrar-en-su-mes.js';
import { ReintentarSolicitud } from '../aplicacion/casos-uso/bandeja/reintentar-solicitud.js';
import { SubirXmlCertificado } from '../aplicacion/casos-uso/bandeja/subir-xml.js';
import { DescriptorDeDocumentosEnMediador } from '../infraestructura/descriptor-de-documentos-en-mediador.js';
import { RepositorioDeBandejaDrizzle } from '../infraestructura/persistencia/repositorio-de-bandeja.drizzle.js';
import { RepositorioDeConexionesDrizzle } from '../infraestructura/persistencia/repositorio-de-conexiones.drizzle.js';
import { RepositorioDeSolicitudesDrizzle } from '../infraestructura/persistencia/repositorio-de-solicitudes.drizzle.js';
import { RepositorioDelEnvioDrizzle } from '../infraestructura/persistencia/repositorio-del-envio.drizzle.js';
import { PoliticaDeEnvioEnConfiguracion } from '../infraestructura/servicios-del-envio.js';
import { QuienesResuelvenEnIdentidad } from '../infraestructura/quienes-resuelven-en-identidad.js';
import { LectorDeXmlConXmldom } from '../infraestructura/xml/lector-de-xml.xmldom.js';
import { despertadorDelEnvio as despertador } from './despertador.js';

type DependenciasDeSubida = ConstructorParameters<typeof SubirXmlCertificado>[0];

const consultorDelAviso = (comunes: { unidadDeTrabajo: UnidadDeTrabajo; bandeja: RepositorioDeBandeja }) =>
  new ConsultarAviso({
    ...comunes,
    conexiones: new RepositorioDeConexionesDrizzle(),
    minutosPendiente: (operador) =>
      configuracion.lector.obtener<number>('facturacion-fel.avisos.minutos_pendiente', operador),
  });

const subidorDeXml = (comunes: Omit<DependenciasDeSubida, 'envio' | 'conexiones' | 'archivos' | 'lector'>) =>
  new SubirXmlCertificado({
    ...comunes,
    envio: new RepositorioDelEnvioDrizzle(),
    conexiones: new RepositorioDeConexionesDrizzle(),
    archivos: crearArchivosXml(),
    lector: new LectorDeXmlConXmldom(),
  });

const abridorDeConstancias = (comunes: { unidadDeTrabajo: UnidadDeTrabajo; bandeja: RepositorioDeBandeja }) =>
  new AbrirConstancia({
    ...comunes,
    conexiones: new RepositorioDeConexionesDrizzle(),
    documentos: crearDocumentosProtegidos(),
  });

type DependenciasDeConfirmar = ConstructorParameters<typeof ConfirmarAnulacionConConstancia>[0];

const confirmadorDeAnulaciones = (comunes: Omit<DependenciasDeConfirmar, 'envio' | 'conexiones' | 'constancias'>) =>
  new ConfirmarAnulacionConConstancia({
    ...comunes,
    envio: new RepositorioDelEnvioDrizzle(),
    conexiones: new RepositorioDeConexionesDrizzle(),
    constancias: crearDocumentosProtegidos(),
  });

export function casosDeBandeja({ unidadDeTrabajo, auditoria }: DependenciasCompartidas) {
  const comunes = { unidadDeTrabajo, auditoria, despertador, bandeja: new RepositorioDeBandejaDrizzle() };
  const resuelven = new QuienesResuelvenEnIdentidad();
  const politica = new PoliticaDeEnvioEnConfiguracion(configuracion.lector);
  const conReglas = { ...comunes, resuelven, politica, documentos: new DescriptorDeDocumentosEnMediador() };
  return {
    listar: new ListarSolicitudes(conReglas),
    obtener: new ObtenerSolicitud(conReglas),
    aviso: consultorDelAviso(comunes),
    reintentar: new ReintentarSolicitud(comunes),
    registrarEnSuMes: new RegistrarEnSuMes(comunes),
    reenviar: new ReenviarSolicitud({
      ...conReglas,
      solicitudes: new RepositorioDeSolicitudesDrizzle(),
      conexiones: new RepositorioDeConexionesDrizzle(),
    }),
    subirXml: subidorDeXml({ ...comunes, resuelven }),
    confirmarAnulacion: confirmadorDeAnulaciones({ ...comunes, resuelven }),
    constancia: abridorDeConstancias(comunes),
  };
}
