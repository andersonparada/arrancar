import { usarYaContado } from '../ya-contado/usar-ya-contado';
import { usarAsignacion } from './usar-asignacion';
import { usarBandeja } from './usar-bandeja';

/** La pantalla Asignar costos: la bandeja y la ventana de asignar, que la recarga al guardar. */
export function usarAsignarCostos() {
  const bandeja = usarBandeja();
  return { bandeja, asignacion: usarAsignacion(bandeja.cargar), yaContado: usarYaContado(bandeja.cargar) };
}
