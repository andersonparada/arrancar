<script setup lang="ts">
import { onMounted, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { textoDeClientesEncontrados } from '../../composables/pagos-en-caja/textos-del-pago';
import { LETRAS_PARA_BUSCAR } from '../../composables/pagos-en-caja/usar-datos-del-pago';
import type { ClienteDeCaja } from '../../servicios/tipos-de-pagos-en-caja';

/** Busca al cliente por nombre o NIT y lo elige con un toque o con Tab y Enter. */
const props = defineProps<{
  resultados: ClienteDeCaja[];
  buscando: boolean;
  buscado: boolean;
  etiqueta?: string;
  /** Cuando la búsqueda está a media pantalla y no es por donde se empieza. */
  sinEnfocar?: boolean;
  /** Si aquí mismo se ofrece registrar al cliente que no sale. */
  puedeRegistrar?: boolean;
}>();
const texto = defineModel<string>({ required: true });
defineEmits<{ elegir: [cliente: ClienteDeCaja]; registrar: [] }>();
const raiz = ref<HTMLElement | null>(null);
onMounted(() => !props.sinEnfocar && raiz.value?.querySelector('input')?.focus());
const escribir = (valor: string | number | null | undefined): void => void (texto.value = String(valor ?? ''));
</script>

<template>
  <div ref="raiz" class="space-y-2">
    <CampoTexto
      :model-value="texto"
      :etiqueta="etiqueta ?? 'Cliente que paga'"
      tipo="search"
      autocompletar="off"
      sin-correccion
      :longitud-maxima="80"
      :ayuda="`Escriba al menos ${LETRAS_PARA_BUSCAR} letras del nombre o del NIT.`"
      @update:model-value="escribir"
    />
    <p class="sr-only" role="status">
      {{ buscando ? 'Buscando…' : buscado ? textoDeClientesEncontrados(resultados.length) : '' }}
    </p>
    <ul v-if="resultados.length > 0" class="space-y-1" aria-label="Clientes encontrados">
      <li v-for="cliente in resultados" :key="cliente.id">
        <button
          type="button"
          class="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-3 text-left ring-1 ring-tierra-200 hover:bg-tierra-100 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:ring-tierra-700 dark:hover:bg-tierra-800"
          @click="$emit('elegir', cliente)"
        >
          <span class="min-w-0 font-medium break-words">{{ cliente.nombre }}</span>
          <span v-if="cliente.identificador" class="shrink-0 text-sm text-tierra-600 dark:text-tierra-300">
            NIT {{ cliente.identificador }}
          </span>
        </button>
      </li>
    </ul>
    <div v-else-if="buscado" class="space-y-2">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        No se encontró un cliente activo así. Revise cómo está escrito o
        {{ puedeRegistrar ? 'regístrelo aquí.' : 'pida que lo registren en Clientes.' }}
      </p>
      <BotonBase v-if="puedeRegistrar" variante="secundario" pequeno @click="$emit('registrar')">
        Registrar cliente nuevo
      </BotonBase>
    </div>
  </div>
</template>
