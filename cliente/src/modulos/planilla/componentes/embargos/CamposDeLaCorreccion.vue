<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { NOMBRES_DE_CLASE } from '../../composables/descuentos/textos-de-descuentos';
import { pasaAAlimentos } from '../../composables/embargos/correccion-de-clase';
import { entregaEnElOficio, partesDeLaOrden } from '../../composables/embargos/correccion-de-la-orden';
import { tituloDeResolucion } from '../../composables/embargos/edicion-de-resolucion';
import type { VentanaDeCorreccion } from '../../composables/embargos/usar-correccion-de-la-orden';
import CamposDeAlimentos from '../descuentos/CamposDeAlimentos.vue';
import CamposDeLaEntrega from '../descuentos/CamposDeLaEntrega.vue';
import CamposDeLaRecepcion from '../descuentos/CamposDeLaRecepcion.vue';
import CamposDelOficio from '../descuentos/CamposDelOficio.vue';
import CamposDeLaClase from './CamposDeLaClase.vue';
import CamposDeLoQuePide from './CamposDeLoQuePide.vue';

/** Se elige qué se corrige y solo se muestra lo de esa parte. */
defineProps<{ errores: Record<string, string> }>();
const ventana = defineModel<VentanaDeCorreccion>({ required: true });
const partes = computed(() => partesDeLaOrden(ventana.value.descuento));
/** Lo que el juez cambió no se corrige: ni el motivo se pide. */
const pideMotivo = computed(() => {
  const { parte, quePaso, descuento } = ventana.value;
  const pregunta = parte === 'lo_que_pide' || (parte === 'clase' && pasaAAlimentos(descuento));
  return !pregunta || quePaso === 'siempre';
});
const resoluciones = computed(() => [
  { valor: null, texto: 'Ninguna' },
  ...ventana.value.resoluciones
    .filter(({ anulada }) => !anulada)
    .map((r) => ({ valor: r.id, texto: tituloDeResolucion(r) }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
]);
</script>

<template>
  <div class="space-y-4">
    <p class="text-sm">
      <span class="font-semibold">{{ NOMBRES_DE_CLASE[ventana.descuento.clase] }}</span> de {{ ventana.persona }} ·
      expediente {{ ventana.descuento.expediente ?? '—' }}
    </p>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Aquí no se cambian el juzgado, el expediente ni el beneficiario.
    </p>
    <fieldset class="space-y-1">
      <legend class="text-sm font-semibold">¿Qué va a corregir?</legend>
      <label v-for="parte in partes" :key="parte.valor" class="flex min-h-11 items-center gap-2 text-sm">
        <input
          v-model="ventana.parte"
          type="radio"
          name="parte-de-la-orden"
          class="size-4"
          :value="parte.valor"
          :disabled="parte.bloqueo !== null"
        />
        <span>
          {{ parte.texto }}
          <span v-if="parte.bloqueo" class="block text-xs text-tierra-500">{{ parte.bloqueo }}</span>
        </span>
      </label>
    </fieldset>
    <CamposDeLoQuePide v-if="ventana.parte === 'lo_que_pide'" v-model="ventana" :errores="errores" />
    <template v-else-if="ventana.parte === 'clase'">
      <CamposDeLaClase v-model="ventana" :errores="errores" />
      <CampoSelector
        v-model="ventana.resolucionId"
        etiqueta="Aclaración del juzgado (solo si la clase ya se corrigió antes)"
        :opciones="resoluciones"
      />
    </template>
    <template v-else-if="ventana.parte === 'oficio'">
      <CamposDelOficio v-model="ventana.edicion" :errores="errores" sin-expediente />
      <CamposDeLaRecepcion v-model="ventana.edicion" :errores="errores" sin-fecha />
      <CamposDeLaEntrega v-if="entregaEnElOficio(ventana.descuento)" v-model="ventana.edicion" :errores="errores" />
      <CamposDeAlimentos
        v-if="ventana.descuento.clase === 'embargo_alimentos'"
        v-model="ventana.edicion"
        :errores="errores"
      />
    </template>
    <CampoTexto
      v-else-if="ventana.parte === 'recepcion'"
      v-model="ventana.edicion.fechaDeNotificacion"
      etiqueta="Fecha en que se recibió la orden"
      tipo="date"
      requerido
      ayuda="Escriba el día en que la recibió el primer centro de trabajo."
      :error="errores.fechaDeNotificacion"
    />
    <template v-else>
      <CamposDeLaEntrega v-model="ventana.edicion" :errores="errores" />
      <CampoSelector
        v-model="ventana.resolucionId"
        etiqueta="Resolución que ordena el cambio (si la hay)"
        :opciones="resoluciones"
      />
    </template>
    <CampoTexto
      v-if="pideMotivo"
      v-model="ventana.motivo"
      etiqueta="Motivo"
      multilinea
      :requerido="ventana.parte !== 'oficio'"
      :longitud-maxima="300"
      :error="errores.motivo"
    />
  </div>
</template>
