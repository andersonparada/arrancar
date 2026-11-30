<script setup lang="ts">
import type { Conciliacion, CuotaConMarca, MovimientoConMarca } from '../../servicios/conciliaciones.api';
import AvisosDeLaConciliacion from './AvisosDeLaConciliacion.vue';
import CandidatosDeConciliacion from './CandidatosDeConciliacion.vue';
import CuotasCandidatas from './CuotasCandidatas.vue';
import NotasMarcadasEnConciliacion from './NotasMarcadasEnConciliacion.vue';
import PartidasDeConciliacion from './PartidasDeConciliacion.vue';
import SaldoDelEstadoDeCuenta from './SaldoDelEstadoDeCuenta.vue';

/** Lo que sale de los libros: el saldo calculado, las partidas pendientes y los documentos y cuotas por marcar. */
defineProps<{
  conciliacion: Conciliacion;
  candidatos: MovimientoConMarca[];
  posfechados: MovimientoConMarca[];
  cuotas: CuotaConMarca[];
  avisos: string[];
  editable: boolean;
}>();
const emit = defineEmits<{ alternar: [movimientoId: string]; alternarCuota: [cuotaId: string]; guardar: [] }>();
</script>

<template>
  <div class="min-w-0 space-y-4">
    <SaldoDelEstadoDeCuenta :saldo="conciliacion.saldoQueDebeMostrarElEstadoDeCuenta" :tarjeta="!!conciliacion.corte" />
    <PartidasDeConciliacion :partidas="conciliacion.partidas" :tarjeta="!!conciliacion.corte" />
    <NotasMarcadasEnConciliacion :conciliacion="conciliacion" />
    <div v-if="editable" v-permiso="'bancos.conciliaciones.conciliar'" class="flex justify-end print:hidden">
      <button
        type="button"
        class="text-sm font-medium text-campo-700 hover:underline dark:text-campo-400"
        @click="emit('guardar')"
      >
        Guardar marcas
      </button>
    </div>
    <AvisosDeLaConciliacion :avisos="avisos" />
    <CuotasCandidatas :cuotas="cuotas" :editable="editable" @alternar="emit('alternarCuota', $event)" />
    <CandidatosDeConciliacion
      :movimientos="candidatos"
      :posfechados="posfechados"
      :editable="editable"
      @alternar="emit('alternar', $event)"
    />
  </div>
</template>
