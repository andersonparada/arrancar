<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarRecepcionesDeLaOrden } from '../../composables/recepciones/usar-recepciones-de-la-orden';
import RecepcionesDeLaOrden from './RecepcionesDeLaOrden.vue';
import VentanaDeAnularRecibo from './VentanaDeAnularRecibo.vue';

/** Lo que ha llegado, con su ventana de anular. Avisa cuando algo cambió para que la ficha se vuelva a leer. */
const props = defineProps<{ ordenId: string }>();
const emit = defineEmits<{ cambio: [] }>();
const conEntrada = usarSesion().puede('inventarios.entradas-por-facturar.ver');
const { recepciones, anulando, anular, enviando, errores } = usarRecepcionesDeLaOrden(props.ordenId, () =>
  emit('cambio'),
);
</script>

<template>
  <RecepcionesDeLaOrden :recepciones="recepciones" :con-entrada="conEntrada" @anular="(r) => (anulando = r)" />
  <VentanaDeAnularRecibo
    :abierta="anulando !== null"
    :enviando="enviando"
    :error="errores.motivo"
    @guardar="anular"
    @cerrar="anulando = null"
  />
</template>
