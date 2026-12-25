<script setup lang="ts">
import { computed } from 'vue';
import { CAMPOS_CORE } from '../../ayuda';
import type { EdicionDeRol } from '../../composables/roles/edicion-de-rol';
import type { GrupoPermisos } from '../../servicios/roles.api';
import AyudaAmpliada from '../AyudaAmpliada.vue';
import BotonBase from '../BotonBase.vue';
import CampoInterruptor from '../CampoInterruptor.vue';
import CampoTexto from '../CampoTexto.vue';
import VentanaModal from '../VentanaModal.vue';
import SelectorDePermisos from './SelectorDePermisos.vue';

defineProps<{ catalogo: GrupoPermisos[]; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeRol>({ required: true });
const avisoDeLoNoCopiado = computed(() => {
  const cuantos = edicion.value.sinCopiar;
  const cuales =
    cuantos === 1 ? '1 permiso del original no se copió' : `${cuantos} permisos del original no se copiaron`;
  return `${cuales}: hoy no se pueden asignar.`;
});
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.rolId ? 'Editar rol' : 'Nuevo rol'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-rol" class="space-y-5" @submit.prevent="emit('guardar')">
      <p v-if="edicion.copiaDe" class="rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20" role="note">
        Copia de «{{ edicion.copiaDe }}». Cambie el nombre y lo que haga falta; el rol original no se modifica.
        <strong v-if="edicion.sinCopiar" class="mt-1 block font-semibold">{{ avisoDeLoNoCopiado }}</strong>
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
        <CampoTexto v-model="edicion.descripcion" etiqueta="Descripción" :error="errores.descripcion" />
      </div>
      <CampoInterruptor
        v-model="edicion.accesoTotal"
        etiqueta="Acceso total"
        descripcion="Tiene todos los permisos, incluidos los de módulos que se activen en el futuro."
      />
      <AyudaAmpliada :texto="CAMPOS_CORE.accesoTotal.texto" etiqueta="¿Qué es el acceso total?" />
      <SelectorDePermisos v-if="!edicion.accesoTotal" v-model="edicion.permisos" :catalogo="catalogo" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-rol" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
