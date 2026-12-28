<script setup lang="ts">
import { ArrowRightLeft, LockKeyhole, LockKeyholeOpen, LogOut, Pencil, Plus, Trash2, Wheat } from 'lucide-vue-next';
import { reactive } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import SeccionDeCabezas from '../componentes/cabezas/SeccionDeCabezas.vue';
import AvisoDeCapacidad from '../componentes/lotes/AvisoDeCapacidad.vue';
import AnimalesDelLote from '../componentes/lotes/AnimalesDelLote.vue';
import PlanDeLevante from '../componentes/lotes/PlanDeLevante.vue';
import VentanaDeAccionDeLote from '../componentes/lotes/VentanaDeAccionDeLote.vue';
import SeccionDePesosDelLote from '../componentes/pesos/SeccionDePesosDelLote.vue';
import SeleccionDeAnimales from '../componentes/traslados/SeleccionDeAnimales.vue';
import { hoyEnIso } from '../composables/animales/edicion-de-animal';
import { esPorCabezas } from '../composables/cabezas/lotes-por-cabezas';
import { detallesDeLaFicha } from '../composables/lotes/detalles-de-lote';
import { usarFichaDeLote } from '../composables/lotes/usar-ficha-de-lote';
import { VENTANAS_GANADERIA } from '../textos';

const props = defineProps<{ loteId: string }>();

const f = usarFichaDeLote(props.loteId);
const { ficha } = f;
const acciones = reactive(f.acciones);
const volver = { texto: `Volver a ${VENTANAS_GANADERIA.lotes.titulo}`, ruta: { name: 'ganaderia.lotes' } };
</script>

<template>
  <div v-if="ficha" class="space-y-4">
    <EncabezadoPagina :titulo="ficha.nombre" :descripcion="`Lote ${ficha.codigo}`" :volver="volver">
      <InsigniaBase :tono="ficha.estado === 'abierto' ? 'campo' : 'tierra'">
        {{ ficha.estado === 'abierto' ? 'Abierto' : 'Cerrado' }}
      </InsigniaBase>
      <BotonBase v-permiso="'ganaderia.lotes.editar'" variante="secundario" :icono="Pencil" @click="f.editar">
        Corregir
      </BotonBase>
    </EncabezadoPagina>

    <div class="flex flex-wrap gap-2">
      <template v-if="ficha.estado === 'abierto'">
        <BotonBase
          v-if="!esPorCabezas(ficha)"
          v-permiso="'ganaderia.lotes.editar'"
          :icono="Plus"
          @click="acciones.abrir('agregar')"
        >
          Agregar animales
        </BotonBase>
        <BotonBase
          v-if="!esPorCabezas(ficha)"
          v-permiso="'ganaderia.traslados.crear'"
          variante="secundario"
          :icono="ArrowRightLeft"
          @click="f.mover"
        >
          Mover el lote
        </BotonBase>
        <BotonBase
          v-permiso="'ganaderia.lotes.editar'"
          variante="secundario"
          :icono="LockKeyhole"
          @click="acciones.abrir('cerrar')"
        >
          Cerrar lote
        </BotonBase>
      </template>
      <BotonBase
        v-else
        v-permiso="'ganaderia.lotes.editar'"
        variante="secundario"
        :icono="LockKeyholeOpen"
        @click="f.reabrir"
      >
        Reabrir lote
      </BotonBase>
      <BotonBase v-permiso="'ganaderia.suministros.ver'" variante="secundario" :icono="Wheat" @click="f.alimento">
        Alimento del lote
      </BotonBase>
      <BotonBase v-permiso="'ganaderia.lotes.eliminar'" variante="fantasma" :icono="Trash2" @click="f.eliminar">
        Eliminar
      </BotonBase>
    </div>

    <DatosDelRegistro :detalles="detallesDeLaFicha(ficha)" />
    <AvisoDeCapacidad :instalacion="ficha.instalacion" />
    <SeccionDeCabezas v-if="esPorCabezas(ficha)" :key="ficha.id" :lote="ficha" :recargar="f.cargar" />
    <PlanDeLevante :lote="ficha" :hoy="hoyEnIso()" />
    <SeccionDePesosDelLote :lote-id="loteId" :cabezas="ficha.cabezas" :por-cabezas="esPorCabezas(ficha)" />
    <AnimalesDelLote
      v-if="!esPorCabezas(ficha)"
      v-model="acciones.paraSacar"
      :animales="ficha.animales"
      :marcable="ficha.estado === 'abierto'"
    />
    <div v-if="acciones.paraSacar.length" v-permiso="'ganaderia.lotes.editar'" class="sticky bottom-2 flex justify-end">
      <BotonBase :icono="LogOut" @click="acciones.abrir('sacar')">
        Sacar {{ acciones.paraSacar.length }} del lote
      </BotonBase>
    </div>

    <VentanaDeAccionDeLote
      v-if="acciones.textos"
      v-model="acciones.fecha"
      :abierta="acciones.accion !== null"
      :titulo="acciones.textos.titulo"
      :boton="acciones.textos.boton"
      :etiqueta-de-fecha="acciones.textos.fecha"
      :resumen="acciones.resumen"
      :errores="acciones.errores"
      :enviando="acciones.enviando"
      :deshabilitado="acciones.sinNada"
      @cerrar="acciones.cerrarVentana"
      @confirmar="acciones.confirmar"
    >
      <SeleccionDeAnimales
        v-if="acciones.accion === 'agregar'"
        v-model="acciones.paraAgregar"
        :limites="{ localidadId: ficha.localidadId, especie: ficha.especie }"
      />
    </VentanaDeAccionDeLote>
  </div>
  <p v-else-if="f.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Lote" :volver="volver" />
</template>
