/** Cuánto cabe (sin dato no se avisa) y cuántas cabezas hay. */
export interface Ocupacion {
  capacidad: number | null;
  cabezas: number;
}

const cabezas = (cantidad: number) => (cantidad === 1 ? '1 cabeza' : `${cantidad} cabezas`);

export const pasaDeLaCapacidad = ({ capacidad, cabezas: hay }: Ocupacion): boolean =>
  capacidad !== null && hay > capacidad;

/** «30 de 50 cabezas», o solo las que hay si no se anotó cuánto cabe. */
export const textoDeOcupacion = ({ capacidad, cabezas: hay }: Ocupacion): string =>
  capacidad === null ? cabezas(hay) : `${hay} de ${cabezas(capacidad)}`;

/** El aviso de que ya no caben; nunca impide guardar. */
export const avisoDeCapacidad = (ocupacion: Ocupacion): string | null =>
  pasaDeLaCapacidad(ocupacion)
    ? `La instalación pasa de su capacidad: ${cabezas(ocupacion.cabezas)} y caben ${ocupacion.capacidad}.`
    : null;
