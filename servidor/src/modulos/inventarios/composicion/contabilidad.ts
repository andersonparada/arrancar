import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import { llavesDeEnlaceDeInventarios } from '../aplicacion/casos-uso/contabilidad/responder-llaves-de-enlace.js';
import { ResponderSaldosDeAuxiliaresDeInventarios } from '../aplicacion/casos-uso/contabilidad/responder-saldos-de-auxiliares.js';
import { CargaInicialEnMediador } from '../infraestructura/entorno-del-kardex.js';
import { LecturasParaContabilidadDrizzle } from '../infraestructura/persistencia/lecturas-para-contabilidad.drizzle.js';

/** Si el operador tiene el permiso en su cuenta: con un rol que lo trae o de acceso total, o asignado directo. */
async function tiene({ usuarioId, cuentaId }: Operador, permiso: string): Promise<boolean> {
  const { roles, directos } = await permisosDeUsuario.enCuenta(usuarioId, cuentaId);
  return directos.includes(permiso) || roles.some((rol) => rol.accesoTotal || rol.permisos.includes(permiso));
}

/**
 * Lo que Inventarios le responde a Contabilidad por el mediador: sus llaves de enlace y sus saldos. Devuelve un plugin
 * vacío para encajar en la lista de rutas del módulo.
 */
export function atenderPreguntasDeContabilidad(): FastifyPluginAsync {
  const lecturas = new LecturasParaContabilidadDrizzle();
  const carga = new CargaInicialEnMediador();
  const saldos = new ResponderSaldosDeAuxiliaresDeInventarios({ lecturas, carga, permisos: { tiene } });
  mediador.responder('inventarios', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    saldos.ejecutar(operador, datos),
  );
  mediador.responder('inventarios', 'contabilidad.llaves_de_enlace', async ({ rol }) =>
    llavesDeEnlaceDeInventarios(rol),
  );
  return async () => {};
}
