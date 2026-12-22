<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { RESUMEN_DE_REAPERTURA } from '../../composables/cierres/edicion-de-cierre';
import type { usarAccionesDeCierre } from '../../composables/cierres/usar-cierre-de-ciclo';
import AvisosDelPaso from './AvisosDelPaso.vue';

/** Reabrir un ciclo cerrado: pide el motivo, dice qué se deshace y, al terminar, muestra los avisos de la reapertura. */
const props = defineProps<{ reapertura: ReturnType<typeof usarAccionesDeCierre>['reapertura']; ciclo: string }>();
const { edicion, resultado, errores } = props.reapertura;
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="resultado ? 'Ciclo reabierto' : 'Reabrir el ciclo'"
    @cerrar="reapertura.cerrar"
  >
    <div v-if="resultado" class="space-y-4">
      <p class="text-sm">«{{ ciclo }}» volvió a estar en curso.</p>
      <AvisosDelPaso :avisos="resultado.avisos" titulo="Lea esto antes de seguir" />
    </div>
    <form v-else id="form-reapertura" class="space-y-4" @submit.prevent="reapertura.guardar">
      <p class="text-sm">¿Reabrir «{{ ciclo }}»? {{ RESUMEN_DE_REAPERTURA }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo: «Falta anotar el rastrojo» o «Se cerró antes de tiempo»."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase v-if="resultado" @click="reapertura.cerrar">Listo</BotonBase>
      <template v-else>
        <BotonBase variante="secundario" @click="reapertura.cerrar">No reabrir</BotonBase>
        <BotonBase tipo="submit" form="form-reapertura" :cargando="reapertura.enviando.value">Reabrir ciclo</BotonBase>
      </template>
    </template>
  </VentanaModal>
</template>
