import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiSolicitudes, type CruceConLaSat, type RespuestaDeLaSat } from '../servicios/solicitudes.api';
import { resumenDelCruce } from './resumen-del-cruce';

const mensajeDe = (error: unknown) => (error instanceof Error ? error.message : 'No se pudo completar.');

/** Corre una acción, vuelve a leer la bandeja y, si falla, lo dice. */
function usarEnvio(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const enviando = ref(false);

  async function hacer(accion: () => Promise<void>): Promise<boolean> {
    enviando.value = true;
    try {
      await accion();
      await alCambiar();
      return true;
    } catch (error) {
      avisos.error(mensajeDe(error));
      return false;
    } finally {
      enviando.value = false;
    }
  }

  return { avisos, enviando, hacer };
}

/** «Cruzar con la SAT» y anotar a mano lo que se vio en la Agencia Virtual. */
export function usarAceptacion(alCambiar: () => Promise<void>) {
  const { avisos, enviando, hacer } = usarEnvio(alCambiar);
  const cruce = ref<CruceConLaSat | null>(null);

  const cruzar = () =>
    hacer(async () => {
      cruce.value = await apiSolicitudes.cruzarConLaSat();
      avisos.exito(resumenDelCruce(cruce.value));
    });

  const marcar = (id: string, respuesta: RespuestaDeLaSat) =>
    hacer(async () => {
      await apiSolicitudes.marcarAceptacion(id, respuesta);
      avisos.exito(respuesta.aceptacion === 'aceptada' ? 'Anotada como aceptada.' : 'Anotada como rechazada.');
    });

  return { cruce, enviando, cruzar, marcar };
}
