<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { MOTIVO_DEL_RECARGO } from '../../composables/dias-pendientes/edicion-de-atencion';
import {
  aCuantas,
  nombreConHoras,
  textoDelResultado,
  tituloDeGrupo,
  type ResultadoDelGrupo,
} from '../../composables/dias-pendientes/recargo-en-grupo';
import type { EdicionDelGrupo } from '../../composables/dias-pendientes/usar-recargo-en-grupo';

/** Se confirma una vez lo que se va a pagar a varias personas y se dice cómo quedó cada una. */
defineProps<{
  resultado: ResultadoDelGrupo | null;
  falta: string | null;
  enviando: boolean;
  /** Se dice antes de confirmar a quien además aprueba. */
  advertencia?: string | null;
}>();
const edicion = defineModel<EdicionDelGrupo | null>({ required: true });
defineEmits<{ guardar: []; cerrar: [] }>();
</script>

<template>
  <VentanaModal :abierta="!!edicion" titulo="Pagar con recargo" @cerrar="$emit('cerrar')">
    <div v-if="edicion" class="space-y-3">
      <p class="text-sm font-medium">{{ tituloDeGrupo(edicion.grupo) }}</p>
      <div v-if="resultado" class="space-y-2 text-sm" role="status">
        <p class="font-medium">{{ textoDelResultado(resultado) }}</p>
        <ul v-if="resultado.rechazados.length" class="space-y-1 text-red-700 dark:text-red-300" role="alert">
          <li v-for="rechazado in resultado.rechazados" :key="rechazado.nombre">
            {{ rechazado.nombre }}: {{ rechazado.mensaje }}
          </li>
        </ul>
        <p v-for="aviso in resultado.avisos" :key="aviso" class="rounded-xl bg-trigo-300/30 p-3">{{ aviso }}</p>
        <p v-if="resultado.recalcular" class="font-medium">Calcule de nuevo la planilla.</p>
      </div>
      <template v-else>
        <p class="text-sm">
          A cada persona marcada se le pagan las horas que salen junto a su nombre, con el recargo de ley, además de su
          día. A quien hizo otras horas, quítelo aquí y use «Atender».
        </p>
        <fieldset class="space-y-1">
          <legend class="text-sm font-medium">Quiénes ({{ edicion.elegidas.length }})</legend>
          <div class="max-h-56 overflow-y-auto">
            <label
              v-for="pendiente in edicion.grupo.pendientes"
              :key="pendiente.revisionId!"
              class="flex min-h-10 items-center gap-2 text-sm"
            >
              <input v-model="edicion.elegidas" type="checkbox" :value="pendiente.revisionId" class="size-4" />
              {{ nombreConHoras(pendiente) }}
            </label>
          </div>
        </fieldset>
        <CampoTexto
          :model-value="edicion.motivo"
          etiqueta="Motivo"
          multilinea
          :longitud-maxima="300"
          :ayuda="`Si lo deja en blanco queda: «${MOTIVO_DEL_RECARGO}»`"
          @update:model-value="edicion.motivo = String($event ?? '')"
        />
        <p v-if="advertencia" class="rounded-xl bg-trigo-300/40 p-3 text-sm font-medium dark:bg-trigo-500/20">
          {{ advertencia }}
        </p>
        <p v-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" aria-live="polite">{{ falta }}</p>
      </template>
    </div>
    <template #pie>
      <BotonBase variante="secundario" :deshabilitado="enviando" @click="$emit('cerrar')">
        {{ resultado ? 'Cerrar' : 'Cancelar' }}
      </BotonBase>
      <BotonBase v-if="!resultado" :cargando="enviando" :deshabilitado="!!falta" @click="$emit('guardar')">
        Pagar con recargo {{ aCuantas(edicion?.elegidas.length ?? 0) }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
