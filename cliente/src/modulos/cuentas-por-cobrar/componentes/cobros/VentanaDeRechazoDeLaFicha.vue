<script setup lang="ts">
import type { usarRechazoDeCheque } from '../../composables/cobros/usar-rechazo-de-cheque';
import VentanaDeRechazo from './VentanaDeRechazo.vue';

/** La ventana del rechazo, conectada a lo que maneja su composable. */
const props = defineProps<{ rechazo: ReturnType<typeof usarRechazoDeCheque> }>();
const { edicion, abierta, enviando, errores, resumen, impedimento, pideDebito, cuentas, caja, hoy } = props.rechazo;
const { opciones, aviso } = cuentas;
const { responsable, fallo, lista } = caja;
</script>

<template>
  <VentanaDeRechazo
    v-model="edicion"
    :abierta="abierta"
    :enviando="enviando"
    :errores="errores"
    :resumen="resumen"
    :impedimento="impedimento"
    :pide-debito="pideDebito"
    :cuentas="opciones"
    :aviso-de-cuentas="aviso"
    :responsable-de-la-caja="responsable"
    :aviso-de-la-caja="fallo"
    :preparada="lista"
    :directo="rechazo.directo.value"
    :con-bancos="rechazo.conBancos"
    :hoy="hoy"
    @cerrar="rechazo.cerrar"
    @guardar="rechazo.guardar"
  />
</template>
