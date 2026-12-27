import { BajaAnteriorAUnMovimiento } from './errores-de-salidas.js';
import type { TipoDeBaja } from './tipos-de-salida.js';
import { EventoFueraDeLaVida } from './vida-del-animal.js';

/** La salida que se pide: su día y si es una venta u otra baja. */
interface Salida {
  fecha: string;
  tipo: TipoDeBaja;
}

/** Lo que distingue al animal ante la persona, y el día en que entró al hato. */
interface AnimalQueSale {
  arete?: string | null;
  nombre?: string | null;
  diio?: string | null;
  fechaDeAlta: string;
}

/** El error marca la fecha del formulario, sea el de la venta o el de la baja. */
const EN_LA_FECHA = { campo: 'fecha' };

const nombreDeLaSalida = ({ tipo }: Salida): string => (tipo === 'venta' ? 'La venta' : 'La baja');

/** Cómo se le dice al animal: por su arete, su nombre o su DIIO, lo primero que tenga. */
function rotulo({ arete, nombre, diio }: AnimalQueSale): string {
  if (arete) return `del animal ${arete}`;
  if (nombre) return `de ${nombre}`;
  return diio ? `del animal con DIIO ${diio}` : 'del animal';
}

/** @throws EventoFueraDeLaVida si la venta o la baja es anterior al alta del animal. */
export function exigirSalidaTrasElAlta(salida: Salida, animal: AnimalQueSale): void {
  if (salida.fecha >= animal.fechaDeAlta) return;
  throw new EventoFueraDeLaVida(
    `${nombreDeLaSalida(salida)} no puede ser anterior al alta ${rotulo(animal)} (${animal.fechaDeAlta}).`,
    EN_LA_FECHA,
  );
}

/** @throws BajaAnteriorAUnMovimiento si es anterior a lo último que le pasó al animal. */
export function exigirSalidaTrasElUltimoMovimiento(salida: Salida, animal: AnimalQueSale, ultimo: string): void {
  if (salida.fecha >= ultimo) return;
  throw new BajaAnteriorAUnMovimiento(
    `${nombreDeLaSalida(salida)} no puede ser anterior al ${ultimo}, último movimiento ${rotulo(animal)}.`,
    EN_LA_FECHA,
  );
}
