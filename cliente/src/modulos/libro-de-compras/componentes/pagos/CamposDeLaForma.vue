<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { EdicionDePago } from '../../composables/pagos/edicion-de-pago';
import { opcionesDeMovimiento } from '../../composables/pagos/opciones-del-pago';
import type { MedioDelTercero, MovimientoDisponible } from '../../servicios/pagos.api';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';
import OpcionesDeRadio from './OpcionesDeRadio.vue';

/** Lo que pide la forma escogida: el movimiento del banco, cómo puso el dinero el dueño o el aviso. */
const props = defineProps<{
  movimientos: MovimientoDisponible[];
  conBancos: boolean;
  conContabilidad: boolean;
  devolucion?: boolean;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDePago>({ required: true });
const opciones = computed(() => opcionesDeMovimiento(props.movimientos));
const pideElMedio = computed(() => !!props.errores.medioDelTercero || edicion.value.medioDelTercero !== null);
const medios: { valor: MedioDelTercero; texto: string }[] = [
  { valor: 'banco', texto: textos.medioBanco },
  { valor: 'efectivo', texto: textos.medioEfectivo },
];
</script>

<template>
  <div v-if="edicion.forma === 'banco' && conBancos" class="space-y-1">
    <CampoSelector
      v-model="edicion.movimientoBancarioId"
      :etiqueta="devolucion ? textos.movimientoDevolucion : textos.movimiento"
      requerido
      :opciones="opciones"
      :error="errores.movimientoBancarioId"
    />
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ textos.movimientoVacio }}
      <RouterLink v-permiso="'bancos.movimientos.ver'" class="font-medium underline" to="/bancos/movimientos">
        Ir a anotarlo
      </RouterLink>
    </p>
  </div>
  <p
    v-else-if="edicion.forma === 'banco' && conContabilidad"
    class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
    role="note"
  >
    {{ textos.sinPartidaAMano }}
  </p>
  <OpcionesDeRadio
    v-if="edicion.forma === 'propietario' && pideElMedio"
    v-model="edicion.medioDelTercero"
    columnas
    :etiqueta="textos.medio"
    :opciones="medios"
    :error="errores.medioDelTercero"
  />
</template>
