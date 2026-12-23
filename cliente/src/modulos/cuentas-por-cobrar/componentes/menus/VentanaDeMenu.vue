<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeMenu } from '../../composables/menus/edicion-de-menu';
import RenglonesDeMenu from './RenglonesDeMenu.vue';

/** Crear o editar el menú de un día. */
defineProps<{ productos: OpcionDeRegistro[]; errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeMenu>({ required: true });
const emit = defineEmits<{ guardar: []; cerrar: [] }>();
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar menú' : 'Nuevo menú'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="formulario-de-menu" class="space-y-4" @submit.prevent="emit('guardar')">
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" :error="errores.nombre" requerido />
        <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" :error="errores.fecha" requerido />
      </div>
      <RenglonesDeMenu v-model="edicion.renglones" :productos="productos" />
      <p v-if="errores.renglones" role="alert" class="text-sm text-red-700 dark:text-red-400">
        {{ errores.renglones }}
      </p>
      <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" descripcion="Solo un menú activo se ofrece." />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-menu" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
