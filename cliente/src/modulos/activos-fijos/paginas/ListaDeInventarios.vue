<script setup lang="ts">
import { ClipboardList, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeNuevoInventario from '../componentes/inventarios/VentanaDeNuevoInventario.vue';
import {
  detallesDeLaTarjeta,
  ETIQUETAS_DE_ESTADO_DE_INVENTARIO,
  tituloDeInventario,
} from '../composables/inventarios/edicion-de-inventario';
import { usarListaDeInventarios } from '../composables/inventarios/usar-lista-de-inventarios';
import { VENTANAS_ACTIVOS_FIJOS } from '../textos';

const ventana = VENTANAS_ACTIVOS_FIJOS.inventarios;
const { estado, inventarios, cargando, apertura, localidades } = usarListaDeInventarios();
const estados = [
  { valor: null, texto: 'Todos' },
  ...Object.entries(ETIQUETAS_DE_ESTADO_DE_INVENTARIO).map(([valor, texto]) => ({ valor, texto })),
];
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'activos-fijos.inventarios.crear'" :icono="Plus" @click="apertura.abrir">
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <div class="mb-4 max-w-xs">
      <CampoSelector v-model="estado" etiqueta="Estado" :opciones="estados" />
    </div>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!inventarios.length"
      :icono="ClipboardList"
      :titulo="estado ? 'Ningún inventario tiene ese estado' : 'Todavía no hay inventarios físicos'"
      :descripcion="
        estado
          ? 'Pruebe con otro estado.'
          : 'Abra uno para contar los activos de una localidad desde el teléfono y compararlos con la lista del sistema.'
      "
    >
      <BotonBase v-if="estado" variante="secundario" @click="estado = null">Ver todos</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="inventario in inventarios" :key="inventario.id">
        <TarjetaDeRegistro
          :titulo="tituloDeInventario(inventario)"
          :detalles="detallesDeLaTarjeta(inventario)"
          permiso="activos-fijos.inventarios.ver"
          solo-lectura
          :insignia="ETIQUETAS_DE_ESTADO_DE_INVENTARIO[inventario.estado]"
          :destino="{ name: 'activos-fijos.inventarios.inventario', params: { inventarioId: inventario.id } }"
        />
      </li>
    </ul>

    <VentanaDeNuevoInventario
      v-model="apertura.edicion.value"
      :opciones-de-localidad="localidades.opcionesParaAbrir.value"
      :enviando="apertura.enviando.value"
      :errores="apertura.errores.value"
      @cerrar="apertura.edicion.value.abierta = false"
      @guardar="apertura.guardar"
    />
  </div>
</template>
