<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { resumenDeContadas } from '../../composables/ya-contado/edicion-de-ya-contado';
import type { ComprasYaContadas } from '../../composables/ya-contado/usar-compras-ya-contadas';
import VentanaDeMotivoDeCarga from '../carga-inicial/VentanaDeMotivoDeCarga.vue';

/** Las compras marcadas «ya está contado», con «Deshacer» a quien puede. Sin ninguna, no se muestra nada. */
const props = defineProps<{ contadas: ComprasYaContadas; titulo: string }>();
const { deshacer } = props.contadas;
</script>

<template>
  <section v-if="contadas.marcas.length" class="space-y-2" aria-labelledby="titulo-ya-contadas">
    <h2 id="titulo-ya-contadas" class="text-base font-semibold">{{ titulo }}</h2>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ resumenDeContadas(contadas.marcas) }}</p>
    <ul class="space-y-2">
      <li
        v-for="marca in contadas.marcas"
        :key="marca.id"
        class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800"
      >
        <span>
          {{ formatearFecha(marca.fechaDelOrigen) }} · {{ formatearMonto(marca.monto) }} · {{ marca.cicloCodigo }}
          <template v-if="marca.documento">· {{ marca.proveedorNombre }} {{ marca.documento }}</template>
          <span class="block text-tierra-500">Marcada por {{ marca.registradoPorNombre ?? '—' }}</span>
          <span v-if="marca.estado === 'anulada'" class="block">
            <strong>Deshecha</strong>: {{ marca.motivoDeAnulacion }}
          </span>
        </span>
        <span v-if="marca.estado === 'vigente'" v-permiso="'cultivos.asignaciones.anular'">
          <BotonBase pequeno variante="secundario" @click="deshacer.abrir(marca)">Deshacer</BotonBase>
        </span>
      </li>
    </ul>
    <VentanaDeMotivoDeCarga
      v-model="deshacer.edicion"
      titulo="Deshacer «ya está contado»"
      mensaje="La compra vuelve al gasto y a la lista por asignar. Si sigue dentro de «Ya gastado», quedaría contada dos veces. Si su contador ya saldó este monto, avísele."
      boton="Deshacer"
      ayuda="Por ejemplo: «No estaba dentro de lo anotado»."
      :error="deshacer.errores.motivo"
      :enviando="deshacer.enviando"
      @cerrar="deshacer.edicion.abierta = false"
      @guardar="deshacer.guardar"
    />
  </section>
</template>
