import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { exigirFechaDesdeElInicio, type LoQueSeMueve } from '../../dominio/fecha-de-inicio.js';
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
