<script setup lang="ts">
import { FileText, Percent, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeMotivo from '../componentes/compartido/VentanaDeMotivo.vue';
import VentanaDeMargen from '../componentes/mermas/VentanaDeMargen.vue';
import {
  detallesDeMargen,
  ETIQUETAS_DE_ESTADO_DE_MARGEN,
  tituloDeMargen,
} from '../composables/mermas/detalles-de-margen';
import { usarCatalogosDeMargen, usarMargenes } from '../composables/mermas/usar-margenes';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.mermas;
const { margenes, cargando, elegido, anulacion, anular, abrirDictamen, registro } = usarMargenes();
const catalogos = usarCatalogosDeMargen();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'inventarios.mermas.crear'" :icono="Plus" @click="registro.abrir">Registrar</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!margenes.length"
      :icono="Percent"
      titulo="No hay porcentajes de merma"
      descripcion="Sin porcentaje, todo lo que falta en un conteo queda como faltante."
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="margen in margenes" :key="margen.id">
        <TarjetaDeRegistro
          :titulo="tituloDeMargen(margen)"
          :detalles="detallesDeMargen(margen)"
          permiso="inventarios.mermas.anular"
          sin-editar
          :insignia="ETIQUETAS_DE_ESTADO_DE_MARGEN[margen.estado]"
        >
          <template #acciones-extra>
            <BotonBase
              v-if="margen.respaldo === 'dictamen'"
              variante="fantasma"
              pequeno
              :icono="FileText"
              @click="abrirDictamen(margen)"
            >
              Ver dictamen
            </BotonBase>
            <span v-if="margen.estado !== 'anulado'" v-permiso="'inventarios.mermas.anular'" class="contents">
              <BotonBase variante="fantasma" pequeno @click="anular(margen)">Anular</BotonBase>
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <VentanaDeMargen
      v-model="registro.edicion.value"
      :opciones-de-articulos="catalogos.opcionesDeArticulos.value"
      :opciones-de-bodegas="catalogos.opcionesDeBodegas.value"
      :errores="registro.errores.value"
      :enviando="registro.enviando.value"
      @cerrar="registro.edicion.value.abierta = false"
      @guardar="registro.guardar"
    />
    <VentanaDeMotivo
      v-model="anulacion.edicion.value"
      :titulo="elegido ? `Anular ${tituloDeMargen(elegido)}` : 'Anular'"
      resumen="Se anula el porcentaje. Los ajustes ya aprobados no cambian; los que esperan tendrán que volver a calcular su merma."
      texto-del-boton="Anular"
      :enviando="anulacion.enviando.value"
      :errores="anulacion.errores.value"
      @cerrar="anulacion.edicion.value.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
</template>
