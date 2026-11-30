<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import AccionesDePartida from '../componentes/AccionesDePartida.vue';
import DatosDeLaPartida from '../componentes/DatosDeLaPartida.vue';
import LineasDeLaPartida from '../componentes/LineasDeLaPartida.vue';
import RespaldoDePartida from '../componentes/RespaldoDePartida.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import { nombreDePartida, TONOS_DE_ESTADO } from '../composables/estado-de-partida';
import { usarAccionesDePartida } from '../composables/usar-acciones-de-partida';
import { usarFichaDePartida } from '../composables/usar-ficha-de-partida';
import { ESTADOS_DE_PARTIDA } from '../textos';

const props = defineProps<{ partidaId: string }>();
const router = useRouter();
const { partida, cargando, acciones, cargar } = usarFichaDePartida(props.partidaId);
const a = usarAccionesDePartida(partida, cargar);
const volver = { texto: 'Volver a las partidas', ruta: { name: 'contabilidad.partidas' } };
const irA = (nombre: string, id: string): unknown => router.push({ name: nombre, params: { partidaId: id } });
</script>

<template>
  <FichaNoEncontrada v-if="!cargando && !partida" titulo="Partida no encontrada" :volver="volver" />
  <div v-else-if="partida && acciones" class="space-y-4">
    <EncabezadoPagina :titulo="nombreDePartida(partida)" :volver="volver">
      <InsigniaBase :tono="TONOS_DE_ESTADO[partida.estado]">{{ ESTADOS_DE_PARTIDA[partida.estado] }}</InsigniaBase>
      <AccionesDePartida
        :acciones="acciones"
        :ocupado="a.enviando.value"
        @editar="irA('contabilidad.partidas.editar', partida.id)"
        @enviar="a.pasarPor('enviar')"
        @contabilizar="a.pasarPor('contabilizar')"
        @aprobar="a.pasarPor('aprobar')"
        @devolver="a.pasarPor('devolver')"
        @reversar="a.motivoPedido.value = 'reversar'"
        @anular="a.motivoPedido.value = 'anular'"
        @eliminar="a.eliminar"
      />
    </EncabezadoPagina>

    <DatosDeLaPartida :partida="partida" />
    <p v-if="partida.reversaDeId" class="text-sm">
      Esta partida revierte a otra.
      <BotonBase variante="fantasma" pequeno @click="irA('contabilidad.partidas.ficha', partida.reversaDeId)">
        Ver la original
      </BotonBase>
    </p>
    <p v-if="partida.reversadaPorId" class="text-sm">
      Esta partida ya fue reversada.
      <BotonBase variante="fantasma" pequeno @click="irA('contabilidad.partidas.ficha', partida.reversadaPorId)">
        Ver la reversa
      </BotonBase>
    </p>
    <RespaldoDePartida
      :tiene-archivo="partida.tieneArchivoDeRespaldo"
      :puede-adjuntar="acciones.respaldo"
      :ocupado="a.enviando.value"
      @ver="a.abrirRespaldo"
      @subir="a.subirRespaldo"
    />
    <LineasDeLaPartida :lineas="partida.lineas" :total-debe="partida.total" :total-haber="partida.total" />
    <VentanaDeMotivo
      :pedido="a.motivoPedido.value"
      :nombre="nombreDePartida(partida)"
      :enviando="a.enviando.value"
      :errores="a.errores.value"
      @cerrar="a.motivoPedido.value = null"
      @confirmar="a.confirmarMotivo"
    />
  </div>
</template>
