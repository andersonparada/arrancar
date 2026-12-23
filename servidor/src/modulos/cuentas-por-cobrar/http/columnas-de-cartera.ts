import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { Excluido, FiltroDeClase } from '../dominio/reportes-de-cartera/cartera-al-corte.js';
import type { EnQuetzales } from '../aplicacion/dto/en-quetzales.js';

/** Constructores de las columnas de los reportes: nada se importa, así que ninguna es obligatoria. */
const columna =
  (tipo: 'texto' | 'decimal' | 'fecha' | 'entero') =>
  (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo });

export const texto = columna('texto');
export const dinero = columna('decimal');
export const fecha = columna('fecha');
export const entero = columna('entero');

export const columnasDelCliente: Columna[] = [texto('clienteNombre', 'Cliente'), texto('nit', 'NIT')];

const NOMBRE_DE_CLASE = { formal: 'Formal', control: 'Control', todas: 'Todas' } as const;

/** «Formal», «Control»: la columna «Clase» de todo reporte de cartera. */
export const conClase = (fila: { clase: FiltroDeClase }): object => ({
  ...fila,
  clase: NOMBRE_DE_CLASE[fila.clase],
});

/** Todo total filtrado imprime lo excluido (S-12). */
export function notasDelCorte(corte: string, excluido: EnQuetzales<Excluido>): string[] {
  const notas = [`Saldos al ${corte}.`];
  if (excluido.porCobrar !== '0.00' || excluido.aFavor !== '0.00') {
    notas.push(`Fuera del filtro de clase: Q ${excluido.porCobrar} por cobrar y Q ${excluido.aFavor} a favor.`);
  }
  return notas;
}
