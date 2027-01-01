<script setup lang="ts">
import { Ban } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import CompararConOtrosLotes from '../componentes/lotes/CompararConOtrosLotes.vue';
import DetalleDeLote from '../componentes/lotes/DetalleDeLote.vue';
import VentanaDeAnulacionDeLote from '../componentes/lotes/VentanaDeAnulacionDeLote.vue';
import { tituloDelLote } from '../composables/lotes/textos-de-lote';
import { usarFichaDeLote } from '../composables/lotes/usar-ficha-de-lote';
import { VENTANAS_PRODUCCION } from '../textos';

const props = defineProps<{ ordenId: string }>();
const { registro, cargando, anulando, motivo, yaUsado, enviando, errores, anular } = usarFichaDeLote(props.ordenId);
const volver = { texto: `Volver a ${VENTANAS_PRODUCCION.lotes.titulo}`, ruta: { name: 'produccion.lotes' } };
</script>

<template>
  <div v-if="registro" class="space-y-4">
    <EncabezadoPagina :titulo="tituloDelLote(registro)" :descripcion="registro.articuloNombre" :volver="volver">
      <InsigniaBase v-if="registro.estado === 'anulada'" tono="rojo">Anulado</InsigniaBase>
      <span v-else v-permiso="'produccion.ordenes.anular'" class="contents">
        <BotonBase variante="fantasma" :icono="Ban" @click="anulando = true">Anular</BotonBase>
      </span>
    </EncabezadoPagina>
    <CompararConOtrosLotes :lote="registro" />
    <DetalleDeLote :lote="registro" />
    <VentanaDeAnulacionDeLote
      v-model="motivo"
      :abierta="anulando"
      :lote="registro"
      :enviando="enviando"
      :error="errores.motivo"
      :ya-usado="yaUsado"
      @cerrar="anulando = false"
      @guardar="anular"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Lote" :volver="volver" />
</template>
