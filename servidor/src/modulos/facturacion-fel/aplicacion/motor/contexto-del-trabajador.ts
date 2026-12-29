import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Tomada } from '../puertos/repositorio-del-envio.js';

/**
 * A nombre de quien pidió, con el alcance justo para registrar lo certificado. Solo lo usa el motor: ninguna ruta
 * puede armar un operador así (lo revisa una prueba).
 */
export function contextoDelTrabajador({ empresaId, cuentaId, solicitadaPor, operacion }: Tomada): Operador {
  // La venta certificada anota en el libro la localidad donde se vendió, sea de quien sea.
  const cajas = ['cuentas-por-cobrar.cajas', 'empresas.localidades'];
  return {
    empresaId,
    cuentaId,
    usuarioId: solicitadaPor,
    esSuperacceso: false,
    recursosAlcanceTotal: operacion === 'anular' ? [...cajas, 'inventarios.bodegas'] : cajas,
    recursosParaAsignar: [],
    lecturasReservadas: [],
  };
}

/** Los dueños que, al registrar lo certificado, además mueven mercadería (§7.4). */
const REGISTRAN_MERCADERIA: readonly string[] = ['cuentas-por-cobrar.devoluciones-de-venta'];

export function contextoParaEntregar(operador: Operador, recursoDueno: string | null): Operador {
  if (!recursoDueno || !REGISTRAN_MERCADERIA.includes(recursoDueno)) return operador;
  return { ...operador, recursosAlcanceTotal: [...(operador.recursosAlcanceTotal ?? []), 'inventarios.bodegas'] };
}
