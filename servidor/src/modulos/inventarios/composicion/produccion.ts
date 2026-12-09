import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/inventarios-produccion.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RegistrarEntradaDeProduccion } from '../aplicacion/casos-uso/produccion/registrar-entrada-de-produccion.js';
import { RegistrarSalidaAProduccion } from '../aplicacion/casos-uso/produccion/registrar-salida-a-produccion.js';
import { dependenciasDelKardex } from './movimientos.js';

const MODULO = 'inventarios';

/**
 * Atiende por el mediador las órdenes que Cultivos y Producción le piden a Inventarios (`docs/modulos/diseno-ventas-y-caja.md`
 * §7.1): la salida de insumos y la entrada de lo producido. No tienen ruta HTTP ni piden permiso propio: lo exige la
 * ruta de quien las ordena. Se anulan con `inventarios.anular_documento_de_origen`. Devuelve un plugin vacío para
 * encajar en la lista de rutas del módulo.
 */
export function atenderOrdenesDeProduccion(): FastifyPluginAsync {
  const dependencias = dependenciasDelKardex();
  const salida = new RegistrarSalidaAProduccion(dependencias);
  const entrada = new RegistrarEntradaDeProduccion(dependencias);
  mediador.atender(MODULO, 'inventarios.registrar_salida_a_produccion', (datos, operador) =>
    salida.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'inventarios.registrar_entrada_de_produccion', (datos, operador) =>
    entrada.ejecutar(operador, datos),
  );
  return async () => {};
}
