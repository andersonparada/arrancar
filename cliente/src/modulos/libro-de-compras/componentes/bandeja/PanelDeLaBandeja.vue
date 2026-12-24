<script setup lang="ts">
import { computed } from 'vue';
import { Inbox } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { cantidadDeFiltrosDeLaBandeja, FILAS_POR_PAGINA } from '../../composables/bandeja/datos-de-la-bandeja';
import { resumenDeLaBarra } from '../../composables/bandeja/resumen-de-la-barra';
import { algunaPideLaRecepcion } from '../../composables/bandeja/datos-de-completar';
import { usarBandeja } from '../../composables/bandeja/usar-bandeja';
import { usarVacioDePendientes } from '../../composables/bandeja/usar-vacio-de-pendientes';
import { avisoDeLaBandeja } from '../../composables/bandeja/anteriores-a-la-fecha-de-inicio';
import { usarSeRegistranFacturas } from '../../composables/documentos/usar-se-registran-facturas';
import { paginasEnTotal } from '../../composables/documentos/filtros-de-documentos';
import type { EstadoDeDte } from '../../servicios/dte-recibidos.api';
import { PESTANAS_DE_LA_BANDEJA, VACIO_POR_PESTANA, VACIO_SIN_REGISTRAR } from '../../textos-de-la-bandeja';
import PaginacionDeLista from '../documentos/PaginacionDeLista.vue';
import AvisoDeAnterioresDeLaBandeja from './AvisoDeAnterioresDeLaBandeja.vue';
import BarraDeSeleccionDeLaBandeja from './BarraDeSeleccionDeLaBandeja.vue';
import FiltrosDeLaBandeja from './FiltrosDeLaBandeja.vue';
import MarcarEnLaBandeja from './MarcarEnLaBandeja.vue';
import TarjetaDeDteRecibido from './TarjetaDeDteRecibido.vue';
import VentanaDeCompletarDte from './VentanaDeCompletarDte.vue';
import VentanaDeConfirmarDte from './VentanaDeConfirmarDte.vue';
import VentanaDeDescarteDeDte from './VentanaDeDescarteDeDte.vue';

/** Una pestaña de la bandeja por estado: la lista con sus filtros, lo marcado y las ventanas de completar, confirmar y descartar. */
const props = defineProps<{ estado: EstadoDeDte; busquedaInicial: string }>();
const router = useRouter();
const bandeja = usarBandeja(props.estado, props.busquedaInicial);
const { filtros, filas, total, cargando, pagina, marcas, completar, confirmacion, descarte } = bandeja;
const marcadas = marcas.marcadas;
const avisoDeAnteriores = computed(() =>
  avisoDeLaBandeja(props.estado, filtros.anteriores, {
    fechaDeInicio: bandeja.fechaDeInicio.value,
    ocultos: bandeja.anterioresOcultos.value,
  }),
);
const seRegistra = usarSeRegistranFacturas();
const pestana = PESTANAS_DE_LA_BANDEJA.find(({ clave }) => clave === props.estado);
const explicacion = (!seRegistra && pestana?.explicacionSinRegistrar) || pestana?.explicacion;
const resumen = computed(() => resumenDeLaBarra(marcadas.value));
const sinFiltros = computed(() => cantidadDeFiltrosDeLaBandeja(filtros) === 0);
const vacioDePendientes = usarVacioDePendientes(props.estado);
const vacio = computed(() =>
  sinFiltros.value && props.estado === 'pendiente'
    ? seRegistra
      ? vacioDePendientes.value
      : VACIO_SIN_REGISTRAR
    : { titulo: sinFiltros.value ? VACIO_POR_PESTANA[props.estado] : 'No hay DTE con estos filtros', descripcion: '' },
);
</script>

<template>
  <div id="panel-de-la-bandeja" role="tabpanel">
    <p v-if="explicacion" class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">{{ explicacion }}</p>
    <FiltrosDeLaBandeja v-model="filtros" @quitar="bandeja.quitarFiltros" />
    <AvisoDeAnterioresDeLaBandeja
      v-if="avisoDeAnteriores !== 'ninguno' && bandeja.fechaDeInicio.value"
      :fecha-de-inicio="bandeja.fechaDeInicio.value"
      :ocultos="bandeja.anterioresOcultos.value"
      :mostrando="avisoDeAnteriores === 'mostrando'"
      @mostrar="bandeja.verAnteriores(true)"
      @ocultar="bandeja.verAnteriores(false)"
    />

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
          <TarjetaDeDteRecibido
            :fila="fila"
            :conceptos="bandeja.nombresDeConceptos.value"
            :marcable="bandeja.sePuedeMarcar"
            :marcada="marcas.estaMarcada(fila.id)"
            :con-fecha-de-inicio="bandeja.fechaDeInicio.value !== null"
            @alternar="marcas.alternar(fila)"
            @abrir="router.push({ name: 'libro-de-compras.documentos.nuevo', query: { desdeDte: fila.id } })"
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
      :solo-descartar="!seRegistra || estado !== 'pendiente'"
      @quitar="marcas.limpiar"
      @completar="completar.abrir(marcadas)"
      @confirmar="confirmacion.abrir(marcadas)"
      @descartar="descarte.abrir(marcadas.map(({ id }) => id))"
    />

    <VentanaDeCompletarDte
      v-model="completar.edicion.value"
      :cantidad="completar.cantidad.value"
      :conceptos="bandeja.opcionesDeConceptos.value"
      :destinos="bandeja.opcionesDeDestinos.value"
      :facturas="completar.facturas.value"
      :pide-la-recepcion="algunaPideLaRecepcion(completar.filas.value)"
      :errores="completar.errores.value"
      :enviando="completar.enviando.value"
      @cerrar="completar.cerrar"
      @guardar="completar.guardar"
    />
    <VentanaDeConfirmarDte
      v-model="confirmacion.previa.respuestas.value"
      :abierta="confirmacion.abierta.value"
      :filas="confirmacion.filas.value"
      :sin-incluir="confirmacion.sinIncluir.value"
      :resumen="confirmacion.resumen.value"
      :avance="confirmacion.avance.value"
      :calculando="confirmacion.previa.calculando.value"
      :enviando="confirmacion.enviando.value"
      :listas="confirmacion.previa.listas.value"
      :con-error="confirmacion.previa.conError.value"
      :proveedores="confirmacion.previa.proveedores.value"
      :proveedores-nuevos="confirmacion.previa.proveedoresNuevos.lista.value"
      :intentos-con-problemas="confirmacion.previa.proveedoresNuevos.intentos.value"
      :falta-contestar="confirmacion.previa.faltaContestar.value"
      :resultado="confirmacion.resultado.value"
      @cerrar="confirmacion.cerrar"
      @confirmar="confirmacion.confirmar"
      @recalcular="confirmacion.previa.calcular"
    />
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
