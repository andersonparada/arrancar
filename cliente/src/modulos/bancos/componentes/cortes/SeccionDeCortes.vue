<script setup lang="ts">
import { computed, toRef } from 'vue';
import { usarConciliacionDeCorte } from '../../composables/conciliaciones/usar-conciliacion-de-corte';
import { usarCortesDeTarjeta } from '../../composables/cortes/usar-cortes-de-tarjeta';
import type { CorteDeTarjeta } from '../../servicios/cortes-de-tarjeta.api';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import VentanaDeMotivo from '../VentanaDeMotivo.vue';
import PanelDeCortes from './PanelDeCortes.vue';
import VentanaDeCorte from './VentanaDeCorte.vue';

/**
 * Todo lo de los cortes de una tarjeta en la pantalla de conciliaciones: la lista, registrar y corregir, eliminar con
 * motivo y empezar a conciliar el que toca. Avisa con `cambio` cuando algo cambia para que la lista se recargue.
 */
const props = defineProps<{ cuenta: CuentaBancaria | null; corteSiguiente: CorteDeTarjeta | null }>();
const emit = defineEmits<{ cambio: [] }>();

const { cortes, cargando, fallo, cargar, edicion, eliminacion } = usarCortesDeTarjeta(
  toRef(props, 'cuenta'),
  async () => emit('cambio'),
);
const { conciliar } = usarConciliacionDeCorte();
const siguienteId = computed(() => props.corteSiguiente?.id ?? null);
</script>

<template>
  <PanelDeCortes
    :cortes="cortes"
    :siguiente-id="siguienteId"
    :cargando="cargando"
    :fallo="fallo"
    @registrar="edicion.abrir()"
    @corregir="edicion.abrir($event)"
    @eliminar="eliminacion.abrir($event)"
    @conciliar="conciliar"
    @reintentar="cargar"
  />
  <VentanaDeCorte
    v-model="edicion.edicion"
    :enviando="edicion.enviando"
    :errores="edicion.errores"
    @guardar="edicion.guardar"
    @cerrar="edicion.cerrar"
  />
  <VentanaDeMotivo
    v-model:motivo="eliminacion.motivo"
    :abierta="!!eliminacion.registro"
    titulo="Eliminar corte"
    accion="Eliminar"
    texto="Se borra el estado de cuenta que registró para este corte. Solo se puede si todavía no tiene conciliación. Esta acción no se puede deshacer."
    :errores="eliminacion.errores"
    :enviando="eliminacion.enviando"
    @cerrar="eliminacion.cerrar"
    @confirmar="eliminacion.confirmar"
  />
</template>
