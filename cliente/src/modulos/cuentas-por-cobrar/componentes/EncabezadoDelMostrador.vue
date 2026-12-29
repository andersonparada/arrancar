<script setup lang="ts">
import { computed } from 'vue';
import { Lock } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import type { CajaDelMostrador, FormaDelMostrador, TurnoAbierto } from '../servicios/mostrador.api';

/**
 * Lo de arriba del mostrador: caja y forma de venta (se cambian con un toque), la etiqueta «Control» que dice que el
 * comprobante no es una factura, el turno y el botón de bloquear.
 */
const props = defineProps<{
  cajas: CajaDelMostrador[];
  formas: FormaDelMostrador[];
  turno: TurnoAbierto | null;
  esDirecta: boolean;
  /** Con una venta sin confirmar, la caja no se cambia. */
  cajaFija?: boolean;
}>();
const cajaId = defineModel<string | null>('cajaId', { required: true });
const formaId = defineModel<string | null>('formaId', { required: true });
defineEmits<{ bloquear: [] }>();

const opcionesDeCajas = computed(() => props.cajas.map((caja) => ({ valor: caja.id, texto: caja.nombre })));
const opcionesDeFormas = computed(() => props.formas.map((forma) => ({ valor: forma.id, texto: forma.nombre })));
const certificador = computed(() => props.formas.find((forma) => forma.id === formaId.value)?.certificador);
const detalleDelTurno = computed(() => {
  if (props.esDirecta) return 'Venta directa, sin turno';
  return props.turno ? `Turno ${props.turno.numero} de ${props.turno.responsable}` : 'Sin turno abierto';
});
</script>

<template>
  <section aria-label="Caja y forma de venta" class="space-y-2 print:hidden">
    <div class="grid grid-cols-2 gap-2">
      <CampoSelector v-model="cajaId" etiqueta="Caja" :opciones="opcionesDeCajas" :deshabilitado="cajaFija" requerido />
      <CampoSelector v-model="formaId" etiqueta="Forma de venta" :opciones="opcionesDeFormas" requerido />
    </div>
    <div class="flex items-center gap-2">
      <InsigniaBase v-if="certificador" tono="campo">Factura electrónica</InsigniaBase>
      <InsigniaBase v-else tono="trigo">Control</InsigniaBase>
      <p class="min-w-0 flex-1 truncate text-sm text-tierra-600 dark:text-tierra-300" role="status">
        {{ detalleDelTurno }}
      </p>
      <BotonBase variante="secundario" pequeno :icono="Lock" @click="$emit('bloquear')">Bloquear</BotonBase>
    </div>
  </section>
</template>
