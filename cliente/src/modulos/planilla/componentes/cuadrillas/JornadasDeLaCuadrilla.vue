<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { usarJornadasDeLaCuadrilla } from '../../composables/cuadrillas/usar-jornadas-de-la-cuadrilla';
import { NOMBRES_DE_SITUACION, ordenarJornadas, textoDeUnidades } from '../../composables/jornadas/situaciones';

/** Sus jornadas entre dos fechas; en la de contratista, el monto esperado para revisar su factura. */
const props = defineProps<{ cuadrillaId: string; contratista: boolean }>();
const { desde, hasta, lista, cargando } = usarJornadasDeLaCuadrilla(props.cuadrillaId);
const jornadas = computed(() => ordenarJornadas(lista.value.jornadas));
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-3 text-base font-semibold">Jornadas</h2>
    <div class="grid grid-cols-2 gap-3 sm:max-w-md">
      <CampoTexto v-model="desde" etiqueta="Desde" tipo="date" />
      <CampoTexto v-model="hasta" etiqueta="Hasta" tipo="date" />
    </div>
    <p class="mt-3 text-sm" role="status">
      <template v-if="cargando">Cargando…</template>
      <template v-else>
        {{ lista.totales.personas }} personas · {{ formatearCantidad(lista.totales.jornales) }} jornales<template
          v-for="total in lista.totales.unidades"
          :key="total.unidad"
        >
          · {{ textoDeUnidades(total.cantidad, total.unidad) }}</template
        >
        <strong v-if="contratista && lista.totales.montoEsperado !== null" class="block">
          Monto esperado en sus facturas: {{ formatearMonto(lista.totales.montoEsperado) }}
        </strong>
      </template>
    </p>
    <p v-if="!cargando && !jornadas.length" class="mt-2 text-sm text-tierra-600 dark:text-tierra-300">
      No hay jornadas en esas fechas.
    </p>
    <ul v-else class="mt-2 divide-y divide-tierra-100 dark:divide-tierra-700">
      <li v-for="jornada in jornadas" :key="jornada.id">
        <RouterLink
          :to="{ name: 'planilla.jornadas.ficha', params: { jornadaId: jornada.id } }"
          class="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2 text-sm focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
        >
          <span>
            {{ formatearFecha(jornada.fecha) }} · {{ jornada.personas }} personas ·
            {{ textoDeUnidades(jornada.unidades, jornada.unidad) }}
          </span>
          <InsigniaBase :tono="jornada.situacion === 'sin_repartir' ? 'trigo' : 'tierra'">
            {{ NOMBRES_DE_SITUACION[jornada.situacion] }}
          </InsigniaBase>
        </RouterLink>
      </li>
    </ul>
  </TarjetaBase>
</template>
