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
import { preguntaDeAnulacion, todoEsAlMomento } from '../composables/mercaderia-al-momento';
import type { IngredienteAlMomento } from '../servicios/tipos-de-mercaderia';
import CausasPorIngrediente from './compartido/CausasPorIngrediente.vue';
import type { ArchivoSubido } from '../composables/usar-soporte-de-merma';
import type { Venta } from '../servicios/ventas.api';
import SoporteDeLaMerma from './SoporteDeLaMerma.vue';
import SoporteDeLaSalidaEspecial from './SoporteDeLaSalidaEspecial.vue';

/** «¿Volvió la mercadería?» (o «¿Ya se había preparado?»), por qué no, y qué pasará con el inventario. */
const props = defineProps<{
  venta: Venta;
  archivo: ArchivoSubido | null;
  subiendo: boolean;
  /** Lo que llevó lo hecho al momento, para la causa de cada cosa. */
  ingredientes?: IngredienteAlMomento[] | undefined;
  /** Venta cuya factura no ha salido. */
  sinCertificar?: boolean;
}>();
const emit = defineEmits<{ subir: [archivo: File]; quitar: [] }>();
const respuesta = defineModel<RespuestaDeMercaderia>({ required: true });
const pregunta = computed(() => preguntaDeAnulacion(props.venta));
// Lo que ya se preparó sí salió: «nunca salió» no es una respuesta posible.
const causas = computed(() => {
  const ofrecidas = causasOfrecidas(!!props.sinCertificar);
  const yaSalio = todoEsAlMomento(props.venta) && !props.sinCertificar;
  return yaSalio ? ofrecidas.filter((causa) => causa.valor !== 'error_de_registro') : ofrecidas;
});
const concretas = computed(() => (respuesta.value.causa ? CAUSAS_CONCRETAS[respuesta.value.causa] : []));
const resumen = computed(() => resumenDeMercaderia(props.venta, respuesta.value));
const reclasifica = computed(() => seReclasifica(props.venta, respuesta.value));

const opcion =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 ring-1 ring-tierra-200 dark:ring-tierra-700';
</script>

<template>
  <div class="space-y-3">
    <fieldset class="space-y-2">
      <legend class="text-sm font-medium">{{ pregunta.titulo }}</legend>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">{{ pregunta.ayuda }}</p>
      <div class="grid grid-cols-2 gap-2">
        <label v-for="(o, indice) in pregunta.opciones" :key="o.texto" :class="opcion">
          <input
            v-model="respuesta.volvio"
            type="radio"
            name="volvio"
            :value="o.volvio"
            :required="indice === 0"
            class="size-4"
          />
          {{ o.texto }}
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
    <CausasPorIngrediente
      v-if="reclasifica === 'merma' && ingredientes?.length"
      :model-value="respuesta.porIngrediente ?? {}"
      :ingredientes="ingredientes"
      @update:model-value="respuesta = { ...respuesta, porIngrediente: $event }"
    />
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
