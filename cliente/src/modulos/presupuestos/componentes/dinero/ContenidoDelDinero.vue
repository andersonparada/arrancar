<script setup lang="ts">
import type { UnwrapNestedRefs } from 'vue';
import AvisosDelDinero from './AvisosDelDinero.vue';
import GruposDeDinero from './GruposDeDinero.vue';
import ListaDeAtrasados from './ListaDeAtrasados.vue';
import MarcasHechas from './MarcasHechas.vue';
import RespuestaDelDinero from './RespuestaDelDinero.vue';
import SiembrasAparte from './SiembrasAparte.vue';
import TablaImpresaDeDinero from './TablaImpresaDeDinero.vue';
import TarjetaDeMes from './TarjetaDeMes.vue';
import { irAlMes } from '../../composables/dinero/ir-al-mes';
import type { usarDinero } from '../../composables/dinero/usar-dinero';
import type { usarMarcas } from '../../composables/dinero/usar-marcas';
import type { ImpuestoDelMes } from '../../servicios/dinero.api';

/** La pantalla ya con datos: la respuesta, lo que hay que contestar, los meses y lo que va aparte. */
defineProps<{
  pantalla: UnwrapNestedRefs<ReturnType<typeof usarDinero>>;
  marcas: UnwrapNestedRefs<ReturnType<typeof usarMarcas>>;
}>();
const emit = defineEmits<{ impuesto: [mes: string, impuesto: ImpuestoDelMes] }>();
</script>

<template>
  <template v-if="pantalla.dinero && pantalla.respuesta">
    <RespuestaDelDinero :respuesta="pantalla.respuesta" :empieza="pantalla.dinero.empieza" @ver="irAlMes" />
    <ListaDeAtrasados
      :pendientes="pantalla.porResponder"
      :hoy="pantalla.dinero.hoy"
      :es-ingreso="false"
      :trabajando="marcas.trabajando"
      @si-todavia="marcas.siTodavia"
      @marcar="marcas.abrir"
      @quitar-todos="(montos) => marcas.quitarTodos('porResponder', montos)"
    />
    <ListaDeAtrasados
      :pendientes="pantalla.sinConfirmar"
      :hoy="pantalla.dinero.hoy"
      es-ingreso
      :trabajando="marcas.trabajando"
      @si-todavia="marcas.siTodavia"
      @marcar="marcas.abrir"
      @quitar-todos="(montos) => marcas.quitarTodos('sinConfirmar', montos)"
    />
    <div class="space-y-2 print:hidden">
      <TarjetaDeMes
        v-for="tarjeta in pantalla.tarjetas"
        :key="tarjeta.mes"
        :tarjeta="tarjeta"
        :abierta="tarjeta.mes === pantalla.dinero.primerMesEnQueFalta?.mes"
        @marcar="marcas.abrir"
        @impuesto="(mes, impuesto) => emit('impuesto', mes, impuesto)"
      />
    </div>
    <TablaImpresaDeDinero :tarjetas="pantalla.tarjetas" :dinero="pantalla.dinero" />
    <GruposDeDinero
      titulo="Lo que tiene hoy"
      explicacion="Con este dinero empieza el primer mes."
      :grupos="pantalla.dinero.saldos"
    />
    <GruposDeDinero
      titulo="Le deben y ya venció"
      explicacion="No se suma, porque no se sabe cuándo lo pagarán."
      :grupos="pantalla.dinero.leDebenVencido"
    />
    <SiembrasAparte v-if="pantalla.dinero.siembras" :siembras="pantalla.dinero.siembras" />
    <MarcasHechas :marcas="pantalla.dinero.seguimientos" :trabajando="marcas.trabajando" @deshacer="marcas.deshacer" />
    <AvisosDelDinero :avisos="pantalla.dinero.avisos" />
  </template>
</template>
