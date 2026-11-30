<script setup lang="ts">
import { Inbox, LockOpen } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeAperturaDeTurno from '../componentes/turnos/VentanaDeAperturaDeTurno.vue';
import { detallesDeTurno, tituloDeTurno } from '../composables/turnos/detalles-de-turno';
import { usarAperturaDeTurno } from '../composables/turnos/usar-apertura-de-turno';
import { usarListaDeTurnos } from '../composables/turnos/usar-lista-de-turnos';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.turnos;
const ESTADOS = [
  { valor: 'abierto' as const, texto: 'Abiertos' },
  { valor: 'cerrado' as const, texto: 'Cerrados' },
  { valor: null, texto: 'Todos' },
];
const lista = usarListaDeTurnos();
const apertura = usarAperturaDeTurno(lista.recargar);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-if="apertura.puedeAbrir.value"
        :icono="LockOpen"
        :cargando="apertura.preparando.value"
        @click="apertura.abrir"
      >
        {{ ventana.abrir }}
      </BotonBase>
    </EncabezadoPagina>
    <p v-if="apertura.faltaVerCajas.value" role="note" class="mb-4 text-sm text-tierra-500">
      Puede abrir turnos, pero también necesita el permiso para ver las cajas y así elegir en cuál abrir. Pídaselo a su
      administrador.
    </p>

    <div class="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoSelector v-model="lista.estado.value" etiqueta="Mostrar" :opciones="ESTADOS" />
      <CampoSelector
        v-if="lista.opcionesDeCajas.value.length > 1"
        v-model="lista.cajaId.value"
        etiqueta="Caja"
        :opciones="lista.opcionesDeCajas.value"
      />
    </div>

    <p v-if="lista.cargando.value" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!lista.turnos.value.length"
      :icono="Inbox"
      :titulo="lista.hayFiltros.value ? 'Ningún turno coincide' : 'No hay turnos abiertos'"
      :descripcion="
        lista.hayFiltros.value
          ? 'Cambie «Mostrar» o la caja para ver otros turnos.'
          : 'Abra el turno de su caja con «Abrir turno» para empezar a cobrar. Solo ve los turnos de las cajas que se le asignaron.'
      "
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="turno in lista.turnos.value" :key="turno.id">
        <TarjetaDeRegistro
          :titulo="tituloDeTurno(turno)"
          :detalles="detallesDeTurno(turno)"
          permiso="cuentas-por-cobrar.turnos.ver"
          :insignia="turno.estado === 'abierto' ? 'Abierto' : 'Cerrado'"
          solo-lectura
        />
      </li>
    </ul>
    <VentanaDeAperturaDeTurno
      v-model:caja-id="apertura.cajaId.value"
      v-model:fondo="apertura.fondo.value"
      :abierta="apertura.abierta.value"
      :enviando="apertura.enviando.value"
      :opciones="apertura.opciones.value"
      :hay-cajas="apertura.hayCajas.value"
      :resumen="apertura.resumen.value"
      :errores="apertura.errores.value"
      @cerrar="apertura.cerrar"
      @confirmar="apertura.confirmar"
    />
  </div>
</template>
