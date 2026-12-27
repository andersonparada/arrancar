<script setup lang="ts">
import { computed } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { detallesDeLaOrden, detallesDeLaResolucion } from '../../composables/embargos/detalles-de-autorizacion';
import { avisoDeFirmeza } from '../../composables/embargos/edicion-de-resolucion';
import {
  efectoDeAutorizar,
  lineasDelCambio,
  YA_NO_HAY_QUE_DEVOLVER,
  SENAS_DE_CONTRASENA,
  YA_NO_SIRVE,
} from '../../composables/embargos/textos-de-autorizaciones';
import { NOMBRES_DE_CAUSA } from '../../composables/embargos/retenido-de-mas';
import { esClaseRevisada, esDevolucionRevisada, rotulosDeLaDecision } from '../../composables/embargos/lo-revisado';
import type { DetalleDeAutorizacion } from '../../servicios/embargos.tipos';
import LoRevisadoDeClase from './LoRevisadoDeClase.vue';
import LoRevisadoDeDevolucion from './LoRevisadoDeDevolucion.vue';
import LoRevisadoDeLiberacion from './LoRevisadoDeLiberacion.vue';
import OtrasOrdenes from './OtrasOrdenes.vue';

/** Todo lo que hace falta para decidir: qué cambia, quién lo pide, la resolución y las órdenes de la persona. */
const props = defineProps<{ detalle: DetalleDeAutorizacion }>();
const solicitud = computed(() => props.detalle.autorizacion);
const rotulos = computed(() => rotulosDeLaDecision(solicitud.value.tipo));
const cambios = computed(() => lineasDelCambio(solicitud.value.cambio));
const destino = computed(() => props.detalle.otrasOrdenes.find(({ id }) => id === solicitud.value.ordenDestinoId));
const aviso = computed(() => avisoDeFirmeza(solicitud.value.tipo, props.detalle.resolucion));
</script>

<template>
  <div class="space-y-4 text-sm">
    <p v-if="solicitud.estado === 'solicitada'" class="rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
      <span class="font-semibold">Si se autoriza:</span> {{ efectoDeAutorizar(solicitud) }}
    </p>
    <p v-if="destino" class="wrap-break-word">
      El dinero pasa a la orden <span class="font-semibold">{{ destino.expediente ?? 'sin expediente' }}</span
      >.
    </p>
    <p v-if="solicitud.sinDineroQueDevolver" role="alert" class="text-amber-800 dark:text-amber-200">
      {{ YA_NO_HAY_QUE_DEVOLVER }}
    </p>
    <p
      v-if="aviso"
      role="alert"
      class="rounded-xl bg-amber-100 p-3 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
    >
      {{ aviso }}
    </p>
    <p>
      Pidió <span class="font-semibold">{{ solicitud.solicitadaPorNombre }}</span
      >, {{ formatearFechaHora(solicitud.solicitadaEn) }}: {{ solicitud.motivo }}
    </p>
    <p v-if="solicitud.resueltaPorNombre">
      Resolvió {{ solicitud.resueltaPorNombre }}, {{ formatearFechaHora(solicitud.resueltaEn) }}
      <span v-if="solicitud.motivoDeResolucion">: {{ solicitud.motivoDeResolucion }}</span>
    </p>
    <p v-if="solicitud.senaDeContrasena" class="text-amber-800 dark:text-amber-200">
      {{ SENAS_DE_CONTRASENA[solicitud.senaDeContrasena] }}
    </p>
    <p v-if="solicitud.yaNoSirve" role="alert" class="text-amber-800 dark:text-amber-200">{{ YA_NO_SIRVE }}</p>
    <p v-if="solicitud.causa"><span class="font-semibold">Por qué:</span> {{ NOMBRES_DE_CAUSA[solicitud.causa] }}</p>
    <p v-if="solicitud.documentoDeRespaldo">
      <span class="font-semibold">Papel que lo respalda:</span> {{ solicitud.documentoDeRespaldo }}
    </p>
    <template v-if="detalle.loRevisado">
      <LoRevisadoDeDevolucion v-if="esDevolucionRevisada(detalle.loRevisado)" :revisado="detalle.loRevisado" />
      <LoRevisadoDeClase v-else-if="esClaseRevisada(detalle.loRevisado)" :revisado="detalle.loRevisado" />
      <LoRevisadoDeLiberacion v-else :revisado="detalle.loRevisado" :titulo="rotulos.entrega" />
    </template>
    <table v-if="cambios.length" class="w-full table-fixed text-left">
      <caption class="sr-only">
        Lo que cambia
      </caption>
      <thead class="text-xs text-tierra-500">
        <tr>
          <th scope="col" class="py-1 pr-2 font-medium">Dato</th>
          <th scope="col" class="py-1 pr-2 font-medium">Hoy</th>
          <th scope="col" class="py-1 font-medium">Queda</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="linea in cambios" :key="linea.etiqueta" class="border-t border-tierra-100 dark:border-tierra-800">
          <th scope="row" class="py-1 pr-2 font-normal wrap-break-word">{{ linea.etiqueta }}</th>
          <td class="py-1 pr-2 wrap-break-word">{{ linea.antes }}</td>
          <td class="py-1 font-semibold wrap-break-word">{{ linea.despues }}</td>
        </tr>
      </tbody>
    </table>
    <section v-if="detalle.resolucion" class="space-y-2">
      <h3 class="font-semibold">La resolución</h3>
      <DatosDelRegistro :detalles="detallesDeLaResolucion(detalle.resolucion, detalle)" />
    </section>
    <section class="space-y-2">
      <h3 class="font-semibold">{{ rotulos.orden }}</h3>
      <p v-if="solicitud.tipo === 'terminar_por_error'">
        La registró {{ solicitud.ordenRegistradaPorNombre ?? 'alguien que no consta' }}. Retenido sin entregar:
        {{ formatearMonto(solicitud.retenidoSinEntregar) }}.
      </p>
      <DatosDelRegistro :detalles="detallesDeLaOrden(detalle.orden, solicitud.trabajadorNombre)" />
    </section>
    <OtrasOrdenes :ordenes="detalle.otrasOrdenes" />
  </div>
</template>
