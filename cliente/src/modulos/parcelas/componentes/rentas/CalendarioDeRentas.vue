<script setup lang="ts">
import { CalendarX2 } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarCalendarioDelContrato } from '../../composables/rentas/usar-rentas';
import GrupoDeCuotas from './GrupoDeCuotas.vue';
import VentanaDeCuota from './VentanaDeCuota.vue';

/**
 * El calendario de rentas de un contrato para su ficha (pestaña o sección): todas sus cuotas por mes, con las acciones
 * de marcar, omitir y devolver a pendiente para quien tenga `parcelas.rentas.marcar`. Quien no ve rentas no debe
 * montarlo (la ficha lo oculta con `parcelas.rentas.ver`).
 */
const props = defineProps<{ contratoId: string }>();
const calendario = usarCalendarioDelContrato(props.contratoId);
</script>

<template>
  <section aria-label="Calendario de rentas">
    <p v-if="calendario.cargando.value" class="text-sm text-tierra-500" role="status">Cargando el calendario…</p>
    <EstadoVacio
      v-else-if="!calendario.grupos.value.length"
      :icono="CalendarX2"
      titulo="Este contrato no tiene cuotas"
      descripcion="Solo los contratos con renta periódica generan calendario. Si el contrato es gratuito o la renta es única, no hay nada que recordar."
    />
    <div v-else class="space-y-6">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        El calendario es un recordatorio: marcar una cuota no crea documentos, deudas ni pagos.
      </p>
      <GrupoDeCuotas
        v-for="grupo in calendario.grupos.value"
        :key="grupo.mes"
        :grupo="grupo"
        :hoy="calendario.hoy.value"
        sin-contrato
        @marcar="calendario.pedirMarca"
        @omitir="calendario.pedirOmision"
        @desmarcar="calendario.desmarcar"
      />
    </div>
    <VentanaDeCuota
      v-model="calendario.marca.value"
      tipo="marca"
      :errores="calendario.erroresDeMarca.value"
      :enviando="calendario.marcando.value"
      @cerrar="calendario.cerrarMarca"
      @guardar="calendario.guardarMarca"
    />
    <VentanaDeCuota
      v-model="calendario.omision.value"
      tipo="omision"
      :errores="calendario.erroresDeOmision.value"
      :enviando="calendario.omitiendo.value"
      @cerrar="calendario.cerrarOmision"
      @guardar="calendario.guardarOmision"
    />
  </section>
</template>
