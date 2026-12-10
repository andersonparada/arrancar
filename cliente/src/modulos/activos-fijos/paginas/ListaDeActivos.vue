<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import BarraDeSeleccion from '../componentes/activos/BarraDeSeleccion.vue';
import FiltrosDeActivos from '../componentes/activos/FiltrosDeActivos.vue';
import TarjetaDeActivo from '../componentes/activos/TarjetaDeActivo.vue';
import VentanaDeTraslado from '../componentes/traslados/VentanaDeTraslado.vue';
import { usarListaDeActivos } from '../composables/activos/usar-lista-de-activos';
import {
  casillaBloqueada,
  motivoDeNoSeleccion,
  sePuedeSeleccionar,
} from '../composables/traslados/seleccion-de-activos';
import { usarSeleccionDeActivos } from '../composables/traslados/usar-seleccion-de-activos';
import { VENTANAS_ACTIVOS_FIJOS } from '../textos';

const ventana = VENTANAS_ACTIVOS_FIJOS.activos;
const router = useRouter();
const { registros, cargando, cargar, filtros, opcionesDeClase } = usarListaDeActivos();
const seleccion = usarSeleccionDeActivos(registros, cargar);
const { traslado } = seleccion;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-permiso="'activos-fijos.activos.crear'"
        :icono="Plus"
        @click="router.push({ name: 'activos-fijos.activos.nuevo' })"
      >
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeActivos v-model="filtros" :opciones-de-clase="opcionesDeClase" />

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio v-else-if="!registros.length" :icono="Inbox" titulo="No hay activos con ese filtro" />
    <template v-else>
      <ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <li v-for="registro in registros" :key="registro.id" class="flex items-start gap-1">
          <span v-permiso="'activos-fijos.traslados.crear'" class="contents">
            <label class="flex size-10 shrink-0 cursor-pointer items-center justify-center">
              <input
                type="checkbox"
                class="size-5 accent-campo-600"
                :checked="seleccion.elegidos.value.includes(registro.id)"
                :disabled="casillaBloqueada(seleccion.elegidos.value, registro)"
                :title="motivoDeNoSeleccion(registro)"
                :aria-label="`Seleccionar ${registro.codigo}`"
                @change="seleccion.alternar(registro.id)"
              />
            </label>
          </span>
          <TarjetaDeActivo class="min-w-0 flex-1" :registro="registro" />
        </li>
      </ul>
      <span v-permiso="'activos-fijos.traslados.crear'" class="contents">
        <BarraDeSeleccion
          :cantidad="seleccion.elegidos.value.length"
          :hay-activos="registros.some(sePuedeSeleccionar)"
          :todos-elegidos="seleccion.todosElegidos.value"
          @todos="seleccion.alternarTodos"
          @trasladar="seleccion.trasladar"
          @limpiar="seleccion.limpiar"
        />
      </span>
    </template>

    <VentanaDeTraslado
      v-model="traslado.edicion.value"
      :abierta="traslado.ventanaAbierta.value"
      :activos="traslado.activos.value"
      :opciones="traslado.opciones.value"
      :errores="traslado.errores.value"
      :enviando="traslado.enviando.value"
      @cerrar="traslado.cerrar"
      @guardar="traslado.trasladar"
    />
  </div>
</template>
