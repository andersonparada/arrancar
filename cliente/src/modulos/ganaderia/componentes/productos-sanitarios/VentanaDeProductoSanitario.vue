<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeProductoSanitario } from '../../composables/productos-sanitarios/edicion-de-producto-sanitario';
import CamposDeProductoSanitario from './CamposDeProductoSanitario.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean; articulos: OpcionDeRegistro[] }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeProductoSanitario>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar producto sanitario' : 'Nuevo producto sanitario'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-producto-sanitario" @submit.prevent="emit('guardar')">
      <CamposDeProductoSanitario v-model="edicion" :errores="errores" :articulos="articulos" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-producto-sanitario" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
