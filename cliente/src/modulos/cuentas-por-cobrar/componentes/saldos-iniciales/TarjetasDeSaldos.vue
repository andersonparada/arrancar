<script setup lang="ts">
import { Wallet } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import {
  detallesDeSaldoInicial,
  esCargoInicial,
  tituloDeSaldoInicial,
} from '../../composables/saldos-iniciales/edicion-de-saldo-inicial';
import { hayMonto } from '../../composables/saldos/reglas-de-saldos';
import type { SaldoInicial } from '../../servicios/tipos-de-saldos-iniciales';

/** Los saldos iniciales; `apertura` ofrece dar por cobrado lo que todavía deben. */
defineProps<{ saldos: SaldoInicial[]; soloLectura: boolean; apertura: boolean }>();
const emit = defineEmits<{
  editar: [saldo: SaldoInicial];
  eliminar: [saldo: SaldoInicial];
  apertura: [saldo: SaldoInicial];
}>();
</script>

<template>
  <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
    <li v-for="saldo in saldos" :key="saldo.id" class="flex flex-col gap-1">
      <TarjetaDeRegistro
        class="grow"
        :titulo="tituloDeSaldoInicial(saldo)"
        :detalles="detallesDeSaldoInicial(saldo)"
        permiso="cuentas-por-cobrar.saldos-iniciales.editar"
        permiso-eliminar="cuentas-por-cobrar.saldos-iniciales.eliminar"
        eliminable
        :solo-lectura="soloLectura"
        @editar="emit('editar', saldo)"
        @eliminar="emit('eliminar', saldo)"
      />
      <BotonBase
        v-if="apertura && esCargoInicial(saldo.tipo) && hayMonto(saldo.saldoActual)"
        variante="fantasma"
        pequeno
        :icono="Wallet"
        :aria-label="`Aplicar a cuenta de apertura: ${tituloDeSaldoInicial(saldo)} de ${saldo.clienteNombre}`"
        @click="emit('apertura', saldo)"
      >
        Cuenta de apertura
      </BotonBase>
    </li>
  </ul>
</template>
