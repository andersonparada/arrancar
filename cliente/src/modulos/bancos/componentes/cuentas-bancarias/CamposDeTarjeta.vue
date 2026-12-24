<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { TEXTOS_DE_TARJETA } from '../../textos-de-tarjeta';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeCuentaBancaria } from '../../composables/cuentas-bancarias/edicion-de-cuenta-bancaria';

/** Lo que solo lleva una tarjeta de crédito: límite, corte, días para pagar, últimos 4 y tarjeta principal. */
defineProps<{ errores: Record<string, string>; tarjetasPrincipales: OpcionDeRegistro[] }>();
const edicion = defineModel<EdicionDeCuentaBancaria>({ required: true });
</script>

<template>
  <fieldset class="space-y-4 rounded-lg border border-tierra-200 p-3 dark:border-tierra-700">
    <legend class="px-1 text-sm font-medium text-tierra-700 dark:text-tierra-200">Datos de la tarjeta</legend>
    <CampoTexto
      v-model="edicion.ultimos4"
      etiqueta="Últimos 4 dígitos"
      requerido
      sin-correccion
      :longitud-maxima="4"
      :error="errores.ultimos4"
    />
    <CampoNumero
      v-model="edicion.limiteDeCredito"
      etiqueta="Límite de crédito"
      paso="any"
      :ayuda="TEXTOS_DE_TARJETA.limite.texto"
      :error="errores.limiteDeCredito"
    />
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoNumero
        v-model="edicion.diaDeCorte"
        etiqueta="Día de corte"
        :ayuda="TEXTOS_DE_TARJETA.diaDeCorte.texto"
        :error="errores.diaDeCorte"
      />
      <CampoNumero
        v-model="edicion.diasParaPagar"
        etiqueta="Días para pagar"
        :ayuda="TEXTOS_DE_TARJETA.diasParaPagar.texto"
        :error="errores.diasParaPagar"
      />
    </div>
    <CampoSelector
      v-model="edicion.tarjetaPrincipalId"
      etiqueta="Tarjeta principal (si es la otra moneda de una tarjeta)"
      :opciones="tarjetasPrincipales"
      :error="errores.tarjetaPrincipalId"
    />
    <p class="text-xs text-tierra-500">{{ TEXTOS_DE_TARJETA.tarjetaPrincipal.texto }}</p>
  </fieldset>
</template>
