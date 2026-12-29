<script setup lang="ts">
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import CamposDeReceta from '../componentes/recetas/CamposDeReceta.vue';
import BotonesDelFormulario from '../componentes/recetas/BotonesDelFormulario.vue';
import { usarFormularioDeReceta } from '../composables/recetas/usar-formulario-de-receta';
import { VENTANAS_PRODUCCION } from '../textos';

const props = defineProps<{ recetaId?: string }>();
const ventana = VENTANAS_PRODUCCION.recetas;
const { edicion, catalogos, pasos, publicada, cargando, enviando, errores, guardar } = usarFormularioDeReceta(
  props.recetaId,
);
const { paso, falta, ir } = pasos;
const { cargando: cargandoCatalogos } = catalogos;
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'produccion.recetas' } };
</script>

<template>
  <div class="mx-auto max-w-xl">
    <EncabezadoPagina :titulo="recetaId ? ventana.editar : ventana.nuevo" :volver="volver" />
    <p v-if="cargando || cargandoCatalogos" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <form v-else class="space-y-4" novalidate @submit.prevent="ir(paso + 1)">
      <CamposDeReceta
        v-model="edicion"
        :paso="paso"
        :catalogos="catalogos"
        :publicada="publicada"
        :error-de-nombre="errores.nombre"
        @ir="ir"
      />
      <p v-if="falta" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ falta }}</p>
      <BotonesDelFormulario :paso="paso" :enviando="enviando" :publicada="publicada" @ir="ir" @guardar="guardar" />
    </form>
  </div>
</template>
