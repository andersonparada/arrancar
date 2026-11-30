<script setup lang="ts">
import { CircleCheck, Undo2, XCircle } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeLaDecision, detallesDelPendiente } from '../../composables/cheques-anulados/detalles-de-cheques';
import { nombreDelCheque } from '../../composables/cheques-anulados/edicion-de-decision';
import type {
  BandejaDeChequesAnulados,
  ChequeAnulado,
  DecisionDeCheque,
} from '../../servicios/tipos-de-cheques-anulados';

/** Las tarjetas de la bandeja: cada cheque pendiente con sus dos salidas, o cada decisión con su «Deshacer». */
defineProps<{ datos: BandejaDeChequesAnulados; pestana: 'pendientes' | 'decididos' }>();
const emit = defineEmits<{
  reconocer: [cheque: ChequeAnulado];
  descartar: [cheque: ChequeAnulado];
  deshacer: [decision: DecisionDeCheque];
}>();
const PERMISO = 'cuentas-por-pagar.cheques-de-apertura-anulados.decidir';
</script>

<template>
  <ul v-if="pestana === 'pendientes'" class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
    <li v-for="cheque in datos.pendientes" :key="cheque.movimientoId">
      <TarjetaDeRegistro
        :titulo="nombreDelCheque(cheque)"
        :detalles="detallesDelPendiente(cheque)"
        :permiso="PERMISO"
        sin-editar
      >
        <template #acciones-extra>
          <span v-permiso="PERMISO" class="flex flex-wrap justify-end gap-1">
            <BotonBase variante="fantasma" pequeno :icono="XCircle" @click="emit('descartar', cheque)">
              No se debe pagar
            </BotonBase>
            <BotonBase pequeno :icono="CircleCheck" @click="emit('reconocer', cheque)">Reconocer deuda</BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
  <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
    <li v-for="decision in datos.decididas" :key="decision.id">
      <TarjetaDeRegistro
        :titulo="nombreDelCheque(decision.cheque)"
        :detalles="detallesDeLaDecision(decision)"
        :permiso="PERMISO"
        sin-editar
      >
        <template #acciones-extra>
          <span v-permiso="PERMISO" class="contents">
            <BotonBase variante="fantasma" pequeno :icono="Undo2" @click="emit('deshacer', decision)">
              Deshacer
            </BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
