<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  CATEGORIAS_TOXICOLOGICAS,
  type EdicionDeDatosDeInsumo,
} from '../../composables/datos-de-insumos/edicion-de-datos-de-insumo';

/** Los campos de los datos de un insumo. El artículo solo se elige al registrar; al editar queda fijo. */
defineProps<{ errores: Record<string, string>; articulos: OpcionDeRegistro[]; sinPermisoDeArticulos: boolean }>();
const edicion = defineModel<EdicionDeDatosDeInsumo>({ required: true });
const categorias = computed(() => opcionesDeLista(CATEGORIAS_TOXICOLOGICAS, true));
const esNuevo = computed(() => edicion.value.articuloNombre === '');
</script>

<template>
  <div class="space-y-4">
    <template v-if="esNuevo">
      <CampoSelector
        v-model="edicion.articuloId"
        etiqueta="Artículo"
        :opciones="articulos"
        requerido
        :error="errores.articuloId"
      />
      <p v-if="sinPermisoDeArticulos" class="text-sm text-amber-700 dark:text-amber-400" role="alert">
        Necesita el permiso para ver artículos de Inventarios para elegir el insumo. Pida que se lo asignen.
      </p>
    </template>
    <p v-else class="text-sm"><span class="text-tierra-500">Artículo:</span> {{ edicion.articuloNombre }}</p>
    <CampoTexto v-model="edicion.ingredienteActivo" etiqueta="Ingrediente activo" :error="errores.ingredienteActivo" />
    <CampoTexto v-model="edicion.registro" etiqueta="Registro" :error="errores.registro" />
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.diasDeCarencia"
        etiqueta="Días de carencia"
        ayuda="Días que deben pasar entre la aplicación y la cosecha."
        tipo="number"
        :error="errores.diasDeCarencia"
      />
      <CampoTexto
        v-model="edicion.diasDeReingreso"
        etiqueta="Días de reingreso"
        ayuda="Días que deben pasar antes de volver a entrar al lote."
        tipo="number"
        :error="errores.diasDeReingreso"
      />
    </div>
    <CampoSelector
      v-model="edicion.categoriaToxicologica"
      etiqueta="Categoría toxicológica"
      :opciones="categorias"
      :error="errores.categoriaToxicologica"
    />
    <CampoTexto
      v-model="edicion.dosisPorHectarea"
      etiqueta="Dosis por hectárea"
      ayuda="En la unidad base del artículo."
      modo-de-entrada="decimal"
      :error="errores.dosisPorHectarea"
    />
  </div>
</template>
