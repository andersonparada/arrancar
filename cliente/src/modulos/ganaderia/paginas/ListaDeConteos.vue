<script setup lang="ts">
import { reactive } from 'vue';
import { ClipboardCheck, Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeConteoNuevo from '../componentes/conteos/VentanaDeConteoNuevo.vue';
import { usarAperturaDeConteo } from '../composables/conteos/usar-apertura-de-conteo';
import { usarConteos } from '../composables/conteos/usar-conteos';
import {
  detallesDeConteo,
  NOMBRES_DE_ESTADO_DE_CONTEO,
  OPCIONES_DE_ESTADO_DE_CONTEO,
  tituloDeConteo,
} from '../composables/conteos/textos-de-conteos';
import { VENTANAS_GANADERIA } from '../textos';

/** Los conteos físicos del hato: abrir uno, seguir uno abierto o ver cómo quedó contra el sistema. */
const l = usarConteos();
const filtro = reactive(l.filtro);
const router = useRouter();
const apertura = reactive(
  usarAperturaDeConteo(l.fincasParaAbrir, (conteo) =>
    router.push({ name: 'ganaderia.conteos.ficha', params: { conteoId: conteo.id } }),
  ),
);
const ventana = VENTANAS_GANADERIA.conteos;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'ganaderia.conteos.crear'" :icono="Plus" @click="apertura.abrir">Abrir un conteo</BotonBase>
    </EncabezadoPagina>

    <div class="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CampoSelector v-model="filtro.localidadId" etiqueta="Finca" :opciones="l.fincas.value" />
      <CampoSelector v-model="filtro.estado" etiqueta="Estado" :opciones="OPCIONES_DE_ESTADO_DE_CONTEO" />
      <CampoTexto v-model="filtro.desde" etiqueta="Desde" tipo="date" />
      <CampoTexto
        v-model="filtro.hasta"
        etiqueta="Hasta"
        tipo="date"
        :error="l.rangoAlReves.value ? 'La fecha final es anterior a la inicial.' : undefined"
      />
    </div>

    <p v-if="l.cargando.value && !l.conteos.value.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!l.conteos.value.length"
      :icono="ClipboardCheck"
      :titulo="l.hayFiltros.value ? 'No hay conteos con estos filtros' : 'Todavía no hay conteos'"
      descripcion="Un conteo cuenta las cabezas de una finca en una fecha y las compara con lo que el sistema tenía ese día."
    >
      <BotonBase v-if="!l.hayFiltros.value" v-permiso="'ganaderia.conteos.crear'" :icono="Plus" @click="apertura.abrir">
        Abrir el primer conteo
      </BotonBase>
    </EstadoVacio>
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="conteo in l.conteos.value" :key="conteo.id">
        <TarjetaDeRegistro
          :titulo="tituloDeConteo(conteo)"
          :detalles="detallesDeConteo(conteo)"
          permiso="ganaderia.conteos.ver"
          :insignia="NOMBRES_DE_ESTADO_DE_CONTEO[conteo.estado]"
          :destino="{ name: 'ganaderia.conteos.ficha', params: { conteoId: conteo.id } }"
          sin-editar
        />
      </li>
    </ul>

    <VentanaDeConteoNuevo
      v-model="apertura.edicion"
      :abierta="apertura.abierta"
      :fincas="l.fincasParaAbrir.value"
      :errores="apertura.errores"
      :enviando="apertura.enviando"
      :falta="apertura.falta"
      @cerrar="apertura.abierta = false"
      @guardar="apertura.guardar"
    />
  </div>
</template>
