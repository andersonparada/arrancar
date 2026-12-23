<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

/** Anular pide el motivo y dice qué se deshace. */
defineProps<{ repartida: boolean; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<{ abierta: boolean; motivo: string }>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular la jornada" @cerrar="emit('cerrar')">
    <form id="form-anular-jornada" class="space-y-3" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        La jornada queda anulada y no se puede recuperar.
        <template v-if="repartida">También se anulan los días y las unidades que se crearon al repartirla.</template>
      </p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anular-jornada" :cargando="enviando">
        Anular jornada
      </BotonBase>
    </template>
  </VentanaModal>
</template>
