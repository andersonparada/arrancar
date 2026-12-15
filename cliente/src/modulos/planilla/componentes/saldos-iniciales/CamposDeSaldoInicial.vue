<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { GRUPOS_DE_CAMPOS } from '../../composables/saldos-iniciales/campos-de-saldo';
import type { EdicionDeSaldo } from '../../composables/saldos-iniciales/edicion-de-saldo';

/** Los campos del saldo inicial de una persona: quién es y sus montos agrupados. Un monto vacío vale cero. */
defineProps<{ errores: Record<string, string>; opcionesDePersonas: OpcionDeRegistro[] }>();
const edicion = defineModel<EdicionDeSaldo>({ required: true });
</script>

<template>
  <div class="space-y-5">
    <p v-if="edicion.id" class="text-sm font-semibold">{{ edicion.trabajadorNombre }}</p>
    <CampoSelector
      v-else
      v-model="edicion.trabajadorId"
      etiqueta="Persona"
      :opciones="opcionesDePersonas"
      requerido
      :error="errores.trabajadorId"
    />
    <fieldset v-for="grupo in GRUPOS_DE_CAMPOS" :key="grupo.titulo" class="space-y-3">
      <legend class="text-sm font-semibold">{{ grupo.titulo }}</legend>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">{{ grupo.descripcion }}</p>
      <div class="grid gap-3 sm:grid-cols-2">
        <CampoTexto
          v-for="campo in grupo.campos"
          :key="campo.clave"
          v-model="edicion.montos[campo.clave]"
          :etiqueta="campo.etiqueta"
          modo-de-entrada="decimal"
          placeholder="0.00"
          :ayuda="campo.ayuda"
          :error="errores[campo.clave]"
        />
      </div>
    </fieldset>
  </div>
</template>
