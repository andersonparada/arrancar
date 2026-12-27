import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { OrigenesDeContrasenaDrizzle } from '../../core/identidad/infraestructura/persistencia/origen-de-las-contrasenas.drizzle.js';
import { AnularResolucion } from '../aplicacion/casos-uso/embargos/anular-resolucion.js';
import { ListarAutorizaciones } from '../aplicacion/casos-uso/embargos/listar-autorizaciones.js';
import { CambiarEntrega } from '../aplicacion/casos-uso/embargos/cambiar-entrega.js';
import { CompletarDatosDelOficio } from '../aplicacion/casos-uso/embargos/completar-datos-del-oficio.js';
import { CorregirClase } from '../aplicacion/casos-uso/embargos/corregir-clase.js';
import { CorregirLoQuePide } from '../aplicacion/casos-uso/embargos/corregir-lo-que-pide.js';
import { CorregirRecepcion } from '../aplicacion/casos-uso/embargos/corregir-recepcion.js';
import { ListarContinuables } from '../aplicacion/casos-uso/embargos/listar-continuables.js';
import { ListarResoluciones } from '../aplicacion/casos-uso/embargos/listar-resoluciones.js';
import { ObtenerAutorizacion } from '../aplicacion/casos-uso/embargos/obtener-autorizacion.js';
import { RegistrarResolucion } from '../aplicacion/casos-uso/embargos/registrar-resolucion.js';
import { ResolverAutorizacion } from '../aplicacion/casos-uso/embargos/resolver-autorizacion.js';
import { SolicitarDevolucion } from '../aplicacion/casos-uso/embargos/solicitar-devolucion.js';
import { SolicitarDevolucionDeMas } from '../aplicacion/casos-uso/embargos/solicitar-devolucion-de-mas.js';
import { VerLoRetenidoDeMas, VerTodoLoRetenidoDeMas } from '../aplicacion/casos-uso/embargos/ver-lo-retenido-de-mas.js';
import { VerLaClase } from '../aplicacion/casos-uso/embargos/ver-la-clase.js';
import { VerLoLiberable } from '../aplicacion/casos-uso/embargos/ver-lo-liberable.js';
import { VerResolucionesQueLiberan } from '../aplicacion/casos-uso/embargos/ver-resoluciones-que-liberan.js';
import { SolicitarReasignacion } from '../aplicacion/casos-uso/embargos/solicitar-reasignacion.js';
import { VerLoReasignable } from '../aplicacion/casos-uso/embargos/ver-lo-reasignable.js';
import { SolicitarLiberacion } from '../aplicacion/casos-uso/embargos/solicitar-liberacion.js';
import {
  SolicitarConfirmacionDeAnulacion,
  SolicitarQuitarAutorizacion,
} from '../aplicacion/casos-uso/embargos/solicitar-sobre-lo-hecho.js';
import type { DependenciasDeEmbargos } from '../aplicacion/casos-uso/embargos/dependencias-de-embargos.js';
import { AuditoriaDeDescuentos } from '../aplicacion/auditoria-de-descuentos.js';
import { segundaPersonaDeEmbargos } from './solicitudes-de-embargo.js';
import { EmbargosControlador } from '../http/embargos.controlador.js';
import { OrdenDeEmbargoControlador } from '../http/orden-de-embargo.controlador.js';
import { rutasDeLaOrdenDeEmbargo } from '../http/orden-de-embargo.rutas.js';
import { rutasDeEmbargos } from '../http/embargos.rutas.js';
import { ConsultasDeDescuentosDrizzle } from '../infraestructura/persistencia/consultas-de-descuentos.drizzle.js';
import { ConsultasDeDevolucionesDrizzle } from '../infraestructura/persistencia/consultas-de-devoluciones.drizzle.js';
import { ConsultasDeLaBandejaDrizzle } from '../infraestructura/persistencia/consultas-de-la-bandeja.drizzle.js';
import { ConsultasDeLiberacionesDrizzle } from '../infraestructura/persistencia/consultas-de-liberaciones.drizzle.js';
import { LectorDeRetencionesDrizzle } from '../infraestructura/persistencia/retenciones.drizzle.js';
import { RetencionesEnConfiguracion } from '../infraestructura/retenciones-en-configuracion.js';
import { RepositorioDeDescuentosDrizzle } from '../infraestructura/persistencia/repositorio-de-descuentos.drizzle.js';

/** Raíz de composición de las resoluciones y autorizaciones de embargos (PL-EMB). */
export function rutasDeEmbargosComponidas(): FastifyPluginAsyncZod {
  const { unidadDeTrabajo, auditoria: rastro, reloj, publicadorDeEventos: eventos } = dependenciasCompartidas();
  const auditoria = new AuditoriaDeDescuentos(rastro);
  const dependencias = {
    ...segundaPersonaDeEmbargos(auditoria),
    unidadDeTrabajo,
    auditoria,
    reloj,
    eventos,
    descuentos: new RepositorioDeDescuentosDrizzle(),
    consultas: new ConsultasDeDescuentosDrizzle(),
    devoluciones: new ConsultasDeDevolucionesDrizzle(),
    bandeja: new ConsultasDeLaBandejaDrizzle(),
    contrasenas: new OrigenesDeContrasenaDrizzle(),
    liberaciones: new ConsultasDeLiberacionesDrizzle(),
    retenciones: new LectorDeRetencionesDrizzle(),
    politicas: new RetencionesEnConfiguracion(),
  };
  const bandeja = rutasDeEmbargos(controladorDeEmbargos(dependencias));
  const orden = rutasDeLaOrden(dependencias);
  return async (app) => {
    await app.register(bandeja);
    await app.register(orden);
  };
}

function rutasDeLaOrden(dependencias: DependenciasDeEmbargos): FastifyPluginAsyncZod {
  return rutasDeLaOrdenDeEmbargo(
    new OrdenDeEmbargoControlador({
      completarDatos: new CompletarDatosDelOficio(dependencias),
      cambiarEntrega: new CambiarEntrega(dependencias),
      corregirRecepcion: new CorregirRecepcion(dependencias),
      corregirLoQuePide: new CorregirLoQuePide(dependencias),
      corregirClase: new CorregirClase(dependencias),
      verLaClase: new VerLaClase(dependencias),
      continuables: new ListarContinuables(dependencias),
    }),
  );
}

function controladorDeEmbargos(dependencias: DependenciasDeEmbargos) {
  return new EmbargosControlador({
    registrarResolucion: new RegistrarResolucion(dependencias),
    anularResolucion: new AnularResolucion(dependencias),
    solicitarDevolucion: new SolicitarDevolucion(dependencias),
    solicitarDevolucionDeMas: new SolicitarDevolucionDeMas(dependencias),
    loRetenidoDeMas: new VerLoRetenidoDeMas(dependencias),
    todoLoRetenidoDeMas: new VerTodoLoRetenidoDeMas(dependencias),
    solicitarLiberacion: new SolicitarLiberacion(dependencias),
    liberable: new VerLoLiberable(dependencias),
    queLiberan: new VerResolucionesQueLiberan(dependencias),
    resolver: new ResolverAutorizacion(dependencias),
    listar: new ListarAutorizaciones(dependencias),
    obtener: new ObtenerAutorizacion(dependencias),
    resoluciones: new ListarResoluciones(dependencias),
    confirmarAnulacion: new SolicitarConfirmacionDeAnulacion(dependencias),
    quitarAutorizacion: new SolicitarQuitarAutorizacion(dependencias),
    solicitarReasignacion: new SolicitarReasignacion(dependencias),
    reasignable: new VerLoReasignable(dependencias),
  });
}
