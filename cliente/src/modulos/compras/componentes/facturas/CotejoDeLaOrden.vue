<script setup lang="ts">
import { CheckCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { cantidad } from '../../composables/ordenes/detalles-de-orden';
import {
  ESTADOS_DEL_COTEJO,
  hayPorAceptar,
  MOTIVOS_SIN_COMPROBAR,
  textoDeDiferencia,
} from '../../composables/facturas/textos-del-cotejo';
import type { CotejoDeOrden } from '../../servicios/facturas.api';

defineProps<{ cotejo: CotejoDeOrden; moneda: string; sePuedeAceptar: boolean }>();
defineEmits<{ aceptar: [] }>();
</script>

<template>
  <div class="flex flex-col gap-2 text-sm">
    <p>
      <InsigniaBase>{{ ESTADOS_DEL_COTEJO[cotejo.estado] }}</InsigniaBase>
    </p>
    <ul class="font-medium">
      <li v-for="diferencia in cotejo.diferencias" :key="diferencia.clase">
        {{ textoDeDiferencia(diferencia, moneda) }}
      </li>
    </ul>
    <p v-if="cotejo.porPedir">Puede pedir una nota de crédito por {{ formatearMonto(cotejo.porPedir, moneda) }}.</p>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-700">
      <li v-for="linea in cotejo.lineas" :key="linea.lineaDeOrdenId" class="py-2">
        <p class="font-medium wrap-break-word">{{ linea.descripcion }}</p>
        <p>
          Pidió {{ cantidad(linea.pedida, linea.unidadNombre ?? undefined) }} · llegó {{ cantidad(linea.recibida) }} ·
          facturado {{ cantidad(linea.facturada) }}
        </p>
        <p v-if="linea.motivo" class="text-tierra-600 dark:text-tierra-300">
          {{ MOTIVOS_SIN_COMPROBAR[linea.motivo] }}
        </p>
        <p v-if="linea.precioMenor" class="text-tierra-600 dark:text-tierra-300">Cobraron menos de lo pactado.</p>
      </li>
    </ul>
    <BotonBase
      v-if="sePuedeAceptar && hayPorAceptar(cotejo.diferencias)"
      variante="secundario"
      pequeno
      class="self-start"
      :icono="CheckCheck"
      @click="$emit('aceptar')"
    >
      Aceptar las diferencias
    </BotonBase>
  </div>
</template>
