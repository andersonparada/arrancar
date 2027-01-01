<script setup lang="ts">
import { Scale } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { QUE_HACER_CON_LOTE_YA_USADO, salieronDe } from '../../composables/lotes/textos-de-lote';
import type { Lote } from '../../servicios/lotes.api';

defineProps<{
  abierta: boolean;
  lote: Lote;
  enviando: boolean;
  error?: string;
  yaUsado?: string | null;
  /** Ya hay una corrección esperando: no se ofrece pedir otra. */
  hayPendiente?: boolean;
}>();
const emit = defineEmits<{ guardar: []; cerrar: []; corregir: [] }>();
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
      <p v-if="hayPendiente" class="font-medium">Ya hay una corrección de peso esperando que la aprueben.</p>
      <ul v-if="!hayPendiente" class="list-disc space-y-1 pl-5">
        <li>{{ QUE_HACER_CON_LOTE_YA_USADO.deMas }}</li>
        <li>{{ QUE_HACER_CON_LOTE_YA_USADO.deMenos }}</li>
      </ul>
      <p v-if="!hayPendiente" class="font-medium">{{ QUE_HACER_CON_LOTE_YA_USADO.siguiente }}</p>
      <span v-if="!hayPendiente" v-permiso="'produccion.correcciones-de-peso.crear'" class="contents">
        <BotonBase :icono="Scale" @click="emit('corregir')">Corregir el peso</BotonBase>
      </span>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase variante="peligro" :cargando="enviando" @click="emit('guardar')">Anular el lote</BotonBase>
    </template>
  </VentanaModal>
</template>
