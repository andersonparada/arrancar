import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { abrirArchivo } from '@/modulos/core/utilidades/archivos';
import { apiVacaciones } from '../../servicios/vacaciones.api';

/** La constancia para firma o huella de un goce; el botón se bloquea mientras se genera. */
export function usarConstanciaDeVacaciones() {
  const avisos = usarAvisos();
  const imprimiendo = ref(false);

  async function imprimir(novedadId: string): Promise<void> {
    if (imprimiendo.value) return;
    imprimiendo.value = true;
    try {
      abrirArchivo(await apiVacaciones.constanciaDelGoce(novedadId));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo generar la constancia.');
    } finally {
      imprimiendo.value = false;
    }
  }

  return { imprimiendo, imprimir };
}
