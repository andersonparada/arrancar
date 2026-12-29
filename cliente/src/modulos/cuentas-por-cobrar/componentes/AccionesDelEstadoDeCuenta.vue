<script setup lang="ts">
import { FileMinus2, Percent, PiggyBank, ScrollText, Wallet } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarVerIntereses } from '../composables/intereses/usar-resumen-de-intereses';
import { rutaParaAplicar } from '../composables/aplicaciones/edicion-de-aplicacion';
import { VENTANAS_DE_APLICACIONES } from '../textos-de-aplicaciones';

/** Los accesos del estado de cuenta de un cliente: saldo a favor, imprimir, cuenta de apertura y aplicar notas. */
const props = defineProps<{ clienteId: string; conApertura: boolean; conNotas: boolean }>();
const router = useRouter();
const { puede } = usarSesion();
const verIntereses = usarVerIntereses();
const aIntereses = () =>
  router.push({ name: 'cuentas-por-cobrar.intereses.cliente', params: { clienteId: props.clienteId } });

const aSaldoAFavor = () =>
  router.push({ name: 'cuentas-por-cobrar.saldos-a-favor', query: { clienteId: props.clienteId } });
const aImprimir = () =>
  router.push({
    name: 'cuentas-por-cobrar.reportes-de-cartera',
    params: { reporte: 'estado-de-cuenta' },
    query: { clienteId: props.clienteId },
  });
const aApertura = () => router.push({ name: 'cuentas-por-cobrar.apertura', query: { clienteId: props.clienteId } });
</script>

<template>
  <BotonBase
    v-if="puede('cuentas-por-cobrar.cobros.ver')"
    variante="secundario"
    :icono="PiggyBank"
    @click="aSaldoAFavor"
  >
    Saldo a favor
  </BotonBase>
  <BotonBase
    v-permiso="'cuentas-por-cobrar.reportes-de-cartera.ver'"
    variante="secundario"
    :icono="ScrollText"
    @click="aImprimir"
  >
    Imprimir o exportar
  </BotonBase>
  <BotonBase v-if="verIntereses" variante="secundario" :icono="Percent" @click="aIntereses">
    Intereses por mora
  </BotonBase>
  <BotonBase v-if="conApertura" variante="secundario" :icono="Wallet" @click="aApertura">Cuenta de apertura</BotonBase>
  <BotonBase
    v-if="conNotas"
    v-permiso="'cuentas-por-cobrar.cobros.aplicar'"
    variante="secundario"
    :icono="FileMinus2"
    @click="router.push(rutaParaAplicar(props.clienteId))"
  >
    {{ VENTANAS_DE_APLICACIONES.aplicarDesdeElEstadoDeCuenta }}
  </BotonBase>
</template>
