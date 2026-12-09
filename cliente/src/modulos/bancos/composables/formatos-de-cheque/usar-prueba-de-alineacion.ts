import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiChequeras } from '../../servicios/chequeras.api';
import { apiFormatosDeCheque } from '../../servicios/formatos-de-cheque.api';
import { apiPlantillasDeCheque } from '../../servicios/plantillas-de-cheque.api';
import type { ClaveDePlantilla, PruebaDeAlineacion } from '../../servicios/tipos-de-formatos-de-cheque';
import { reglaDePagina } from './estilos-de-impresion-de-cheque';
import { usarPapelImpreso } from '@/modulos/core/composables/usar-papel-impreso';

/** Qué se prueba: un formato guardado, el de una chequera (con su ajuste fino), una plantilla de fábrica sin guardar o una versión de una base (solo soporte). */
export interface OrigenDeLaPrueba {
  formatoId?: string;
  chequeraId?: string;
  plantilla?: ClaveDePlantilla;
  version?: { clave: string; numero: number };
}

function traerLaPrueba({ formatoId, chequeraId, plantilla, version }: OrigenDeLaPrueba): Promise<PruebaDeAlineacion> {
  if (version) return apiPlantillasDeCheque.prueba(version.clave, version.numero);
  if (chequeraId) return apiChequeras.prueba(chequeraId);
  return formatoId
    ? apiFormatosDeCheque.pruebaDeFormato(formatoId)
    : apiFormatosDeCheque.pruebaDePlantilla(plantilla ?? 'cheque_suelto');
}

/** Se confirma sobre la chequera o sobre el formato; una plantilla de fábrica sin formato propio no se puede. */
function confirmarLaPrueba({ formatoId, chequeraId }: OrigenDeLaPrueba, huella: string) {
  if (chequeraId) return () => apiChequeras.marcarProbado(chequeraId, huella);
  return formatoId ? () => apiFormatosDeCheque.marcarProbado(formatoId, huella) : null;
}

/** Si el formato cambió, la hoja impresa ya no vale: se trae la prueba nueva y se pide imprimirla de nuevo. */
async function alVencerLaPrueba(error: unknown, impresa: Ref<boolean>, cargar: () => Promise<void>): Promise<never> {
  if (error instanceof ErrorApi && error.estado === 409) {
    impresa.value = false;
    await cargar();
  }
  throw error;
}

/**
 * La hoja de prueba de alineación: no marca nada ni gasta cheques. «La prueba quedó alineada» solo existe para un
 * formato guardado o una chequera (una plantilla sin formato propio nunca figura como probada). Si el formato cambió
 * entre la impresión y el clic, el servidor responde que la prueba quedó desactualizada y se pide imprimirla de nuevo.
 */
export function usarPruebaDeAlineacion(origen: OrigenDeLaPrueba) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const {
    datos: prueba,
    cargando,
    cargar,
  } = usarCarga<PruebaDeAlineacion | null>(() => traerLaPrueba(origen), null, 'No se pudo preparar la hoja de prueba.');
  const impresa = ref(false);
  usarPapelImpreso(() => (prueba.value ? reglaDePagina(prueba.value.cheque.papel) : ''));

  function imprimir(): void {
    window.print();
    impresa.value = true;
  }

  async function marcarAlineada(): Promise<void> {
    if (!prueba.value) return;
    const confirmar = confirmarLaPrueba(origen, prueba.value.huella);
    if (!confirmar || !(await enviar(() => confirmar().catch((error) => alVencerLaPrueba(error, impresa, cargar)))))
      return;
    prueba.value = { ...prueba.value, probado: true };
    avisos.exito('Listo: la prueba quedó guardada.');
  }

  return { prueba, cargando, impresa, enviando, imprimir, marcarAlineada };
}
