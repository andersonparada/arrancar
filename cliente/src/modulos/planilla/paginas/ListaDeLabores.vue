<script setup lang="ts">
import { Inbox, Plus, SearchX, Sprout } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import PreciosPendientes from '../componentes/dias-pendientes/PreciosPendientes.vue';
import FiltrosDeLabores from '../componentes/labores/FiltrosDeLabores.vue';
import PreciosQueNoAlcanzan from '../componentes/labores/PreciosQueNoAlcanzan.vue';
import VentanaDeLabor from '../componentes/labores/VentanaDeLabor.vue';
import VentanaDePrecio from '../componentes/labores/VentanaDePrecio.vue';
import { precioAPoner } from '../composables/dias-pendientes/precio-a-poner';
import { usarLabores } from '../composables/labores/usar-labores';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.labores;
const puedeCrear = usarSesion().puede('planilla.labores.crear');
const pantalla = usarLabores();
const { preciosPendientes, labores, visibles, cortos, cargando, texto, conInactivas, ventanaDeLabor: nueva } = pantalla;
const precio = pantalla.ventanaDePrecio;
const traer = pantalla.traer;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-if="traer.ofrecido"
        v-permiso="'planilla.labores.crear'"
        variante="secundario"
        :icono="Sprout"
        :cargando="traer.trayendo.value"
        @click="traer.traer"
      >
        Traer las labores de Cultivos
      </BotonBase>
      <BotonBase v-permiso="'planilla.labores.crear'" :icono="Plus" @click="nueva.abrir(null)">
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <PreciosPendientes :precios="preciosPendientes" class="mb-4" @poner="precio.abrir(precioAPoner($event))" />

    <PreciosQueNoAlcanzan
      v-if="cortos.length"
      :cortos="cortos"
      @poner="
        ({ fila }) =>
          precio.abrir({
            labor: fila.labor,
            forma: { id: fila.formaDeLaborId, forma: fila.forma, unidad: null, variante: fila.variante },
            localidadId: fila.localidadId,
          })
      "
    />

    <p v-if="cargando && !labores.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!labores.length"
      :icono="Inbox"
      titulo="Todavía no hay labores"
      descripcion="Anote los trabajos que se hacen y cuánto se paga por cada uno."
      :accion="puedeCrear ? 'Crear la primera' : undefined"
      pedir-a="cuenta"
      @accion="nueva.abrir(null)"
    />
    <template v-else>
      <FiltrosDeLabores v-model:texto="texto" v-model:con-inactivas="conInactivas" />
      <EstadoVacio v-if="!visibles.length" :icono="SearchX" titulo="Ninguna labor coincide" />
      <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
        <li v-for="{ labor, detalles, insignia } in visibles" :key="labor.id">
          <TarjetaDeRegistro
            :titulo="labor.nombre"
            :detalles="detalles"
            permiso="planilla.labores.editar"
            :inactivo="!labor.activo"
            :insignia="insignia"
            :destino="{ name: 'planilla.labores.ficha', params: { laborId: labor.id } }"
          />
        </li>
      </ul>
    </template>

    <VentanaDeLabor
      v-model="nueva.edicion.value"
      :destinos="nueva.destinos"
      :fuera="nueva.fuera"
      :pregunta="nueva.pregunta.value"
      :errores="nueva.errores.value"
      :enviando="nueva.enviando.value"
      @guardar="nueva.guardar"
      @cerrar="nueva.cerrar"
    />
    <VentanaDePrecio
      v-model="precio.edicion.value"
      :fincas="precio.opciones.value"
      :errores="precio.errores.value"
      :mensaje="precio.mensaje.value"
      :pide-motivo="precio.pideMotivo.value"
      :resumen="precio.resumen.value"
      :avisos="precio.avisosDelServidor.value"
      :enviando="precio.enviando.value"
      @guardar="precio.guardar"
      @cerrar="precio.cerrar"
    />
  </div>
</template>
