<script setup lang="ts">
import { CookingPot } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { VACIOS_PRODUCCION } from '../../ayuda';
import { detallesEnLista } from '../../composables/lotes/detalles-de-lote';
import { insigniaDelLote } from '../../composables/correcciones/textos-de-correccion';
import { tituloDelLote } from '../../composables/lotes/textos-de-lote';
import type { Correccion } from '../../servicios/correcciones.api';
import type { LoteEnLista } from '../../servicios/lotes.api';

defineProps<{ lotes: LoteEnLista[]; cargando: boolean; anulados: boolean; correcciones: Correccion[] }>();
const router = useRouter();
const puedeAnotar = usarSesion().puede('produccion.ordenes.crear');
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <p v-else-if="!lotes.length && anulados" class="text-sm">No hay lotes anulados.</p>
  <EstadoVacio
    v-else-if="!lotes.length"
    :icono="CookingPot"
    :titulo="VACIOS_PRODUCCION.lotes.titulo"
    :descripcion="VACIOS_PRODUCCION.lotes.descripcion"
    :accion="puedeAnotar ? VACIOS_PRODUCCION.lotes.accion : undefined"
    @accion="router.push({ name: 'produccion.lotes.nuevo' })"
  />
  <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
    <li v-for="lote in lotes" :key="lote.id">
      <TarjetaDeRegistro
        :titulo="tituloDelLote(lote)"
        :detalles="detallesEnLista(lote)"
        permiso="produccion.ordenes.anular"
        :insignia="lote.estado === 'anulada' ? 'Anulado' : insigniaDelLote(lote.id, correcciones)"
        :destino="{ name: 'produccion.lotes.ficha', params: { ordenId: lote.id } }"
      />
    </li>
  </ul>
</template>
