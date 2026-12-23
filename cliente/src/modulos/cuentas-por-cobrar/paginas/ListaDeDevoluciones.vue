<script setup lang="ts">
import { Plus, RefreshCw, Undo2 } from 'lucide-vue-next';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import PaginacionDeCobros from '../componentes/cobros/PaginacionDeCobros.vue';
import { detallesDeDevolucion, tituloDeDevolucion } from '../composables/saldos/lista-de-devoluciones';
import { usarDevoluciones } from '../composables/saldos/usar-devoluciones';
import { VENTANAS_DE_SALDOS } from '../textos-de-saldos';

/** Las devoluciones de saldo a favor. */
const lista = usarDevoluciones();
const rutaDeNueva = { name: 'cuentas-por-cobrar.devoluciones.nueva' };
const clientes = computed(() => [
  { valor: null, texto: 'Todos los clientes' },
  ...lista.clientes.opciones.value.slice(1),
]);
const ESTADOS = [
  { valor: '' as const, texto: 'Todos los estados' },
  { valor: 'vigente' as const, texto: 'Vigentes' },
  { valor: 'anulado' as const, texto: 'Anuladas' },
];
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_DE_SALDOS.devoluciones"
      :descripcion="VENTANAS_DE_SALDOS.descripcionDeDevoluciones"
    >
      <BotonBase v-if="lista.permisos.devolver.value" :icono="Plus" @click="$router.push(rutaDeNueva)">
        {{ VENTANAS_DE_SALDOS.nueva }}
      </BotonBase>
    </EncabezadoPagina>
    <div class="mb-4 grid gap-3 sm:grid-cols-2">
      <CampoSelector v-model="lista.filtros.clienteId" etiqueta="Cliente" :opciones="clientes" />
      <CampoSelector v-model="lista.filtros.estado" etiqueta="Estado" :opciones="ESTADOS" />
    </div>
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
      :icono="Undo2"
      titulo="No hay devoluciones"
      descripcion="Aquí aparece el dinero que se le devolvió a un cliente de lo que tenía a favor."
    />
    <template v-else>
      <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3" :aria-busy="lista.cargando.value">
        <li v-for="devolucion in lista.filas.value" :key="devolucion.id">
          <TarjetaDeRegistro
            :titulo="tituloDeDevolucion(devolucion)"
            :detalles="detallesDeDevolucion(devolucion)"
            permiso="cuentas-por-cobrar.cobros.ver"
            :insignia="devolucion.estado === 'vigente' ? undefined : 'Anulada'"
            :destino="{ name: 'cuentas-por-cobrar.devoluciones.ficha', params: { id: devolucion.id } }"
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
