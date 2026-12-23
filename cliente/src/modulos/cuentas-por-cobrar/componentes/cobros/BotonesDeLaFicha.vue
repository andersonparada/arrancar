<script setup lang="ts">
import { Ban, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import type { usarRechazoDeCheque } from '../../composables/cobros/usar-rechazo-de-cheque';
import { tieneRecibo } from '../../composables/cobros/lista-de-cobros';
import { sePuedeAnular } from '../../composables/saldos/reglas-de-saldos';
import type { AccionesDelCobro } from '../../composables/saldos/usar-acciones-del-cobro';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import { NOMBRES_DE_ESTADO } from '../../textos-de-cobros';

/** El estado del cobro y lo que se puede hacer con él, en el encabezado de su ficha. */
const props = defineProps<{
  cobro: CobroConDetalle;
  rechazo: ReturnType<typeof usarRechazoDeCheque>;
  acciones: AccionesDelCobro;
}>();
defineEmits<{ recibo: [] }>();
const { permisos, anulacion } = props.acciones;
const puedeRechazar = props.rechazo.puede;
</script>

<template>
  <InsigniaBase v-if="cobro.estado !== 'vigente'" class="self-center" tono="rojo">
    {{ NOMBRES_DE_ESTADO[cobro.estado] }}
  </InsigniaBase>
  <InsigniaBase v-else-if="cobro.anticipo" class="self-center" tono="trigo">Anticipo</InsigniaBase>
  <BotonBase v-if="puedeRechazar" variante="secundario" :icono="Ban" @click="rechazo.abrir">
    Cheque rechazado
  </BotonBase>
  <BotonBase v-if="tieneRecibo(cobro)" :icono="Printer" @click="$emit('recibo')">Imprimir el recibo</BotonBase>
  <BotonBase
    v-if="!cobro.ventaId && permisos.anularCobro.value && sePuedeAnular(cobro)"
    variante="peligro"
    :icono="Ban"
    @click="anulacion.abrir()"
  >
    Anular cobro
  </BotonBase>
</template>
