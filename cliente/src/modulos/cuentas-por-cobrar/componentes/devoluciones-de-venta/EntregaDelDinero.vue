<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import { medioElegido, porBancos } from '../../composables/devoluciones-de-venta/dinero-de-la-devolucion';
import type { EdicionDeLaDevolucion } from '../../composables/devoluciones-de-venta/edicion-de-devolucion-de-venta';
import type { DatosParaDevolver } from '../../servicios/devoluciones-de-venta.api';

/** Con qué se entrega el dinero, a quién y, si sale por el banco, de dónde. */
const props = defineProps<{ datos: DatosParaDevolver; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeLaDevolucion>({ required: true });
const porNombre = <T extends { nombre: string }>(lista: readonly T[]) =>
  [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const medio = computed(() => medioElegido(props.datos, edicion.value.medioId));
const banco = computed(() => porBancos(props.datos, medio.value));
</script>

<template>
  <TarjetaBase class="space-y-4">
    <h2 class="font-semibold">La entrega</h2>
    <p v-if="errores.turno" class="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
      {{ errores.turno }}
    </p>
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        v-model="edicion.medioId"
        etiqueta="Cómo se entrega"
        :opciones="opcionesDeRegistros(porNombre(datos.entrega.medios), (m) => m.nombre, true)"
        :error="errores.medioId"
        requerido
      />
      <CampoTexto
        v-model="edicion.recibidoPor"
        etiqueta="Quién recibe el dinero"
        :longitud-maxima="120"
        :error="errores.recibidoPor"
        requerido
      />
      <CampoSelector
        v-if="banco === 'cheque'"
        v-model="edicion.chequeraId"
        etiqueta="Chequera"
        :opciones="opcionesDeRegistros(porNombre(datos.entrega.bancos!.chequeras), (c) => c.nombre, true)"
        :error="errores.chequeraId"
        requerido
      />
      <CampoSelector
        v-if="banco === 'nota_de_debito'"
        v-model="edicion.cuentaBancariaId"
        etiqueta="Cuenta bancaria"
        :opciones="opcionesDeRegistros(porNombre(datos.entrega.bancos!.cuentas), (c) => c.nombre, true)"
        :error="errores.cuentaBancariaId"
        requerido
      />
      <CampoTexto
        v-if="medio && !medio.esEfectivo"
        v-model="edicion.referencia"
        etiqueta="Referencia (cheque, transferencia o voucher)"
        :longitud-maxima="60"
        :error="errores.referencia"
        requerido
      />
      <label v-if="banco === 'cheque'" class="flex items-center gap-2 text-sm">
        <input v-model="edicion.noNegociable" type="checkbox" class="size-5 rounded accent-campo-700" />
        Cheque no negociable
      </label>
    </div>
    <slot />
  </TarjetaBase>
</template>
