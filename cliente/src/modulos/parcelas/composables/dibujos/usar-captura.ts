import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { calidadDeSenal, type EsquinaLeida } from './captura';
import { usarMarcado } from './usar-marcado';
import { usarPantallaEncendida } from './usar-pantalla-encendida';
import { usarUbicacion } from './usar-ubicacion';

/** La ubicación, la pantalla encendida y el marcado, que se prenden y apagan juntos. */
export function usarCaptura(alMarcar: (esquina: EsquinaLeida) => void) {
  const sesion = usarSesion();
  const marcado = usarMarcado(() => sesion.config('parcelas.dibujos.segundos_por_esquina', 20), alMarcar);
  const ubicacion = usarUbicacion(marcado.recibir);
  const pantalla = usarPantallaEncendida();
  const calidad = computed(() =>
    calidadDeSenal(
      ubicacion.ultima.value?.precisionM ?? null,
      sesion.config('parcelas.dibujos.precision_para_avisar', 10),
    ),
  );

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
