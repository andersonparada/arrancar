<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDePagoABanco } from '../../composables/declaraciones/edicion-de-declaracion';

/** Pagar la boleta del IGSS o el ISR a la SAT: de qué cuenta sale, cuándo y la boleta. El monto sale de lo presentado. */
defineProps<{
  titulo: string;
  explicacion: string;
  cuentas: OpcionBuscable<string>[];
  errores: Record<string, string>;
  enviando: boolean;
  hoy: string;
  /** La boleta del IGSS pide además los recargos, que pueden aparecer después de presentar. */
  conRecargos?: boolean;
  /** Los recargos escritos no son los de la boleta presentada. */
  pideMotivo?: boolean;
  /** Lo que se va a pagar con lo escrito hasta ahora; `null` si no se ven montos. */
  monto?: string | null;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePagoABanco>({ required: true });
const conContabilidad = usarSesion().moduloActivo('contabilidad');
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-pago-a-banco" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">{{ explicacion }}</p>
      <CampoSelector
        v-model="edicion.cuentaBancariaId"
        etiqueta="Cuenta de la que sale el dinero"
        requerido
        :opciones="cuentas"
        texto-vacio="Elija la cuenta"
        :error="errores.cuentaBancariaId"
      />
      <p v-if="!cuentas.length" class="text-sm text-tierra-700 dark:text-tierra-200" role="status">
        No hay cuentas bancarias disponibles para usted. Se crean en
        <RouterLink to="/bancos/cuentas-bancarias" class="font-medium underline">Cuentas bancarias</RouterLink>.
      </p>
      <CampoTexto
        v-if="conRecargos"
        v-model="edicion.recargos"
        etiqueta="Recargos, si los trae"
        tipo="number"
        :error="errores.recargos"
        ayuda="La mora puede aparecer después de presentar: confirme lo que de verdad le cobran."
      />
      <CampoTexto
        v-if="pideMotivo"
        v-model="edicion.motivoDeLosRecargos"
        etiqueta="Por qué cambian los recargos"
        requerido
        :longitud-maxima="300"
        :error="errores.motivoDeLosRecargos"
      />
      <p v-if="monto" class="text-base font-semibold text-tierra-900 dark:text-tierra-50" aria-live="polite">
        Se pagará {{ formatearMonto(monto) }}
      </p>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del pago"
        tipo="date"
        :maximo="hoy"
        :error="errores.fecha"
        :ayuda="conContabilidad ? 'Debe caer en un período contable abierto.' : undefined"
      />
      <CampoTexto
        v-model="edicion.referencia"
        etiqueta="Número de boleta o comprobante"
        :longitud-maxima="100"
        :error="errores.referencia"
        ayuda="Opcional, pero conviene anotarla para conciliar."
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-pago-a-banco" :cargando="enviando">Pagar</BotonBase>
    </template>
  </VentanaModal>
</template>
