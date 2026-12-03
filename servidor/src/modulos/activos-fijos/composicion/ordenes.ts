import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/activos-fijos.contratos.js';
import '../../core/contratos/inventarios.contratos.js';
import { PublicadorEventosTrasConfirmar } from '../../core/compartido/infraestructura/publicador-eventos-tras-confirmar.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularCostoDeInventario } from '../aplicacion/casos-uso/costos/anular-costo-de-inventario.js';
import { ObtenerActivoParaInventarios } from '../aplicacion/casos-uso/costos/obtener-activo-para-inventarios.js';
import { ObtenerUmbralDeCapitalizacion } from '../aplicacion/casos-uso/costos/obtener-umbral-de-capitalizacion.js';
import { RecibirCostoDeInventario } from '../aplicacion/casos-uso/costos/recibir-costo-de-inventario.js';
import { UmbralEnConfiguracion } from '../infraestructura/umbral-en-configuracion.js';
import { dependenciasDeCostos } from './costos.js';

const MODULO = 'activos-fijos';

/**
 * Atiende por el mediador lo que Inventarios le pide (`core/contratos/activos-fijos.contratos.ts`, INV-AF y AFI-9): el
 * umbral de capitalización, el activo de una salida, el costo que llega de una salida a obra y el aviso de que esa
 * salida se va a anular. Sin rutas HTTP: con el módulo inactivo el mediador no llama al manejador.
 */
export function ordenesDeActivosFijos(): FastifyPluginAsync {
  const base = dependenciasDeCostos();
  // Corren dentro de la transacción de Inventarios: los eventos esperan a que se confirme.
  const dependencias = { ...base, publicadorEventos: new PublicadorEventosTrasConfirmar(base.publicadorEventos) };
  const umbral = new ObtenerUmbralDeCapitalizacion({
    unidadDeTrabajo: dependencias.unidadDeTrabajo,
    umbral: new UmbralEnConfiguracion(),
  });
  const activo = new ObtenerActivoParaInventarios(dependencias);
  const recibir = new RecibirCostoDeInventario(dependencias);
  const anular = new AnularCostoDeInventario(dependencias);
  mediador.atender(MODULO, 'activos-fijos.obtener_umbral_de_capitalizacion', (_datos, operador) =>
    umbral.ejecutar(operador),
  );
  mediador.atender(MODULO, 'activos-fijos.obtener_activo', (datos, operador) => activo.ejecutar(operador, datos));
  mediador.atender(MODULO, 'activos-fijos.recibir_costo_de_inventario', (datos, operador) =>
    recibir.ejecutar(operador, datos),
  );
  mediador.escuchar(MODULO, 'inventarios.salida_por_anular', (aviso, operador) => anular.ejecutar(operador, aviso));
  return async () => {};
}
