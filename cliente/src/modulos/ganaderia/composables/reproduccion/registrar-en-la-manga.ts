import { apiAnimales } from '../../servicios/animales.api';
import { apiReproduccion } from '../../servicios/reproduccion.api';
import type { EdicionDeActividad, EnvioDeActividad } from './captura-de-actividad';
import { resumenDelEnvio } from './captura-de-actividad';
import { enviarServicio, MENSAJE_DE_MISMO_CELO } from './envio-de-servicio';
import { hechoDelDiagnostico, hechoDelServicio, type HechoDeLaManga } from './usar-hechos-de-la-manga';

/** Lo que sigue escrito para el próximo animal (el tipo, el toro, el método) y lo que se borra (resultado, días, peso, arete). */
export const edicionParaElSiguiente = (e: EdicionDeActividad): EdicionDeActividad => ({
  ...e,
  resultado: null,
  diasDeGestacion: '',
  peso: '',
  arete: '',
});

/** Manda el registro al servidor y devuelve lo que se anota en la lista de la manga. */
export async function registrar(
  envio: EnvioDeActividad,
  rotulo: string,
  mostrarPeso: (kilos: number) => string,
): Promise<HechoDeLaManga> {
  if (envio.actividad === 'servicios') {
    const registrado = await enviarServicio(envio.datos);
    if (!registrado) throw new Error(MENSAJE_DE_MISMO_CELO);
    return hechoDelServicio(registrado.servicio, rotulo);
  }
  if (envio.actividad === 'palpacion') {
    return hechoDelDiagnostico((await apiReproduccion.registrarDiagnostico(envio.datos)).diagnostico, rotulo);
  }
  const { animalId } = envio.datos;
  if (envio.actividad === 'destete') {
    const { animalId: _animal, ...datos } = envio.datos;
    await apiReproduccion.destetar(animalId, datos);
  } else {
    await apiAnimales.cambiarIdentificacion(animalId, envio.datos.cambio);
  }
  return { id: animalId, animalId, rotulo, resumen: resumenDelEnvio(envio, mostrarPeso), deshacer: null };
}
