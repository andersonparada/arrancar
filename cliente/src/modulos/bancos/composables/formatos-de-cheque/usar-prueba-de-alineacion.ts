import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiFormatosDeCheque } from '../../servicios/formatos-de-cheque.api';
import { apiPlantillasDeCheque } from '../../servicios/plantillas-de-cheque.api';
import type { ClaveDePlantilla, PruebaDeAlineacion } from '../../servicios/tipos-de-formatos-de-cheque';
import { reglaDePagina } from './estilos-de-impresion-de-cheque';
import { usarPapelImpreso } from '@/modulos/core/composables/usar-papel-impreso';

/** Qué se prueba: un formato guardado, una plantilla de fábrica sin guardar o una versión de una base (solo soporte). */
export interface OrigenDeLaPrueba {
  formatoId?: string;
  plantilla?: ClaveDePlantilla;
  version?: { clave: string; numero: number };
}

function traerLaPrueba({ formatoId, plantilla, version }: OrigenDeLaPrueba): Promise<PruebaDeAlineacion> {
  if (version) return apiPlantillasDeCheque.prueba(version.clave, version.numero);
  return formatoId
    ? apiFormatosDeCheque.pruebaDeFormato(formatoId)
    : apiFormatosDeCheque.pruebaDePlantilla(plantilla ?? 'cheque_suelto');
}

/**
 * La hoja de prueba de alineación: no marca nada ni gasta cheques. «La prueba quedó alineada» solo existe para un
 * formato guardado (una plantilla sin formato propio nunca figura como probada).
 */
export function usarPruebaDeAlineacion(origen: OrigenDeLaPrueba) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const { datos: prueba, cargando } = usarCarga<PruebaDeAlineacion | null>(
    () => traerLaPrueba(origen),
    null,
    'No se pudo preparar la hoja de prueba.',
  );
  const impresa = ref(false);
  usarPapelImpreso(() => (prueba.value ? reglaDePagina(prueba.value.cheque.papel) : ''));

  function imprimir(): void {
    window.print();
    impresa.value = true;
  }

  async function marcarAlineada(): Promise<void> {
    const { formatoId } = origen;
    if (!formatoId || !prueba.value) return;
    const { huella } = prueba.value;
    if (!(await enviar(() => apiFormatosDeCheque.marcarProbado(formatoId, huella)))) return;
    prueba.value = { ...prueba.value, probado: true };
    avisos.exito('Listo: el formato quedó probado.');
  }

  return { prueba, cargando, impresa, enviando, imprimir, marcarAlineada };
}
