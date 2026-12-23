<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';

/** Elegir el artículo de un bien que hasta ahora se vendía sin control de existencia. */
const props = defineProps<{
  abierta: boolean;
  producto: string;
  /** `null`: no se pueden leer los artículos. */
  opciones: OpcionBuscable<string | null>[] | null;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ vincular: [articuloId: string | null]; cerrar: [] }>();
const articuloId = ref<string | null>(null);
watch(
  () => props.abierta,
  () => (articuloId.value = null),
);
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Vincular a un artículo" @cerrar="emit('cerrar')">
    <form id="formulario-de-vinculo" class="space-y-4" @submit.prevent="emit('vincular', articuloId)">
      <p v-if="opciones === null" role="alert" class="text-sm text-red-700 dark:text-red-400">
        No se pueden leer los artículos de Inventarios. Pida permiso para verlos.
      </p>
      <CampoSelector
        v-else
        v-model="articuloId"
        etiqueta="Artículo de Inventarios"
        :opciones="opciones"
        :error="errores.articuloId"
        requerido
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Desde ahora, al vender «{{ producto }}» se descontará de la bodega de la caja. Las ventas pasadas no se
        descargan: la existencia inicial entra en Inventarios por saldo inicial o conteo.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-vinculo" :cargando="enviando" :deshabilitado="opciones === null">
        Vincular
      </BotonBase>
    </template>
  </VentanaModal>
</template>
