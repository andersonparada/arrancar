<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeCorte } from '../../composables/cortes/edicion-de-corte';

/** Registrar o corregir un corte: lo que dice el estado de cuenta del emisor, tal como lo dice. */
defineProps<{ enviando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ guardar: []; cerrar: [] }>();
const edicion = defineModel<EdicionDeCorte>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Corregir corte' : 'Registrar corte'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-corte" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Copie los datos del estado de cuenta que le dio el emisor. Con el corte registrado ya puede conciliarlo; no hace
        falta que la conciliación esté al día.
      </p>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.fechaDeCorte"
          etiqueta="Fecha de corte"
          tipo="date"
          requerido
          :error="errores.fechaDeCorte"
        />
        <CampoTexto
          v-model="edicion.fechaLimiteDePago"
          etiqueta="Fecha límite de pago"
          tipo="date"
          requerido
          :error="errores.fechaLimiteDePago"
        />
      </div>
      <CampoTexto
        v-model="edicion.saldoAlCorte"
        etiqueta="Saldo por pagar según el emisor (Q)"
        tipo="number"
        paso="any"
        requerido
        ayuda="Tal como aparece en el estado de cuenta: lo que debe, en positivo."
        :error="errores.saldoAlCorte"
      />
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.pagoMinimo"
          etiqueta="Pago mínimo (Q)"
          tipo="number"
          paso="any"
          :error="errores.pagoMinimo"
        />
        <CampoTexto
          v-model="edicion.pagoDeContado"
          etiqueta="Pago de contado (Q)"
          tipo="number"
          paso="any"
          ayuda="El que evita intereses."
          :error="errores.pagoDeContado"
        />
      </div>
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="500"
        contar
        :error="errores.observaciones"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-corte" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
