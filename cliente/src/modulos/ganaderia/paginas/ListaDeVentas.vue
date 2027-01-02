<script setup lang="ts">
import { reactive } from 'vue';
import { Tag } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeSalidas from '../componentes/salidas/FiltrosDeSalidas.vue';
import { detallesDeVentaEnLista, textoDelEstado, tituloDeVenta } from '../composables/salidas/detalles-de-salidas';
import { insigniaDeVenta } from '../composables/salidas/insignias-de-salidas';
import { usarVentas } from '../composables/salidas/usar-ventas';
import { VENTANAS_GANADERIA } from '../textos';

/** Las ventas de ganado; «Solo sin documento» muestra las que la ley todavía exige ligar. */
const props = defineProps<{ soloSinDocumento?: boolean }>();
const l = usarVentas(props.soloSinDocumento ?? false);
const filtro = reactive(l.filtro);
const extras = reactive(l.extras);
const ventana = VENTANAS_GANADERIA.ventas;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-permiso="'ganaderia.ventas.crear'"
        :icono="Tag"
        @click="$router.push({ name: 'ganaderia.ventas.nueva' })"
      >
        Registrar una venta
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeSalidas v-model="filtro" :fincas="l.fincas.value" :rango-al-reves="l.rangoAlReves.value">
      <div class="flex items-end pb-2.5">
        <CampoInterruptor v-model="extras.sinDocumento" etiqueta="Solo las que no tienen documento" />
      </div>
    </FiltrosDeSalidas>

    <p v-if="l.cargando.value && !l.registros.value.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!l.registros.value.length"
      :icono="Tag"
      :titulo="extras.sinDocumento ? 'Todas las ventas tienen su documento' : 'No hay ventas con estos filtros'"
      descripcion="Cuando venda ganado, regístrelo aquí: los animales salen del hato y la venta queda lista para ligarse a su factura."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="venta in l.registros.value" :key="venta.id">
        <TarjetaDeRegistro
          :titulo="tituloDeVenta(venta)"
          :detalles="detallesDeVentaEnLista(venta, l.peso.value, l.nombreDeFinca(venta.localidadId))"
          permiso="ganaderia.ventas.ligar"
          :insignia="textoDelEstado(venta.estado) ?? insigniaDeVenta(venta)"
          :destino="{ name: 'ganaderia.ventas.ficha', params: { ventaId: venta.id } }"
          sin-editar
        />
      </li>
    </ul>
  </div>
</template>
