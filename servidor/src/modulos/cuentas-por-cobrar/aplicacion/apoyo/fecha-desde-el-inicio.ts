import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { exigirDineroYaLibre } from '../../dominio/aplicacion-de-abono.js';
import { exigirFechaDesdeElInicio, hayDeSaldoInicial, type LoQueSeMueve } from '../../dominio/fecha-de-inicio.js';
import type { LiberacionesDeSaldo } from '../puertos/puertos-de-devoluciones.js';
import type { CargaInicial } from '../puertos/puertos-de-saldos-iniciales.js';

/** Lee la carga inicial (solo si algo de lo que se mueve lo pide) y exige la fecha mínima. */
export async function exigirDesdeElInicio(
  cargaInicial: CargaInicial,
  operador: Operador,
  { fecha, ...mueve }: LoQueSeMueve & { fecha: string },
): Promise<void> {
  if (!mueve.deudaInicial && !mueve.favorInicial && !mueve.dineroSinDocumento && !mueve.venta) return;
  exigirFechaDesdeElInicio(fecha, await cargaInicial.obtener(operador), mueve);
}

/** El saldo a favor de un recibo que se quiere usar y las deudas que va a pagar. */
interface UsoDelSaldoAFavor {
  fecha: string;
  cobro: { id: string; forma: string };
  deudas: Parameters<typeof hayDeSaldoInicial>[0];
}

/** El saldo a favor no se usa antes de haber quedado libre ni, si es de la carga, antes del inicio. */
export async function exigirFechaDelSaldoAFavor(
  { liberaciones, cargaInicial }: { liberaciones: LiberacionesDeSaldo; cargaInicial: CargaInicial },
  operador: Operador,
  { fecha, cobro, deudas }: UsoDelSaldoAFavor,
): Promise<void> {
  exigirDineroYaLibre(fecha, await liberaciones.ultima([{ cobroId: cobro.id, abonoId: null }]));
  await exigirDesdeElInicio(cargaInicial, operador, {
    fecha,
    deudaInicial: hayDeSaldoInicial(deudas),
    favorInicial: cobro.forma === 'saldo_inicial',
  });
}
