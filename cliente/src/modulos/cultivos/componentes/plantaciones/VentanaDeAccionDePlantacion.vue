<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { TEXTOS_DE_ACCION } from '../../composables/plantaciones/acciones-de-plantacion';
import type { usarAccionesDePlantacion } from '../../composables/plantaciones/usar-acciones-de-plantacion';
import AvisosDelPaso from '../cierres/AvisosDelPaso.vue';

/** Pasar a producción, anular el inicio o retirar: dice lo que pasa, pide la fecha o el motivo y muestra los avisos al terminar. */
const props = defineProps<{ acciones: ReturnType<typeof usarAccionesDePlantacion>; plantacion: string }>();
const { edicion, avisosDelPaso, errores, laboresPendientes } = props.acciones;
const textos = computed(() => TEXTOS_DE_ACCION[edicion.value.accion]);
const terminada = computed(() => avisosDelPaso.value !== null);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="textos.titulo" @cerrar="acciones.cerrar">
    <div v-if="terminada" class="space-y-4">
      <p class="text-sm">Listo: «{{ plantacion }}» ya quedó así.</p>
      <AvisosDelPaso :avisos="avisosDelPaso ?? []" titulo="Para tener en cuenta" />
    </div>
    <form v-else id="form-accion-plantacion" class="space-y-4" novalidate @submit.prevent="acciones.guardar">
      <p class="text-sm">«{{ plantacion }}»: {{ textos.resumen }}</p>
      <p
        v-if="laboresPendientes"
        class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
        role="status"
      >
        A la formación le falta la mano de obra de {{ laboresPendientes }}
        {{ laboresPendientes === 1 ? 'labor' : 'labores' }}: no se podrá pasar a producción mientras no se pague en la
        planilla.
      </p>
      <CampoTexto
        v-if="textos.pideFecha"
        v-model="edicion.fecha"
        :etiqueta="textos.etiquetaDeFecha"
        tipo="date"
        requerido
        :error="errores.fecha"
      />
      <CampoTexto
        v-if="textos.etiquetaDelTexto"
        v-model="edicion.texto"
        :etiqueta="textos.etiquetaDelTexto"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        :ayuda="textos.ayudaDelTexto"
        :error="errores.motivo ?? errores.causa"
      />
      <p v-if="errores.general" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.general }}</p>
    </form>
    <template #pie>
      <BotonBase v-if="terminada" @click="acciones.cerrar">Listo</BotonBase>
      <template v-else>
        <BotonBase variante="secundario" @click="acciones.cerrar">No hacer nada</BotonBase>
        <BotonBase
          :variante="textos.peligro ? 'peligro' : 'primario'"
          tipo="submit"
          form="form-accion-plantacion"
          :cargando="acciones.enviando.value"
        >
          {{ textos.boton }}
        </BotonBase>
      </template>
    </template>
  </VentanaModal>
</template>
