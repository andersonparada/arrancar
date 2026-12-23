<script setup lang="ts">
import { HandCoins, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import BarraDeConstancia from '../componentes/retenciones/BarraDeConstancia.vue';
import FiltrosDeRetenciones from '../componentes/retenciones/FiltrosDeRetenciones.vue';
import NavegacionDeRetenciones from '../componentes/retenciones/NavegacionDeRetenciones.vue';
import TarjetaDeRetencion from '../componentes/retenciones/TarjetaDeRetencion.vue';
import VentanaDeAccionDeRetencion from '../componentes/retenciones/VentanaDeAccionDeRetencion.vue';
import VentanaDeConstancia from '../componentes/retenciones/VentanaDeConstancia.vue';
import VentanaDeInformarRetencion from '../componentes/retenciones/VentanaDeInformarRetencion.vue';
import { usarPantallaDeRetenciones } from '../composables/retenciones/usar-pantalla-de-retenciones';
import { VENTANA_DE_RETENCIONES as textos } from '../textos-de-retenciones';

const { lista, clientes, nombreDe, acciones, informar, constancia, puedeMarcar, conFiltros } =
  usarPantallaDeRetenciones();
const { seleccion, filtros } = lista;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion">
      <BotonBase v-permiso="'libro-de-ventas.retenciones.crear'" :icono="Plus" @click="informar.abrir">
        {{ textos.informar }}
      </BotonBase>
    </EncabezadoPagina>
    <NavegacionDeRetenciones />
    <FiltrosDeRetenciones v-model="filtros" :clientes="clientes" @quitar="lista.quitarFiltros" />

    <p v-if="lista.cargando.value && !lista.retenciones.value.length" class="text-sm text-tierra-500" role="status">
      Cargando…
    </p>
    <EstadoVacio
      v-else-if="lista.retenciones.value.length === 0"
      :icono="HandCoins"
      :titulo="conFiltros() ? textos.vacioConFiltros : textos.vacio"
      :descripcion="conFiltros() ? textos.vacioConFiltrosAyuda : textos.vacioAyuda"
    >
      <BotonBase v-if="conFiltros()" variante="secundario" @click="lista.quitarFiltros">Quitar filtros</BotonBase>
      <BotonBase v-permiso="'libro-de-ventas.retenciones.crear'" :icono="Plus" @click="informar.abrir">
        {{ textos.informar }}
      </BotonBase>
    </EstadoVacio>
    <template v-else>
      <BarraDeConstancia
        v-if="puedeMarcar"
        :marcadas="seleccion.marcadas.value.length"
        :total="seleccion.total.value"
        @registrar="constancia.abrir(seleccion.marcadas.value)"
        @limpiar="seleccion.limpiar"
      />
      <ul
        class="grid grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-3"
        :class="{ 'opacity-60': lista.cargando.value }"
        :aria-busy="lista.cargando.value"
      >
        <li v-for="retencion in lista.mostradas.value" :key="retencion.id">
          <TarjetaDeRetencion
            :retencion="retencion"
            :cliente="nombreDe(retencion.clienteId)"
            :seleccionable="puedeMarcar"
            :marcada="seleccion.ids.value.includes(retencion.id)"
            :motivo-de-no-marcar="seleccion.motivoDeNoMarcar(retencion)"
            @alternar="seleccion.alternar(retencion)"
            @marcar-del-grupo="seleccion.marcarDelMismoGrupo(retencion)"
            @ajustar="acciones.abrir(retencion, 'ajustar')"
            @periodo="acciones.abrir(retencion, 'periodo')"
            @anular="acciones.abrir(retencion, 'anular')"
          />
        </li>
      </ul>
      <div v-if="lista.hayMas.value" class="mt-4 flex justify-center">
        <BotonBase variante="secundario" @click="lista.mostrarMas">{{ textos.mostrarMas }}</BotonBase>
      </div>
    </template>

    <VentanaDeAccionDeRetencion
      v-model="acciones.edicion.value"
      :abierta="acciones.abierta.value"
      :enviando="acciones.enviando.value"
      :errores="acciones.errores.value"
      :fecha-de-constancia="acciones.constancia.fecha.value"
      :fallo-de-constancia="acciones.constancia.fallo.value"
      @cerrar="acciones.cerrar"
      @guardar="acciones.guardar"
    />
    <VentanaDeInformarRetencion
      v-model="informar.edicion.value"
      v-model:texto="informar.busqueda.texto"
      :abierta="informar.abierta.value"
      :enviando="informar.enviando.value"
      :errores="informar.errores.value"
      :clientes="clientes"
      :documentos="informar.busqueda.documentos"
      :buscando="informar.busqueda.cargando"
      :fallo="informar.busqueda.fallo"
      @cerrar="informar.cerrar"
      @guardar="informar.guardar"
      @escoger-cliente="informar.escogerCliente"
      @reintentar="informar.busqueda.buscar"
    />
    <VentanaDeConstancia
      v-model="constancia.edicion.value"
      :abierta="constancia.abierta.value"
      :enviando="constancia.enviando.value"
      :errores="constancia.errores.value"
      :cliente="nombreDe(constancia.edicion.value.clienteId)"
      :diferencia="constancia.diferencia.value"
      :suma="constancia.suma.value"
      @cerrar="constancia.cerrar"
      @guardar="constancia.guardar"
    />
  </div>
</template>
