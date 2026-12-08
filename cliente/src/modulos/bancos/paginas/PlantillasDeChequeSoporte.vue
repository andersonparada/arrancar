<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDePlantillaDeSoporte from '../componentes/plantillas-de-cheque/TarjetaDePlantillaDeSoporte.vue';
import VentanaDeBaseNueva from '../componentes/plantillas-de-cheque/VentanaDeBaseNueva.vue';
import VentanaDeEstadoDePlantilla from '../componentes/plantillas-de-cheque/VentanaDeEstadoDePlantilla.vue';
import type { AccionDeEstado } from '../composables/plantillas-de-cheque/historia-de-plantillas';
import { usarPlantillasDeSoporte } from '../composables/plantillas-de-cheque/usar-plantillas-de-soporte';
import type { PlantillaDeSoporte } from '../servicios/tipos-de-plantillas-de-soporte';
import { VENTANAS_BANCOS } from '../textos';

/** Soporte → Plantillas de cheque: las bases de la instalación, sin empresa activa. */
const ventana = VENTANAS_BANCOS.plantillasDeCheque;
const { bases, cargando, estado, nueva } = usarPlantillasDeSoporte();

const pedir = (accion: AccionDeEstado, base: PlantillaDeSoporte): void =>
  estado.abrir({ accion, clave: base.clave, nombre: base.ultima.nombre, uso: base.uso });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase :icono="Plus" @click="nueva.abrir">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!bases.length"
      :icono="Inbox"
      titulo="No hay bases de cheque"
      descripcion="Las cuatro de fábrica las siembra la migración de Bancos. Si no aparecen, revise que la base de datos esté migrada."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="base in bases" :key="base.clave">
        <TarjetaDePlantillaDeSoporte
          :base="base"
          @inactivar="pedir('inactivar', base)"
          @reactivar="pedir('reactivar', base)"
          @de-fabrica="pedir('de-fabrica', base)"
        />
      </li>
    </ul>

    <VentanaDeEstadoDePlantilla
      v-if="estado.pedido"
      v-model:motivo="estado.motivo"
      :abierta="true"
      :accion="estado.pedido.accion"
      :resumen="estado.resumen()"
      :errores="estado.errores"
      :enviando="estado.enviando"
      @cerrar="estado.cerrar"
      @confirmar="estado.confirmar"
    />
    <VentanaDeBaseNueva
      v-model="nueva.edicion.value"
      :errores="nueva.errores.value"
      :enviando="nueva.enviando.value"
      :bases="bases"
      @cerrar="nueva.cerrar"
      @guardar="nueva.guardar"
    />
  </div>
</template>
