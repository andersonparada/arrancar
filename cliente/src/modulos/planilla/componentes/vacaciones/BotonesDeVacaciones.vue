<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** Los botones de la ventana de vacaciones; en el celular, en dos columnas para no tapar la cuenta. */
defineProps<{ ofrecePago: boolean; listo: boolean; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; soloGuardar: [] }>();
</script>

<template>
  <div class="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
    <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
    <BotonBase v-if="ofrecePago" variante="secundario" :deshabilitado="!listo || enviando" @click="emit('soloGuardar')">
      Solo guardar
    </BotonBase>
    <BotonBase
      tipo="submit"
      form="form-vacaciones"
      :class="{ 'col-span-2': ofrecePago }"
      :cargando="enviando"
      :deshabilitado="!listo"
    >
      {{ ofrecePago ? 'Guardar y preparar el pago' : 'Guardar' }}
    </BotonBase>
  </div>
</template>
