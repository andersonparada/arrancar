import type { DatosDeCamada } from '../../servicios/camadas.api';
import type { LoteEnLista } from '../../servicios/lotes.api';
import type { TipoDeParto } from '../../servicios/reproduccion.api';
import { pesoEscritoEnKilos, type UnidadDePeso } from '../animales/conversion-de-peso';
import { hoyEnIso } from '../animales/edicion-de-animal';
import type { HembraElegida } from './edicion-de-servicio';
import type { FincaYDueno } from './lotes-de-camada';
import { conErrores, enteroEscrito, errorDeFecha, type ResultadoDeEdicion } from './resultado-de-edicion';
import { SIN_SERVICIO, servicioDelParto, type HistoriaDeLaMadre } from './servicio-del-parto';

/** Lo que se sabe de la cerda al abrir la ventana; `null` mientras se trae. */
export interface CerdaDeLaCamada extends FincaYDueno {
  fincaNombre: string;
}

/** Lo que se escribe al registrar el parto de una cerda: los lechones se cuentan. */
export interface EdicionDeCamada {
  abierta: boolean;
  madre: HembraElegida | null;
  fecha: string;
  tipo: TipoDeParto;
  criasVivas: string;
  criasMuertas: string;
  criasMomificadas: string;
  /** En la unidad de la empresa. */
  pesoTotalKg: string;
  loteId: string | null;
  cerda: CerdaDeLaCamada | null;
  lotes: LoteEnLista[];
  historia: HistoriaDeLaMadre | null;
  servicioElegido: string | null;
}

export const camadaCerrada = (): EdicionDeCamada => ({
  abierta: false,
  madre: null,
  fecha: hoyEnIso(),
  tipo: 'normal',
  criasVivas: '',
  criasMuertas: '',
  criasMomificadas: '',
  pesoTotalKg: '',
  loteId: null,
  cerda: null,
  lotes: [],
  historia: null,
  servicioElegido: null,
});

export const camadaNueva = (madre: HembraElegida, hoy: string = hoyEnIso()): EdicionDeCamada => ({
  ...camadaCerrada(),
  abierta: true,
  madre,
  fecha: hoy,
});

const NO_ENTERO = 'Escriba un número entero, sin puntos ni comas.';

function erroresDeConteos(edicion: EdicionDeCamada): Record<string, string> {
  const errores: Record<string, string> = {};
  const vivas = enteroEscrito(edicion.criasVivas);
  if (vivas === null) errores.criasVivas = 'Escriba cuántos nacieron vivos (0 si ninguno).';
  else if (Number.isNaN(vivas)) errores.criasVivas = NO_ENTERO;
  if (Number.isNaN(enteroEscrito(edicion.criasMuertas))) errores.criasMuertas = NO_ENTERO;
  if (Number.isNaN(enteroEscrito(edicion.criasMomificadas))) errores.criasMomificadas = NO_ENTERO;
  if ((vivas ?? 0) > 0 && !edicion.loteId) errores.loteId = 'Elija el lote donde quedan los lechones.';
  return errores;
}

/** El peso de la camada en kilos, `null` sin peso o `NaN` si está mal escrito. */
function pesoDeLaCamada({ pesoTotalKg, criasVivas }: EdicionDeCamada, unidad: UnidadDePeso): number | null {
  if (!pesoTotalKg.trim() || !enteroEscrito(criasVivas)) return null;
  return pesoEscritoEnKilos(pesoTotalKg, unidad) ?? Number.NaN;
}

function erroresDeCamada(edicion: EdicionDeCamada, unidad: UnidadDePeso, hoy: string): Record<string, string> {
  const errores = erroresDeConteos(edicion);
  const fecha = errorDeFecha(edicion.fecha, hoy);
  if (fecha) errores.fecha = fecha;
  if (Number.isNaN(pesoDeLaCamada(edicion, unidad)))
    errores.pesoTotalKg = 'Escriba el peso como un número mayor que cero, con hasta 2 decimales, o déjelo vacío.';
  return errores;
}

/** El servicio propuesto; si hay varios machos distintos y no se eligió, el parto va sin servicio. */
function servicioParaEnviar({ historia, fecha, servicioElegido }: EdicionDeCamada): string | null {
  const servicio = historia ? servicioDelParto(historia, fecha, servicioElegido) : null;
  return servicio === SIN_SERVICIO ? null : servicio;
}

/** Los conteos como números: sin escribir es cero. */
const conteosDe = ({ criasVivas, criasMuertas, criasMomificadas }: EdicionDeCamada) => ({
  criasVivas: enteroEscrito(criasVivas) ?? 0,
  criasMuertas: enteroEscrito(criasMuertas) ?? 0,
  criasMomificadas: enteroEscrito(criasMomificadas) ?? 0,
});

/** Lo que se manda (el peso en kilos), o los errores a mostrar. */
export function datosDeCamada(
  edicion: EdicionDeCamada,
  contexto: { clave: string; unidad: UnidadDePeso; hoy?: string },
): ResultadoDeEdicion<DatosDeCamada> {
  const errores = erroresDeCamada(edicion, contexto.unidad, contexto.hoy ?? hoyEnIso());
  if (Object.keys(errores).length || !edicion.madre) return conErrores(errores);
  const conteos = conteosDe(edicion);
  return {
    datos: {
      ...conteos,
      madreId: edicion.madre.id,
      fecha: edicion.fecha,
      tipo: edicion.tipo,
      pesoTotalKg: pesoDeLaCamada(edicion, contexto.unidad)?.toFixed(2) ?? null,
      loteId: conteos.criasVivas > 0 ? edicion.loteId : null,
      servicioId: servicioParaEnviar(edicion),
      claveDeCaptura: contexto.clave,
    },
  };
}
