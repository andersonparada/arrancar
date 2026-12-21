<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { faltanteDe, opcionesDeDestino, type EdicionDeLiquidacion } from '../../composables/pagos/liquidacion';

/** Cerrar un retiro: lo que el custodio devuelve y se deposita; lo que falta sale solo de la resta y pide motivo y destino. */
const props = defineProps<{
  disponible: string;
  cuentas: OpcionBuscable<string>[];
  /** Los terceros a quienes se les puede cobrar un faltante. */
  terceros: OpcionBuscable<string>[];
  /** La empresa permite cobrarle el faltante al custodio (`planilla.pagos.permitir_cobro_al_custodio`). */
  cobroPermitido: boolean;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeLiquidacion>({ required: true });

const faltante = computed(() => faltanteDe(edicion.value, props.disponible));
const devuelveAlgo = computed(() => (aCentavos(edicion.value.devuelto) ?? 0) > 0);
const destinos = computed(() => opcionesDeDestino(edicion.value, props.cobroPermitido));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Cerrar el retiro" @cerrar="emit('cerrar')">
    <form id="form-liquidacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        Del retiro sobraron <strong>{{ formatearMonto(disponible) }}</strong> después de repartir. Anote lo que el
        custodio devuelve; lo que no devuelva se registra como faltante.
      </p>
      <CampoTexto
        v-model="edicion.devuelto"
        etiqueta="Dinero que devuelve el custodio"
        tipo="number"
        paso="0.01"
        modo-de-entrada="decimal"
        requerido
        :error="errores.devuelto"
      />
      <template v-if="devuelveAlgo">
        <CampoSelector
          v-model="edicion.cuentaBancariaId"
          etiqueta="Cuenta donde se deposita"
          requerido
          :opciones="cuentas"
          texto-vacio="Elija la cuenta"
          :error="errores.cuentaBancariaId"
        />
        <CampoTexto
          v-model="edicion.referencia"
          etiqueta="Boleta de depósito"
          :longitud-maxima="100"
          :error="errores.referencia"
        />
      </template>
      <section
        v-if="faltante !== null && faltante > 0"
        class="space-y-3 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:ring-amber-700"
      >
        <p class="text-sm font-medium">Faltante: {{ formatearMonto(centavosATexto(faltante)) }}</p>
        <CampoTexto
          v-model="edicion.motivoDeFaltante"
          etiqueta="Por qué falta"
          multilinea
          requerido
          :longitud-maxima="300"
          :error="errores.motivoDeFaltante"
        />
        <CampoSelector
          v-model="edicion.custodioTerceroId"
          etiqueta="Quién responde por el faltante (tercero)"
          :opciones="terceros"
          texto-vacio="Elija a quién se le cobraría"
          :error="errores.custodioTerceroId"
        />
        <CampoSelector
          v-model="edicion.destino"
          etiqueta="A dónde va el faltante"
          requerido
          :opciones="destinos"
          texto-vacio="Escoja una opción"
          :error="errores.destinoDelFaltante"
        />
      </section>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-liquidacion" :cargando="enviando">Revisar y cerrar</BotonBase>
    </template>
  </VentanaModal>
</template>
