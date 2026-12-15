import type { DatosDeAnulacionDePago } from '../../servicios/pagos.tipos';

/** Lo que se escribe al anular un pago o un retiro. */
export interface EdicionDeAnulacionDePago {
  abierta: boolean;
  motivo: string;
  fecha: string;
}

export const anulacionDePagoCerrada = (): EdicionDeAnulacionDePago => ({ abierta: false, motivo: '', fecha: '' });

export function problemasDeAnulacionDePago(edicion: EdicionDeAnulacionDePago): Record<string, string> {
  const largo = edicion.motivo.trim().length;
  if (largo >= 10 && largo <= 300) return {};
  return { motivo: 'Cuente por qué se anula, con 10 a 300 letras. Por ejemplo: se pagó a la persona equivocada.' };
}

export const datosDeAnulacionDePago = (edicion: EdicionDeAnulacionDePago): DatosDeAnulacionDePago => ({
  motivo: edicion.motivo.trim(),
  ...(edicion.fecha ? { fecha: edicion.fecha } : {}),
});
