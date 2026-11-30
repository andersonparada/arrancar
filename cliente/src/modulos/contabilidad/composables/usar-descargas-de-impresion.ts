import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { ArchivoDescargado } from '@/modulos/core/servicios/cliente-http';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';

/** Baja un PDF (copia, impresión, anexo o constancia) y avisa si falla; `descargando` dice si hay una en curso. */
export function usarDescargasDeImpresion() {
  const avisos = usarAvisos();
  const descargando = ref(false);

  /** @returns `true` si el archivo se guardó. */
  async function descargar(obtener: () => Promise<ArchivoDescargado>): Promise<boolean> {
    descargando.value = true;
    try {
      guardarArchivo(await obtener());
      return true;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo descargar el archivo.');
      return false;
    } finally {
      descargando.value = false;
    }
  }

  return { descargando, descargar };
}
