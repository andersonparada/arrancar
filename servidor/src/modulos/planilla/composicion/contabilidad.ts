import { HayTrabajadoresDrizzle } from '../infraestructura/persistencia/hay-trabajadores.drizzle.js';
import type { FastifyPluginAsync } from 'fastify';
import { respuestaDeDineroDePlanilla } from './dinero.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderAContabilidadDePlanilla } from '../aplicacion/casos-uso/contabilidad/responder-a-contabilidad.js';
import {
  avisoDeLaboresSinPlanilla,
  avisosDeCierreDePlanilla,
} from '../infraestructura/persistencia/avisos-de-cierre.drizzle.js';
import { ConsultasParaContabilidadDrizzle } from '../infraestructura/persistencia/consultas-para-contabilidad.drizzle.js';
import { RepositorioDeProvisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-provisiones.drizzle.js';
import { RegimenesEnMediador } from '../infraestructura/regimenes-en-mediador.js';
import { VigenciasDeProvisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-vigencias-de-provisiones.drizzle.js';
import { PoliticasContablesEnConfiguracion } from '../infraestructura/politicas-contables-en-configuracion.js';
import { PermisoDeVerFichasEnAutorizacion } from '../infraestructura/permiso-de-ver-fichas-en-autorizacion.js';
import { PermisoDeVerMontosEnAutorizacion } from '../infraestructura/permiso-de-ver-montos-en-autorizacion.js';
import { contadorDeLaboresSinPlanilla } from './labores-sin-planilla.js';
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
    regimen: new RegimenesEnMediador(),
    fichas: new PermisoDeVerFichasEnAutorizacion(permisosDeUsuario),
    trabajadores: new HayTrabajadoresDrizzle(),
  });
  mediador.responder('planilla', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    responder.saldos(operador, datos),
  );
  mediador.responder('planilla', 'contabilidad.llaves_de_enlace', (datos) => responder.llaves(datos));
  responderLaRevisionDelMes();
  return async () => {};
}

/** Lo que Planilla quiere que vea quien revisa un mes: solo avisa. El monto de las labores, solo si ve montos. */
function responderLaRevisionDelMes(): void {
  const contador = contadorDeLaboresSinPlanilla();
  const montos = new PermisoDeVerMontosEnAutorizacion(permisosDeUsuario);
  mediador.responder('planilla', 'contabilidad.revisar_cierre', async (datos, operador) => {
    const verMontos = await montos.puedeVer(operador);
    const pendientes = await contador.contar(operador, { hasta: datos.hasta, verMontos });
    return [...(await avisosDeCierreDePlanilla(datos)), avisoDeLaboresSinPlanilla(pendientes)];
  });
}

/** Los saldos iniciales (sus rutas) y lo que Planilla responde a Contabilidad y a Presupuestos, juntos. */
export function rutasDeSaldosYContabilidad(): FastifyPluginAsync {
  const saldos = rutasDeSaldosIniciales();
  const respuestas = respuestasAContabilidadComponidas();
  const dinero = respuestaDeDineroDePlanilla();
  return async (app) => {
    await app.register(saldos);
    await app.register(respuestas);
    await app.register(dinero);
  };
}
