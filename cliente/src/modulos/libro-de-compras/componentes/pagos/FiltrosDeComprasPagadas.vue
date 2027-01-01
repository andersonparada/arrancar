<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  opcionesDeFormaGuardada,
  opcionesDeSituacion,
  type FiltrosDeComprasPagadas,
} from '../../composables/pagos/datos-de-compras-pagadas';
import { VENTANA_DE_COMPRAS_PAGADAS as textos } from '../../textos-de-compras-pagadas';

/** Mes, forma, situación, quién lo anotó y el efectivo sin bancarizar. */
defineProps<{ usuarios: { valor: string | null; texto: string }[] }>();
const filtros = defineModel<FiltrosDeComprasPagadas>({ required: true });
const formas = opcionesDeFormaGuardada();
const situaciones = opcionesDeSituacion();
</script>

<template>
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
    <CampoTexto v-model="filtros.mes" tipo="month" :etiqueta="textos.mes" />
    <CampoSelector v-model="filtros.forma" :etiqueta="textos.forma" :opciones="formas" />
    <CampoSelector v-model="filtros.situacion" :etiqueta="textos.situacion" :opciones="situaciones" />
    <CampoSelector v-model="filtros.usuarioId" :etiqueta="textos.usuario" :opciones="usuarios" />
    <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
      <input v-model="filtros.sinBancarizar" type="checkbox" class="size-5 accent-campo-600" />
      {{ textos.soloSinBancarizar }}
    </label>
  </div>
</template>
