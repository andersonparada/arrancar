<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { AccionesDelCobro } from '../../composables/saldos/usar-acciones-del-cobro';
import { retencionesQuitables } from '../../composables/saldos/usar-quitar-retencion';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import ListaDeAjustes from '../saldos/ListaDeAjustes.vue';
import LineasDelCobro from './LineasDelCobro.vue';

/** Lo que el cobro rebajó: con dinero, con retenciones y como diferencias perdonadas. */
const props = defineProps<{ cobro: CobroConDetalle; acciones: AccionesDelCobro }>();
const { permisos, quitar, retencion, ajuste } = props.acciones;
/** Lo de una compensación no se quita por partes: se anula entera. */
const SIN_QUITAR = ['cuenta_de_apertura', 'compensacion'];
</script>

<template>
  <TarjetaBase class="space-y-5">
    <LineasDelCobro
      :titulo="cobro.forma === 'cuenta_de_apertura' ? 'Documentos que cubrió' : 'Facturas que cubrió con dinero'"
      :lineas="cobro.aplicaciones"
      vacio="Este cobro no cubrió ningún documento."
      :quitable="permisos.aplicar.value && cobro.estado === 'vigente' && !SIN_QUITAR.includes(cobro.forma)"
      @quitar="quitar.pedir"
    />
    <LineasDelCobro
      titulo="Retenciones que descontó"
      :lineas="cobro.retenciones"
      vacio="Este cobro no descontó retenciones."
      :quitable="permisos.aplicar.value && cobro.forma !== 'compensacion' && retencionesQuitables(cobro)"
      etiqueta-de-quitar="Quitar la retención de"
      @quitar="(linea) => retencion.pedir(linea.id, cobro.retenciones)"
    />
    <section v-if="cobro.ajustes.length > 0" class="space-y-2">
      <h2 class="font-semibold">Diferencias menores perdonadas</h2>
      <ListaDeAjustes :ajustes="cobro.ajustes" :puede-anular="permisos.anularAjuste.value" @anular="ajuste.pedir" />
    </section>
  </TarjetaBase>
</template>
