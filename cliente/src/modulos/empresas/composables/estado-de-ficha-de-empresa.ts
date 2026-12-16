export type EstadoDeFichaDeEmpresa = 'cargando' | 'lista' | 'fallo' | 'noEncontrada';

/** Qué muestra la ficha: la empresa, «cargando», el fallo de la carga (con reintento) o «no encontrada». */
export function estadoDeFichaDeEmpresa(entrada: {
  cargando: boolean;
  fallo: boolean;
  hayEmpresa: boolean;
}): EstadoDeFichaDeEmpresa {
  if (entrada.hayEmpresa) return 'lista';
  if (entrada.cargando) return 'cargando';
  return entrada.fallo ? 'fallo' : 'noEncontrada';
}
