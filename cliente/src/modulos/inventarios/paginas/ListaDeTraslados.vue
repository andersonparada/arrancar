<script setup lang="ts">
import { FileText, PackageCheck, Plus, Truck } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeTraslados from '../componentes/traslados/FiltrosDeTraslados.vue';
import VentanaDeRecepcionDeTraslado from '../componentes/traslados/VentanaDeRecepcionDeTraslado.vue';
import { detallesDeLaTarjetaDeTraslado, tituloDeTraslado } from '../composables/traslados/detalles-de-traslado';
import { estaPorRecibir, marcaDelTraslado } from '../composables/traslados/filtros-de-traslados';
import { usarListaDeTraslados } from '../composables/traslados/usar-lista-de-traslados';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.traslados;
const router = useRouter();
const { filtros, traslados, cargando, referencias, recepcion, hayFiltros, limpiar } = usarListaDeTraslados();
const verBoleta = (documentoId: string) =>
  router.push({ name: 'inventarios.traslados.ficha', params: { documentoId } });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-permiso="'inventarios.traslados.crear'"
        :icono="Plus"
        @click="router.push({ name: 'inventarios.traslados.nuevo' })"
      >
        Nuevo traslado
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeTraslados
      v-model="filtros"
      :opciones-de-bodegas="referencias.opcionesDeBodegas.value"
      :con-bodegas="referencias.hayBodegas"
    />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!traslados.length"
      :icono="Truck"
      :titulo="hayFiltros ? 'Ningún traslado coincide con los filtros' : 'No hay traslados por recibir'"
      :descripcion="
        hayFiltros
          ? 'Pruebe con otra situación, otras bodegas u otras fechas.'
          : 'Cuando una bodega le envíe mercadería, aparecerá aquí para recibirla. También puede registrar un traslado nuevo.'
      "
    >
      <BotonBase v-if="hayFiltros" variante="secundario" @click="limpiar">Volver a «por recibir»</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="traslado in traslados" :key="traslado.id">
        <TarjetaDeRegistro
          :titulo="tituloDeTraslado(traslado)"
          :detalles="detallesDeLaTarjetaDeTraslado(traslado)"
          permiso="inventarios.existencias.ver"
          sin-editar
          :insignia="marcaDelTraslado(traslado)"
        >
          <template #acciones-extra>
            <BotonBase variante="fantasma" pequeno :icono="FileText" @click="verBoleta(traslado.id)">
              Ver boleta
            </BotonBase>
            <span v-if="estaPorRecibir(traslado)" v-permiso="'inventarios.traslados.recibir'" class="contents">
              <BotonBase
                pequeno
                :icono="PackageCheck"
                @click="
                  recepcion.abrir({
                    documentoId: traslado.id,
                    numero: traslado.numero,
                    destino: traslado.bodegaDeDestinoNombre ?? 'la bodega de destino',
                  })
                "
              >
                Recibir
              </BotonBase>
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <VentanaDeRecepcionDeTraslado
      v-model="recepcion.edicion.value"
      :titulo="`Recibir traslado n.º ${recepcion.traslado.value?.numero ?? ''}`"
      :resumen="recepcion.resumen.value"
      :enviando="recepcion.enviando.value"
      :errores="recepcion.errores.value"
      @cerrar="recepcion.cerrar"
      @guardar="recepcion.guardar"
    />
  </div>
</template>
