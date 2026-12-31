<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { OPCIONES_DE_TIPO_DE_FACTURA, type EdicionDeFactura } from '../../composables/documentos/factura-de-recibo';

defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeFactura>({ required: true });
</script>

<template>
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
    <CampoSelector
      v-model="edicion.tipoDte"
      class="sm:col-span-2"
      etiqueta="Tipo de factura"
      :opciones="OPCIONES_DE_TIPO_DE_FACTURA"
      :error="errores.tipoDte"
    />
    <CampoTexto v-model="edicion.serie" etiqueta="Serie" requerido :error="errores.serie" sin-correccion />
    <CampoTexto v-model="edicion.numero" etiqueta="Número" requerido :error="errores.numero" sin-correccion />
    <CampoTexto
      v-model="edicion.autorizacionFel"
      class="sm:col-span-2"
      etiqueta="Autorización de la FEL"
      requerido
      :error="errores.autorizacionFel"
      sin-correccion
    />
    <CampoTexto
      v-model="edicion.nitEmisor"
      etiqueta="NIT del emisor"
      requerido
      :error="errores.nitEmisor"
      sin-correccion
    />
    <CampoTexto
      v-model="edicion.total"
      etiqueta="Total de la factura (Q)"
      requerido
      modo-de-entrada="decimal"
      :error="errores.total"
    />
    <CampoTexto
      v-model="edicion.fechaEmision"
      tipo="date"
      etiqueta="Fecha de la factura"
      requerido
      :error="errores.fechaEmision"
    />
    <CampoTexto
      v-model="edicion.fechaRecepcion"
      tipo="date"
      etiqueta="Fecha en que la recibió"
      ayuda="Vacía: hoy."
      :error="errores.fechaRecepcion"
    />
    <CampoTexto
      v-model="edicion.periodo"
      tipo="month"
      class="sm:col-span-2"
      etiqueta="Mes del libro de compras"
      ayuda="Vacío: el que corresponde. Cámbielo solo si ese mes ya está declarado."
      :error="errores.periodo"
    />
  </div>
</template>
