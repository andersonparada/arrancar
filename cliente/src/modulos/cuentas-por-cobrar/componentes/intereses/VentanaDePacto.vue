<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { CLAUSULAS_DEL_PACTO } from '../../composables/intereses/edicion-de-intereses';
import type { usarPactosDeInteres } from '../../composables/intereses/usar-pactos-de-interes';
import type { EstadoDeIntereses } from '../../servicios/tipos-de-intereses';
import CamposDelPacto from './CamposDelPacto.vue';

defineProps<{
  registro: ReturnType<typeof usarPactosDeInteres>['registro'];
  referencia: EstadoDeIntereses['referencia'];
}>();
</script>

<template>
  <VentanaModal :abierta="registro.abierta" titulo="Registrar el pacto firmado" ancha @cerrar="registro.cerrar()">
    <form id="form-de-pacto" class="space-y-4" novalidate @submit.prevent="registro.guardar(referencia)">
      <p class="text-sm" role="note">{{ CLAUSULAS_DEL_PACTO }}</p>
      <CamposDelPacto
        :model-value="registro.edicion"
        :referencia="referencia"
        :errores="registro.errores"
        @archivo="registro.elegirArchivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="registro.cerrar()">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-pacto" :cargando="registro.enviando">Registrar el pacto</BotonBase>
    </template>
  </VentanaModal>
</template>
