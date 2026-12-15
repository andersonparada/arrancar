<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  AFECTACIONES,
  AVISO_DE_SEGURIDAD_SOCIAL,
  MOTIVO_MAXIMO,
  type EdicionDeAjuste,
} from '../../composables/conceptos/ajuste-de-afectaciones';

/** El ajuste manual de lo que afecta un concepto: las bases y el motivo que queda en la bitácora. */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  /** Si el concepto cotiza hoy al IGSS: quitarlo es lo que merece la advertencia. */
  cotizaHoy: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const ajuste = defineModel<EdicionDeAjuste>({ required: true });

const quitaElIgss = computed(() => props.cotizaHoy && !ajuste.value.afectaciones.afectaSeguridadSocial);
</script>

<template>
  <VentanaModal :abierta="ajuste.abierta" titulo="Ajustar lo que afecta el concepto" @cerrar="emit('cerrar')">
    <form id="form-ajuste-de-afectaciones" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Solo para casos especiales. El cambio queda en la bitácora con su motivo y el concepto se marca como ajustado.
      </p>
      <CampoInterruptor
        v-for="afectacion in AFECTACIONES"
        :key="afectacion.clave"
        v-model="ajuste.afectaciones[afectacion.clave]"
        :etiqueta="afectacion.etiqueta"
        :descripcion="afectacion.descripcion"
      />
      <p
        v-if="quitaElIgss"
        class="rounded-lg bg-trigo-300/30 p-3 text-sm text-tierra-900 dark:bg-trigo-500/20 dark:text-tierra-100"
        role="alert"
      >
        {{ AVISO_DE_SEGURIDAD_SOCIAL }}
      </p>
      <CampoTexto
        v-model="ajuste.motivo"
        etiqueta="Motivo del ajuste"
        requerido
        multilinea
        contar
        :longitud-maxima="MOTIVO_MAXIMO"
        ayuda="De 10 a 300 caracteres. Explique por qué este concepto no sigue lo que corresponde a su naturaleza."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-ajuste-de-afectaciones" :cargando="enviando">Ajustar</BotonBase>
    </template>
  </VentanaModal>
</template>
