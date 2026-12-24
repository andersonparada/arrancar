import type { FastifyPluginAsync } from 'fastify';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderAContabilidadDePlanilla } from '../aplicacion/casos-uso/contabilidad/responder-a-contabilidad.js';
import { avisosDeCierreDePlanilla } from '../infraestructura/persistencia/avisos-de-cierre.drizzle.js';
import { ConsultasParaContabilidadDrizzle } from '../infraestructura/persistencia/consultas-para-contabilidad.drizzle.js';
import { RepositorioDeProvisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-provisiones.drizzle.js';
import { RegimenDeIvaEnMediador } from '../infraestructura/regimen-de-iva-en-mediador.js';
import { VigenciasDeProvisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-vigencias-de-provisiones.drizzle.js';
import { PoliticasContablesEnConfiguracion } from '../infraestructura/politicas-contables-en-configuracion.js';
import { PermisoDeVerFichasEnAutorizacion } from '../infraestructura/permiso-de-ver-fichas-en-autorizacion.js';
import { rutasDeSaldosIniciales } from './saldos-iniciales.js';

/**
 * Raíz de composición de las respuestas a Contabilidad: los saldos de las provisiones por trabajador
 * (`contabilidad.saldos_de_auxiliares`) y las llaves de los roles de Planilla (`contabilidad.llaves_de_enlace`); sin rutas propias.
 */
export function respuestasAContabilidadComponidas(): FastifyPluginAsync {
  const vigencias = new VigenciasDeProvisionesDrizzle();
  const responder = new ResponderAContabilidadDePlanilla({
    provisiones: new RepositorioDeProvisionesDrizzle(),
    politicas: new PoliticasContablesEnConfiguracion(vigencias),
    consultas: new ConsultasParaContabilidadDrizzle(),
    vigencias,
    regimen: new RegimenDeIvaEnMediador(),
    fichas: new PermisoDeVerFichasEnAutorizacion(permisosDeUsuario),
  });
  mediador.responder('planilla', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    responder.saldos(operador, datos),
  );
  mediador.responder('planilla', 'contabilidad.llaves_de_enlace', (datos) => responder.llaves(datos));
  mediador.responder('planilla', 'contabilidad.revisar_cierre', (datos) => avisosDeCierreDePlanilla(datos));
  return async () => {};
}

/** Los saldos iniciales (sus rutas) y lo que Planilla responde a Contabilidad: las dos raíces de la carga inicial juntas. */
export function rutasDeSaldosYContabilidad(): FastifyPluginAsync {
  const saldos = rutasDeSaldosIniciales();
  const respuestas = respuestasAContabilidadComponidas();
  return async (app) => {
    await app.register(saldos);
    await app.register(respuestas);
  };
}
