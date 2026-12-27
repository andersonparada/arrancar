<script setup lang="ts">
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { EdicionDeControles } from '../../composables/controles/edicion-de-controles';

/** Cuándo una devolución de mercadería pide a otra persona. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeControles>({ required: true });
</script>

<template>
  <TarjetaBase class="space-y-4">
    <h2 class="font-semibold">Devoluciones de ventas</h2>
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoNumero
        v-model="edicion.montoDeDevolucionSinAutorizacion"
        etiqueta="Sin otra persona, hasta (Q)"
        paso="any"
        modo-de-entrada="decimal"
        requerido
        ayuda="Cuenta todo lo devuelto de una misma venta. Con 0, siempre se pide a otra persona."
        :error="errores.montoDeDevolucionSinAutorizacion"
      />
      <CampoNumero
        v-model="edicion.diasParaAceptarDevoluciones"
        etiqueta="Plazo para devolver (días)"
        modo-de-entrada="numeric"
        ayuda="Vacío: sin plazo. Pasado el plazo no se rechaza, pero pide a otra persona."
        :error="errores.diasParaAceptarDevoluciones"
      />
    </div>
  </TarjetaBase>
</template>
