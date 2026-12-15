<script setup lang="ts">
import { Ban, Wheat } from 'lucide-vue-next';
import { reactive } from 'vue';
import { useRoute } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeAnulacionDeSuministro from '../componentes/suministros/VentanaDeAnulacionDeSuministro.vue';
import VentanaDeSuministro from '../componentes/suministros/VentanaDeSuministro.vue';
import { detallesDeSuministro, tituloDeSuministro } from '../composables/suministros/detalles-de-suministro';
import { usarSuministros } from '../composables/suministros/usar-suministros';
import { VENTANAS_GANADERIA } from '../textos';

const ventana = VENTANAS_GANADERIA.suministros;
const loteDeLaRuta = useRoute().query.loteId;
const s = usarSuministros(typeof loteDeLaRuta === 'string' ? loteDeLaRuta : null);
const dar = reactive(s.ventana);
const anular = reactive(s.anulacion);
const filtro = reactive(s.filtro);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'ganaderia.suministros.crear'" :icono="Wheat" @click="dar.abrir(filtro.loteId)">
        Dar alimento
      </BotonBase>
    </EncabezadoPagina>

    <div class="mb-4 max-w-xs">
      <CampoSelector v-model="filtro.loteId" etiqueta="Lote" :opciones="s.opcionesDelFiltro.value" />
    </div>

    <p v-if="s.cargando.value && !s.registros.value.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!s.registros.value.length"
      :icono="Wheat"
      titulo="Todavía no hay alimento registrado"
      descripcion="Cada vez que dé alimento a un lote, anótelo aquí: sale de la bodega y queda para calcular cuánto come el lote."
    >
      <BotonBase v-permiso="'ganaderia.suministros.crear'" :icono="Wheat" @click="dar.abrir(filtro.loteId)">
        Dar alimento
      </BotonBase>
    </EstadoVacio>
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="suministro in s.registros.value" :key="suministro.id">
        <TarjetaDeRegistro
          :titulo="tituloDeSuministro(suministro)"
          :detalles="detallesDeSuministro(suministro, dar.referencias.nombreDeBodega(suministro.bodegaId))"
          permiso="ganaderia.suministros.anular"
          :insignia="suministro.estado === 'anulado' ? 'Anulado' : undefined"
          sin-editar
        >
          <template v-if="suministro.estado === 'vigente'" #acciones-extra>
            <span v-permiso="'ganaderia.suministros.anular'" class="contents">
              <BotonBase variante="fantasma" pequeno :icono="Ban" @click="anular.abrir(suministro)">Anular</BotonBase>
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <VentanaDeSuministro
      v-model="dar.edicion"
      :lotes="s.opcionesParaDar.value"
      :bodegas="dar.bodegas"
      :alimentos="dar.alimentos"
      :resumen="dar.resumen"
      :puede-elegir="dar.referencias.puedeDescontar && dar.referencias.puedeVerExistencias"
      :errores="dar.errores"
      :enviando="dar.enviando"
      @cerrar="dar.edicion.abierta = false"
      @guardar="dar.guardar"
    />
    <VentanaDeAnulacionDeSuministro
      v-model="anular.edicion"
      :errores="anular.errores"
      :enviando="anular.enviando"
      @cerrar="anular.edicion.abierta = false"
      @guardar="anular.guardar"
    />
  </div>
</template>
