<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import { RESTE_LO_QUE_YA_SALIO } from '../../composables/carga-inicial/textos-de-lo-gastado';

/** Qué se anota aquí y qué hacer cuando ya no se puede cambiar. */
const conBodega = usarSesion().moduloActivo('inventarios');
</script>

<template>
  <DetallePlegable class="text-sm text-tierra-600 dark:text-tierra-300">
    <summary class="cursor-pointer font-medium text-tierra-700 dark:text-tierra-200">¿Qué se anota aquí?</summary>
    <ul class="mt-2 list-disc space-y-1 pl-5">
      <li>Lo gastado en esta siembra antes de empezar: semilla, abonos, jornales, fletes… sumado por rubro.</li>
      <li>{{ RESTE_LO_QUE_YA_SALIO }}</li>
      <li>Lo que sume aquí no lo registre otra vez como labor, compra o asignación.</li>
      <li>
        Se puede corregir o quitar mientras la carga inicial siga abierta y no haya anotado cosechas ni pérdidas de la
        siembra, ni la haya dividido o cerrado.
      </li>
      <li>Con la carga cerrada, el ajuste se le pide al contador.</li>
      <li class="text-xs">
        Para el contador: ese ajuste no va a los cultivos en proceso, sino a la existencia, al costo de ventas o al
        resultado.
      </li>
      <li>
        Si cambia la fecha en que empezó la empresa y ya hay aplicaciones o cosechas, revise este saldo<template
          v-if="conBodega"
        >
          y también el saldo inicial de la bodega</template
        >.
      </li>
    </ul>
  </DetallePlegable>
</template>
