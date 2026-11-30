<script setup lang="ts">
import { ScrollText } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FiltrosDeConstancias from '../componentes/retenciones/FiltrosDeConstancias.vue';
import NavegacionDeRetenciones from '../componentes/retenciones/NavegacionDeRetenciones.vue';
import TarjetaDeConstancia from '../componentes/retenciones/TarjetaDeConstancia.vue';
import VentanaDeDetalleDeConstancia from '../componentes/retenciones/VentanaDeDetalleDeConstancia.vue';
import { usarClientesDeVentas } from '../composables/comunes/usar-clientes-de-ventas';
import { cantidadDeFiltrosDeConstancias } from '../composables/retenciones/datos-de-constancias';
import { usarDetalleDeConstancia } from '../composables/retenciones/usar-detalle-de-constancia';
import { usarListaDeConstancias } from '../composables/retenciones/usar-lista-de-constancias';
import { VENTANA_DE_CONSTANCIAS as textos } from '../textos-de-retenciones';

const lista = usarListaDeConstancias();
const { filtros } = lista;
const { clientes, nombreDe } = usarClientesDeVentas();
const detalle = usarDetalleDeConstancia(lista.recargar);
const router = useRouter();
const conFiltros = () => cantidadDeFiltrosDeConstancias(filtros) > 0;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion" />
    <NavegacionDeRetenciones />
    <FiltrosDeConstancias v-model="filtros" :clientes="clientes" @quitar="lista.quitarFiltros" />

    <p
      v-if="lista.cargando.value && lista.constancias.value.length === 0"
      class="text-sm text-tierra-500"
      role="status"
    >
      Cargando…
    </p>
    <EstadoVacio
      v-else-if="lista.constancias.value.length === 0"
      :icono="ScrollText"
      :titulo="conFiltros() ? textos.vacioConFiltros : textos.vacio"
      :descripcion="conFiltros() ? textos.vacioConFiltrosAyuda : textos.vacioAyuda"
    >
      <BotonBase v-if="conFiltros()" variante="secundario" @click="lista.quitarFiltros">Quitar filtros</BotonBase>
      <BotonBase v-else variante="secundario" @click="router.push({ name: 'libro-de-ventas.retenciones' })">
        {{ textos.irARetenciones }}
      </BotonBase>
    </EstadoVacio>
    <ul
      v-else
      class="grid grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-3"
      :class="{ 'opacity-60': lista.cargando.value }"
      :aria-busy="lista.cargando.value"
    >
      <li v-for="constancia in lista.constancias.value" :key="constancia.id">
        <TarjetaDeConstancia
          :constancia="constancia"
          :cliente="nombreDe(constancia.clienteId)"
          @abrir="detalle.abrir(constancia.id)"
        />
      </li>
    </ul>

    <VentanaDeDetalleDeConstancia
      v-model:motivo="detalle.anulacion.motivo.value"
      :constancia="detalle.constancia.value"
      :cliente="detalle.constancia.value ? nombreDe(detalle.constancia.value.clienteId) : null"
      :direccion-del-archivo="detalle.direccionDelArchivo.value"
      :subiendo="detalle.archivo.subiendo.value"
      :error-del-archivo="detalle.archivo.errorDelArchivo.value"
      :anulando="detalle.anulacion.anulando.value"
      :enviando-anulacion="detalle.anulacion.enviando.value"
      :errores-de-anulacion="detalle.anulacion.errores.value"
      @cerrar="detalle.cerrar"
      @subir="detalle.archivo.subir"
      @pedir-anulacion="detalle.anulacion.pedir"
      @cancelar-anulacion="detalle.anulacion.cancelar"
      @anular="detalle.anulacion.anular"
    />
  </div>
</template>
