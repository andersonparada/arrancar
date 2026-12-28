<script setup lang="ts">
import { avisoDeEspecie, tiene } from '../../composables/especies';
import { computed, reactive, ref } from 'vue';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import {
  destinosDePaso,
  opcionesDeCategorias,
  opcionesDeLotesPorCabezas,
  opcionesDeSaldos,
} from '../../composables/cabezas/lotes-por-cabezas';
import { usarAplicacionAlLote } from '../../composables/cabezas/usar-aplicacion-al-lote';
import { usarCabezasDelLote, type VentanaDeCabezas } from '../../composables/cabezas/usar-cabezas-del-lote';
import { usarLotesPorCabezas } from '../../composables/cabezas/usar-lotes-por-cabezas';
import { usarAnulacionDeMovimiento, usarEntrada, usarPaso } from '../../composables/cabezas/usar-ventanas-del-lote';
import type { MovimientoDeLote } from '../../servicios/cabezas.api';
import type { Lote } from '../../servicios/lotes.api';
import VentanaDeAnulacion from '../salidas/VentanaDeAnulacion.vue';
import AccionesDeCabezas from './AccionesDeCabezas.vue';
import LibroDelLote from './LibroDelLote.vue';
import ResumenDeCabezas from './ResumenDeCabezas.vue';
import SanidadDelLote from './SanidadDelLote.vue';
import VentanaDeAplicacionDeLote from './VentanaDeAplicacionDeLote.vue';
import VentanaDeEntrada from './VentanaDeEntrada.vue';
import VentanaDePaso from './VentanaDePaso.vue';

/** Un lote por cabezas en su ficha: cuántas hay, lo que se puede hacer y su libro de entradas y salidas. */
const props = defineProps<{ lote: Lote; recargar: () => Promise<void> }>();

const sanidad = ref<InstanceType<typeof SanidadDelLote> | null>(null);
/** Lo que se anota aquí cambia la ficha y puede cambiar el retiro. */
const c = usarCabezasDelLote(
  () => props.lote,
  async () => void (await Promise.all([props.recargar(), sanidad.value?.cargar()])),
);
const entrada = reactive(usarEntrada(() => props.lote, c.alGuardar));
const paso = reactive(
  usarPaso(
    () => props.lote,
    () => c.libro.value,
    c.alGuardar,
  ),
);
const aplicacion = reactive(
  usarAplicacionAlLote(
    () => props.lote,
    c.alGuardar,
    () => c.movimientos.value.filter((m) => m.estado === 'vigente').map((m) => m.categoria),
  ),
);
const anulacion = reactive(usarAnulacionDeMovimiento(c.alGuardar));
const { lotes } = usarLotesPorCabezas();
const destinos = computed(() => opcionesDeLotesPorCabezas(destinosDePaso(props.lote, lotes.value)));
const categorias = computed(() => opcionesDeCategorias(props.lote.especie));

function abrir(ventana: VentanaDeCabezas): void {
  if (ventana === 'entrada') entrada.empezar();
  if (ventana === 'paso') paso.empezar();
  if (ventana === 'aplicacion') aplicacion.empezar();
  c.ventana.value = ventana;
}
const cerrar = () => (c.ventana.value = null);
const rotulo = (m: MovimientoDeLote | null) => (m ? `${m.cabezas} ${nombreDeCategoria(m.categoria)}` : '');
</script>

<template>
  <div class="space-y-4">
    <p v-if="avisoDeEspecie(lote.especie)" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
      {{ avisoDeEspecie(lote.especie) }}
    </p>
    <AccionesDeCabezas
      v-if="lote.estado === 'abierto'"
      :lote-id="lote.id"
      :con-cabezas="lote.cabezas > 0"
      @abrir="abrir"
    />
    <SanidadDelLote ref="sanidad" :lote="lote" />
    <ResumenDeCabezas :libro="c.libro.value" />
    <LibroDelLote :movimientos="c.movimientos.value" @anular="anulacion.abrir" />

    <VentanaDeEntrada
      v-model="entrada.edicion"
      :abierta="c.ventana.value === 'entrada'"
      :categorias="categorias"
      :errores="entrada.errores"
      :enviando="entrada.enviando"
      @cerrar="cerrar"
      @guardar="entrada.guardar"
    />
    <VentanaDePaso
      v-model="paso.edicion"
      :abierta="c.ventana.value === 'paso'"
      :categorias="opcionesDeSaldos(c.libro.value.saldos)"
      :categorias-de-destino="categorias"
      :destinos="destinos"
      :errores="paso.errores"
      :enviando="paso.enviando"
      @cerrar="cerrar"
      @guardar="paso.guardar(destinos.find((d) => d.valor === paso.edicion.loteDestinoId)?.texto ?? 'el lote')"
    />
    <VentanaDeAplicacionDeLote
      v-model="aplicacion.edicion"
      v-model:cabezas="aplicacion.cabezas"
      :abierta="c.ventana.value === 'aplicacion'"
      :productos="aplicacion.productos"
      :referencias="aplicacion.referencias"
      :errores="aplicacion.errores"
      :enviando="aplicacion.enviando"
      :sin-leche="!tiene(lote.especie, 'ordeno')"
      :con-huevos="aplicacion.conHuevos"
      @cerrar="cerrar"
      @guardar="aplicacion.guardar"
    />
    <VentanaDeAnulacion
      v-model="anulacion.edicion"
      titulo="Anular el movimiento"
      :rotulo="rotulo(anulacion.edicion.registro)"
      consecuencia="Las cabezas vuelven a como estaban antes de anotarlo."
      boton="Anular"
      :errores="anulacion.errores"
      :enviando="anulacion.enviando"
      @cerrar="anulacion.edicion.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
</template>
