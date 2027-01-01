<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDeInicio } from '../../composables/presupuestos/edicion-de-datos';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<{ abierta: boolean; id: string; nombre: string; mesInicial: string }>({ required: true });
const inicios = computed(() => (edicion.value.abierta ? opcionesDeInicio(edicion.value.mesInicial) : []));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Copiar presupuesto" @cerrar="emit('cerrar')">
    <form id="form-copia" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">Se crea un borrador con los montos vigentes, corrido al mes que elija.</p>
      <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
      <CampoSelector v-model="edicion.mesInicial" etiqueta="Empieza en" :opciones="inicios" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-copia" :cargando="enviando">Copiar</BotonBase>
    </template>
  </VentanaModal>
</template>
