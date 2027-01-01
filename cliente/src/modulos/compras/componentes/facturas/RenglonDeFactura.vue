<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { cantidadDeLinea } from '../../composables/ordenes/detalles-de-orden';
import { etiquetaDelMonto, precioQueResulta, type RenglonDeLiga } from '../../composables/facturas/edicion-de-liga';
import type { FacturaPorLigar } from '../../servicios/facturas.api';
import type { LineaDeOrden } from '../../servicios/ordenes.api';

const props = defineProps<{
  linea: FacturaPorLigar['lineas'][number];
  deLaOrden: LineaDeOrden[];
  esNota: boolean;
  moneda: string;
  errores: Record<string, string>;
}>();
const renglon = defineModel<RenglonDeLiga>({ required: true });
const opciones = computed(() => [
  { valor: '', texto: 'No es de esta orden' },
  ...props.deLaOrden.map((l) => ({ valor: l.id, texto: `${l.descripcion} · pidió ${cantidadDeLinea(l)}` })),
]);
const precio = computed(() => precioQueResulta(renglon.value.total || props.linea.libre, renglon.value.cantidad));
const unidad = computed(
  () => props.deLaOrden.find((l) => l.id === renglon.value.lineaDeOrdenId)?.unidadNombre ?? 'unidad',
);
const REPONE = [
  { valor: 'si', texto: 'Sí, se lo van a mandar' },
  { valor: 'no', texto: 'No, ya no se espera' },
];
</script>

<template>
  <TarjetaBase>
    <fieldset class="flex flex-col gap-3">
      <legend class="font-medium wrap-break-word">{{ linea.descripcion }}</legend>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ formatearMonto(linea.total, moneda) }}
        <template v-if="linea.libre !== linea.total">
          · falta ligar {{ formatearMonto(linea.libre, moneda) }}
        </template>
      </p>
      <CampoSelector v-model="renglon.lineaDeOrdenId" etiqueta="¿Qué es de la orden?" :opciones="opciones" />
      <template v-if="renglon.lineaDeOrdenId">
        <CampoTexto
          v-model="renglon.cantidad"
          :etiqueta="esNota ? 'Cuánto se devuelve (vacío si es solo por precio)' : '¿Cuánto cobra?'"
          modo-de-entrada="decimal"
          :error="errores[`cantidad.${linea.lineaId}`]"
        />
        <CampoSelector
          v-if="esNota && Number(renglon.cantidad) > 0"
          v-model="renglon.repone"
          etiqueta="¿Se lo van a reponer?"
          :opciones="REPONE"
          :error="errores[`repone.${linea.lineaId}`]"
        />
        <CampoTexto
          v-model="renglon.total"
          :etiqueta="etiquetaDelMonto(moneda)"
          modo-de-entrada="decimal"
          ayuda="Déjelo vacío si es todo lo de esta línea."
        />
        <p v-if="precio !== null" class="text-sm font-medium">
          Precio que resulta: {{ formatearMonto(precio, moneda) }} por {{ unidad }}
        </p>
      </template>
    </fieldset>
  </TarjetaBase>
</template>
