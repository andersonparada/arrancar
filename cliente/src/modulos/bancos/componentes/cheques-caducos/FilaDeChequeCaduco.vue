<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { INSIGNIA_DE_APERTURA } from '../../composables/comunes/de-apertura';
import {
  nivelDeAntiguedad,
  numeroDeChequeConSerie,
  textoDelOrigen,
  textoDeAntiguedad,
} from '../../composables/cheques-caducos/antiguedad-de-cheques';
import { motivoSinCasilla } from '../../composables/cheques/avisos-de-cheque';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { ChequeCaduco } from '../../servicios/cheques-caducos.api';

/**
 * Una fila del reporte. Los días de antigüedad van destacados: en amarillo al pasar el plazo y en rojo
 * pasado un año. Con `seleccionable` lleva la casilla de la anulación en lote al inicio (no se imprime).
 */
const props = defineProps<{ cheque: ChequeCaduco; seleccionable: boolean; marcado: boolean }>();
const emit = defineEmits<{ marcar: [marcado: boolean] }>();
const alMarcar = (evento: Event): void => emit('marcar', (evento.target as HTMLInputElement).checked);

const TONO = { vencido: 'trigo', 'muy-vencido': 'rojo' } as const;
const antiguedad = computed(() => textoDeAntiguedad(props.cheque.diasDeAntiguedad));
const tono = computed(() => TONO[nivelDeAntiguedad(props.cheque.diasDeAntiguedad)]);
const sesion = usarSesion();
const porQueNo = computed(() =>
  motivoSinCasilla(props.cheque, { moduloActivo: sesion.moduloActivo, puede: sesion.puede }),
);
</script>

<template>
  <tr :class="{ 'bg-campo-50 dark:bg-campo-900/20': marcado }">
    <td v-if="seleccionable" class="px-4 py-2.5 print:hidden">
      <span v-if="porQueNo" class="sr-only">Sin casilla: no se puede anular</span>
      <input
        v-else
        type="checkbox"
        class="size-4 rounded"
        :aria-label="`Seleccionar el cheque ${numeroDeChequeConSerie(cheque)} de ${cheque.cuentaBancariaNombre}`"
        :checked="marcado"
        @change="alMarcar"
      />
    </td>
    <td class="px-4 py-2.5">{{ cheque.cuentaBancariaNombre }}</td>
    <td class="px-4 py-2.5 whitespace-nowrap">{{ numeroDeChequeConSerie(cheque) }}</td>
    <td class="px-4 py-2.5 whitespace-nowrap">{{ formatearFecha(cheque.fecha) }}</td>
    <td class="px-4 py-2.5 whitespace-nowrap">
      <InsigniaBase :tono="tono">{{ antiguedad.dias }}</InsigniaBase>
      <span class="ml-1.5 text-xs text-tierra-500">{{ antiguedad.meses }}</span>
    </td>
    <td class="px-4 py-2.5">{{ formatearTexto(cheque.beneficiario) }}</td>
    <td class="px-4 py-2.5 text-right whitespace-nowrap">{{ formatearMonto(cheque.monto, cheque.moneda) }}</td>
    <td class="px-4 py-2.5 whitespace-nowrap">
      <InsigniaBase :tono="cheque.mesConciliado ? 'campo' : 'tierra'">
        {{ cheque.mesConciliado ? 'Conciliado' : 'Abierto' }}
      </InsigniaBase>
    </td>
    <td class="px-4 py-2.5">
      <InsigniaBase v-if="cheque.origen === 'apertura'" tono="campo">{{ INSIGNIA_DE_APERTURA }}</InsigniaBase>
      <span v-else class="whitespace-nowrap">{{ textoDelOrigen(cheque) }}</span>
      <p v-if="porQueNo" class="mt-1 w-64 text-xs text-amber-700 dark:text-amber-400">{{ porQueNo }}</p>
    </td>
  </tr>
</template>
