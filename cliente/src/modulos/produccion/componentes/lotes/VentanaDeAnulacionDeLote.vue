<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { salieronDe } from '../../composables/lotes/textos-de-lote';
import type { Lote } from '../../servicios/lotes.api';

defineProps<{ abierta: boolean; lote: Lote; enviando: boolean; error?: string; yaUsado?: string | null }>();
const emit = defineEmits<{ guardar: []; cerrar: [] }>();
const motivo = defineModel<string>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="`Anular el lote n.º ${lote.numero}`" @cerrar="emit('cerrar')">
    <p class="mb-4 text-sm">
      Sale de la bodega «{{ lote.bodegaDeProductoNombre }}» lo que entró ({{ salieronDe(lote) }}) y vuelven los
      ingredientes a «{{ lote.bodegaDeInsumosNombre }}». Si ya se usó o se vendió algo, no se anula.
    </p>
    <CampoTexto
      :model-value="motivo"
      etiqueta="¿Por qué lo anula?"
      :error="error"
      :longitud-maxima="300"
      requerido
      @update:model-value="motivo = $event ?? ''"
    />
    <div v-if="yaUsado" class="mt-3 space-y-2 text-sm" role="alert">
      <p>{{ yaUsado }}</p>
      <RouterLink
        v-permiso="'inventarios.ajustes.crear'"
        :to="{ name: 'inventarios.ajustes.nuevo' }"
        class="font-medium text-campo-800 underline underline-offset-2 dark:text-campo-300"
      >
        Anotar un ajuste
      </RouterLink>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase variante="peligro" :cargando="enviando" @click="emit('guardar')">Anular el lote</BotonBase>
    </template>
  </VentanaModal>
</template>
