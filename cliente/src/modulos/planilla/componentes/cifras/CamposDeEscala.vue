<script setup lang="ts">
import { Copy, Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { COMPARACIONES, opcionesDe } from '../../composables/cifras/catalogo-de-cifras';
import type { CamposDeCifra, EscalonEditable } from '../../composables/cifras/edicion-de-cifra';
import CamposDeVigencia from './CamposDeVigencia.vue';

/**
 * La escala de suspensión sin IGSS. Una vigencia nueva trae la escala completa (así la ley puede quitar un escalón),
 * por eso se parte de la que rige y se cambia solo lo que cambió.
 */
const campos = defineModel<CamposDeCifra>({ required: true });
const escalones = defineModel<EscalonEditable[]>('escalones', { required: true });
defineProps<{ errores: Record<string, string>; hayVigente: boolean }>();
const emit = defineEmits<{ agregar: []; quitar: [indice: number]; copiar: [] }>();

const comparaciones = opcionesDe(COMPARACIONES);
</script>

<template>
  <div class="space-y-4">
    <CamposDeVigencia v-model="campos" :errores="errores" />
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-sm font-medium">Escalones</h3>
      <BotonBase v-if="hayVigente" variante="secundario" :icono="Copy" @click="emit('copiar')">
        Partir de la escala que rige
      </BotonBase>
    </div>
    <p v-if="errores.escalones" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ errores.escalones }}</p>
    <fieldset
      v-for="(escalon, indice) in escalones"
      :key="indice"
      class="space-y-3 rounded-xl border border-tierra-200 p-3 dark:border-tierra-700"
    >
      <legend class="px-1 text-sm font-medium">Escalón {{ indice + 1 }}</legend>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CampoTexto
          v-model="escalon.antiguedadMinimaMeses"
          etiqueta="Antigüedad (meses)"
          requerido
          modo-de-entrada="numeric"
          :error="errores[`escalones.${indice}.antiguedadMinimaMeses`]"
        />
        <CampoSelector v-model="escalon.comparacion" etiqueta="Se cuenta" requerido :opciones="comparaciones" />
        <CampoTexto
          v-model="escalon.mesesCubiertos"
          etiqueta="Meses que cubre el patrono"
          requerido
          modo-de-entrada="numeric"
          :error="errores[`escalones.${indice}.mesesCubiertos`]"
        />
        <CampoTexto
          v-model="escalon.porcentaje"
          etiqueta="Porcentaje del salario"
          requerido
          modo-de-entrada="decimal"
          sin-correccion
          :error="errores[`escalones.${indice}.porcentaje`]"
        />
      </div>
      <BotonBase
        v-if="escalones.length > 1"
        variante="fantasma"
        pequeno
        :icono="Trash2"
        @click="emit('quitar', indice)"
      >
        Quitar escalón {{ indice + 1 }}
      </BotonBase>
    </fieldset>
    <BotonBase variante="secundario" :icono="Plus" @click="emit('agregar')">Agregar escalón</BotonBase>
  </div>
</template>
