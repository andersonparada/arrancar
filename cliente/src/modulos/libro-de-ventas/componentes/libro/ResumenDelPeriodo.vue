<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { documentosPorTipo, llevaDebitoFiscal, textoDeAnulados } from '../../composables/libro/datos-del-libro';
import type { LibroDelPeriodo } from '../../servicios/libro.api';
import { CIFRAS_DE_LA_DECLARACION as textos, VENTANA_DEL_LIBRO } from '../../textos-del-libro';
import EnlaceALaDeclaracion from './EnlaceALaDeclaracion.vue';

const props = defineProps<{ libro: LibroDelPeriodo }>();
const resumen = computed(() => props.libro.resumen);
const porTipo = computed(() => documentosPorTipo(resumen.value));
const anulados = computed(() => textoDeAnulados(resumen.value.anulados));
const clasesDelTitulo = 'text-xs font-semibold uppercase tracking-wide text-tierra-600 dark:text-tierra-300';
const clasesDeAyuda = 'mt-1 text-xs text-tierra-600 dark:text-tierra-300';
</script>

<template>
  <section aria-label="Resumen mensual" class="mt-6">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-semibold">{{ textos.titulo }}</h2>
      <div class="flex flex-wrap gap-x-4 gap-y-1">
        <RouterLink
          :to="{ name: 'libro-de-ventas.isr-mensual' }"
          class="text-sm font-medium underline underline-offset-2 hover:text-campo-700 dark:hover:text-campo-300"
        >
          {{ VENTANA_DEL_LIBRO.isrMensual }}
        </RouterLink>
        <EnlaceALaDeclaracion />
      </div>
    </div>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <TarjetaBase v-if="llevaDebitoFiscal(libro)">
        <h3 :class="clasesDelTitulo">{{ textos.debito }}</h3>
        <p class="mt-2 text-2xl font-semibold tabular-nums">{{ formatearMonto(resumen.debitoFiscalDelPeriodo) }}</p>
        <p :class="clasesDeAyuda">{{ textos.debitoAyuda }}</p>
      </TarjetaBase>
      <TarjetaBase v-else>
        <h3 :class="clasesDelTitulo">Ingresos del mes</h3>
        <p class="mt-2 text-2xl font-semibold tabular-nums">{{ formatearMonto(resumen.totales.ingresos) }}</p>
        <p :class="clasesDeAyuda">Sin IVA, con las notas de crédito restando.</p>
      </TarjetaBase>
      <TarjetaBase>
        <h3 :class="clasesDelTitulo">{{ textos.operaciones }}</h3>
        <p class="mt-2 text-2xl font-semibold tabular-nums">{{ resumen.cantidadDeOperaciones }}</p>
        <p class="text-sm tabular-nums">por {{ formatearMonto(resumen.montoDeOperaciones) }}</p>
        <p :class="clasesDeAyuda">{{ textos.operacionesAyuda }}</p>
      </TarjetaBase>
      <TarjetaBase>
        <h3 :class="clasesDelTitulo">Documentos por tipo</h3>
        <p v-if="porTipo.length === 0" class="mt-2 text-sm text-tierra-600 dark:text-tierra-300">Sin documentos.</p>
        <ul v-else class="mt-2 space-y-1 text-sm">
          <li v-for="linea in porTipo" :key="linea.clave" class="flex justify-between gap-3">
            <span>{{ linea.texto }}: {{ linea.cantidad }}</span>
            <span class="tabular-nums">{{ formatearMonto(linea.monto) }}</span>
          </li>
        </ul>
        <p v-if="anulados" :class="clasesDeAyuda">{{ anulados }} (salen en cero).</p>
      </TarjetaBase>
    </div>
  </section>
</template>
