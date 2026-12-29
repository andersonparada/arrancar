import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/inventarios-perdidas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularPerdidaDeProduccion } from '../aplicacion/casos-uso/produccion/anular-perdida-de-produccion.js';
import { RegistrarPerdidaDeProduccion } from '../aplicacion/casos-uso/produccion/registrar-perdida-de-produccion.js';
import { dependenciasDeAjustes } from './ajustes.js';

const MODULO = 'inventarios';

/** Atiende las órdenes de lo perdido al producir (PRO-0b). Devuelve un plugin vacío para la lista de rutas. */
export function atenderPerdidasDeProduccion(): FastifyPluginAsync {
  const dependencias = dependenciasDeAjustes();
  const registro = new RegistrarPerdidaDeProduccion(dependencias);
  const anulacion = new AnularPerdidaDeProduccion(dependencias);
  mediador.atender(MODULO, 'inventarios.registrar_perdida_de_produccion', (datos, operador) =>
    registro.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'inventarios.anular_perdida_de_produccion', (datos, operador) =>
    anulacion.ejecutar(operador, datos),
  );
  return async () => {};
}
