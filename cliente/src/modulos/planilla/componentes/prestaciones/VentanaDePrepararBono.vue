<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  avisoDeAtraso,
  loQueSeVaAPreparar,
  textoDeLoQueSeVaAPreparar,
} from '../../composables/prestaciones/resumen-de-bono';
import type { ResumenDelBono } from '../../servicios/prestaciones.api';

/** Preparar es la confirmación: dice cuántas planillas, cuántas personas y cuánto, y lo que hay que saber antes. */
const props = defineProps<{ resumen: ResumenDelBono; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<{ abierta: boolean; fechaDePago: string }>({ required: true });
const plan = computed(() => loQueSeVaAPreparar(props.resumen));
const atraso = computed(() => avisoDeAtraso(edicion.value.fechaDePago, props.resumen));
const caja = 'rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10';
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Preparar el Bono 14" @cerrar="emit('cerrar')">
    <form id="form-bono" class="space-y-3 text-sm" @submit.prevent="emit('guardar')">
      <p class="font-medium">{{ textoDeLoQueSeVaAPreparar(plan) }}</p>
      <CampoTexto
        v-model="edicion.fechaDePago"
        tipo="date"
        etiqueta="Fecha de pago"
        requerido
        :error="errores.fechaDePago"
      />
      <p v-if="atraso" :class="caja" role="status">{{ atraso }}</p>
      <p v-if="plan.porCorregir" :class="caja">
        {{ plan.porCorregir === 1 ? '1 persona tiene' : `${plan.porCorregir} personas tienen` }} datos incompletos.
        Entra con lo comprobado y, al aprobar, se le pedirá un motivo si la empresa lo exige.
      </p>
      <p v-if="plan.seRecalculan" :class="caja">
        Las planillas sin aprobar se vuelven a calcular: los ajustes hechos a mano se pierden.
      </p>
      <p v-if="plan.gruposFueraDeAlcance.length" :class="caja">
        No se preparan (no ve a todas sus personas): {{ plan.gruposFueraDeAlcance.join(', ') }}.
      </p>
      <p class="text-tierra-600 dark:text-tierra-300">
        Nada se paga todavía: después revisa y aprueba cada planilla. Mientras sigan sin aprobar, el finiquito de esas
        personas no se puede calcular.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Todavía no</BotonBase>
      <BotonBase tipo="submit" form="form-bono" :cargando="enviando">Preparar planillas</BotonBase>
    </template>
  </VentanaModal>
</template>
