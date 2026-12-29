<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { salieronDe } from '../../composables/lotes/textos-de-lote';
import type { Lote } from '../../servicios/lotes.api';

defineProps<{ abierta: boolean; lote: Lote; enviando: boolean; error?: string }>();
const emit = defineEmits<{ guardar: []; cerrar: [] }>();
const motivo = defineModel<string>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="`Anular el lote n.º ${lote.numero}`" @cerrar="emit('cerrar')">
    <p class="mb-4 text-sm">
      Salen de la bodega «{{ lote.bodegaDeProductoNombre }}» los {{ salieronDe(lote) }} que entraron, y vuelven los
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
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase variante="peligro" :cargando="enviando" @click="emit('guardar')">Anular el lote</BotonBase>
    </template>
  </VentanaModal>
</template>
