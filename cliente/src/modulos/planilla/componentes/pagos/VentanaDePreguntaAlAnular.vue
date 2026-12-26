<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { RESPUESTAS_AL_ANULAR, type RespuestaAlAnular } from '../../composables/pagos/correccion-de-pago';

/** Antes de anular un pago hecho con lo guardado: según qué pasó con el dinero, se corrige, se anula o se deshace. */
defineProps<{ abierta: boolean; respuesta: RespuestaAlAnular | null; puedeCorregir: boolean }>();
const emit = defineEmits<{ responder: [respuesta: RespuestaAlAnular]; cerrar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="¿El dinero sí se entregó?" @cerrar="emit('cerrar')">
    <ul class="space-y-2">
      <li v-for="opcion in RESPUESTAS_AL_ANULAR" :key="opcion.clave">
        <button
          type="button"
          class="w-full rounded-xl p-3 text-left ring-1 ring-tierra-200 hover:bg-tierra-100 disabled:opacity-60 dark:ring-tierra-700 dark:hover:bg-tierra-800"
          :disabled="opcion.clave === 'corregir' && !puedeCorregir"
          @click="emit('responder', opcion.clave)"
        >
          <span class="block font-medium">{{ opcion.texto }}</span>
          <span class="block text-sm text-tierra-600 dark:text-tierra-300">
            {{
              opcion.clave === 'corregir' && !puedeCorregir
                ? 'Lo corrige quien puede pagar la planilla y registrar lo que sale del dinero guardado.'
                : opcion.ayuda
            }}
          </span>
        </button>
      </li>
    </ul>
    <p v-if="respuesta === 'una_persona'" class="mt-3 text-sm" role="status">
      Cierre esta ventana y toque «Deshacer entrega» junto a la persona, en la lista de este pago.
    </p>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
    </template>
  </VentanaModal>
</template>
