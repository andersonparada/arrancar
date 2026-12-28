import { AplicacionInvalida } from './errores-de-sanidad.js';
import { MAXIMO_DE_DIAS_DE_RETIRO, type UnidadDeDosis } from './producto-sanitario.js';
import type { DiasDeRetiro } from './retiro.js';

/** Hasta 3 decimales y cabe en numeric(10,3). */
const TRES_DECIMALES = /^\d{1,7}(\.\d{1,3})?$/;

/** Lo que revisa el dominio de los datos que escribe quien aplica. */
export interface DatosParaRevisarDeLaAplicacion {
  dosis: string | null;
  unidadDeDosis: UnidadDeDosis | null;
  motivo: string | null;
  aplicadoPor: string | null;
}

function exigirLargo(texto: string | null, { campo, maximo }: { campo: string; maximo: number }): void {
  if (texto !== null && (texto.length === 0 || texto.length > maximo))
    throw new AplicacionInvalida(`"${campo}" lleva de 1 a ${maximo} caracteres.`);
}

/**
 * Los días de retiro que corrigió quien aplica son enteros de 0 al máximo del catálogo.
 * @throws AplicacionInvalida si alguno se sale.
 */
export function exigirDiasDeRetiro({ leche, carne, huevos = null }: DiasDeRetiro): void {
  for (const dias of [leche, carne, huevos ?? 0])
    if (!Number.isInteger(dias) || dias < 0 || dias > MAXIMO_DE_DIAS_DE_RETIRO)
      throw new AplicacionInvalida(`Los días de retiro van de 0 a ${MAXIMO_DE_DIAS_DE_RETIRO}.`);
}

/**
 * La dosis y su unidad van juntas, la dosis es mayor que cero y los textos no pasan de su largo.
 * @throws AplicacionInvalida si no cumple.
 */
export function exigirDatosDeLaAplicacion(datos: DatosParaRevisarDeLaAplicacion): void {
  const { dosis, unidadDeDosis } = datos;
  if ((dosis === null) !== (unidadDeDosis === null))
    throw new AplicacionInvalida('La dosis y su unidad van juntas: escriba las dos o ninguna.');
  if (dosis !== null && (!TRES_DECIMALES.test(dosis) || !(Number(dosis) > 0)))
    throw new AplicacionInvalida('La dosis debe ser mayor que cero, con hasta tres decimales.');
  exigirLargo(datos.motivo, { campo: 'Motivo', maximo: 200 });
  exigirLargo(datos.aplicadoPor, { campo: 'Aplicado por', maximo: 120 });
}
