<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeNumeroInicial } from '../../composables/numeraciones/edicion-de-numeracion';

/** «Empezar en…»: para seguir un talonario que ya llevaban, antes del primer documento. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const inicial = defineModel<EdicionDeNumeroInicial>({ required: true });
</script>

<template>
  <VentanaModal :abierta="inicial.abierta" titulo="Empezar la numeración en…" @cerrar="emit('cerrar')">
    <form v-if="inicial.numeracion" id="form-numero-inicial" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800">
        Solo se puede antes del primer documento de <strong>{{ inicial.numeracion.prefijo }}</strong> y solo hacia
        arriba. Queda registrado en la auditoría. Si se pasa, la salida es eliminar la numeración y crear otra.
      </p>
      <CampoTexto
        v-model="inicial.numero"
        etiqueta="El próximo documento llevará el número"
        modo-de-entrada="numeric"
        requerido
        autocompletar="off"
        ayuda="Un entero de 1 a 9,999,999."
        :error="errores.numero"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-numero-inicial" :cargando="enviando">Fijar número</BotonBase>
    </template>
  </VentanaModal>
</template>
