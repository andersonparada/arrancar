import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularResolucion } from '../aplicacion/casos-uso/embargos/anular-resolucion.js';
import { ListarAutorizaciones } from '../aplicacion/casos-uso/embargos/listar-autorizaciones.js';
import { RegistrarResolucion } from '../aplicacion/casos-uso/embargos/registrar-resolucion.js';
import { ResolverAutorizacion } from '../aplicacion/casos-uso/embargos/resolver-autorizacion.js';
import { SolicitarDevolucion } from '../aplicacion/casos-uso/embargos/solicitar-devolucion.js';
import {
  SolicitarConfirmacionDeAnulacion,
  SolicitarQuitarAutorizacion,
} from '../aplicacion/casos-uso/embargos/solicitar-sobre-lo-hecho.js';
import { AuditoriaDeDescuentos } from '../aplicacion/auditoria-de-descuentos.js';
import { segundaPersonaDeEmbargos } from './solicitudes-de-embargo.js';
import { EmbargosControlador } from '../http/embargos.controlador.js';
import { rutasDeEmbargos } from '../http/embargos.rutas.js';
import { ConsultasDeDescuentosDrizzle } from '../infraestructura/persistencia/consultas-de-descuentos.drizzle.js';
import { ConsultasDeDevolucionesDrizzle } from '../infraestructura/persistencia/consultas-de-devoluciones.drizzle.js';
import { RepositorioDeDescuentosDrizzle } from '../infraestructura/persistencia/repositorio-de-descuentos.drizzle.js';

/** Raíz de composición de las resoluciones y autorizaciones de embargos (PL-EMB). */
export function rutasDeEmbargosComponidas(): FastifyPluginAsyncZod {
  const { unidadDeTrabajo, auditoria: rastro, reloj } = dependenciasCompartidas();
  const auditoria = new AuditoriaDeDescuentos(rastro);
  const dependencias = {
    ...segundaPersonaDeEmbargos(auditoria),
    unidadDeTrabajo,
    auditoria,
    reloj,
    descuentos: new RepositorioDeDescuentosDrizzle(),
    consultas: new ConsultasDeDescuentosDrizzle(),
    devoluciones: new ConsultasDeDevolucionesDrizzle(),
  };
  return rutasDeEmbargos(
    new EmbargosControlador({
      registrarResolucion: new RegistrarResolucion(dependencias),
      anularResolucion: new AnularResolucion(dependencias),
      solicitarDevolucion: new SolicitarDevolucion(dependencias),
      resolver: new ResolverAutorizacion(dependencias),
      listar: new ListarAutorizaciones(dependencias),
      confirmarAnulacion: new SolicitarConfirmacionDeAnulacion(dependencias),
      quitarAutorizacion: new SolicitarQuitarAutorizacion(dependencias),
    }),
  );
}
