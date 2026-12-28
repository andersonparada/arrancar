<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { SITUACIONES_DE_FALTA } from '../../composables/faltas/edicion-de-faltas';
import { avisoDelMotivo, VARIABLE_DEL_SEPTIMO } from '../../composables/faltas/septimo-con-falta';
import { MOTIVOS_DE_AUSENCIA } from '../../composables/novedades/novedades-de-captura';
import type { FaltaPorClasificar } from '../../servicios/dias-de-cuadrilla.tipos';
import type { MotivoDeAusencia } from '../../servicios/novedades.api';

defineProps<{ falta: FaltaPorClasificar; enviando: boolean }>();
const motivo = defineModel<MotivoDeAusencia | null | undefined>({ required: true });
const emit = defineEmits<{ registrar: [] }>();
const sesion = usarSesion();
const abreDias = sesion.puede('planilla.dias-de-cuadrilla.crear');
const advertencia = computed(() =>
  avisoDelMotivo(motivo.value, sesion.config<string>(VARIABLE_DEL_SEPTIMO, 'proporcional') === 'se_pierde'),
);
const opciones = Object.entries(MOTIVOS_DE_AUSENCIA).map(([valor, texto]) => ({ valor, texto }));
</script>

<template>
  <li class="space-y-2 rounded-xl bg-white p-3 ring-1 ring-tierra-200 dark:bg-tierra-800/60 dark:ring-tierra-700">
    <p>
      <span class="font-medium">{{ falta.nombre }}</span>
      <span class="text-sm text-tierra-600 dark:text-tierra-300"> · {{ falta.codigo }}</span>
    </p>
    <p class="text-sm">
      {{ SITUACIONES_DE_FALTA[falta.situacion] }} el {{ formatearFecha(falta.fecha) }} · {{ falta.cuadrilla }}
      <template v-if="abreDias">
        ·
        <RouterLink
          :to="{ name: 'planilla.dia', query: { dia: falta.diaId } }"
          class="font-medium text-campo-700 underline dark:text-campo-300"
        >
          Ver el día
        </RouterLink>
      </template>
    </p>
    <div class="flex flex-wrap items-end gap-2">
      <CampoSelector
        v-model="motivo"
        class="min-w-56 flex-1"
        etiqueta="¿Qué fue?"
        :opciones="opciones"
        texto-vacio="Elija"
      />
      <BotonBase :disabled="!motivo" :cargando="enviando" @click="emit('registrar')">Registrar</BotonBase>
    </div>
    <p v-if="advertencia" class="text-sm text-red-700 dark:text-red-300" role="alert">{{ advertencia }}</p>
  </li>
</template>
