import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { calidadDeSenal, type EsquinaLeida, type Lectura } from './captura';
import { usarMarcado } from './usar-marcado';
import { usarPantallaEncendida } from './usar-pantalla-encendida';
import { usarUbicacion } from './usar-ubicacion';

const usarCalidad = (precision: () => number | null) => {
  const sesion = usarSesion();
  return computed(() => calidadDeSenal(precision(), sesion.config('parcelas.dibujos.precision_para_avisar', 10)));
};

/** La ubicación, la pantalla encendida y el marcado, que se prenden y apagan juntos. */
export function usarCaptura(
  alMarcar: (esquina: EsquinaLeida) => void,
  /** `true` si la esquina que se está marcando ya no sirve. */
  alLeer: (lectura: Lectura, marcando: boolean) => boolean,
) {
  const sesion = usarSesion();
  const marcado = usarMarcado(() => sesion.config('parcelas.dibujos.segundos_por_esquina', 20), alMarcar);
  const ubicacion = usarUbicacion((lectura) => {
    marcado.recibir(lectura);
    if (alLeer(lectura, marcado.restan.value > 0)) marcado.cancelar();
  });
  const pantalla = usarPantallaEncendida();
  const calidad = usarCalidad(() => ubicacion.ultima.value?.precisionM ?? null);

  function encender(): void {
    ubicacion.iniciar();
    void pantalla.pedir();
  }

  function apagar(): void {
    marcado.cancelar();
    ubicacion.detener();
    pantalla.soltar();
  }

  return { marcado, ubicacion, pantalla, calidad, encender, apagar };
}
