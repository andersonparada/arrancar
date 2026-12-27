<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDeLaDevolucion } from '../../composables/devoluciones-de-venta/edicion-de-devolucion-de-venta';

/** La venta tiene factura: se escribe la nota que ya se emitió en otro sistema, tal como está. */
defineProps<{ total: number; hoy: string; errores: Record<string, string> }>();
const nota = defineModel<EdicionDeLaDevolucion['nota']>({ required: true });
const TIPOS = [
  { valor: 'NABN', texto: 'Nota de abono (NABN)' },
  { valor: 'NCRE', texto: 'Nota de crédito (NCRE)' },
];
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="font-semibold">La nota de la factura</h2>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Emítala primero en su sistema de facturación por
      <strong class="tabular-nums">{{ formatearMonto(centavosATexto(total)) }}</strong> y escríbala aquí.
    </p>
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <CampoSelector v-model="nota.tipoDte" class="col-span-2" etiqueta="Tipo de nota" :opciones="TIPOS" requerido />
      <CampoTexto
        v-model="nota.serie"
        etiqueta="Serie"
        sin-correccion
        :longitud-maxima="20"
        :error="errores['nota.serie']"
        requerido
      />
      <CampoTexto
        v-model="nota.numero"
        etiqueta="Número"
        sin-correccion
        :longitud-maxima="20"
        :error="errores['nota.numero']"
        requerido
      />
      <CampoTexto
        v-model="nota.autorizacion"
        class="col-span-2"
        etiqueta="Número de autorización"
        ayuda="Los 36 caracteres; puede pegarlos."
        sin-correccion
        :longitud-maxima="36"
        :error="errores['nota.autorizacion']"
        requerido
      />
      <CampoTexto
        v-model="nota.fechaDeEmision"
        etiqueta="Fecha de emisión"
        tipo="date"
        :maximo="hoy"
        :error="errores['nota.fechaDeEmision']"
        requerido
      />
      <CampoTexto
        v-model="nota.total"
        etiqueta="Total de la nota (Q)"
        modo-de-entrada="decimal"
        :revisar="errorDeMonto"
        :error="errores['nota.total']"
        requerido
      />
      <CampoTexto
        v-if="nota.tipoDte === 'NCRE'"
        v-model="nota.iva"
        etiqueta="IVA de la nota (Q), opcional"
        modo-de-entrada="decimal"
        :revisar="errorDeMonto"
        :error="errores['nota.iva']"
      />
    </div>
  </TarjetaBase>
</template>
