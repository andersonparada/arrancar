import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiLabores } from '../../servicios/labores.api';
import type { FormaDeLabor, PrecioDeLabor } from '../../servicios/labores.tipos';
import { tituloDeForma } from './detalles-de-labor';
import { FORMATOS } from './formatos';
import { filasDelHistorial } from './historial-de-precios';

/** La anulación de un precio dentro del historial: pide el motivo ahí mismo. */
function usarAnulacion(despues: () => Promise<unknown>) {
  const precioId = ref<string | null>(null);
  const motivo = ref('');
  const { enviando, errores, enviar } = usarFormulario();

  function empezar(id: string): void {
    errores.value = {};
    motivo.value = '';
    precioId.value = id;
  }

  async function anular(): Promise<void> {
    const id = precioId.value;
    if (!id || !(await enviar(() => apiLabores.anularPrecio(id, motivo.value.trim())))) return;
    precioId.value = null;
    usarAvisos().exito('Precio anulado.');
    await despues();
  }

  const escribir = (texto: string) => (motivo.value = texto);
  return { precioId, motivo, escribir, enviando, errores, empezar, anular, cancelar: () => (precioId.value = null) };
}

/** Trae los precios de la forma abierta. */
function usarPreciosDeForma() {
  const forma = ref<FormaDeLabor | null>(null);
  const precios = ref<PrecioDeLabor[]>([]);
  const cargando = ref(false);

  async function cargar(): Promise<void> {
    if (!forma.value) return;
    cargando.value = true;
    try {
      precios.value = await apiLabores.precios(forma.value.id);
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo cargar el historial.');
    } finally {
      cargando.value = false;
    }
  }

  return { forma, precios, cargando, cargar };
}

/** El historial de precios de una forma; `alCambiar` actualiza la pantalla de atrás. */
export function usarHistorial(alCambiar: () => Promise<unknown>) {
  const { forma, precios, cargando, cargar } = usarPreciosDeForma();
  const anulacion = usarAnulacion(async () => Promise.all([cargar(), alCambiar()]));

  async function abrir(elegida: FormaDeLabor): Promise<void> {
    forma.value = elegida;
    precios.value = [];
    anulacion.cancelar();
    await cargar();
  }

  return {
    forma,
    titulo: computed(() => (forma.value ? `Precios · ${tituloDeForma(forma.value)}` : 'Precios')),
    filas: computed(() => filasDelHistorial(precios.value, FORMATOS)),
    cargando,
    anulacion,
    abrir,
    cerrar: () => (forma.value = null),
  };
}

export type HistorialEnUso = ReturnType<typeof usarHistorial>;
