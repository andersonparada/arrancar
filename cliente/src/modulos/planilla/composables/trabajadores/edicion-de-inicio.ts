import type { DatosDeCorreccionDeInicio, Relacion } from '../../servicios/trabajadores.api';

/** La ventana «Corregir fecha de ingreso» de una relación vigente. */
export interface EdicionDeInicio {
  abierta: boolean;
  relacionId: string;
  actual: string;
  fechaDeInicio: string;
  motivo: string;
  confirmaQueQuitaTiempo: boolean;
}

export const inicioCerrado = (): EdicionDeInicio => ({
  abierta: false,
  relacionId: '',
  actual: '',
  fechaDeInicio: '',
  motivo: '',
  confirmaQueQuitaTiempo: false,
});

export const inicioAbierto = (relacion: Pick<Relacion, 'id' | 'fechaDeInicio'>): EdicionDeInicio => ({
  ...inicioCerrado(),
  abierta: true,
  relacionId: relacion.id,
  actual: relacion.fechaDeInicio,
  fechaDeInicio: relacion.fechaDeInicio,
});

/** Una fecha posterior le quita tiempo de servicio a la persona: hay que confirmarlo. */
export const quitaTiempo = ({ actual, fechaDeInicio }: EdicionDeInicio): boolean => fechaDeInicio > actual;

export function problemasDeInicio(edicion: EdicionDeInicio): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!edicion.fechaDeInicio) problemas.fechaDeInicio = 'Escriba la fecha de ingreso correcta.';
  else if (edicion.fechaDeInicio === edicion.actual) {
    problemas.fechaDeInicio = 'Es la misma fecha que ya tiene: escriba la correcta.';
  }
  const largo = edicion.motivo.trim().length;
  if (largo < 10 || largo > 300) problemas.motivo = 'Cuente por qué se corrige, con 10 a 300 letras.';
  if (quitaTiempo(edicion) && !edicion.confirmaQueQuitaTiempo) {
    problemas.confirmaQueQuitaTiempo = 'Confirme que la fecha estaba mal escrita.';
  }
  return problemas;
}

export const datosDeInicio = (edicion: EdicionDeInicio): DatosDeCorreccionDeInicio => ({
  fechaDeInicio: edicion.fechaDeInicio,
  motivo: edicion.motivo.trim(),
  confirmaQueQuitaTiempo: quitaTiempo(edicion) && edicion.confirmaQueQuitaTiempo,
});
