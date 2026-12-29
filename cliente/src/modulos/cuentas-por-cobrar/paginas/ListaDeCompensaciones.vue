<script setup lang="ts">
import { ArrowLeftRight, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import PaginacionDeCobros from '../componentes/cobros/PaginacionDeCobros.vue';
import FiltrosDeCompensaciones from '../componentes/compensaciones/FiltrosDeCompensaciones.vue';
import { detallesDeCompensacion, tituloDeCompensacion } from '../composables/compensaciones/fichas-de-compensacion';
import { usarListaDeCompensaciones } from '../composables/compensaciones/usar-lista-de-compensaciones';
import { usarPermisosDeCompensaciones } from '../composables/compensaciones/usar-permisos-de-compensaciones';
import { VENTANAS_DE_COMPENSACIONES as TEXTOS } from '../textos-de-compensaciones';

/** Lo que ya se compensó, de la más reciente a la más vieja. */
const lista = usarListaDeCompensaciones();
const { registrar } = usarPermisosDeCompensaciones();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="TEXTOS.titulo" :descripcion="TEXTOS.descripcion" />
    <FiltrosDeCompensaciones v-model="lista.filtros" :clientes="lista.clientes.value" con-estado />
    <p v-if="lista.cargando.value && lista.filas.value.length === 0" class="text-sm text-tierra-500" role="status">
      Cargando…
    </p>
    <EstadoVacio
      v-else-if="lista.fallo.value"
      :icono="RefreshCw"
      titulo="No se pudo traer la lista"
      descripcion="Revise su conexión e inténtelo de nuevo."
    >
      <BotonBase variante="secundario" @click="lista.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="lista.filas.value.length === 0"
      :icono="ArrowLeftRight"
      titulo="No hay compensaciones"
      :descripcion="
        registrar
          ? `Abra el estado de cuenta de la persona y use «${TEXTOS.compensar}».`
          : 'No hay ninguna con estos filtros.'
      "
    />
    <template v-else>
      <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3" :aria-busy="lista.cargando.value">
        <li v-for="compensacion in lista.filas.value" :key="compensacion.id">
          <TarjetaDeRegistro
            :titulo="tituloDeCompensacion(compensacion)"
            :detalles="detallesDeCompensacion(compensacion)"
            permiso="cuentas-por-cobrar.compensaciones.ver"
            :insignia="compensacion.estado === 'vigente' ? undefined : 'Anulada'"
            :destino="{ name: 'cuentas-por-cobrar.compensaciones.ficha', params: { id: compensacion.id } }"
            solo-lectura
          />
        </li>
      </ul>
      <PaginacionDeCobros
        v-model="lista.pagina.value"
        :paginas="lista.paginas.value"
        :limite="lista.limite"
        :total="lista.total.value"
      />
    </template>
  </div>
</template>
