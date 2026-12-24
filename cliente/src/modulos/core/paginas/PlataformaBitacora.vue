<script setup lang="ts">
import { ScrollText } from 'lucide-vue-next';
import CampoSelector from '../componentes/CampoSelector.vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import EstadoVacio from '../componentes/EstadoVacio.vue';
import EntradasDeBitacora from '../componentes/plataforma/EntradasDeBitacora.vue';
import { FILTROS_DE_BITACORA } from '../composables/plataforma/entrada-de-bitacora';
import { usarBitacora } from '../composables/plataforma/usar-bitacora';
import { VENTANAS_CORE } from '../textos';

const { entradas, filtro } = usarBitacora();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="VENTANAS_CORE.bitacora.titulo" :descripcion="VENTANAS_CORE.bitacora.descripcion" />

    <CampoSelector v-model="filtro" class="mb-4 sm:max-w-xs" etiqueta="Mostrar" :opciones="FILTROS_DE_BITACORA" />

    <EstadoVacio v-if="!entradas.length" :icono="ScrollText" titulo="Sin registros" />
    <EntradasDeBitacora v-else :entradas="entradas" />
  </div>
</template>
