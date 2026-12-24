import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { CostoEstimadoDeLabores } from '../aplicacion/casos-uso/dias-de-cuadrilla/costo-estimado-de-labores.js';
import { ConsultasDeCostoEstimadoDrizzle } from '../infraestructura/persistencia/consultas-de-costo-estimado.drizzle.js';
import { ReglasDelEstimadoEnConfiguracion } from '../infraestructura/reglas-del-estimado-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';

/**
 * Atiende el costo estimado que Cultivos pide de sus siembras. No tiene ruta ni permiso propio: lo exige la ruta de
 * Cultivos. Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderElCostoEstimado(): FastifyPluginAsync {
  const costo = new CostoEstimadoDeLabores({
    consultas: new ConsultasDeCostoEstimadoDrizzle(),
    estimado: new ReglasDelEstimadoEnConfiguracion(),
    cifras: lectorDeCifras,
  });
  mediador.atender('planilla', 'planilla.costo_estimado_de_labores', (datos, operador) =>
    costo.ejecutar(operador, datos),
  );
  return async () => {};
}
