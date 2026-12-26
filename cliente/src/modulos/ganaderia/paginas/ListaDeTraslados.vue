<script setup lang="ts">
import { ArrowRightLeft, Ban, Paperclip, Truck } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeAnulacionDeTraslado from '../componentes/traslados/VentanaDeAnulacionDeTraslado.vue';
import VentanaDePapelesDeTraslado from '../componentes/traslados/VentanaDePapelesDeTraslado.vue';
import { usarPapelesDeTraslado } from '../composables/traslados/usar-papeles-de-traslado';
import { detallesDeTraslado, numeroDeTraslado } from '../composables/traslados/detalles-de-traslado';
import { usarTraslados } from '../composables/traslados/usar-traslados';
import { VENTANAS_GANADERIA } from '../textos';

const ventana = VENTANAS_GANADERIA.traslados;
const router = useRouter();
const { filtro, registros, cargando, edicion, enviando, errores, abrir, guardar } = usarTraslados();
const papeles = usarPapelesDeTraslado();
const { traslado: conPapeles, documentos } = papeles;
const ESTADOS = [
  { valor: null, texto: 'Todos' },
  { valor: 'vigente' as const, texto: 'Vigentes' },
  { valor: 'anulado' as const, texto: 'Anulados' },
];
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-permiso="'ganaderia.traslados.crear'"
        :icono="ArrowRightLeft"
        @click="router.push({ name: 'ganaderia.mover' })"
      >
        {{ VENTANAS_GANADERIA.mover.titulo }}
      </BotonBase>
    </EncabezadoPagina>

    <div class="mb-4 max-w-xs">
      <CampoSelector v-model="filtro.estado" etiqueta="Estado" :opciones="ESTADOS" />
    </div>

    <p v-if="cargando && !registros.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Truck"
      titulo="Todavía no hay traslados"
      descripcion="Cada vez que mueva animales de potrero o de finca, el movimiento queda aquí con su número."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="traslado in registros" :key="traslado.id">
        <TarjetaDeRegistro
          :titulo="`Traslado ${numeroDeTraslado(traslado)}`"
          :detalles="detallesDeTraslado(traslado)"
          permiso="ganaderia.traslados.anular"
          :insignia="
            traslado.estado === 'anulado' ? 'Anulado' : traslado.clase === 'entre_fincas' ? 'Entre fincas' : undefined
          "
          sin-editar
        >
          <template #acciones-extra>
            <BotonBase variante="fantasma" pequeno :icono="Paperclip" @click="papeles.abrir(traslado)">
              Papeles
            </BotonBase>
            <span v-if="traslado.estado === 'vigente'" v-permiso="'ganaderia.traslados.anular'" class="contents">
              <BotonBase variante="fantasma" pequeno :icono="Ban" @click="abrir(traslado)">Anular</BotonBase>
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <VentanaDePapelesDeTraslado
      :traslado="conPapeles"
      :documentos="documentos"
      :controlador="papeles.controlador"
      @cerrar="papeles.cerrar"
    />
    <VentanaDeAnulacionDeTraslado
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
  </div>
</template>
