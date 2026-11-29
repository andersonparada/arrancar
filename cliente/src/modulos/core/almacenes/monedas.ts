import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { apiMonedas, type Moneda } from '../servicios/monedas.api';
import { monedasElegibles, opcionesDeMoneda, simboloDeMoneda } from '../utilidades/opciones-de-moneda';
import { usarSesion } from './sesion';

/** Trae el catálogo la primera vez; las siguientes no piden nada y las simultáneas comparten la misma petición. */
function cargadorDelCatalogo(catalogo: { value: Moneda[] }, cargado: { value: boolean }): () => Promise<void> {
  let pendiente: Promise<void> | null = null;
  return () => {
    if (cargado.value) return Promise.resolve();
    pendiente ??= apiMonedas
      .listar()
      .then((monedas) => {
        catalogo.value = monedas;
        cargado.value = true;
      })
      .finally(() => {
        pendiente = null;
      });
    return pendiente;
  };
}

/** Envuelve la carga para que un fallo quede como mensaje (y se pueda reintentar) en vez de perderse. */
function cargaConError(cargarCatalogo: () => Promise<void>) {
  const errorDeCarga = ref('');
  async function cargar(): Promise<void> {
    errorDeCarga.value = '';
    try {
      await cargarCatalogo();
    } catch (fallo) {
      errorDeCarga.value =
        fallo instanceof Error ? fallo.message : 'No se pudo cargar el catálogo de monedas. Intenta de nuevo.';
    }
  }
  return { cargar, errorDeCarga };
}

/**
 * El catálogo de monedas (se pide una vez por sesión) y si Multimoneda está activo en la empresa. Con el módulo
 * inactivo no se ofrece otra moneda que el quetzal; lo ya registrado en otra moneda sigue mostrándose.
 */
export const usarMonedas = defineStore('monedas', () => {
  const [sesion, catalogo, cargado] = [usarSesion(), ref<Moneda[]>([]), ref(false)];
  const multimonedaActivo = computed(() => sesion.moduloActivo('multimoneda'));
  const disponibles = computed(() => (multimonedaActivo.value ? monedasElegibles(catalogo.value) : []));
  const { cargar, errorDeCarga } = cargaConError(cargadorDelCatalogo(catalogo, cargado));

  watch(
    () => sesion.autenticado,
    (autenticado) => {
      if (autenticado) return;
      catalogo.value = [];
      cargado.value = false;
    },
  );

  return {
    catalogo,
    cargado,
    multimonedaActivo,
    disponibles,
    ...{ errorDeCarga, cargar },
    opciones: (actual?: string | null) => opcionesDeMoneda(catalogo.value, multimonedaActivo.value, actual),
    simbolo: (codigo: string) => simboloDeMoneda(catalogo.value, codigo),
  };
});
