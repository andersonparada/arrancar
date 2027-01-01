<script setup lang="ts">
import { Ban, Scale } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import CorreccionesDelLote from '../componentes/correcciones/CorreccionesDelLote.vue';
import CompararConOtrosLotes from '../componentes/lotes/CompararConOtrosLotes.vue';
import DetalleDeLote from '../componentes/lotes/DetalleDeLote.vue';
import VentanaDeAnulacionDeLote from '../componentes/lotes/VentanaDeAnulacionDeLote.vue';
import { usarCorreccionesVistas } from '../composables/correcciones/usar-correcciones-vistas';
import { tituloDelLote } from '../composables/lotes/textos-de-lote';
import { usarFichaDeLote } from '../composables/lotes/usar-ficha-de-lote';
import { VENTANAS_PRODUCCION } from '../textos';

const props = defineProps<{ ordenId: string }>();
const { registro, cargando, anulando, motivo, yaUsado, enviando, errores, anular } = usarFichaDeLote(props.ordenId);
const { correcciones, pendientes } = usarCorreccionesVistas(props.ordenId);
const router = useRouter();
const corregir = () => router.push({ name: 'produccion.correcciones.nueva', params: { ordenId: props.ordenId } });
const volver = { texto: `Volver a ${VENTANAS_PRODUCCION.lotes.titulo}`, ruta: { name: 'produccion.lotes' } };
</script>

<template>
  <div v-if="registro" class="space-y-4">
    <EncabezadoPagina :titulo="tituloDelLote(registro)" :descripcion="registro.articuloNombre" :volver="volver">
      <InsigniaBase v-if="registro.estado === 'anulada'" tono="rojo">Anulado</InsigniaBase>
      <template v-else>
        <span v-if="!pendientes.length" v-permiso="'produccion.correcciones-de-peso.crear'" class="contents">
          <BotonBase variante="secundario" :icono="Scale" @click="corregir">Corregir el peso</BotonBase>
        </span>
        <span v-permiso="'produccion.ordenes.anular'" class="contents">
          <BotonBase variante="fantasma" :icono="Ban" @click="anulando = true">Anular</BotonBase>
        </span>
      </template>
    </EncabezadoPagina>
    <CompararConOtrosLotes :lote="registro" />
    <CorreccionesDelLote :correcciones="correcciones" />
    <DetalleDeLote :lote="registro" />
    <VentanaDeAnulacionDeLote
      v-model="motivo"
      :abierta="anulando"
      :lote="registro"
      :enviando="enviando"
      :error="errores.motivo"
      :ya-usado="yaUsado"
      :hay-pendiente="pendientes.length > 0"
      @cerrar="anulando = false"
      @guardar="anular"
      @corregir="corregir"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Lote" :volver="volver" />
</template>
