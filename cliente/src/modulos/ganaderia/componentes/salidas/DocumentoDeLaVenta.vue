<script setup lang="ts">
import { Link2, Unlink } from 'lucide-vue-next';
import { RouterLink, type RouteLocationRaw } from 'vue-router';
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { NOMBRES_DE_MODULO_DE_VENTA } from '../../composables/salidas/textos-de-salidas';
import type { Venta } from '../../servicios/ventas.api';

/**
 * El documento que respalda la venta: la factura del Libro de ventas o la venta de control de Ventas y cobros. Sin él,
 * dice que la ley lo exige al entregar el ganado; con un documento anulado, que hay que ligar otro.
 */
const props = defineProps<{ venta: Venta }>();
const emit = defineEmits<{ ligar: []; desligar: [] }>();
const sesion = usarSesion();

const destino = computed<RouteLocationRaw | null>(() => {
  const { moduloDelDocumento, documentoDeVentaId } = props.venta;
  if (!documentoDeVentaId || !moduloDelDocumento) return null;
  const nombre =
    moduloDelDocumento === 'libro-de-ventas'
      ? 'libro-de-ventas.documentos.ficha'
      : 'cuentas-por-cobrar.documentos.ficha';
  return { name: nombre, params: { documentoId: documentoDeVentaId } };
});
const puedeVer = computed(() => {
  const modulo = props.venta.moduloDelDocumento;
  return modulo !== null && sesion.puede(`${modulo}.documentos.ver`);
});
const vigente = computed(() => props.venta.estado === 'vigente');
</script>

<template>
  <TarjetaBase>
    <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <h2 class="font-semibold">Documento de la venta</h2>
        <InsigniaBase v-if="vigente && venta.sinDocumento" :tono="venta.enRojo ? 'rojo' : 'trigo'">
          {{ venta.enRojo ? 'Vencido' : 'Sin documento' }}
        </InsigniaBase>
      </div>
      <div v-if="vigente" class="flex flex-wrap gap-2">
        <BotonBase
          v-if="!venta.documentoDeVentaId || venta.documentoAnulado"
          v-permiso="'ganaderia.ventas.ligar'"
          variante="secundario"
          pequeno
          :icono="Link2"
          @click="emit('ligar')"
        >
          Ligar documento
        </BotonBase>
        <BotonBase
          v-if="venta.documentoDeVentaId"
          v-permiso="'ganaderia.ventas.ligar'"
          variante="fantasma"
          pequeno
          :icono="Unlink"
          @click="emit('desligar')"
        >
          Desligar
        </BotonBase>
      </div>
    </div>

    <template v-if="venta.documentoDeVentaId">
      <p class="text-sm">{{ NOMBRES_DE_MODULO_DE_VENTA[venta.moduloDelDocumento ?? 'libro-de-ventas'] }}</p>
      <p v-if="venta.documentoAnulado" class="mt-1 text-sm font-medium text-red-700 dark:text-red-400" role="alert">
        El documento ligado se anuló. Ligue el documento que lo reemplaza.
      </p>
      <RouterLink
        v-if="destino && puedeVer"
        :to="destino"
        class="mt-1 inline-block text-sm font-medium text-campo-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-campo-600 dark:text-campo-300"
      >
        Ver el documento
      </RouterLink>
    </template>
    <p v-else-if="venta.enRojo" class="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
      Hace {{ venta.diasSinDocumento }} días que se entregó el ganado y no tiene documento. La ley lo exige al
      entregarlo: ligue la factura o la venta de control cuanto antes.
    </p>
    <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
      Todavía no tiene documento. La ley exige el documento al entregar el ganado; ligue la factura o la venta de
      control.
    </p>
  </TarjetaBase>
</template>
