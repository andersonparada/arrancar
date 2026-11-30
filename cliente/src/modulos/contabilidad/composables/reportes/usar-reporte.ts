import { ref, shallowRef, type Ref, type ShallowRef } from 'vue';
import { mensajeDeFallo } from './filtros-de-reporte';

export interface OpcionesDeReporte<F, R> {
  /** Los problemas de los filtros por campo, con cómo corregirlos; sin problemas, `{}`. */
  validar: (filtros: F) => Record<string, string | undefined>;
  /** Pide el reporte al servidor; `pagina` es 1 salvo en «Ver más». */
  traer: (filtros: F, pagina: number) => Promise<R>;
  /** Junta la página nueva con lo ya traído (solo los reportes que se piden por páginas). */
  unir?: (anterior: R, nueva: R) => R;
}

interface EstadoDeReporte<F, R> {
  reporte: ShallowRef<R | null>;
  usados: ShallowRef<F | null>;
  cargando: Ref<boolean>;
  error: Ref<string | null>;
  errores: Ref<Record<string, string | undefined>>;
}

function crearEstado<F, R>(): EstadoDeReporte<F, R> {
  return {
    reporte: shallowRef<R | null>(null),
    usados: shallowRef<F | null>(null),
    cargando: ref(false),
    error: ref<string | null>(null),
    errores: ref<Record<string, string | undefined>>({}),
  };
}

/** La petición de una página: lleva su turno y, si llega tarde, su respuesta se descarta. */
function crearPeticion<F, R>(estado: EstadoDeReporte<F, R>, opciones: OpcionesDeReporte<F, R>) {
  let turno = 0;
  return async (pagina: number, filtros: F): Promise<boolean> => {
    const mio = ++turno;
    estado.cargando.value = true;
    estado.error.value = null;
    try {
      const nueva = await opciones.traer(filtros, pagina);
      if (mio !== turno) return false;
      const anterior = estado.reporte.value;
      estado.reporte.value = pagina > 1 && anterior && opciones.unir ? opciones.unir(anterior, nueva) : nueva;
      estado.usados.value = filtros;
      return true;
    } catch (fallo) {
      if (mio === turno) estado.error.value = mensajeDeFallo(fallo);
    } finally {
      if (mio === turno) estado.cargando.value = false;
    }
    return false;
  };
}

/**
 * Arma un reporte a pedido: «Ver reporte» valida los filtros y lo trae; «Ver más» agrega la página siguiente. Cada
 * petición lleva su turno, así que una respuesta atrasada (filtros que ya cambiaron) se descarta. Los filtros que
 * se usaron quedan en `usados`, para que el encabezado impreso diga lo que de verdad se consultó.
 */
export function usarReporte<F, R>(filtros: F, opciones: OpcionesDeReporte<F, R>) {
  const estado = crearEstado<F, R>();
  const pedir = crearPeticion(estado, opciones);
  let pagina = 1;

  async function generar(): Promise<void> {
    estado.errores.value = opciones.validar(filtros);
    if (Object.values(estado.errores.value).some(Boolean)) return;
    if (await pedir(1, { ...filtros })) pagina = 1;
  }

  const verMas = async (): Promise<void> => {
    const siguiente = pagina + 1;
    if (estado.usados.value && (await pedir(siguiente, estado.usados.value))) pagina = siguiente;
  };

  return { ...estado, generar, verMas };
}
