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

/**
 * El catálogo de monedas (se pide una vez por sesión) y si Multimoneda está activo en la empresa. Con el módulo
 * inactivo no se ofrece otra moneda que el quetzal; lo ya registrado en otra moneda sigue mostrándose.
 */
export const usarMonedas = defineStore('monedas', () => {
  const sesion = usarSesion();
  const catalogo = ref<Moneda[]>([]);
  const cargado = ref(false);
  const multimonedaActivo = computed(() => sesion.moduloActivo('multimoneda'));
  const disponibles = computed(() => (multimonedaActivo.value ? monedasElegibles(catalogo.value) : []));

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
    cargar: cargadorDelCatalogo(catalogo, cargado),
    opciones: (actual?: string | null) => opcionesDeMoneda(catalogo.value, multimonedaActivo.value, actual),
    simbolo: (codigo: string) => simboloDeMoneda(catalogo.value, codigo),
  };
});
