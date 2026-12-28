<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDeTraslado } from '../../composables/traslados/edicion-de-traslado';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import CampoDePotrero from '../potreros/CampoDePotrero.vue';

/** A dónde van los animales, desde cuándo y, si salen de la finca, los datos de la guía de movilización. */
defineProps<{
  errores: Record<string, string>;
  fincas: OpcionDeRegistro[];
  potreros: OpcionDeRegistro[];
  cruzaDeFinca: boolean;
  /** Los lotes por cabezas no van a un potrero. */
  sinPotrero?: boolean;
}>();
const edicion = defineModel<EdicionDeTraslado>({ required: true });

// El potrero es de una finca: al cambiar de finca, el elegido ya no vale.
const alCambiarDeFinca = () => (edicion.value.parcelaDeDestinoId = null);
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoSelector
        v-model="edicion.localidadDeDestinoId"
        etiqueta="Finca de destino"
        :opciones="fincas"
        requerido
        :error="errores.localidadDeDestinoId"
        @update:model-value="alCambiarDeFinca"
      />
      <slot name="despues-de-la-finca" />
      <CampoDePotrero
        v-if="!sinPotrero"
        v-model="edicion.parcelaDeDestinoId"
        etiqueta="Potrero de destino"
        :opciones="potreros"
        :hay-finca="!!edicion.localidadDeDestinoId"
        :error="errores.parcelaDeDestinoId"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del movimiento"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
    </div>

    <fieldset v-if="cruzaDeFinca" class="space-y-3 rounded-xl border border-tierra-200 p-3 dark:border-tierra-700">
      <legend class="px-1 text-sm font-medium">Guía de movilización</legend>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Salen de una finca a otra. Puede anotar la guía ahora o completarla después.
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.guiaDeMovilizacion"
          etiqueta="Número de la guía"
          :longitud-maxima="40"
          sin-correccion
          :error="errores.guiaDeMovilizacion"
        />
        <CampoTexto
          v-model="edicion.fechaDeLaGuia"
          etiqueta="Fecha de la guía"
          tipo="date"
          :error="errores.fechaDeLaGuia"
        />
        <CampoTexto
          v-model="edicion.transportista"
          etiqueta="Transportista"
          :longitud-maxima="120"
          :error="errores.transportista"
        />
        <CampoTexto
          v-model="edicion.placa"
          etiqueta="Placa del vehículo"
          :longitud-maxima="15"
          sin-correccion
          :error="errores.placa"
        />
      </div>
    </fieldset>

    <CampoTexto
      v-model="edicion.observaciones"
      etiqueta="Observaciones"
      multilinea
      :longitud-maxima="300"
      :error="errores.observaciones"
    />
  </div>
</template>
