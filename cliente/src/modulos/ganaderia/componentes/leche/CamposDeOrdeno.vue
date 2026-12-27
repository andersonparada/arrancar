<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { destinosEscritos, type EdicionDeOrdeno } from '../../composables/leche/edicion-de-ordeno';
import { NOMBRES_DE_TURNO } from '../../composables/leche/textos-de-leche';
import { usarUnidadDeLeche } from '../../composables/leche/usar-unidad-de-leche';
import { NOMBRES_DE_ESPECIE, type Especie } from '../../composables/especies';
import EntregasDelOrdeno from './EntregasDelOrdeno.vue';

/** Los campos del ordeño: cuándo, cuánta leche y a dónde fue. Los usan registrar y corregir. */
const props = defineProps<{ especies: Especie[]; compradores: OpcionDeRegistro[]; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeOrdeno>({ required: true });
const { nombre: unidad } = usarUnidadDeLeche();

const opcionesDeEspecie = computed(() =>
  props.especies.map((especie) => ({ valor: especie, texto: NOMBRES_DE_ESPECIE[especie] })),
);
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-4 sm:grid-cols-3">
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <CampoSelector
        v-model="edicion.turno"
        etiqueta="Turno"
        :opciones="opcionesDeLista(NOMBRES_DE_TURNO, false)"
        requerido
        :error="errores.turno"
      />
      <CampoSelector
        v-if="especies.length > 1"
        v-model="edicion.especie"
        etiqueta="Especie"
        :opciones="opcionesDeEspecie"
        requerido
        :error="errores.especie"
      />
    </div>
    <p v-if="especies.length <= 1 && errores.especie" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ errores.especie }}
    </p>
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.litrosTotales"
        :etiqueta="`Total del tanque (${unidad})`"
        modo-de-entrada="decimal"
        sin-correccion
        requerido
        :error="errores.litrosTotales"
      />
      <CampoTexto
        v-model="edicion.hembras"
        etiqueta="Hembras ordeñadas"
        modo-de-entrada="numeric"
        sin-correccion
        :error="errores.hembrasOrdenadas"
      />
    </div>
    <EntregasDelOrdeno v-model="edicion.entregas" :compradores="compradores" :errores="errores" />
    <div class="grid gap-4 sm:grid-cols-3">
      <CampoTexto
        v-for="[campo, nombre] in destinosEscritos(edicion.especie)"
        :key="campo"
        v-model="edicion[campo]"
        :etiqueta="`${nombre} (${unidad})`"
        modo-de-entrada="decimal"
        sin-correccion
        :error="errores[campo]"
      />
    </div>
    <CampoTexto
      v-model="edicion.observaciones"
      etiqueta="Observaciones"
      multilinea
      :longitud-maxima="300"
      :error="errores.observaciones"
    />
  </div>
</template>
