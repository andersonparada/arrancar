<script setup lang="ts">
import { reactive } from 'vue';
import { Flag } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import ActividadesDeLaManga from '../componentes/manga/ActividadesDeLaManga.vue';
import CapturaDeManga from '../componentes/manga/CapturaDeManga.vue';
import CapturaDeSerie from '../componentes/manga/CapturaDeSerie.vue';
import HechosDeLaManga from '../componentes/manga/HechosDeLaManga.vue';
import PendientesDeLaManga from '../componentes/manga/PendientesDeLaManga.vue';
import PesadasDeLaManga from '../componentes/manga/PesadasDeLaManga.vue';
import PreparacionDeManga from '../componentes/manga/PreparacionDeManga.vue';
import ResumenDeLaManga from '../componentes/manga/ResumenDeLaManga.vue';
import { textosDePendientes } from '../composables/reproduccion/pendientes-de-la-manga';
import { usarManga } from '../composables/pesos/usar-manga';
import { definicionDe, notaDeDeshacer } from '../composables/reproduccion/actividades-de-manga';
import { VENTANAS_GANADERIA } from '../textos';

/** La Manga: preparar la jornada de una actividad, capturar animal por animal («Siguiente») y terminar con el resumen. */
const m = usarManga();
const preparacion = reactive(m.preparacion);
const captura = reactive(m.captura);
const serie = reactive(m.serie);
const ventana = VENTANAS_GANADERIA.manga;
const mostrar = (kilos: number): string => captura.unidad.mostrar(kilos);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-if="m.fase.value === 'capturando'" variante="secundario" :icono="Flag" @click="m.terminar">
        Terminar la manga
      </BotonBase>
    </EncabezadoPagina>
    <ActividadesDeLaManga v-if="m.fase.value === 'preparando'" actual="pesaje" />

    <p
      v-if="m.fase.value === 'preparando' && !preparacion.puedeAbrir"
      role="alert"
      class="rounded-lg border border-trigo-300 p-3 text-sm text-tierra-700 dark:text-tierra-200"
    >
      Su rol no puede abrir una manga: falta el permiso «Crear jornadas». Pídaselo al administrador.
    </p>
    <PreparacionDeManga
      v-else-if="m.fase.value === 'preparando'"
      v-model="preparacion.edicion"
      :actividades="preparacion.actividades"
      :fincas="preparacion.fincas"
      :lotes="preparacion.opcionesDeLotes"
      :puede-elegir-lote="preparacion.puedeElegirLote"
      :errores="preparacion.errores"
      :enviando="preparacion.enviando"
      :falta="preparacion.falta"
      @abrir="preparacion.abrir"
    />

    <template v-else-if="m.jornada.value">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        <strong>{{ definicionDe(m.jornada.value.actividad).texto }}</strong> · {{ m.jornada.value.localidadNombre
        }}<template v-if="m.jornada.value.loteNombre"> · lote {{ m.jornada.value.loteNombre }}</template> ·
        {{ formatearFecha(m.jornada.value.fecha) }} · {{ m.jornada.value.responsable }}
      </p>

      <ResumenDeLaManga
        v-if="m.fase.value === 'terminada'"
        :texto="m.textoFinal.value"
        :nombre-del-lote="m.jornada.value.loteNombre"
        :pendientes="m.pendientes.value"
        :titulo="textosDePendientes(m.jornada.value.actividad).titulo"
        :vacio="textosDePendientes(m.jornada.value.actividad).vacio"
        @nueva="m.nueva"
      />
      <template v-else>
        <CapturaDeManga
          v-if="m.jornada.value.actividad === 'pesaje'"
          v-model:texto="captura.texto"
          v-model:peso="captura.peso"
          v-model:metodo="captura.metodo"
          :captura="captura"
        />
        <CapturaDeSerie
          v-else
          v-model:texto="serie.texto"
          v-model:edicion="serie.edicion"
          :captura="serie"
          :unidad="captura.unidad.unidad"
        />
        <PendientesDeLaManga
          v-if="m.pendientes.value"
          :pendientes="m.pendientes.value"
          :titulo="textosDePendientes(m.jornada.value.actividad).titulo"
          :vacio="textosDePendientes(m.jornada.value.actividad).vacio"
          @elegir="m.jornada.value.actividad === 'pesaje' ? captura.elegir($event) : serie.elegir($event)"
        />
        <PesadasDeLaManga
          v-if="m.jornada.value.actividad === 'pesaje'"
          :pesadas="captura.pesadas"
          :mostrar="mostrar"
          :promedio-kg="m.resumen.value.promedioKg"
          @deshacer="captura.deshacer"
        />
        <HechosDeLaManga
          v-else
          titulo="Registrados en esta manga"
          :hechos="serie.hechos"
          :sin-deshacer="notaDeDeshacer(m.jornada.value.actividad)"
          @deshacer="serie.deshacer"
        />
      </template>
    </template>
  </div>
</template>
