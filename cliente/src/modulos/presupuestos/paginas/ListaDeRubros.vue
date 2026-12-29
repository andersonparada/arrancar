<script setup lang="ts">
import { Inbox, Link2, Plus } from 'lucide-vue-next';
import { propsDeVacio } from '@/modulos/core/ayuda/vacio-de-lista';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeOrigenes from '../componentes/rubros/VentanaDeOrigenes.vue';
import VentanaDeRubro from '../componentes/rubros/VentanaDeRubro.vue';
import { detallesDeRubro } from '../composables/rubros/detalles-de-rubro';
import { tituloParaRubro } from '../composables/rubros/origenes';
import { usarOrigenes } from '../composables/rubros/usar-origenes';
import { usarRubros } from '../composables/rubros/usar-rubros';
import { AYUDA_PRESUPUESTOS, VACIOS_PRESUPUESTOS } from '../ayuda';
import type { MedidaDeRubro } from '../servicios/rubros.api';
import { VENTANAS_PRESUPUESTOS } from '../textos';

const ventana = VENTANAS_PRESUPUESTOS.rubros;
const sesion = usarSesion();
const PERMISOS_DE_INTERCAMBIO = { importar: 'presupuestos.rubros.importar', exportar: 'presupuestos.rubros.exportar' };
const { registros, cargando, intercambio, edicion, enviando, errores, abrir, guardar } = usarRubros();
const origenes = usarOrigenes();
const tituloOrigenes = (mide: MedidaDeRubro) =>
  tituloParaRubro(mide, {
    cuentas: sesion.moduloActivo('contabilidad'),
    conceptos: sesion.moduloActivo('libro-de-compras'),
  });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :ayuda="AYUDA_PRESUPUESTOS.rubros">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'presupuestos.rubros.crear'" :icono="Plus" @click="abrir(undefined, registros)">
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando && !registros.length" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      v-bind="propsDeVacio(VACIOS_PRESUPUESTOS.rubros, sesion.puede('presupuestos.rubros.crear'))"
      @accion="abrir(undefined, registros)"
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="registro.nombre"
          :detalles="detallesDeRubro(registro)"
          permiso="presupuestos.rubros.editar"
          :inactivo="!registro.activo"
          @editar="abrir(registro)"
        >
          <template #acciones-extra>
            <span v-if="tituloOrigenes(registro.mide)" v-permiso="'presupuestos.rubros.editar'">
              <BotonBase variante="fantasma" pequeno :icono="Link2" @click="origenes.abrir(registro)">
                {{ tituloOrigenes(registro.mide) }}
              </BotonBase>
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <VentanaDeRubro
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeOrigenes
      :model-value="origenes.estado"
      :enviando="origenes.enviando.value"
      :con-siembras="sesion.moduloActivo('cultivos')"
      @cerrar="origenes.cerrar"
      @guardar="origenes.guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar rubros"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
