import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/inventarios.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RegistrarSalidaParaOtroModulo } from '../aplicacion/casos-uso/otros-modulos/registrar-salida-para-otro-modulo.js';
import { dependenciasDelKardex } from './movimientos.js';

/**
 * Atiende por el mediador la orden que un módulo de rubro (Ganadería, Cultivos) le pide a Inventarios para consumir lo
 * suyo: `inventarios.registrar_salida_para_otro_modulo` (INV-GA). Se anula con `inventarios.anular_documento_de_origen`
 * (clase `salida_por_consumo`), que atiende `ventas.ts`. No tiene ruta HTTP ni permiso propio: lo exige la ruta de origen.
 * Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderOrdenesParaOtrosModulos(): FastifyPluginAsync {
  const salida = new RegistrarSalidaParaOtroModulo(dependenciasDelKardex());
  mediador.atender('inventarios', 'inventarios.registrar_salida_para_otro_modulo', (datos, operador) =>
    salida.ejecutar(operador, datos),
  );
  return async () => {};
}
