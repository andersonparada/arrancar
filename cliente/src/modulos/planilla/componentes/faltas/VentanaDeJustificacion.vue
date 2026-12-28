<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, CopyPlus } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  fechaConDias,
  loQueSigue,
  loQueVaAPasar,
  MOTIVOS_QUE_JUSTIFICAN,
  type MotivoQueJustifica,
} from '../../composables/faltas/justificacion-de-falta';
import type { Justificacion } from '../../composables/faltas/usar-justificacion';
import OpcionesEnFichas from '../dia/OpcionesEnFichas.vue';

/** Justificar una falta: un motivo, un botón y lo que va a pasar con la planilla. */
const props = defineProps<{ justificacion: Justificacion }>();
const { abierta, motivo, enviando, creando, error, hecho, plan, puedeComplementar } = props.justificacion;
const elegido = computed({
  get: () => motivo.value,
  set: (valor) => void (motivo.value = valor as MotivoQueJustifica),
});
</script>

<template>
  <VentanaModal :abierta="abierta !== null" titulo="Justificar la falta" @cerrar="justificacion.cerrar">
    <div v-if="abierta && plan" class="space-y-4 text-sm">
      <p>
        <span class="block font-medium">{{ abierta.nombre }}</span>
        Falta sin justificar del {{ fechaConDias(abierta.falta) }}
      </p>
      <p v-if="hecho" class="flex gap-2" role="status">
        <CircleCheck class="size-5 shrink-0 text-campo-600" aria-hidden="true" />
        <span>Quedó justificada. {{ loQueSigue(hecho, abierta.planilla) }}</span>
      </p>
      <p v-else-if="plan.impedimento === 'corregir_en_el_dia'">
        Se anotó en El día de la cuadrilla y todavía no está en una planilla aprobada: cámbiela allí
        <template v-if="plan.caso === 'calculada'">, después de volver la planilla a borrador</template>.
        <RouterLink
          v-permiso="'planilla.dias-de-cuadrilla.crear'"
          class="font-medium underline"
          :to="{ name: 'planilla.dia' }"
          @click="justificacion.cerrar"
          >Abrir El día de la cuadrilla</RouterLink
        >
      </p>
      <p v-else-if="plan.impedimento">
        La planilla está calculada y usted no puede devolverla a borrador: pídalo a quien la calcula.
      </p>
      <template v-else>
        <OpcionesEnFichas v-model="elegido" titulo="¿Por qué faltó?" :opciones="MOTIVOS_QUE_JUSTIFICAN" />
        <p class="rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">{{ loQueVaAPasar(plan, abierta.planilla) }}</p>
        <p class="text-xs text-tierra-600 dark:text-tierra-300">
          Justificada, la falta no quita el séptimo. Con goce, a quien cobra por día o por hora se le paga el día. Con
          sueldo fijo, una complementaria no devuelve el día ya descontado: págueselo en ella como un monto.
        </p>
      </template>
      <p v-if="error" class="text-red-700 dark:text-red-300" role="alert">{{ error }}</p>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="justificacion.cerrar">{{ hecho ? 'Cerrar' : 'Cancelar' }}</BotonBase>
      <BotonBase
        v-if="hecho?.caso === 'cerrada' && puedeComplementar && abierta?.planilla"
        :icono="CopyPlus"
        :cargando="creando"
        @click="justificacion.crearComplementaria"
      >
        Crear complementaria
      </BotonBase>
      <RouterLink
        v-else-if="hecho?.caso === 'calculada' && abierta?.planilla"
        class="inline-flex justify-center rounded-lg bg-campo-700 px-4 py-2.5 text-sm font-medium text-white dark:bg-campo-600"
        :to="{ name: 'planilla.planillas.ficha', params: { planillaId: abierta.planilla.id } }"
        @click="justificacion.cerrar"
      >
        Ir a la planilla
      </RouterLink>
      <BotonBase
        v-if="!hecho && !plan?.impedimento"
        :cargando="enviando"
        :deshabilitado="!motivo"
        @click="justificacion.justificar"
      >
        Justificar
      </BotonBase>
    </template>
  </VentanaModal>
</template>
