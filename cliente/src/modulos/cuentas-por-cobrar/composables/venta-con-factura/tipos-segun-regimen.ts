/**
 * Lógica pura: qué tipo de factura se propone y cuáles se ofrecen, con lo que el servidor dice del régimen de la
 * empresa en la fecha de emisión. La regla no se copia aquí.
 */
import type { TipoDeFactura, TiposDeFactura } from '../../servicios/tipos-de-venta-con-factura';
import { TIPOS_DE_FACTURA } from './edicion-de-factura';

/** El último usado en esta empresa si cabe; si no, el propuesto; si el régimen no alcanza para saberlo, ninguno. */
export function tipoAProponer(tipos: TiposDeFactura, recordado: string | null): TipoDeFactura | '' {
  return tipos.ofrecidos.find((tipo) => tipo === recordado) ?? tipos.propuesto ?? '';
}

/**
 * Los que caben en el régimen. Todos, si se pidió ver otro tipo, si el elegido no cabe (para que se vea) o si no se
 * pudo preguntar (el servidor revisa al registrar).
 */
export function opcionesDelTipo(tipos: TiposDeFactura | null, elegido: string, conOtros: boolean) {
  const todos = TIPOS_DE_FACTURA.map(({ valor, texto }) => ({ valor, texto }));
  if (!tipos || conOtros) return todos;
  const caben: readonly string[] = tipos.ofrecidos;
  if (elegido && !caben.includes(elegido)) return todos;
  return todos.filter(({ valor }) => caben.includes(valor));
}

/** Qué decir junto al campo si el elegido no es del régimen; `null` si cabe o no hay elegido. */
export const avisoDelTipo = (tipos: TiposDeFactura | null, elegido: TipoDeFactura | ''): string | null =>
  (elegido && tipos?.avisos[elegido]) || null;
