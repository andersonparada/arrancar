<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeDivision } from '../../composables/divisiones/edicion-de-division';

/** Separar una parte de un activo agrupado en un activo nuevo: cuántas piezas, desde cuándo y por qué. */
defineProps<{ abierta: boolean; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDivision>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Dividir el activo" @cerrar="emit('cerrar')">
    <form id="form-de-division" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Este activo tiene {{ edicion.cantidadTotal }} piezas. Las que separe pasan a un activo nuevo, con su parte del
        costo y de la depreciación; el resto se queda en este.
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoNumero
          v-model="edicion.cantidad"
          etiqueta="Piezas que se separan"
          requerido
          :ayuda="`De 1 a ${edicion.cantidadTotal - 1}.`"
          :error="errores.cantidad"
        />
        <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
      </div>
      <CampoTexto
        v-model="edicion.codigo"
        etiqueta="Código del activo nuevo"
        sin-correccion
        :longitud-maxima="30"
        ayuda="Si lo deja vacío, se propone el siguiente."
        :error="errores.codigo"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        contar
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-division" :cargando="enviando">Dividir</BotonBase>
    </template>
  </VentanaModal>
</template>
