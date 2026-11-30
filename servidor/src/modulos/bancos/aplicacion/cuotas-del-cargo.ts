import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../dominio/centavos.js';
import { exigirQueAdmitaCuotas, repartirEnCuotas, type CargoParaCuotas } from '../dominio/cuotas-de-tarjeta.js';
import { repartirCuotasPendientes } from '../dominio/partes-en-tarjeta.js';
import { CuotasYaFacturadas } from '../dominio/errores-de-cortes.js';
import type { RepositorioDeCuotas } from './puertos/repositorio-de-cuotas.js';

/**
 * Las cuotas de una compra con tarjeta (§4.2): el cargo (una nota de débito por el total) se reparte en cuotas, que se
 * marcan una a una en la conciliación del corte en que el emisor las factura. Mientras alguna esté marcada, el cargo no se
 * cambia, anula ni elimina. El interés de las cuotas no entra aquí: es un cargo aparte.
 */
export class CuotasDelCargo {
  constructor(private readonly repositorio: RepositorioDeCuotas) {}

  /**
   * Reparte el total del cargo en `cantidad` cuotas; sin cantidad, el cargo queda sin cuotas.
   * @throws CuotasInvalidas si la cantidad no sirve.
   */
  async registrar(
    operador: Operador,
    cargo: { movimientoId: string; monto: string; cantidad: number | null | undefined },
  ): Promise<void> {
    const { movimientoId, monto, cantidad } = cargo;
    const montos = cantidad ? repartirEnCuotas(aCentavos(monto), cantidad).map(deCentavos) : [];
    await this.repositorio.reemplazar(operador.empresaId, movimientoId, montos);
  }

  /**
   * Reparte lo que falta por facturar de una compra en cuotas del saldo inicial (de 1 a 60 cuotas, numeradas desde 1).
   * @throws CuotasInvalidas si falta la cantidad o no sirve.
   */
  async registrarPendientes(
    operador: Operador,
    cargo: { movimientoId: string; monto: string; cantidad: number | null | undefined },
  ): Promise<void> {
    const { movimientoId, monto, cantidad } = cargo;
    const montos = repartirCuotasPendientes(aCentavos(monto), cantidad).map(deCentavos);
    await this.repositorio.reemplazar(operador.empresaId, movimientoId, montos);
  }

  /**
   * Si se pidieron cuotas, el cargo debe admitirlas.
   * @throws CuotasInvalidas si no es una nota de débito suelta de una tarjeta de crédito.
   */
  exigirQueSeAdmitan(cantidad: number | null | undefined, cargo: CargoParaCuotas): void {
    if (cantidad) exigirQueAdmitaCuotas(cargo);
  }

  /** Quita las cuotas del cargo (se anula: nunca llegarán al emisor). */
  quitar(operador: Operador, movimientoId: string): Promise<void> {
    return this.repositorio.reemplazar(operador.empresaId, movimientoId, []);
  }

  /** @throws CuotasYaFacturadas si alguna cuota ya se marcó en una conciliación. */
  async exigirSinFacturar(movimientoId: string): Promise<void> {
    if (await this.repositorio.hayMarcadas(movimientoId)) throw new CuotasYaFacturadas();
  }

  cuantas(movimientoId: string): Promise<number> {
    return this.repositorio.cuantas(movimientoId);
  }
}
