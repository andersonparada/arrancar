<script setup lang="ts">
import { computed } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/** Venta sin cliente con factura electrónica: el nombre es opcional y, según la empresa, se sugiere o se pide el NIT. */
const nombre = defineModel<string>({ required: true });
const sesion = usarSesion();
const AYUDAS: Record<string, string> = {
  sugerir: 'Si el cliente quiere su NIT o CUI en la factura, elíjalo o regístrelo arriba.',
  obligar: 'Su empresa pide NIT o CUI en toda venta: elija o registre al cliente arriba.',
  no_mostrar: '',
};
const ayuda = computed(() => AYUDAS[sesion.config('cuentas-por-cobrar.fel.nit_en_ventas_menores', 'sugerir')]);
</script>

<template>
  <div class="space-y-1">
    <CampoTexto v-model="nombre" etiqueta="Nombre en la factura (opcional)" :longitud-maxima="200" />
    <p class="text-xs text-tierra-600 dark:text-tierra-300">Sale a consumidor final (CF). {{ ayuda }}</p>
  </div>
</template>
