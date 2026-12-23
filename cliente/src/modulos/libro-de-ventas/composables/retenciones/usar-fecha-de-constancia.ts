import { ref } from 'vue';
import { apiConstancias } from '../../servicios/constancias.api';

type LeerConstancia = (id: string) => Promise<{ fecha: string }>;

/** La fecha de una constancia, leída aparte; la respuesta que llega tarde de otra retención se descarta. */
export function usarFechaDeConstancia(obtener: LeerConstancia = (id) => apiConstancias.obtener(id)) {
  const fecha = ref<string | null>(null);
  const fallo = ref(false);
  let turno = 0;

  async function leer(constanciaId: string | null): Promise<void> {
    const mio = ++turno;
    fecha.value = null;
    fallo.value = false;
    if (!constanciaId) return;
    try {
      const constancia = await obtener(constanciaId);
      if (mio === turno) fecha.value = constancia.fecha;
    } catch {
      if (mio === turno) fallo.value = true;
    }
  }

  return { fecha, fallo, leer };
}
