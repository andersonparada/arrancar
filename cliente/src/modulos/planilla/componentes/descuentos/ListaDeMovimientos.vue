<script setup lang="ts" generic="T extends Movimiento">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Movimiento } from '../../composables/descuentos/movimiento';

/** Los abonos, los reintegros o las condonaciones de un descuento, con la anulación (y su motivo) dentro de la fila. */
defineProps<{
  movimientos: T[];
  etiqueta: string;
  /** Lo que dice cada fila: fecha, monto y por dónde se movió el dinero. */
  textoDe: (movimiento: T) => string;
  puedeAnular: boolean;
  anulando: string | null;
  /** Qué pasa al anular, para que se sepa antes. */
  avisoDeAnulacion: string;
  error: string | undefined;
  enviando: boolean;
}>();
const emit = defineEmits<{ empezar: [id: string]; anular: []; cancelar: [] }>();
const motivo = defineModel<string>({ required: true });
</script>

<template>
  <ul class="divide-y divide-tierra-200 text-sm dark:divide-tierra-700" :aria-label="etiqueta">
    <li v-for="movimiento in movimientos" :key="movimiento.id" class="space-y-2 py-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p :class="{ 'text-tierra-500 line-through': movimiento.estado === 'anulado' }">{{ textoDe(movimiento) }}</p>
        <InsigniaBase v-if="movimiento.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
        <div v-else class="flex flex-wrap gap-1">
          <slot name="acciones" :movimiento="movimiento" />
          <BotonBase
            v-if="puedeAnular && anulando !== movimiento.id"
            variante="fantasma"
            pequeno
            @click="emit('empezar', movimiento.id)"
            >Anular</BotonBase
          >
        </div>
      </div>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        {{
          movimiento.estado === 'anulado' && movimiento.motivoDeAnulacion
            ? `Anulado el ${formatearFecha(movimiento.fechaDeAnulacion)}: ${movimiento.motivoDeAnulacion}`
            : movimiento.motivo
        }}
      </p>
      <form
        v-if="anulando === movimiento.id"
        class="space-y-2 rounded-xl bg-tierra-50 p-3 dark:bg-tierra-800/60"
        @submit.prevent="emit('anular')"
      >
        <p class="text-xs">{{ avisoDeAnulacion }}</p>
        <CampoTexto
          v-model="motivo"
          etiqueta="Motivo de la anulación"
          requerido
          multilinea
          :longitud-maxima="300"
          ayuda="Mínimo 10 letras; queda en la auditoría."
          :error="error"
        />
        <div class="flex justify-end gap-2">
          <BotonBase variante="secundario" pequeno @click="emit('cancelar')">Cancelar</BotonBase>
          <BotonBase tipo="submit" variante="peligro" pequeno :cargando="enviando">Confirmar anulación</BotonBase>
        </div>
      </form>
    </li>
  </ul>
</template>
