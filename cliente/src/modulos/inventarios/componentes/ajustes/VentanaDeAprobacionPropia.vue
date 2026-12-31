<script setup lang="ts">
import { RESUMEN_DE_APROBAR_LO_PROPIO } from '../../composables/ajustes/textos-de-ajuste';
import type { usarFichaDeAjuste } from '../../composables/ajustes/usar-ficha-de-ajuste';
import VentanaDeMotivo from '../compartido/VentanaDeMotivo.vue';

/** El motivo del dueño que aprueba lo que él mismo registró; queda en la auditoría. */
const props = defineProps<{ titulo: string; aprobacion: ReturnType<typeof usarFichaDeAjuste>['aprobacionPropia'] }>();
const { edicion, enviando, errores, guardar } = props.aprobacion;
</script>

<template>
  <VentanaDeMotivo
    v-model="edicion"
    :titulo="`Aprobar ${titulo}`"
    :resumen="RESUMEN_DE_APROBAR_LO_PROPIO"
    texto-del-boton="Aprobar"
    positiva
    :enviando="enviando"
    :errores="errores"
    @cerrar="edicion.abierta = false"
    @guardar="guardar"
  />
</template>
