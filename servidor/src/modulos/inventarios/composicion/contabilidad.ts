import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { llavesDeEnlaceDeInventarios } from '../aplicacion/casos-uso/contabilidad/responder-llaves-de-enlace.js';
import { ResponderSaldosDeAuxiliaresDeInventarios } from '../aplicacion/casos-uso/contabilidad/responder-saldos-de-auxiliares.js';
import { FechaDeInicioContableEnMediador } from '../infraestructura/fecha-de-inicio-contable-en-mediador.js';
import { CargaInicialEnMediador } from '../infraestructura/entorno-del-kardex.js';
import { LecturasParaContabilidadDrizzle } from '../infraestructura/persistencia/lecturas-para-contabilidad.drizzle.js';
import { tienePermisoEnLaCuenta } from './permisos.js';

/**
 * Lo que Inventarios le responde a Contabilidad por el mediador: sus llaves de enlace y sus saldos. Devuelve un plugin
 * vacío para encajar en la lista de rutas del módulo.
 */
export function atenderPreguntasDeContabilidad(): FastifyPluginAsync {
  const lecturas = new LecturasParaContabilidadDrizzle();
  const carga = new CargaInicialEnMediador();
  const saldos = new ResponderSaldosDeAuxiliaresDeInventarios({
    lecturas,
    carga,
    inicioContable: new FechaDeInicioContableEnMediador(),
    permisos: { tiene: tienePermisoEnLaCuenta },
  });
  mediador.responder('inventarios', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    saldos.ejecutar(operador, datos),
  );
  mediador.responder('inventarios', 'contabilidad.llaves_de_enlace', async ({ rol }) =>
    llavesDeEnlaceDeInventarios(rol),
  );
  return async () => {};
}
