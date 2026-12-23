<script setup lang="ts">
import { computed, ref } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { ParcelaElegida } from '../../composables/contratos/edicion-de-contrato';
import {
  alternarParcela,
  filtrarParcelas,
  type ParcelaParaElegir,
} from '../../composables/contratos/parcelas-del-contrato';

/**
 * Las parcelas que cubre el contrato: una lista para marcar (con buscador si son muchas) y, en cada marcada, los m²
 * que cubre si es solo una parte; vacío quiere decir que la cubre entera.
 */
const props = defineProps<{
  parcelas: ParcelaParaElegir[];
  cargando: boolean;
  hayLocalidad: boolean;
  error?: string;
  errores?: Record<string, string>;
  /** Qué entra al marcar un terreno; solo donde hay terrenos divididos. */
  ayuda?: string | undefined;
}>();
const elegidas = defineModel<ParcelaElegida[]>({ required: true });
const busqueda = ref('');
const visibles = computed(() => filtrarParcelas(props.parcelas, busqueda.value));
const marcada = (id: string): ParcelaElegida | undefined => elegidas.value.find(({ parcelaId }) => parcelaId === id);
function ponerSuperficie(id: string, valor: string | number | null | undefined): void {
  const destino = marcada(id);
  if (destino) destino.superficieM2 = valor === null || valor === undefined ? '' : String(valor);
}
const errorDe = (id: string): string | undefined => {
  const indice = elegidas.value.findIndex(({ parcelaId }) => parcelaId === id);
  return props.errores?.[`parcelas.${indice}.superficieM2`];
};
</script>

<template>
  <fieldset class="space-y-3" :aria-describedby="error ? 'error-de-parcelas' : undefined">
    <legend class="text-sm font-medium text-tierra-700 dark:text-tierra-200">
      Parcelas que cubre <span class="text-red-600" aria-hidden="true">*</span>
    </legend>
    <p v-if="ayuda" class="text-sm text-tierra-600 dark:text-tierra-300">{{ ayuda }}</p>
    <p v-if="!hayLocalidad" class="text-sm text-tierra-500">Elija primero la localidad para ver sus parcelas.</p>
    <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando parcelas…</p>
    <p v-else-if="!parcelas.length" class="text-sm text-tierra-500">
      Esta localidad no tiene parcelas activas. Registre las parcelas primero y vuelva a este formulario.
    </p>
    <template v-else>
      <CampoTexto
        v-if="parcelas.length > 8"
        v-model="busqueda"
        etiqueta="Buscar parcela"
        tipo="search"
        sin-correccion
      />
      <p class="text-xs text-tierra-500" role="status">
        {{ elegidas.length }} {{ elegidas.length === 1 ? 'parcela marcada' : 'parcelas marcadas' }}
      </p>
      <ul class="max-h-80 space-y-1 overflow-y-auto rounded-xl p-2 ring-1 ring-tierra-200 dark:ring-tierra-700">
        <li v-for="parcela in visibles" :key="parcela.id" class="rounded-lg px-2 py-1.5">
          <label class="flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              class="size-4 shrink-0 accent-campo-700"
              :checked="Boolean(marcada(parcela.id))"
              @change="elegidas = alternarParcela(elegidas, parcela.id)"
            />
            <span class="min-w-0 break-words">
              <span class="font-medium">{{ parcela.codigo }}</span> · {{ parcela.nombre }}
              <span v-if="parcela.inactiva" class="text-xs text-tierra-500"> (inactiva)</span>
            </span>
          </label>
          <div v-if="marcada(parcela.id)" class="mt-2 pl-7 sm:max-w-xs">
            <CampoTexto
              :model-value="marcada(parcela.id)?.superficieM2"
              :etiqueta="`m² que cubre en ${parcela.codigo} (vacío: toda)`"
              tipo="number"
              paso="0.01"
              :error="errorDe(parcela.id)"
              @update:model-value="ponerSuperficie(parcela.id, $event)"
            />
          </div>
        </li>
        <li v-if="!visibles.length" class="px-2 py-2 text-sm text-tierra-500">
          Ninguna parcela coincide con la búsqueda.
        </li>
      </ul>
    </template>
    <p v-if="error" id="error-de-parcelas" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
