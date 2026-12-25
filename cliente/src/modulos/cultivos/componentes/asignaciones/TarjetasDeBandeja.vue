<script setup lang="ts">
import { ArrowRightLeft, Inbox, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  comoVerLoPorAsignar,
  resumenDeLinea,
  resumenDeMovimiento,
  tituloDeLinea,
  tituloDeMovimiento,
} from '../../composables/asignaciones/detalles-de-asignacion';
import { insigniaDeAntes } from '../../composables/ya-contado/edicion-de-ya-contado';
import type { OrigenElegido } from '../../composables/asignaciones/edicion-de-asignacion';
import type { LineaPorAsignar, MovimientoPorAsignar } from '../../servicios/asignaciones.api';

/** La bandeja como tarjetas (aptas para el celular): las líneas de compras y los egresos que se ofrecen. */
defineProps<{
  lineas: LineaPorAsignar[];
  movimientos: MovimientoPorAsignar[];
  ofrece: { libro: boolean; bancos: boolean };
  cargando: boolean;
  fallo?: boolean;
  hayFiltros: boolean;
}>();
const { moduloActivo } = usarSesion();
const emit = defineEmits<{ asignar: [origen: OrigenElegido]; contar: [linea: LineaPorAsignar]; reintentar: [] }>();
const insigniaDe = (linea: LineaPorAsignar) => {
  if (linea.yaContado === 'principal') return insigniaDeAntes(linea);
  return linea.sinFactura ? 'Sin factura' : undefined;
};
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="fallo"
    :icono="TriangleAlert"
    titulo="No se pudo cargar la bandeja"
    descripcion="Revise su conexión y vuelva a intentar. Si sigue igual, pida a quien administra los permisos que revise que usted pueda ver costos."
  >
    <BotonBase variante="secundario" @click="emit('reintentar')">Reintentar</BotonBase>
  </EstadoVacio>
  <EstadoVacio
    v-else-if="!ofrece.libro && !ofrece.bancos"
    :icono="Inbox"
    titulo="No hay nada que ofrecer"
    :descripcion="comoVerLoPorAsignar(moduloActivo)"
  />
  <EstadoVacio
    v-else-if="!lineas.length && !movimientos.length"
    :icono="Inbox"
    :titulo="hayFiltros ? 'Nada con esos filtros' : 'No hay costos por asignar'"
    :descripcion="
      hayFiltros
        ? 'Quite los filtros para ver todo lo pendiente.'
        : 'Las compras y los pagos sin asignar aparecen aquí. Lo que ya cargó a un ciclo o a la bolsa común sale de la bandeja.'
    "
  />
  <div v-else class="space-y-6">
    <section v-if="ofrece.libro && lineas.length" aria-labelledby="titulo-lineas">
      <h2 id="titulo-lineas" class="mb-3 text-base font-semibold">Compras ({{ lineas.length }})</h2>
      <ul class="grid gap-3 md:grid-cols-2">
        <li v-for="linea in lineas" :key="linea.lineaId">
          <TarjetaDeRegistro
            :titulo="tituloDeLinea(linea)"
            :detalles="resumenDeLinea(linea)"
            permiso="cultivos.asignaciones.crear"
            :insignia="insigniaDe(linea)"
            sin-editar
          >
            <template #acciones-extra>
              <span v-permiso="'cultivos.asignaciones.crear'" class="contents">
                <BotonBase v-if="linea.yaContado === 'principal'" pequeno @click="emit('contar', linea)">
                  Ya está contado
                </BotonBase>
                <BotonBase v-else pequeno :icono="ArrowRightLeft" @click="emit('asignar', { tipo: 'linea', linea })">
                  Asignar
                </BotonBase>
                <button
                  v-if="linea.yaContado === 'enlace'"
                  type="button"
                  class="text-sm underline"
                  @click="emit('contar', linea)"
                >
                  ¿Ya estaba en lo gastado antes de empezar?
                </button>
              </span>
            </template>
          </TarjetaDeRegistro>
        </li>
      </ul>
    </section>
    <section v-if="ofrece.bancos && movimientos.length" aria-labelledby="titulo-movimientos">
      <h2 id="titulo-movimientos" class="mb-3 text-base font-semibold">Pagos ({{ movimientos.length }})</h2>
      <ul class="grid gap-3 md:grid-cols-2">
        <li v-for="movimiento in movimientos" :key="movimiento.movimientoId">
          <TarjetaDeRegistro
            :titulo="tituloDeMovimiento(movimiento)"
            :detalles="resumenDeMovimiento(movimiento)"
            permiso="cultivos.asignaciones.crear"
            insignia="Sin factura"
            sin-editar
          >
            <template #acciones-extra>
              <span v-permiso="'cultivos.asignaciones.crear'" class="contents">
                <BotonBase pequeno :icono="ArrowRightLeft" @click="emit('asignar', { tipo: 'movimiento', movimiento })">
                  Asignar
                </BotonBase>
              </span>
            </template>
          </TarjetaDeRegistro>
        </li>
      </ul>
    </section>
  </div>
</template>
