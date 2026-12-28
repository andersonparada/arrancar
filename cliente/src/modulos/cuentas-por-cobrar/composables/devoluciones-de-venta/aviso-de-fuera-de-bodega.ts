import type { usarSesion } from '@/modulos/core/almacenes/sesion';
import { controlaExistencias } from '../control-de-existencias';

type Sesion = Parameters<typeof controlaExistencias>[0] & Pick<ReturnType<typeof usarSesion>, 'moduloActivo'>;

/**
 * Al devolver algo que no pasa por bodega solo regresa el dinero. Con el control encendido, un bien sin existencia
 * vendido es de los que no pasan por bodega; lo del hato solo se dice a quien lo lleva.
 */
export function avisoDeFueraDeBodega(lineas: { tipo: string }[], sesion: Sesion): string | null {
  if (!controlaExistencias(sesion) || !lineas.some((linea) => linea.tipo === 'bien_sin_existencia')) return null;
  const aviso = 'Esto no pasa por bodega: aquí solo se devuelve el dinero.';
  return sesion.moduloActivo('ganaderia') ? `${aviso} Si el animal regresó, anótelo también en el hato.` : aviso;
}
