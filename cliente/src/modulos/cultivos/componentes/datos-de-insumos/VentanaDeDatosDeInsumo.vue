<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeDatosDeInsumo } from '../../composables/datos-de-insumos/edicion-de-datos-de-insumo';
import CamposDeDatosDeInsumo from './CamposDeDatosDeInsumo.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  articulos: OpcionDeRegistro[];
  sinPermisoDeArticulos: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDatosDeInsumo>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.articuloNombre ? 'Editar datos del insumo' : 'Nuevo insumo'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-datos-de-insumo" @submit.prevent="emit('guardar')">
      <CamposDeDatosDeInsumo
        v-model="edicion"
        :errores="errores"
        :articulos="articulos"
        :sin-permiso-de-articulos="sinPermisoDeArticulos"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-datos-de-insumo" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
