<script setup lang="ts">
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarEncendidoDeIntereses } from '../../composables/intereses/usar-encendido-de-intereses';
import VentanaDeEncendido from './VentanaDeEncendido.vue';

/** El interruptor del interés por mora, aparte de las funciones porque pide aceptar un aviso y un motivo. */
const encendido = usarEncendidoDeIntereses();
</script>

<template>
  <TarjetaBase v-if="encendido.datos" class="mt-8 space-y-3">
    <h2 class="font-semibold">Interés por mora: {{ encendido.encendido ? 'encendido' : 'apagado' }}</h2>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Interés simple sobre el capital vencido, solo para clientes con pacto firmado. No se cobra solo: alguien lo
      confirma con su documento.
    </p>
    <p v-if="encendido.datos.referencia" class="text-sm">
      Promedio de los bancos: {{ encendido.datos.referencia.promedio }} % anual ({{
        encendido.datos.referencia.fuente
      }}, {{ formatearFecha(encendido.datos.referencia.fecha) }}). Máximo que admite Arrancar:
      {{ encendido.datos.referencia.maxima }} % anual.
    </p>
    <p v-else class="text-sm font-medium text-trigo-700 dark:text-trigo-300">
      Falta la tasa de referencia de la instalación: pida a soporte que la registre con su fuente y fecha.
    </p>
    <BotonBase
      v-permiso="'cuentas-por-cobrar.intereses.activar'"
      variante="secundario"
      :deshabilitado="!encendido.encendido && !encendido.datos.referencia"
      @click="encendido.abrir"
    >
      {{ encendido.encendido ? 'Apagar el interés por mora' : 'Encender el interés por mora' }}
    </BotonBase>
    <VentanaDeEncendido :model-value="encendido.edicion" :encendido="encendido" />
  </TarjetaBase>
</template>
