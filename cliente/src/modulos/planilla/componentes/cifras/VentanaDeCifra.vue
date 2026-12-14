<script setup lang="ts">
import { computed } from 'vue';
import { Info } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { pestanaDe } from '../../composables/cifras/catalogo-de-cifras';
import { avisoDeCorreccion, queRigeHoy, type ContextoDeAlta } from '../../composables/cifras/contexto-de-alta';
import type { EdicionDeCifra } from '../../composables/cifras/edicion-de-cifra';
import { FORMATEADORES_DE_LA_APP } from '../../composables/cifras/tarjetas-de-cifras';
import CamposDeAsueto from './CamposDeAsueto.vue';
import CamposDeCircunscripcion from './CamposDeCircunscripcion.vue';
import CamposDeEscala from './CamposDeEscala.vue';
import CamposDeParametro from './CamposDeParametro.vue';
import CamposDeSalarioMinimo from './CamposDeSalarioMinimo.vue';

/**
 * Agregar una cifra de la ley. Una cifra cargada no se edita ni se borra: se corrige cargando otra con la misma
 * vigencia. Mientras se escribe, avisa qué rige hoy y si lo que se carga corrige una cifra existente.
 */
const props = defineProps<{ errores: Record<string, string>; enviando: boolean; contexto: ContextoDeAlta }>();
const emit = defineEmits<{
  cerrar: [];
  guardar: [];
  agregarEscalon: [];
  quitarEscalon: [indice: number];
  copiarEscala: [];
}>();
const edicion = defineModel<EdicionDeCifra>({ required: true });

const titulo = computed(() => pestanaDe(edicion.value.tabla).agregar);
const notas = computed(() =>
  [
    queRigeHoy(edicion.value, props.contexto, FORMATEADORES_DE_LA_APP),
    avisoDeCorreccion(edicion.value, props.contexto),
  ].filter((nota): nota is string => nota !== null),
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" ancha @cerrar="emit('cerrar')">
    <form id="form-cifra" class="space-y-4" @submit.prevent="emit('guardar')">
      <ul
        v-if="notas.length"
        class="space-y-1 rounded-xl bg-trigo-300/20 p-3 text-sm dark:bg-trigo-500/10"
        role="status"
      >
        <li v-for="nota in notas" :key="nota" class="flex items-start gap-2">
          <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{{ nota }}</span>
        </li>
      </ul>
      <CamposDeParametro v-if="edicion.tabla === 'parametros'" v-model="edicion.campos" :errores="errores" />
      <CamposDeSalarioMinimo
        v-else-if="edicion.tabla === 'salarios-minimos'"
        v-model="edicion.campos"
        :errores="errores"
      />
      <CamposDeCircunscripcion
        v-else-if="edicion.tabla === 'circunscripciones'"
        v-model="edicion.campos"
        :errores="errores"
      />
      <CamposDeEscala
        v-else-if="edicion.tabla === 'suspension'"
        v-model="edicion.campos"
        v-model:escalones="edicion.escalones"
        :errores="errores"
        :hay-vigente="contexto.hoy.length > 0"
        @agregar="emit('agregarEscalon')"
        @quitar="emit('quitarEscalon', $event)"
        @copiar="emit('copiarEscala')"
      />
      <CamposDeAsueto v-else v-model="edicion.campos" :errores="errores" />
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        La cifra aplica a todas las cuentas de la instalación. Antes de cargarla verá un resumen para confirmar.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-cifra" :cargando="enviando">Revisar y cargar</BotonBase>
    </template>
  </VentanaModal>
</template>
