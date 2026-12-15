import type { DatosDeDiagnostico, MetodoDeDiagnostico, ResultadoDeDiagnostico } from '../../servicios/reproduccion.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { conErrores, enteroEscrito, errorDeFecha, type ResultadoDeEdicion } from './resultado-de-edicion';
import type { HembraElegida } from './edicion-de-servicio';

/** Lo que se escribe al palpar o ecografiar a una hembra. */
export interface EdicionDeDiagnostico {
  abierta: boolean;
  hembra: HembraElegida | null;
  fecha: string;
  metodo: MetodoDeDiagnostico;
  /** Sin elegir al abrir: el resultado lo decide quien palpa, no el sistema. */
  resultado: ResultadoDeDiagnostico | null;
  /** Solo si salió preñada. */
  diasDeGestacion: string;
}

export const diagnosticoCerrado = (): EdicionDeDiagnostico => ({
  abierta: false,
  hembra: null,
  fecha: hoyEnIso(),
  metodo: 'palpacion',
  resultado: null,
  diasDeGestacion: '',
});

export const diagnosticoNuevo = (hembra: HembraElegida, hoy: string = hoyEnIso()): EdicionDeDiagnostico => ({
  ...diagnosticoCerrado(),
  abierta: true,
  hembra,
  fecha: hoy,
});

/** Los días de gestación solo se piden (y se mandan) si el resultado es «preñada». */
export const pideDiasDeGestacion = (resultado: ResultadoDeDiagnostico | null): boolean => resultado === 'prenada';

function erroresDelDiagnostico(edicion: EdicionDeDiagnostico, hoy: string): Record<string, string> {
  const errores: Record<string, string> = {};
  const fecha = errorDeFecha(edicion.fecha, hoy);
  if (fecha) errores.fecha = fecha;
  if (!edicion.hembra) errores.hembraId = 'Elija la hembra.';
  if (!edicion.resultado) errores.resultado = 'Elija el resultado: preñada, vacía o dudosa.';
  if (pideDiasDeGestacion(edicion.resultado)) {
    const dias = enteroEscrito(edicion.diasDeGestacion);
    if (dias === null || Number.isNaN(dias)) {
      errores.diasDeGestacion = 'Escriba los días de gestación como un número entero (por ejemplo, 60).';
    }
  }
  return errores;
}

/** Lo que se manda, o los errores a mostrar. */
export function datosDeDiagnostico(
  edicion: EdicionDeDiagnostico,
  contexto: { clave: string; jornadaId?: string | null; hoy?: string },
): ResultadoDeEdicion<DatosDeDiagnostico> {
  const errores = erroresDelDiagnostico(edicion, contexto.hoy ?? hoyEnIso());
  if (Object.keys(errores).length || !edicion.hembra || !edicion.resultado) return conErrores(errores);
  return {
    datos: {
      hembraId: edicion.hembra.id,
      fecha: edicion.fecha,
      metodo: edicion.metodo,
      resultado: edicion.resultado,
      diasDeGestacion: pideDiasDeGestacion(edicion.resultado) ? enteroEscrito(edicion.diasDeGestacion) : null,
      servicioId: null,
      jornadaId: contexto.jornadaId ?? null,
      claveDeCaptura: contexto.clave,
    },
  };
}
