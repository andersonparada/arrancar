import type { DatosDeCambioDeIdentificacion } from '../../servicios/animales.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import type { HembraElegida } from './edicion-de-servicio';
import { conErrores, type ResultadoDeEdicion } from './resultado-de-edicion';

/** Lo que se escribe al ponerle arete a un animal que no lo tiene. */
export interface EdicionDeArete {
  abierta: boolean;
  animal: HembraElegida | null;
  arete: string;
}

export const areteCerrado = (): EdicionDeArete => ({ abierta: false, animal: null, arete: '' });

export const areteNuevo = (animal: HembraElegida): EdicionDeArete => ({ abierta: true, animal, arete: '' });

/** Lo que se manda al ponerle arete: el servidor revisa que no lo tenga otro animal. */
export function datosDeArete(
  edicion: EdicionDeArete,
  hoy: string = hoyEnIso(),
): ResultadoDeEdicion<{ animalId: string; cambio: DatosDeCambioDeIdentificacion }> {
  const arete = edicion.arete.trim();
  if (!arete) return conErrores({ nuevo: 'Escriba el número del arete.' });
  if (!edicion.animal) return conErrores({ animalId: 'Elija el animal.' });
  return {
    datos: { animalId: edicion.animal.id, cambio: { campo: 'arete', nuevo: arete, motivo: 'otro', fecha: hoy } },
  };
}
