<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { MOTIVO_DEL_RECARGO, type EdicionDeAtencion } from '../../composables/dias-pendientes/edicion-de-atencion';
import { queHayQueHacer, tituloDePendiente } from '../../composables/dias-pendientes/textos-de-pendientes';
import CamposDeAtencion from './CamposDeAtencion.vue';

defineProps<{
  conceptos: { valor: string; texto: string }[];
  novedades: { valor: string; texto: string }[];
  /** Lo que respondió el servidor; con valor, ya se guardó. */
  avisos: { codigo: string; mensaje: string }[] | null;
  falta: string | null;
  enviando: boolean;
  /** Se dice antes de confirmar a quien además aprueba. */
  advertencia?: string | null;
}>();
const edicion = defineModel<EdicionDeAtencion | null>({ required: true });
defineEmits<{ guardar: []; cerrar: [] }>();
const conRecargo = computed(
  () => edicion.value?.tipo === 'revision' && edicion.value.atencion === 'pagada_con_recargo',
);
const textoDeGuardar = computed(() => {
  if (edicion.value?.tipo === 'sin_trabajo') return 'Pagar el mínimo del día';
  return conRecargo.value ? 'Pagar con recargo' : 'Guardar';
});
</script>

<template>
  <VentanaModal
    :abierta="!!edicion"
    :titulo="edicion?.tipo === 'sin_trabajo' ? 'No se le dio trabajo' : 'Atender'"
    @cerrar="$emit('cerrar')"
  >
    <div v-if="edicion" class="space-y-3">
      <p class="text-sm">
        <span class="font-medium">{{ tituloDePendiente(edicion.pendiente) }}</span
        >: {{ queHayQueHacer(edicion.pendiente) }}.
      </p>
      <div v-if="avisos" class="space-y-2" role="status">
        <p class="font-medium">Quedó atendido.</p>
        <ul v-if="avisos.length" class="space-y-1 rounded-xl bg-trigo-300/30 p-3 text-sm" role="alert">
          <li v-for="aviso in avisos" :key="aviso.codigo">{{ aviso.mensaje }}</li>
        </ul>
      </div>
      <template v-else>
        <p v-if="edicion.tipo === 'sin_trabajo'" class="text-sm">
          Se le paga el mínimo de ese día, en la proporción de su jornada.
        </p>
        <CamposDeAtencion v-else v-model="edicion" :conceptos="conceptos" :novedades="novedades" />
        <CampoTexto
          :model-value="edicion.motivo"
          etiqueta="Motivo"
          multilinea
          :requerido="!conRecargo"
          :longitud-maxima="300"
          :ayuda="conRecargo ? `Si lo deja en blanco queda: «${MOTIVO_DEL_RECARGO}»` : 'Al menos 10 letras.'"
          @update:model-value="edicion.motivo = String($event ?? '')"
        />
        <p v-if="advertencia" class="rounded-xl bg-trigo-300/40 p-3 text-sm font-medium dark:bg-trigo-500/20">
          {{ advertencia }}
        </p>
        <p v-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" aria-live="polite">{{ falta }}</p>
      </template>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="$emit('cerrar')">{{ avisos ? 'Cerrar' : 'Cancelar' }}</BotonBase>
      <BotonBase v-if="!avisos" :cargando="enviando" :deshabilitado="!!falta" @click="$emit('guardar')">
        {{ textoDeGuardar }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
