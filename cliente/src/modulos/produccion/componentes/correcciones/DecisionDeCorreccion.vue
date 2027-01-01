<script setup lang="ts">
import { computed } from 'vue';
import { Check, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { TEXTOS_DE_CONFIRMACION, type Decision } from '../../composables/correcciones/textos-de-correccion';
import type { Correccion } from '../../servicios/correcciones.api';

/** Lo que marca y escribe quien aprueba, y los dos botones, fijos abajo. */
const props = defineProps<{
  correccion: Correccion;
  errores: Record<string, string>;
  enviando: boolean;
  rechazo: string;
}>();
const emit = defineEmits<{ aprobar: []; rechazar: [] }>();
const decision = defineModel<Decision>({ required: true });
const porConfirmar = computed(() => props.correccion.avisos.flatMap(({ confirma }) => (confirma ? [confirma] : [])));
const puedeAprobar = computed(() => !!props.correccion.huella && props.correccion.aprobacion?.puede);
const porQueNo = computed(() => {
  if (props.correccion.impedimento) return '';
  if (!props.correccion.huella)
    return 'Para aprobarla hace falta ver todas las bodegas de la empresa. Puede rechazarla.';
  if (props.correccion.aprobacion?.puede) return '';
  return 'La pidió usted o usted anotó el lote: la debe aprobar otra persona o el dueño de la empresa.';
});
</script>

<template>
  <!-- La barra es hermana del resto de la ficha para que quede fija sin tapar lo que se confirma. -->
  <div class="space-y-3">
    <fieldset v-if="puedeAprobar && porConfirmar.length" class="space-y-2" :aria-invalid="!!errores.confirmaciones">
      <legend class="text-sm font-semibold">Antes de aprobar, confirme</legend>
      <label v-for="clave in porConfirmar" :key="clave" class="flex items-start gap-2 text-sm">
        <input v-model="decision.confirmaciones[clave]" type="checkbox" class="mt-0.5 size-5 accent-campo-700" />
        {{ TEXTOS_DE_CONFIRMACION[clave] }}
      </label>
    </fieldset>
    <CampoTexto
      v-if="puedeAprobar && correccion.aprobacion?.propia"
      :model-value="decision.motivo"
      etiqueta="¿Por qué la aprueba sin otra persona?"
      :longitud-maxima="300"
      requerido
      :error="errores.motivo"
      @update:model-value="decision.motivo = $event ?? ''"
    />
    <p v-if="porQueNo" class="text-sm" role="status">{{ porQueNo }}</p>
    <p
      v-if="errores.confirmaciones || errores.general || rechazo"
      class="text-sm font-medium text-red-700 dark:text-red-400"
      role="alert"
    >
      {{ errores.confirmaciones || errores.general || rechazo }}
    </p>
  </div>
  <div class="sticky bottom-0 -mx-2 flex gap-2 bg-tierra-50/95 px-2 py-3 dark:bg-tierra-900/95">
    <BotonBase
      v-if="puedeAprobar"
      class="flex-1 sm:flex-none"
      :icono="Check"
      :cargando="enviando"
      @click="emit('aprobar')"
    >
      Aprobar
    </BotonBase>
    <BotonBase variante="secundario" class="flex-1 sm:flex-none" :icono="X" @click="emit('rechazar')">
      Rechazar
    </BotonBase>
  </div>
</template>
