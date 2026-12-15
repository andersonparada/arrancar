import type { Parto } from '../../servicios/reproduccion.api';
import { conErrores, type ResultadoDeEdicion } from './resultado-de-edicion';

/** Lo que se escribe al anular un parto: cuál es y por qué. */
export interface EdicionDeAnulacionDeParto {
  abierta: boolean;
  parto: Parto | null;
  motivo: string;
}

export const anulacionCerrada = (): EdicionDeAnulacionDeParto => ({ abierta: false, parto: null, motivo: '' });

export const anulacionDe = (parto: Parto): EdicionDeAnulacionDeParto => ({ abierta: true, parto, motivo: '' });

/** Lo que se manda al anular, o el error del motivo. */
export function datosDeAnulacion(
  edicion: EdicionDeAnulacionDeParto,
): ResultadoDeEdicion<{ partoId: string; motivo: string }> {
  const motivo = edicion.motivo.trim();
  if (!motivo)
    return conErrores({ motivo: 'Escriba por qué se anula el parto (por ejemplo: se registró a la vaca equivocada).' });
  if (!edicion.parto) return conErrores({ partoId: 'Elija el parto.' });
  return { datos: { partoId: edicion.parto.id, motivo } };
}
