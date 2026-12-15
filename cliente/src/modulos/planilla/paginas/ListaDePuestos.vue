<script setup lang="ts">
import { Inbox, Plus, SearchX } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDePuestos from '../componentes/puestos/FiltrosDePuestos.vue';
import { detallesDeLaTarjeta } from '../composables/puestos/detalles-de-puesto';
import { NOMBRES_CORTOS_DE_TIPO_DE_PAGO } from '../composables/puestos/opciones-de-puesto';
import { usarPuestos } from '../composables/puestos/usar-puestos';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.puestos;
const PERMISOS_DE_INTERCAMBIO = { importar: 'planilla.puestos.importar', exportar: 'planilla.puestos.exportar' };
const router = useRouter();
const { registros, visibles, filtros, cargando, intercambio, verMontos } = usarPuestos();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        v-if="verMontos"
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase
        v-permiso="'planilla.puestos.crear'"
        :icono="Plus"
        @click="router.push({ name: 'planilla.puestos.nuevo' })"
      >
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay puestos"
      descripcion="Un puesto guarda lo que normalmente se pacta con quien lo ocupa (cómo se paga, jornada y conceptos). Cree el primero con «Nuevo puesto»."
    />
    <template v-else>
      <FiltrosDePuestos v-model="filtros" />
      <EstadoVacio
        v-if="!visibles.length"
        :icono="SearchX"
        titulo="Ningún puesto coincide"
        descripcion="Pruebe con otro texto, otro tipo de pago o active «Ver inactivos»."
      />
      <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
        <li v-for="puesto in visibles" :key="puesto.id">
          <TarjetaDeRegistro
            :titulo="puesto.nombre"
            :detalles="detallesDeLaTarjeta(puesto, verMontos)"
            permiso="planilla.puestos.editar"
            :inactivo="!puesto.activo"
            :insignia="NOMBRES_CORTOS_DE_TIPO_DE_PAGO[puesto.tipoDePago]"
            :destino="{ name: 'planilla.puestos.ficha', params: { puestoId: puesto.id } }"
          />
        </li>
      </ul>
    </template>

    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar puestos"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
