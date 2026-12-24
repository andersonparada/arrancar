import type { DatosDeDestete } from '../../servicios/reproduccion.api';
import type { MetodoDePesaje } from '../../servicios/pesajes.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { pesoEscritoEnKilos, type UnidadDePeso } from '../animales/conversion-de-peso';
import type { HembraElegida } from './edicion-de-servicio';
import { conErrores, errorDeFecha, type ResultadoDeEdicion } from './resultado-de-edicion';

/** Secar a una hembra en lactancia: solo pide desde qué día. */
export interface EdicionDeSecado {
  abierta: boolean;
  hembra: HembraElegida | null;
  fecha: string;
}

export const secadoCerrado = (): EdicionDeSecado => ({ abierta: false, hembra: null, fecha: hoyEnIso() });

export const secadoNuevo = (hembra: HembraElegida, hoy: string = hoyEnIso()): EdicionDeSecado => ({
  abierta: true,
  hembra,
  fecha: hoy,
});

/** Lo que se manda al secar (la hembra y el día), o el error del campo. */
export function datosDeSecado(
  edicion: EdicionDeSecado,
  hoy: string = hoyEnIso(),
): ResultadoDeEdicion<{ hembraId: string; fecha: string }> {
  const fecha = errorDeFecha(edicion.fecha, hoy);
  if (fecha) return conErrores({ fecha });
  if (!edicion.hembra) return conErrores({ hembraId: 'Elija la hembra.' });
  return { datos: { hembraId: edicion.hembra.id, fecha: edicion.fecha } };
}

/** Lo que se manda al destetar: el animal y los datos del destete. */
export type DatosDeDesteteDelAnimal = DatosDeDestete & { animalId: string };

/** Destetar a una cría: el día y, si se pesa, el peso. */
export interface EdicionDeDestete {
  abierta: boolean;
  animal: HembraElegida | null;
  fecha: string;
  /** En la unidad de la empresa; vacío si no se pesa. */
  peso: string;
  metodo: MetodoDePesaje;
}

export const desteteCerrado = (): EdicionDeDestete => ({
  abierta: false,
  animal: null,
  fecha: hoyEnIso(),
  peso: '',
  metodo: 'bascula',
});

export const desteteNuevo = (animal: HembraElegida, hoy: string = hoyEnIso()): EdicionDeDestete => ({
  ...desteteCerrado(),
  abierta: true,
  animal,
  fecha: hoy,
});

const kilosDelDestete = (edicion: EdicionDeDestete, unidad: UnidadDePeso): number | null =>
  edicion.peso.trim() ? pesoEscritoEnKilos(edicion.peso, unidad) : null;

function erroresDelDestete(edicion: EdicionDeDestete, unidad: UnidadDePeso, hoy: string): Record<string, string> {
  const errores: Record<string, string> = {};
  const fecha = errorDeFecha(edicion.fecha, hoy);
  if (fecha) errores.fecha = fecha;
  if (edicion.peso.trim() && kilosDelDestete(edicion, unidad) === null) {
    errores.pesoKg = 'Escriba el peso como un número mayor que cero, con hasta 2 decimales o déjelo vacío.';
  }
  if (!edicion.animal) errores.animalId = 'Elija la cría.';
  return errores;
}

/** Lo que se manda al destetar, con el peso (si se escribió) convertido a kilos, o los errores a mostrar. */
export function datosDeDestete(
  edicion: EdicionDeDestete,
  unidad: UnidadDePeso,
  hoy: string = hoyEnIso(),
): ResultadoDeEdicion<DatosDeDesteteDelAnimal> {
  const errores = erroresDelDestete(edicion, unidad, hoy);
  if (Object.keys(errores).length || !edicion.animal) return conErrores(errores);
  const kilos = kilosDelDestete(edicion, unidad);
  return {
    datos: {
      animalId: edicion.animal.id,
      fecha: edicion.fecha,
      pesoKg: kilos === null ? null : kilos.toFixed(2),
      metodoDelPeso: edicion.metodo,
    },
  };
}
