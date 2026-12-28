<script setup lang="ts">
import { computed } from 'vue';
import { modulosCliente } from '@/modulos/indice';
import { textoDelValor } from '../../composables/configuracion/control-de-variable';
import {
  avisoDeConfiguracion,
  formatoDeConfiguracion,
} from '../../composables/configuracion/editores-de-configuracion';
import {
  llaveDelBorrador,
  llaveDelMotivo,
  nivelesEditables,
  NOMBRES_DEL_ORIGEN,
} from '../../composables/configuracion/valores-de-configuracion';
import type { NivelEditable, VariableConfiguracion } from '../../servicios/configuracion.api';
import InsigniaBase from '../InsigniaBase.vue';
import TarjetaBase from '../TarjetaBase.vue';
import CampoTexto from '../CampoTexto.vue';
import CampoDeNivel from './CampoDeNivel.vue';

const props = defineProps<{ variable: VariableConfiguracion; puedeGestionar: boolean; ocupado?: boolean }>();
const emit = defineEmits<{ guardar: [nivel: NivelEditable]; restablecer: [nivel: NivelEditable] }>();
const borradores = defineModel<Record<string, unknown>>({ required: true });

const formato = formatoDeConfiguracion(modulosCliente, props.variable.clave);
/** Las listas y los editores propios necesitan todo el ancho de la tarjeta. */
const anchoCompleto = ['opciones', 'otro'].includes(props.variable.control.tipo);
const advertencia = computed(() => {
  const elegidos = nivelesEditables(props.variable).map(
    (nivel) => borradores.value[llaveDelBorrador(props.variable, nivel)],
  );
  return avisoDeConfiguracion(modulosCliente, props.variable.clave, [props.variable.efectivo, ...elegidos]);
});
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0">
        <p class="font-medium">{{ variable.descripcion }}</p>
        <p class="break-all font-mono text-xs text-tierra-400">{{ variable.clave }}</p>
      </div>
      <div class="flex min-w-0 flex-wrap items-center gap-2 text-sm sm:max-w-[45%] sm:shrink-0 sm:justify-end">
        <span class="text-tierra-500">Valor actual:</span>
        <strong class="min-w-0 break-words">{{ textoDelValor(variable, variable.efectivo, formato) }}</strong>
        <InsigniaBase :tono="variable.origen === 'predeterminado' ? 'tierra' : 'campo'">{{
          NOMBRES_DEL_ORIGEN[variable.origen]
        }}</InsigniaBase>
      </div>
    </div>

    <p
      v-if="advertencia"
      class="rounded-lg bg-trigo-100 p-3 text-sm text-tierra-900 dark:bg-tierra-700 dark:text-white"
      role="alert"
    >
      {{ advertencia }}
    </p>

    <CampoTexto
      v-if="puedeGestionar && variable.auditada"
      v-model="borradores[llaveDelMotivo(variable)] as string | null"
      etiqueta="Motivo del cambio (obligatorio al guardar o quitar)"
      :longitud-maxima="500"
    />

    <div v-if="puedeGestionar" class="grid grid-cols-1 gap-3" :class="{ 'sm:grid-cols-2': !anchoCompleto }">
      <CampoDeNivel
        v-for="nivel in nivelesEditables(variable)"
        :key="nivel"
        v-model="borradores[llaveDelBorrador(variable, nivel)]"
        :variable="variable"
        :nivel="nivel"
        :ocupado="ocupado"
        @guardar="emit('guardar', nivel)"
        @restablecer="emit('restablecer', nivel)"
      />
    </div>
  </TarjetaBase>
</template>
