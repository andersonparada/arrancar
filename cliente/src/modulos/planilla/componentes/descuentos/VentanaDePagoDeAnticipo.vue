<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDePagoDeAnticipo } from '../../composables/descuentos/edicion-de-anticipo';
import CamposDelPagoDeAnticipo from './CamposDelPagoDeAnticipo.vue';

/** Pagar un anticipo que otra persona registró: aquí se elige de dónde sale el dinero. */
defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  cuentas: OpcionBuscable<string>[];
  chequeras: OpcionBuscable<string>[];
  bancosActivo: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePagoDeAnticipo>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Pagar el anticipo" @cerrar="emit('cerrar')">
    <form id="form-pago-anticipo" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        Anticipo de <strong>{{ formatearMonto(edicion.monto) }}</strong> para
        <strong>{{ edicion.trabajadorNombre }}</strong
        >. Este anticipo lo registró otra persona; al pagarlo empieza a descontarse.
      </p>
      <CamposDelPagoDeAnticipo
        v-model="edicion"
        :errores="errores"
        :cuentas="cuentas"
        :chequeras="chequeras"
        :bancos-activo="bancosActivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-pago-anticipo" :cargando="enviando">Revisar y pagar</BotonBase>
    </template>
  </VentanaModal>
</template>
