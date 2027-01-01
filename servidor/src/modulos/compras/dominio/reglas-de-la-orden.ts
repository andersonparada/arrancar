import { OrdenInvalida } from './errores.js';
import type { DatosDeOrden, Desenlace } from './orden.js';

export const LARGO_DE_LOS_TEXTOS = 500;
export const LARGO_DEL_MOTIVO = 300;

export function exigirDatosValidos(datos: DatosDeOrden): void {
  if (datos.fechaEsperada !== null && datos.fechaEsperada < datos.fecha)
    throw new OrdenInvalida('La fecha esperada no puede ser anterior a la fecha de la orden.');
  const { tipoDeCambioPactado: pactado } = datos;
  if (pactado !== null && !(Number(pactado) > 0))
    throw new OrdenInvalida('El tipo de cambio pactado debe ser mayor que cero.');
}

/** @throws OrdenInvalida si el motivo está vacío o es demasiado largo. */
export function exigirMotivo(desenlace: Desenlace): Desenlace {
  const motivo = desenlace.motivo.trim();
  if (!motivo || motivo.length > LARGO_DEL_MOTIVO)
    throw new OrdenInvalida(`Escriba el motivo, de 1 a ${LARGO_DEL_MOTIVO} caracteres.`);
  return { ...desenlace, motivo };
}
