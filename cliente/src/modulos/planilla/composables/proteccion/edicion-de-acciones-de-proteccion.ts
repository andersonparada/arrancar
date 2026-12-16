import type { AutorizacionJudicial } from '../../servicios/proteccion-de-maternidad.api';

/** Cerrar la protección en una fecha (la lactancia terminó antes, o el embarazo no llegó a parto). */
export interface EdicionDeCierreDeProteccion {
  abierta: boolean;
  id: string;
  fecha: string;
}

export const cierreCerrado = (): EdicionDeCierreDeProteccion => ({ abierta: false, id: '', fecha: '' });
export const cierreAbierto = (id: string): EdicionDeCierreDeProteccion => ({ abierta: true, id, fecha: '' });

/** Anular un registro hecho por error: exige el motivo, que queda en la auditoría. */
export interface EdicionDeAnulacionDeProteccion {
  abierta: boolean;
  id: string;
  motivo: string;
}

export const anulacionCerrada = (): EdicionDeAnulacionDeProteccion => ({ abierta: false, id: '', motivo: '' });
export const anulacionAbierta = (id: string): EdicionDeAnulacionDeProteccion => ({ abierta: true, id, motivo: '' });

/** El aviso fijo de la ventana de cierre: sin él se cerraría antes de tiempo una protección que sigue vigente. */
export const AVISO_DE_CIERRE_DE_PROTECCION =
  'No cierre la protección antes de que la persona haya regresado a sus labores.';

/** Anotar la autorización judicial para terminar la relación (CT art. 151 c). */
export interface EdicionDeAutorizacion {
  abierta: boolean;
  id: string;
  juzgado: string;
  expediente: string;
  fechaDeAutorizacion: string;
}

export const autorizacionCerrada = (): EdicionDeAutorizacion => ({
  abierta: false,
  id: '',
  juzgado: '',
  expediente: '',
  fechaDeAutorizacion: '',
});
export const autorizacionAbierta = (id: string): EdicionDeAutorizacion => ({
  ...autorizacionCerrada(),
  abierta: true,
  id,
});

export const datosDeAutorizacion = (edicion: EdicionDeAutorizacion): AutorizacionJudicial => ({
  juzgado: edicion.juzgado.trim(),
  expediente: edicion.expediente.trim(),
  fechaDeAutorizacion: edicion.fechaDeAutorizacion,
});
