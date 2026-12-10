import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiTraslados, type Boleta } from '../../servicios/traslados.api';
import { avisoDeFirmada, mensajeDeErrorDeFirmada, problemaDeLaFirmada } from './firmada-de-boleta';

/** Abre el escaneo en otra pestaña. */
function abrirFirmada(boleta: Boleta | null): void {
  if (boleta) window.open(apiTraslados.direccionDeFirmada(boleta.grupoId), '_blank', 'noopener');
}

/** Subir y abrir el escaneo firmado de la boleta; el error se dice junto al botón, con cómo corregirlo. */
export function usarFirmadaDeBoleta(boleta: Ref<Boleta | null>) {
  const avisos = usarAvisos();
  const enviando = ref(false);
  const error = ref<string>();

  async function subir(archivo: File): Promise<void> {
    const actual = boleta.value;
    if (!actual || enviando.value) return;
    error.value = problemaDeLaFirmada(archivo) ?? undefined;
    if (error.value) return;
    const reemplaza = actual.firmada !== null;
    enviando.value = true;
    try {
      const firmada = await apiTraslados.subirFirmada(actual.grupoId, archivo);
      boleta.value = { ...actual, firmada };
      avisos.exito(avisoDeFirmada(reemplaza));
    } catch (causa) {
      error.value = mensajeDeErrorDeFirmada(causa);
    } finally {
      enviando.value = false;
    }
  }

  return { enviando, error, subir, ver: () => abrirFirmada(boleta.value) };
}
