<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { DE_OTRA_ORDEN } from '../../composables/embargos/avisos-de-la-orden';
import {
  NOMBRES_DE_DESTINO,
  NOMBRES_DE_FIRMEZA,
  tituloDeResolucion,
} from '../../composables/embargos/edicion-de-resolucion';
import type { usarAnulacionDeResolucion } from '../../composables/embargos/usar-anulacion-de-resolucion';
import type { ResolucionDeLaOrden } from '../../servicios/embargos.tipos';

/** Las resoluciones registradas; una escrita por error se anula con su motivo. */
const props = defineProps<{
  resoluciones: ResolucionDeLaOrden[];
  anulacion: ReturnType<typeof usarAnulacionDeResolucion>;
  puedeAnular: boolean;
  descuentoId: string;
}>();
const emit = defineEmits<{ repetir: [resolucion: ResolucionDeLaOrden] }>();
const { anulando, motivo, errores, enviando } = props.anulacion;
</script>

<template>
  <p v-if="!resoluciones.length" class="text-sm text-tierra-600 dark:text-tierra-300">
    Todavía no hay resoluciones. Cuando el juzgado comunique algo sobre esta orden (que la levanta, la reduce o dice qué
    hacer con lo retenido), regístrelo aquí.
  </p>
  <ul v-else class="space-y-2" aria-label="Resoluciones registradas">
    <li
      v-for="resolucion in resoluciones"
      :key="resolucion.id"
      class="space-y-1 rounded-xl border border-tierra-200 p-3 text-sm dark:border-tierra-700"
    >
      <p class="flex flex-wrap items-center gap-2 font-semibold">
        <span class="min-w-0 wrap-break-word" :class="{ 'line-through': resolucion.anulada }">
          {{ tituloDeResolucion(resolucion) }}
        </span>
        <InsigniaBase v-if="resolucion.anulada" tono="trigo">Anulada</InsigniaBase>
      </p>
      <p v-if="resolucion.anulada" class="wrap-break-word">
        Se anuló por error de registro: {{ resolucion.motivoDeAnulacion }}
      </p>
      <p v-if="resolucion.descuentoId !== descuentoId" class="text-tierra-600 dark:text-tierra-300">
        {{ `Nombra esta orden; ${DE_OTRA_ORDEN}.` }}
      </p>
      <p class="text-tierra-600 dark:text-tierra-300">
        Recibida el {{ formatearFecha(resolucion.recibidaEl) }} por {{ resolucion.recibidaPor }}
      </p>
      <p v-if="resolucion.dejaDeRetenerDesde">
        Deja de retener desde el {{ formatearFecha(resolucion.dejaDeRetenerDesde) }}
      </p>
      <p
        v-if="resolucion.firmeza"
        :class="{ 'text-amber-800 dark:text-amber-200': resolucion.firmeza === 'no_consta' }"
      >
        Firmeza: {{ NOMBRES_DE_FIRMEZA[resolucion.firmeza] }}
      </p>
      <p v-if="resolucion.destinoDeLoRetenido">Lo retenido: {{ NOMBRES_DE_DESTINO[resolucion.destinoDeLoRetenido] }}</p>
      <p
        v-if="!resolucion.anulada && resolucion.destinoDeLoRetenido === 'no_lo_dice'"
        class="text-amber-800 dark:text-amber-200"
      >
        Pida aclaración al juzgado: lo retenido no se entrega ni se devuelve mientras tanto.
      </p>
      <p v-if="resolucion.notas" class="wrap-break-word">{{ resolucion.notas }}</p>
      <form v-if="anulando === resolucion.id" class="space-y-2" @submit.prevent="props.anulacion.anular">
        <CampoTexto
          v-model="motivo"
          etiqueta="Motivo de la anulación"
          requerido
          :longitud-maxima="300"
          :error="errores.motivo"
        />
        <div class="flex flex-wrap justify-end gap-2">
          <BotonBase variante="secundario" pequeno @click="props.anulacion.cancelar">Cancelar</BotonBase>
          <BotonBase tipo="submit" variante="peligro" pequeno :cargando="enviando">Anular resolución</BotonBase>
        </div>
      </form>
      <div v-else-if="puedeAnular && !resolucion.anulada" class="flex flex-wrap justify-end gap-2">
        <BotonBase variante="fantasma" pequeno @click="emit('repetir', resolucion)">Registrarla de nuevo</BotonBase>
        <BotonBase variante="fantasma" pequeno @click="props.anulacion.empezar(resolucion.id)">
          Se registró por error
        </BotonBase>
      </div>
    </li>
  </ul>
</template>
