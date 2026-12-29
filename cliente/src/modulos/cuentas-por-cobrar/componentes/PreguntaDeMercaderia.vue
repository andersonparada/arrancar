<script setup lang="ts">
import { computed } from 'vue';
import {
  causasOfrecidas,
  CAUSAS_CONCRETAS,
  conCausa,
  resumenDeMercaderia,
  seReclasifica,
  type RespuestaDeMercaderia,
} from '../composables/mercaderia-de-anulacion';
import type { ArchivoSubido } from '../composables/usar-soporte-de-merma';
import type { Venta } from '../servicios/ventas.api';
import SoporteDeLaMerma from './SoporteDeLaMerma.vue';
import SoporteDeLaSalidaEspecial from './SoporteDeLaSalidaEspecial.vue';

/** «¿Volvió la mercadería?», por qué no, y qué pasará con el inventario. */
const props = defineProps<{
  venta: Venta;
  archivo: ArchivoSubido | null;
  subiendo: boolean;
  /** Venta cuya factura no ha salido. */
  sinCertificar?: boolean;
}>();
const emit = defineEmits<{ subir: [archivo: File]; quitar: [] }>();
const respuesta = defineModel<RespuestaDeMercaderia>({ required: true });
const concretas = computed(() => (respuesta.value.causa ? CAUSAS_CONCRETAS[respuesta.value.causa] : []));
const causas = computed(() => causasOfrecidas(!!props.sinCertificar));
const resumen = computed(() => resumenDeMercaderia(props.venta, respuesta.value));
const reclasifica = computed(() => seReclasifica(props.venta, respuesta.value));

const opcion =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 ring-1 ring-tierra-200 dark:ring-tierra-700';
</script>

<template>
  <div class="space-y-3">
    <fieldset class="space-y-2">
      <legend class="text-sm font-medium">¿Volvió la mercadería?</legend>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        Si volvió dañada, márquela como volvió y registre después el ajuste. Si el cliente la tiene y no pagó, no anule
        la venta.
      </p>
      <div class="grid grid-cols-2 gap-2">
        <label :class="opcion">
          <input v-model="respuesta.volvio" type="radio" name="volvio" :value="true" required class="size-4" />
          Sí, volvió
        </label>
        <label :class="opcion">
          <input v-model="respuesta.volvio" type="radio" name="volvio" :value="false" class="size-4" />
          No volvió
        </label>
      </div>
    </fieldset>
    <fieldset v-if="respuesta.volvio === false" class="space-y-2">
      <legend class="text-sm font-medium">¿Por qué?</legend>
      <label v-for="causa in causas" :key="causa.valor" :class="opcion" class="py-2 text-sm">
        <input
          :checked="respuesta.causa === causa.valor"
          type="radio"
          name="causa"
          required
          class="size-4"
          @change="respuesta = conCausa(respuesta, causa.valor)"
        />
        {{ causa.texto }}
      </label>
    </fieldset>
    <fieldset v-if="respuesta.volvio === false && concretas.length > 0" class="space-y-2">
      <legend class="text-sm font-medium">¿Qué pasó exactamente?</legend>
      <label v-for="concreta in concretas" :key="concreta.valor" :class="opcion" class="py-2 text-sm">
        <input
          v-model="respuesta.causaConcreta"
          type="radio"
          name="causa-concreta"
          :value="concreta.valor"
          required
          class="size-4"
        />
        {{ concreta.texto }}
      </label>
    </fieldset>
    <SoporteDeLaMerma
      v-if="reclasifica === 'merma'"
      v-model="respuesta"
      :archivo="archivo"
      :subiendo="subiendo"
      @subir="emit('subir', $event)"
      @quitar="emit('quitar')"
    />
    <SoporteDeLaSalidaEspecial v-if="reclasifica === 'salida_especial'" v-model="respuesta" />
    <p v-if="resumen" role="status" class="text-sm text-tierra-700 dark:text-tierra-200">{{ resumen }}</p>
  </div>
</template>
