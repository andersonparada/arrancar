<script setup lang="ts">
import { computed } from 'vue';
import VentanaDeVentaAnotada from '@/modulos/core/componentes/ventas-anotadas/VentanaDeVentaAnotada.vue';
import { Inbox } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { cantidadDeFiltrosDeLaBandeja, FILAS_POR_PAGINA } from '../../composables/bandeja/datos-de-la-bandeja';
import { resumenDeLaBarra } from '../../composables/bandeja/resumen-de-la-barra';
import { usarBandeja } from '../../composables/bandeja/usar-bandeja';
import { paginasEnTotal } from '../../composables/documentos/filtros-de-documentos';
import { filaUnica } from '../../composables/bandeja/datos-de-completar';
import type { EstadoDeDte } from '../../servicios/dte-emitidos.api';
import { PESTANAS_DE_LA_BANDEJA, VACIO_POR_PESTANA, vacioDePendientes } from '../../textos-de-la-bandeja';
import PaginacionDeLista from '../documentos/PaginacionDeLista.vue';
import BarraDeSeleccionDeLaBandeja from './BarraDeSeleccionDeLaBandeja.vue';
import FiltrosDeLaBandeja from './FiltrosDeLaBandeja.vue';
import MarcarEnLaBandeja from './MarcarEnLaBandeja.vue';
import TarjetaDeDteEmitido from './TarjetaDeDteEmitido.vue';
import VentanaDeCompletarDte from './VentanaDeCompletarDte.vue';
import VentanaDeDescarteDeDte from './VentanaDeDescarteDeDte.vue';
import VentanaDeRegistrarDte from './VentanaDeRegistrarDte.vue';

/** Una pestaña de la bandeja por estado: la lista con sus filtros, lo marcado y las ventanas de completar, registrar y descartar. */
const props = defineProps<{ estado: EstadoDeDte }>();
const bandeja = usarBandeja(props.estado);
const { filtros, filas, total, cargando, pagina, marcas, completar, registro, descarte, opciones } = bandeja;
const marcadas = marcas.marcadas;
const explicacion = PESTANAS_DE_LA_BANDEJA.find(({ clave }) => clave === props.estado)?.explicacion;
const resumen = computed(() => resumenDeLaBarra(marcadas.value));
const sinFiltros = computed(() => cantidadDeFiltrosDeLaBandeja(filtros) === 0);
const vacio = computed(() =>
  sinFiltros.value && props.estado === 'pendiente'
    ? vacioDePendientes(bandeja.hayDte.value)
    : { titulo: sinFiltros.value ? VACIO_POR_PESTANA[props.estado] : 'No hay DTE con estos filtros', descripcion: '' },
);
</script>

<template>
  <div id="panel-de-la-bandeja" role="tabpanel">
    <p v-if="explicacion" class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">{{ explicacion }}</p>
    <FiltrosDeLaBandeja v-model="filtros" @quitar="bandeja.quitarFiltros" />

    <p v-if="cargando && filas.length === 0" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="filas.length === 0"
      :icono="Inbox"
      :titulo="vacio.titulo"
      :descripcion="vacio.descripcion"
    />
    <template v-else>
      <MarcarEnLaBandeja
        v-if="bandeja.sePuedeMarcar"
        :pagina-marcada="marcas.paginaMarcada.value"
        :total="total"
        :en-la-pagina="filas.length"
        :trayendo="marcas.trayendo.value"
        @alternar-pagina="marcas.alternarPagina"
        @marcar-el-filtro="marcas.marcarElFiltro"
      />
      <ul
        class="grid grid-cols-1 gap-3 transition-opacity md:grid-cols-2"
        :class="{ 'opacity-60': cargando }"
        :aria-busy="cargando"
      >
        <li v-for="fila in filas" :key="fila.id">
          <TarjetaDeDteEmitido
            :fila="fila"
            :nombres="bandeja.nombres.value"
            :marcable="bandeja.sePuedeMarcar"
            :marcada="marcas.estaMarcada(fila.id)"
            @alternar="marcas.alternar(fila)"
            @descartar="descarte.abrir([fila.id])"
            @restaurar="descarte.restaurar(fila.id)"
          />
        </li>
      </ul>
    </template>
    <PaginacionDeLista
      v-model="pagina"
      :paginas="paginasEnTotal(total, FILAS_POR_PAGINA)"
      :limite="FILAS_POR_PAGINA"
      :total="total"
    />

    <BarraDeSeleccionDeLaBandeja
      v-if="bandeja.sePuedeMarcar && (filas.length || marcadas.length)"
      :resumen="resumen"
      :solo-descartar="estado !== 'pendiente'"
      @quitar="marcas.limpiar"
      @completar="completar.abrir(marcadas)"
      @registrar="registro.abrir(marcadas)"
      @descartar="descarte.abrir(marcadas.map(({ id }) => id))"
    />

    <VentanaDeCompletarDte
      v-model="completar.edicion.value"
      :cantidad="completar.cantidad.value"
      :una-sola="filaUnica(completar.filas.value) !== null"
      :clientes="opciones.clientes"
      :conceptos="opciones.conceptos"
      :tipos-de-linea="opciones.tiposDeLinea"
      :clases="opciones.clases"
      :destinos="opciones.destinos"
      :es-nota="completar.esNota.value"
      :facturas="completar.facturas.facturas"
      :opciones-de-facturas="completar.facturas.opciones.value"
      :ayuda-de-facturas="completar.facturas.ayuda.value"
      :con-cartera="bandeja.conCartera.value"
      :errores="completar.errores.value"
      :enviando="completar.enviando.value"
      @cerrar="completar.cerrar"
      @buscar-facturas="completar.facturas.buscar"
      @guardar="completar.guardar"
    />
    <VentanaDeRegistrarDte
      v-model="registro.clientes.value"
      :abierta="registro.abierta.value"
      :resumen="registro.resumen.value"
      :sin-incluir="registro.sinIncluir.value"
      :sin-permiso-de-clientes="registro.sinPermisoDeClientes.value"
      :titulos="registro.titulos.value"
      :mostrar-problemas="registro.mostrarProblemas.value"
      :avance="registro.avance.value"
      :enviando="registro.enviando.value"
      :resultado="registro.resultado.value"
      @cerrar="registro.cerrar"
      @registrar="registro.registrar"
      @contestar="registro.contestar"
    />
    <VentanaDeVentaAnotada :pregunta="registro.pregunta" encima />
    <VentanaDeDescarteDeDte
      v-model="descarte.motivo.value"
      :abierta="descarte.abierta.value"
      :cantidad="descarte.ids.value.length"
      :errores="descarte.errores.value"
      :enviando="descarte.enviando.value"
      @cerrar="descarte.cerrar"
      @descartar="descarte.descartar"
    />
  </div>
</template>
