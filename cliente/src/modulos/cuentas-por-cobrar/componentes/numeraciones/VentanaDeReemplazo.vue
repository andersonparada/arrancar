<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeReemplazo } from '../../composables/numeraciones/edicion-de-numeracion';

/** Reemplazar una numeración: dice con claridad qué pasa antes de pedir el nuevo prefijo. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const reemplazo = defineModel<EdicionDeReemplazo>({ required: true });
</script>

<template>
  <VentanaModal :abierta="reemplazo.abierta" titulo="Reemplazar numeración" @cerrar="emit('cerrar')">
    <form v-if="reemplazo.numeracion" id="form-reemplazo" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800">
        La numeración <strong>{{ reemplazo.numeracion.prefijo }}</strong> quedará inactiva y se creará otra con el
        prefijo nuevo, que empieza en 1. Lo ya impreso no cambia.
      </p>
      <CampoTexto v-model="reemplazo.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
      <CampoTexto
        v-model="reemplazo.prefijo"
        etiqueta="Prefijo nuevo"
        requerido
        sin-correccion
        :longitud-maxima="20"
        ayuda="De 2 a 6 letras o dígitos, sin espacios ni guiones."
        :error="errores.prefijo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-reemplazo" :cargando="enviando">Reemplazar</BotonBase>
    </template>
  </VentanaModal>
</template>
