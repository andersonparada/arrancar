<script setup lang="ts">
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import type { UsoDeLaParcela } from '../../servicios/usos.api';
import { usoVigente } from '../../composables/usos/edicion-de-uso';
import type { usarUsosDeParcela } from '../../composables/usos/usar-usos-de-parcela';
import VentanaDeCierreDeUso from './VentanaDeCierreDeUso.vue';
import VentanaDeUso from './VentanaDeUso.vue';

const props = defineProps<{
  usos: ReturnType<typeof usarUsosDeParcela>;
  registros: UsoDeLaParcela[];
}>();
const u = props.usos;
</script>

<template>
  <VentanaDeUso
    v-model="u.edicion.value"
    :errores="u.errores.value"
    :enviando="u.enviando.value"
    :vigente="usoVigente(registros)"
    @cerrar="u.edicion.value.abierta = false"
    @guardar="u.guardar"
  />
  <VentanaDeCierreDeUso
    v-model="u.cierre.value"
    :errores="u.erroresDeCierre.value"
    :enviando="u.cerrandoEnviando.value"
    @cerrar="u.cierre.value.abierta = false"
    @guardar="u.cerrar"
  />
  <VentanaDeImportacion
    :estado="u.intercambio.estado"
    titulo="Importar usos históricos"
    @elegir="u.intercambio.elegir"
    @plantilla="u.intercambio.bajarPlantilla"
    @importar="u.intercambio.importar"
    @cerrar="u.intercambio.cerrar"
  />
</template>
