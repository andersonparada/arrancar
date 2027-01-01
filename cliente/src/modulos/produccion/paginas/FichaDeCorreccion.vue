<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { Undo2 } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import BoletaDeLaCorreccion from '../componentes/correcciones/BoletaDeLaCorreccion.vue';
import AvisosDeLaCorreccion from '../componentes/correcciones/AvisosDeLaCorreccion.vue';
import CambiosDeLaCorreccion from '../componentes/correcciones/CambiosDeLaCorreccion.vue';
import DatosDeLaCorreccion from '../componentes/correcciones/DatosDeLaCorreccion.vue';
import DecisionDeCorreccion from '../componentes/correcciones/DecisionDeCorreccion.vue';
import VentanaDeCierreDeCorreccion from '../componentes/correcciones/VentanaDeCierreDeCorreccion.vue';
import * as textos from '../composables/correcciones/textos-de-correccion';
import { usarFichaDeCorreccion } from '../composables/correcciones/usar-ficha-de-correccion';
import { direccionDeLaBoleta } from '../servicios/correcciones.api';
import { VENTANAS_PRODUCCION } from '../textos';

const props = defineProps<{ correccionId: string }>();
const f = usarFichaDeCorreccion(props.correccionId);
const { registro, cargando, esMia, decision, errores, enviando, rechazo, cerrando, subiendo } = f;
const usuarioId = usarSesion().usuario?.id;
const volver = {
  texto: `Volver a ${VENTANAS_PRODUCCION.correcciones.titulo}`,
  ruta: { name: 'produccion.correcciones' },
};
</script>

<template>
  <div v-if="registro" class="space-y-4">
    <EncabezadoPagina
      :titulo="textos.tituloDeCorreccion(registro)"
      :descripcion="registro.recetaNombre"
      :volver="volver"
    >
      <div class="flex flex-wrap items-center gap-2">
        <InsigniaBase :tono="textos.TONOS_DE_CORRECCION[registro.estado]">
          {{ textos.ESTADOS_DE_CORRECCION[registro.estado] }}
        </InsigniaBase>
        <InsigniaBase v-for="marca in textos.marcasDe(registro)" :key="marca" tono="rojo">{{ marca }}</InsigniaBase>
      </div>
      <span v-if="registro.estado === 'pedida' && esMia" v-permiso="'produccion.correcciones-de-peso.crear'">
        <BotonBase variante="fantasma" :icono="Undo2" @click="cerrando = 'retirar'">Retirar</BotonBase>
      </span>
    </EncabezadoPagina>
    <AvisosDeLaCorreccion :avisos="registro.avisos" :impedimento="registro.impedimento" />
    <CambiosDeLaCorreccion :renglones="registro.renglones" />
    <DatosDeLaCorreccion :correccion="registro" :usuario-id="usuarioId" />
    <BoletaDeLaCorreccion
      :correccion="registro"
      :direccion="direccionDeLaBoleta(registro.id)"
      :es-mia="esMia"
      :enviando="!!subiendo"
      @subir="f.subirBoleta"
    />
    <RouterLink
      :to="{ name: 'produccion.lotes.ficha', params: { ordenId: registro.ordenId } }"
      class="block text-sm underline"
    >
      Ver el lote n.º {{ registro.ordenNumero }}
    </RouterLink>
    <div v-if="registro.estado === 'pedida'" v-permiso="'produccion.correcciones-de-peso.aprobar'" class="contents">
      <DecisionDeCorreccion
        v-model="decision"
        :correccion="registro"
        :errores="errores"
        :enviando="enviando"
        :rechazo="rechazo"
        @aprobar="f.aprobar"
        @rechazar="cerrando = 'rechazar'"
      />
    </div>
    <VentanaDeCierreDeCorreccion
      :forma="cerrando"
      :enviando="f.cerrandoEnCurso.value"
      :error="f.erroresDeCierre.value.motivo"
      @cerrar="cerrando = null"
      @confirmar="f.cerrar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Corrección de peso" :volver="volver" />
</template>
