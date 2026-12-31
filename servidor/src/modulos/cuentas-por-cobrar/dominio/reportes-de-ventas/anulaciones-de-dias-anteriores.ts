import { diasEntre } from './reporte.js';

/** Se anuló otro día que el de la venta: lo que se le avisa al dueño (§ FEL-4, 9). */
export const esDeDiasAnteriores = ({ fecha, hoy }: { fecha: string; hoy: string }): boolean =>
  diasEntre(fecha, hoy) > 0;

/** Cuántos días se sigue mostrando el aviso dentro de la aplicación. */
export const DIAS_DEL_AVISO = 7;

export interface ResumenDeAnulacionesPasadas {
  cuantas: number;
  /** Cuándo se pidió la más reciente: con ella la pantalla sabe si hay algo que no se ha visto. */
  ultimaEn: string | null;
}

export const SIN_ANULACIONES_PASADAS: ResumenDeAnulacionesPasadas = { cuantas: 0, ultimaEn: null };

interface Pedida {
  pedidaEl: string;
  pedidaEn: string;
  fechaDeLaVenta: string;
  usuarioId: string;
}

/** Las pedidas por otra persona sobre ventas de un día anterior. */
export function resumirAnulacionesPasadas(pedidas: readonly Pedida[], quienMira: string): ResumenDeAnulacionesPasadas {
  const pasadas = pedidas.filter(
    (una) => una.usuarioId !== quienMira && esDeDiasAnteriores({ fecha: una.fechaDeLaVenta, hoy: una.pedidaEl }),
  );
  const ultimaEn =
    pasadas
      .map((una) => una.pedidaEn)
      .sort()
      .at(-1) ?? null;
  return { cuantas: pasadas.length, ultimaEn };
}
