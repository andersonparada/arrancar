import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CambioDeMovimiento } from '../../dominio/costeo/cambios-del-recorrido.js';
import type { MovimientoDelKardex } from '../../dominio/costeo/movimientos-del-kardex.js';
import { CambiariaUnMesCerrado } from '../../dominio/errores-de-por-facturar.js';
import type { DependenciasDelKardex } from './dependencias-del-kardex.js';
import { periodoDe } from './registrador-de-documento.js';

/** Recibe las fechas de los movimientos ya registrados que un recálculo cambiaría, antes de escribir nada. */
export type RevisarCambios = (fechas: readonly string[]) => Promise<void>;
export type GuardiaDeCierres = (operador: Operador) => RevisarCambios;

/** Las fechas de lo ya registrado que el recorrido dejaría distinto. */
export function fechasQueCambian(
  guardados: readonly MovimientoDelKardex[],
  cambios: readonly CambioDeMovimiento[],
  nuevos: ReadonlySet<string>,
): string[] {
  const fechas = new Map(guardados.map((m) => [m.id, m.fecha]));
  return cambios.filter((c) => !nuevos.has(c.id)).map((c) => fechas.get(c.id)!);
}

/**
 * Nada ya registrado en un mes cerrado, en Inventarios o en Contabilidad, puede cambiar: ni su costo ni su saldo. La
 * ponen las órdenes sobre lo recibido sin factura, cuyo reparto descuenta devoluciones de fechas posteriores.
 * `otraSalida` es lo que además se puede hacer en vez de reabrir el mes.
 * @throws CambiariaUnMesCerrado
 */
export function guardiaDeCierres(
  { cierres, periodosContables }: Pick<DependenciasDelKardex, 'cierres' | 'periodosContables'>,
  otraSalida?: string,
): GuardiaDeCierres {
  return (operador) => async (fechas) => {
    const porMes = new Map(fechas.map((fecha) => [periodoDe(fecha), fecha]));
    for (const [periodo, fecha] of [...porMes].sort()) {
      const inventario = await cierres.estaCerrado(periodo);
      const contable = await periodosContables.estadoDe(operador, fecha);
      if (!inventario && contable.abierta) continue;
      const cierre = { inventario, contabilidad: !contable.abierta, definitivo: contable.definitiva };
      throw new CambiariaUnMesCerrado(periodo, cierre, otraSalida);
    }
  };
}
