<script setup lang="ts">
import { Layers, Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeLotes from '../componentes/lotes/FiltrosDeLotes.vue';
import { hoyEnIso } from '../composables/animales/edicion-de-animal';
import { usarUnidadDePeso } from '../composables/animales/usar-unidad-de-peso';
import { detallesDeAvanceDelLote } from '../composables/pesos/avance-en-listas';
import { detallesDeLaTarjeta } from '../composables/lotes/detalles-de-lote';
import { esPlanDeLevante, metaVencida } from '../composables/lotes/plan-de-levante';
import { usarListaDeLotes } from '../composables/lotes/usar-lista-de-lotes';
import { VENTANAS_GANADERIA } from '../textos';

/**
 * La lista de lotes y planes de levante. En Operación se trabaja con ellos (sin Excel); en Administración se carga y
 * se baja la lista en Excel.
 */
const props = defineProps<{ modo: 'operacion' | 'administracion' }>();

const router = useRouter();
const lista = usarListaDeLotes();
const { filtros, registros, cargando, intercambio } = lista;
const ventana = props.modo === 'operacion' ? VENTANAS_GANADERIA.lotesDeOperacion : VENTANAS_GANADERIA.lotes;
const PERMISOS_DE_EXCEL = { importar: 'ganaderia.lotes.importar', exportar: 'ganaderia.lotes.exportar' };
const hoy = hoyEnIso();
const { unidad } = usarUnidadDePeso();
const insignia = (lote: (typeof registros.value)[number]) => {
  if (lote.estado === 'cerrado') return 'Cerrado';
  if (metaVencida(lote, hoy)) return 'Pasó la meta';
  return esPlanDeLevante(lote) ? 'Plan de levante' : undefined;
};
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        v-if="modo === 'administracion'"
        :permisos="PERMISOS_DE_EXCEL"
        nombre="lotes"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase
        v-permiso="'ganaderia.lotes.crear'"
        :icono="Plus"
        @click="router.push({ name: 'ganaderia.lotes.nuevo' })"
      >
        {{ VENTANAS_GANADERIA.lotes.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeLotes
      v-model="filtros"
      :fincas="lista.fincas.value"
      :hay-filtros="lista.hayFiltros.value"
      @quitar="lista.quitarFiltros"
    />

    <p v-if="cargando && !registros.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Layers"
      :titulo="lista.hayFiltros.value ? 'Ningún lote coincide' : 'Todavía no hay lotes'"
      :descripcion="
        lista.hayFiltros.value
          ? 'Quite los filtros para ver todos los lotes.'
          : 'Un lote agrupa animales para manejarlos juntos: moverlos, pesarlos o seguir un plan de levante.'
      "
    >
      <BotonBase v-if="lista.hayFiltros.value" variante="secundario" @click="lista.quitarFiltros">
        Quitar filtros
      </BotonBase>
    </EstadoVacio>
    <ul v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <li v-for="lote in registros" :key="lote.id">
        <TarjetaDeRegistro
          :titulo="lote.nombre"
          :detalles="[...detallesDeLaTarjeta(lote, hoy, unidad), ...detallesDeAvanceDelLote(lote, unidad)]"
          permiso="ganaderia.lotes.editar"
          :insignia="insignia(lote)"
          :destino="{ name: 'ganaderia.lotes.ficha', params: { loteId: lote.id } }"
        />
      </li>
    </ul>

    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar lotes"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
