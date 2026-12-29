import { onScopeDispose, ref } from 'vue';
import type { Lectura } from './captura';

const PERMISO_NEGADO = 1;

export function mensajeDeUbicacion(codigo: number): string {
  if (codigo === PERMISO_NEGADO) {
    return 'El navegador no tiene permiso para ver su ubicación. Tóquelo en el candado de la barra de direcciones, permita «Ubicación» y vuelva a empezar.';
  }
  return 'El teléfono no está dando la ubicación. Revise que el GPS esté encendido y salga a cielo abierto.';
}

export function motivoSinUbicacion(): string | null {
  if (!window.isSecureContext) return 'Caminar necesita una conexión segura (https). Pida que la instalen.';
  return 'geolocation' in navigator ? null : 'Este equipo no puede dar su ubicación: use un teléfono con GPS.';
}

const OPCIONES: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 };

const aLectura = ({ coords }: GeolocationPosition): Lectura => ({
  latitud: coords.latitude,
  longitud: coords.longitude,
  precisionM: coords.accuracy,
});

/** La ubicación solo se pide al empezar y se apaga al pausar, terminar o salir de la pantalla. */
export function usarUbicacion(alLeer: (lectura: Lectura) => void = () => {}) {
  const ultima = ref<Lectura | null>(null);
  const error = ref<string | null>(null);
  let vigilancia: number | null = null;

  function detener(): void {
    if (vigilancia !== null) navigator.geolocation.clearWatch(vigilancia);
    vigilancia = null;
    ultima.value = null;
  }

  function recibir(posicion: GeolocationPosition): void {
    error.value = null;
    ultima.value = aLectura(posicion);
    alLeer(ultima.value);
  }

  const fallar = (fallo: GeolocationPositionError) => (error.value = mensajeDeUbicacion(fallo.code));

  function iniciar(): void {
    detener();
    error.value = motivoSinUbicacion();
    if (!error.value) vigilancia = navigator.geolocation.watchPosition(recibir, fallar, OPCIONES);
  }

  onScopeDispose(detener);
  return { ultima, error, iniciar, detener };
}
