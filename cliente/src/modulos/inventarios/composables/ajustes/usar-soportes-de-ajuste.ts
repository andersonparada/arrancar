import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiAjustes, type Ajuste, type LineaDeAjuste } from '../../servicios/ajustes.api';

/** Abre un archivo en otra pestaña y suelta la dirección temporal pasado un rato. */
function mostrar(contenido: Blob): void {
  const direccion = URL.createObjectURL(contenido);
  window.open(direccion, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(direccion), 60_000);
}

/**
 * Subir y abrir el soporte (acta o denuncia) de cada línea del ajuste. `lineaOcupada` es la línea que está subiendo,
 * para que su botón diga «Subiendo…» y no se pulse dos veces.
 */
export function usarSoportesDeAjuste(ajuste: Ref<Ajuste | null>) {
  const avisos = usarAvisos();
  const lineaOcupada = ref<string | null>(null);

  async function subir(linea: LineaDeAjuste, archivo: File | undefined): Promise<void> {
    if (!ajuste.value || !archivo || lineaOcupada.value) return;
    lineaOcupada.value = linea.id;
    try {
      ajuste.value = await apiAjustes.subirSoporte(ajuste.value.id, linea.id, archivo);
      avisos.exito(`Soporte de «${linea.articuloNombre}» guardado.`);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo subir el soporte. Intente de nuevo.');
    } finally {
      lineaOcupada.value = null;
    }
  }

  async function abrir(linea: LineaDeAjuste): Promise<void> {
    if (!ajuste.value) return;
    try {
      mostrar((await apiAjustes.abrirSoporte(ajuste.value.id, linea.id)).contenido);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo abrir el soporte.');
    }
  }

  return { lineaOcupada, subir, abrir };
}
