import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { FormaDePago, ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { totalDeLosRecibos } from '../../../dominio/pagos/reglas-de-pago.js';
import type { PagoPorGuardar } from '../../puertos/puertos-de-pagos.js';
import { CLAVE_DE_PAGOS, type DependenciasDePagos } from './dependencias-de-pagos.js';

/** Lo que el caso de uso decidió de un pago antes de pedir su número. */
export interface DatosDelPago {
  forma: FormaDePago;
  fecha: string;
  movimientoId?: string | null;
  retiroId?: string | null;
  pagador?: string | null;
}

/** El número que le toca al pago. El id se escoge antes para que Bancos lo guarde como origen del movimiento. */
export async function reservarElPago(
  dependencias: Pick<DependenciasDePagos, 'correlativos'>,
  fecha: string,
): Promise<{ id: string; numero: number; anio: number }> {
  const { numero, anio } = await dependencias.correlativos.siguiente(CLAVE_DE_PAGOS, fecha);
  return { id: crypto.randomUUID(), numero, anio };
}

/**
 * El pago listo para guardar: su monto es la suma de los netos de los recibos (lo calcula el servidor, S16) y cada
 * recibo lleva la localidad y el grupo que tenía, para el alcance (S4).
 * @throws RecursoNoEncontrado si algún recibo no se ve.
 */
export async function armarElPago(
  dependencias: Pick<DependenciasDePagos, 'consultas'>,
  datos: { reservado: { id: string; numero: number; anio: number }; pago: DatosDelPago; recibos: ReciboPorPagar[] },
  entrega: PagoPorGuardar['entrega'] = null,
): Promise<PagoPorGuardar> {
  const { reservado, pago, recibos } = datos;
  const alcance = await dependencias.consultas.alcanceDe(recibos.map(({ reciboId }) => reciboId));
  return {
    ...reservado,
    forma: pago.forma,
    fecha: pago.fecha,
    movimientoId: pago.movimientoId ?? null,
    retiroId: pago.retiroId ?? null,
    pagador: pago.pagador ?? null,
    montoCentavos: totalDeLosRecibos(recibos),
    recibos: recibos.map((recibo) => {
      const delRecibo = alcance.get(recibo.reciboId);
      if (!delRecibo) throw new RecursoNoEncontrado('El recibo');
      return { recibo, ...delRecibo };
    }),
    entrega,
  };
}
