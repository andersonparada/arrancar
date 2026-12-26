import type { DatosDeAnulacionDePago } from '../../servicios/pagos.tipos';

/** Lo que se escribe al anular un pago o un retiro. */
export interface EdicionDeAnulacionDePago {
  abierta: boolean;
  motivo: string;
  fecha: string;
}

export const anulacionDePagoCerrada = (): EdicionDeAnulacionDePago => ({ abierta: false, motivo: '', fecha: '' });

export function problemasDeAnulacionDePago(
  { motivo, fecha }: EdicionDeAnulacionDePago,
  hoy: string,
): Record<string, string> {
  const largo = motivo.trim().length;
  const porQue = 'Cuente por qué se anula, con 10 a 300 letras. Por ejemplo: se pagó a la persona equivocada.';
  return {
    ...(largo >= 10 && largo <= 300 ? {} : { motivo: porQue }),
    ...(fecha > hoy
      ? { fecha: 'La anulación no puede tener fecha futura: déjela en blanco o ponga hoy o antes.' }
      : {}),
  };
}

export const datosDeAnulacionDePago = (edicion: EdicionDeAnulacionDePago): DatosDeAnulacionDePago => ({
  motivo: edicion.motivo.trim(),
  ...(edicion.fecha ? { fecha: edicion.fecha } : {}),
});
