<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import type { EdicionDeCria } from '../../composables/reproduccion/edicion-de-parto';
import SelectorDeOpciones from './SelectorDeOpciones.vue';

/** Una cría viva del parto: su sexo (obligatorio) y, si ya se sabe, su arete, nombre y peso al nacer. */
defineProps<{ numero: number; errores: Record<string, string>; unidad: UnidadDePeso; puedeQuitar: boolean }>();
const emit = defineEmits<{ quitar: [] }>();
const cria = defineModel<EdicionDeCria>({ required: true });
const SEXOS = [
  { valor: 'hembra', texto: 'Hembra' },
  { valor: 'macho', texto: 'Macho' },
] as const;
</script>

<template>
  <fieldset class="space-y-3 rounded-xl border border-tierra-200 p-3 dark:border-tierra-700">
    <legend class="px-1 text-sm font-semibold">Cría {{ numero }}</legend>
    <SelectorDeOpciones
      v-model="cria.sexo"
      leyenda="Sexo"
      :nombre="`sexo-de-la-cria-${numero}`"
      :opciones="[...SEXOS]"
      :error="errores[`crias.${numero - 1}.sexo`]"
    />
    <div class="grid gap-3 sm:grid-cols-3">
      <CampoTexto
        v-model="cria.arete"
        etiqueta="Arete (opcional)"
        ayuda="Si aún no lo tiene, queda en «Pendientes» para ponérselo después."
        :longitud-maxima="20"
        sin-correccion
        :error="errores[`crias.${numero - 1}.arete`]"
      />
      <CampoTexto v-model="cria.nombre" etiqueta="Nombre (opcional)" :longitud-maxima="60" />
      <CampoTexto
        v-model="cria.peso"
        :etiqueta="`Peso al nacer (${unidad}, opcional)`"
        modo-de-entrada="decimal"
        sin-correccion
        :error="errores[`crias.${numero - 1}.pesoAlNacerKg`]"
      />
    </div>
    <BotonBase v-if="puedeQuitar" variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar')">
      Quitar esta cría
    </BotonBase>
  </fieldset>
</template>
