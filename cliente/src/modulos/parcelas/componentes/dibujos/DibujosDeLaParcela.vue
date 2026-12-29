<script setup lang="ts">
import { computed } from 'vue';
import { FileUp, Footprints, PencilRuler, Table2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { resumenDeSuperficies } from '../../composables/dibujos/detalles-de-dibujo';
import { ROTULO_DE_MEDIDA } from '../../composables/dibujos/figura';
import type { DibujosDeLaFicha } from '../../composables/dibujos/usar-dibujos-de-parcela';
import type { MostrarSuperficie } from '../../composables/parcelas/detalles-de-parcela';
import type { Medicion } from '../../servicios/mediciones.api';
import TarjetaDeDibujo from './TarjetaDeDibujo.vue';
import VentanaDeAnulacionDeDibujo from './VentanaDeAnulacionDeDibujo.vue';
import VentanaDeUsarArea from './VentanaDeUsarArea.vue';

/** La pestaña «Dibujo» de la ficha: la forma del terreno y lo que se puede hacer con ella. */
const props = defineProps<{
  dibujos: DibujosDeLaFicha;
  mediciones: Medicion[];
  mostrar: MostrarSuperficie;
  activa: boolean;
}>();

const lista = computed(() => props.dibujos.lista.value);
const resumen = computed(() =>
  resumenDeSuperficies(
    { ...lista.value, mediciones: props.mediciones },
    props.mostrar,
    props.dibujos.area.ajustes.value,
  ),
);
const caminados = computed(() => lista.value.dibujos.some((d) => d.margenM2 !== null && d.estado === 'vigente'));
</script>

<template>
  <section class="space-y-3" aria-labelledby="dibujo-de-la-parcela">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="dibujo-de-la-parcela" class="text-lg font-semibold">Dibujo del terreno</h2>
      <div v-if="activa" v-permiso="'parcelas.dibujos.crear'" class="flex flex-wrap gap-2">
        <BotonBase :icono="Footprints" @click="dibujos.caminar">Caminar el terreno</BotonBase>
        <BotonBase variante="secundario" :icono="FileUp" @click="dibujos.subirKml">Subir KML</BotonBase>
        <BotonBase variante="secundario" :icono="Table2" @click="dibujos.escribirCoordenadas">
          Escribir coordenadas
        </BotonBase>
      </div>
    </div>
    <p v-if="resumen" class="text-sm font-medium">{{ resumen }}</p>
    <p v-if="caminados" class="text-xs text-amber-800 dark:text-amber-300">{{ ROTULO_DE_MEDIDA }}</p>
    <p v-if="dibujos.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!lista.dibujos.length"
      :icono="PencilRuler"
      titulo="Esta parcela todavía no está dibujada"
      descripcion="Camine por sus esquinas con un teléfono con GPS, suba su KML o escriba las coordenadas del plano. El dibujo no cambia la superficie hasta que usted lo decida."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="dibujo in lista.dibujos" :key="dibujo.id">
        <TarjetaDeDibujo
          :dibujo="dibujo"
          :mediciones="mediciones"
          :ajustes="dibujos.area.ajustes.value"
          @usar="dibujos.area.abrir(dibujo)"
          @mostrar="dibujos.cambios.mostrarEnElPlano(dibujo)"
          @anular="dibujos.cambios.pedirAnulacion(dibujo)"
        />
      </li>
    </ul>
    <VentanaDeUsarArea :area="dibujos.area" :mostrar="mostrar" />
    <VentanaDeAnulacionDeDibujo :cambios="dibujos.cambios" />
  </section>
</template>
