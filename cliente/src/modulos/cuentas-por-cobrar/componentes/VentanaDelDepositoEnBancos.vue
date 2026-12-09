<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDeDepositoEnBancos, ModoDeConfirmacion } from '../composables/edicion-de-deposito-en-bancos';
import type { Movimiento } from '../servicios/tipos-de-caja';

/** Confirmar un depósito con Bancos: registrar la nota en la cuenta donde se depositó o ligar la que ya existe. */
defineProps<{
  abierta: boolean;
  enviando: boolean;
  cargando: boolean;
  movimiento: Movimiento | null;
  cuentas: { valor: string | null; texto: string }[];
  notas: { valor: string | null; texto: string }[];
  avisoDeCuentas: string | null;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeDepositoEnBancos>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();

const MODOS: { valor: ModoDeConfirmacion; texto: string }[] = [
  { valor: 'nueva', texto: 'Registrar la nota de crédito en una cuenta' },
  { valor: 'existente', texto: 'Ligar una nota que ya está en Bancos' },
];
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Confirmar el depósito" @cerrar="emit('cerrar')">
    <form id="form-de-deposito-en-bancos" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p v-if="movimiento" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
        El depósito #{{ movimiento.numero }} por {{ formatearMonto(movimiento.monto) }} deja de estar en tránsito y
        queda ligado a su nota de Bancos.
      </p>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <CampoSelector v-model="edicion.modo" etiqueta="¿Cómo se confirma?" :opciones="MODOS" requerido />
      <template v-if="edicion.modo === 'nueva'">
        <div class="space-y-1">
          <CampoSelector
            v-model="edicion.cuentaBancariaId"
            etiqueta="Cuenta donde se depositó"
            :opciones="cuentas"
            requerido
            :error="errores.cuentaBancariaId"
          />
          <p v-if="avisoDeCuentas" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ avisoDeCuentas }}</p>
        </div>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoTexto
            v-model="edicion.fecha"
            etiqueta="Fecha del depósito"
            tipo="date"
            ayuda="Si la deja vacía se usa la de hoy."
            :error="errores.fecha"
          />
          <CampoTexto
            v-model="edicion.referencia"
            etiqueta="Boleta o referencia"
            :error="errores.referencia"
            :longitud-maxima="60"
          />
        </div>
      </template>
      <template v-else>
        <CampoSelector
          v-model="edicion.movimientoDeBancoId"
          etiqueta="Nota de Bancos"
          :opciones="notas"
          requerido
          :error="errores.movimientoDeBancoId"
        />
        <p v-if="!cargando && notas.length <= 1" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
          No hay notas de crédito libres por ese monto. Regístrela en Bancos o use la otra opción.
        </p>
      </template>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-deposito-en-bancos" :cargando="enviando">Confirmar depósito</BotonBase>
    </template>
  </VentanaModal>
</template>
