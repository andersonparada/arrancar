<script setup lang="ts">
import { Wallet } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { RESTE_LO_QUE_YA_SALIO } from '../../composables/carga-inicial/textos-de-lo-gastado';
import type { SaldoInicial } from '../../composables/carga-inicial/usar-saldo-inicial';
import ListaDeYaContadas from '../ya-contado/ListaDeYaContadas.vue';
import AvisosDelPaso from '../cierres/AvisosDelPaso.vue';
import AyudaDeLoYaGastado from './AyudaDeLoYaGastado.vue';
import ComprasAnteriores from './ComprasAnteriores.vue';
import TarjetaDeLoGastado from './TarjetaDeLoGastado.vue';
import VentanaDeMotivoDeCarga from './VentanaDeMotivoDeCarga.vue';
import VentanaDeSaldoInicial from './VentanaDeSaldoInicial.vue';

/** La pestaña «Ya gastado» de un ciclo: lo que costó antes de empezar a usar el sistema. */
const props = defineProps<{ saldo: SaldoInicial; ciclo: string }>();
const { lectura, guardado, quitado } = props.saldo;
</script>

<template>
  <p v-if="!lectura" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <div v-else class="space-y-4">
    <AvisosDelPaso :avisos="guardado.avisosDelGuardado.value" titulo="Guardado. Revise esto" />
    <p v-if="lectura.impedimento" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
      {{ lectura.impedimento.mensaje }}
    </p>
    <TarjetaDeLoGastado
      v-if="lectura.saldo"
      :saldo="lectura.saldo"
      :se-puede="!lectura.impedimento"
      @corregir="guardado.abrir('corregir')"
      @quitar="quitado.abrir"
    />
    <EstadoVacio
      v-else-if="!lectura.impedimento"
      :icono="Wallet"
      titulo="¿Ya había gastado algo en esta siembra?"
      :descripcion="`Si venía en marcha cuando empezó a usar Arrancar, anote lo que llevaba gastado para que su costo salga completo. ${RESTE_LO_QUE_YA_SALIO}`"
      accion="Anotar lo ya gastado"
      @accion="guardado.abrir('cargar')"
    />
    <ComprasAnteriores :lectura="lectura" />
    <ListaDeYaContadas v-if="saldo.contadas" :contadas="saldo.contadas" titulo="Compras ya contadas" />
    <AyudaDeLoYaGastado />
    <VentanaDeSaldoInicial
      v-model="guardado.edicion.value"
      :lectura="lectura"
      :ciclo="ciclo"
      :errores="guardado.errores.value"
      :enviando="guardado.enviando.value"
      @cerrar="guardado.edicion.value.abierta = false"
      @guardar="guardado.guardar"
    />
    <VentanaDeMotivoDeCarga
      v-model="quitado.edicion.value"
      titulo="Quitar lo ya gastado"
      :mensaje="`Se quitan ${formatearMonto(lectura.saldo?.total)} del costo de «${ciclo}». No se borra: queda en el historial y puede anotarlo otra vez.`"
      boton="Quitar"
      ayuda="Por ejemplo: «Lo anoté en otra siembra»."
      :error="quitado.errores.value.motivo"
      :enviando="quitado.enviando.value"
      @cerrar="quitado.edicion.value.abierta = false"
      @guardar="quitado.guardar"
    />
  </div>
</template>
