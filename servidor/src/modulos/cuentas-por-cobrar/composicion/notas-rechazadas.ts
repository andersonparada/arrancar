import type { FastifyPluginAsync } from 'fastify';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDeNotasRechazadas } from '../aplicacion/apoyo/notas-rechazadas/dependencias.js';
import { AnotarLaNotaQueReemplaza } from '../aplicacion/casos-uso/notas-rechazadas/anotar-la-nota-que-reemplaza.js';
import { AnotarRechazoDeNota } from '../aplicacion/casos-uso/notas-rechazadas/anotar-rechazo-de-nota.js';
import { ConsultarNotasRechazadas } from '../aplicacion/casos-uso/notas-rechazadas/consultar-notas-rechazadas.js';
import { DecidirNotaRechazada } from '../aplicacion/casos-uso/notas-rechazadas/decidir-nota-rechazada.js';
import { EmitirOtraNota } from '../aplicacion/casos-uso/notas-rechazadas/emitir-otra-nota.js';
import { rutasDeNotasRechazadas } from '../http/notas-rechazadas.rutas.js';
import { AjustesDeFacturasEnConfiguracion } from '../infraestructura/ajustes-de-facturas-en-configuracion.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { OrdenesDeFacturaEnMediador } from '../infraestructura/ordenes-de-facturas-en-mediador.js';
import { OrdenesDeNotasRechazadasEnMediador } from '../infraestructura/ordenes-de-notas-rechazadas-en-mediador.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { CertificacionesDeVentasDrizzle } from '../infraestructura/persistencia/certificaciones-de-ventas.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { LecturasDeNotasRechazadasDrizzle } from '../infraestructura/persistencia/lecturas-de-notas-rechazadas.drizzle.js';
import { NotasDeVentaDrizzle } from '../infraestructura/persistencia/notas-de-venta.drizzle.js';
import { NotasRechazadasDrizzle } from '../infraestructura/persistencia/notas-rechazadas.drizzle.js';
import { RepositorioDeDevolucionesDeVentaDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones-de-venta.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { TramitesFelDrizzle } from '../infraestructura/persistencia/tramites-fel.drizzle.js';
import { anulacionPorAviso, liberadorDelCargo } from './documentos.js';
import { guardiaDeFunciones } from './funciones.js';

const autorizaciones = () => ({
  autorizaciones: new AutorizacionesDeCajaDrizzle(),
  accesos: new ConsultasDeAccesosACajasDrizzle(),
  autorizantes: new ConsultasDeAutorizantesDrizzle(),
  permisosDeUsuario,
});

function dependencias(): DependenciasDeNotasRechazadas {
  const { auditoria, reloj, unidadDeTrabajo, publicadorDeEventos } = dependenciasCompartidas();
  return {
    ...{ auditoria, reloj, unidadDeTrabajo, publicadorDeEventos, ahora: () => new Date() },
    ...autorizaciones(),
    guardia: guardiaDeFunciones(),
    modulos: new ModulosDeLaCertificacionEnRegistro(),
    rechazadas: new NotasRechazadasDrizzle(),
    lecturas: new LecturasDeNotasRechazadasDrizzle(),
    ordenes: new OrdenesDeNotasRechazadasEnMediador(),
    libro: new OrdenesDeFacturaEnMediador(),
    certificaciones: new CertificacionesDeVentasDrizzle(),
    ventas: new RepositorioDeDevolucionesDeVentaDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(),
    carteraPorAnular: anulacionPorAviso(auditoria),
    liberador: liberadorDelCargo(auditoria),
    notas: new NotasDeVentaDrizzle(),
    tramites: new TramitesFelDrizzle(),
    ajustes: new AjustesDeFacturasEnConfiguracion(),
  };
}

/** Lo que atiende los avisos de Factura electrónica sobre las notas (FEL-C18B). */
export function avisosDeNotasRechazadas() {
  const todo = dependencias();
  return { rechazo: new AnotarRechazoDeNota(todo), reemplazo: new AnotarLaNotaQueReemplaza(todo) };
}

export function rutasDeNotasRechazadasComponidas(): FastifyPluginAsync {
  const todo = dependencias();
  return rutasDeNotasRechazadas({
    consultar: new ConsultarNotasRechazadas(todo),
    decidir: new DecidirNotaRechazada(todo),
    emitir: new EmitirOtraNota(todo),
  });
}
