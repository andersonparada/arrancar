<script setup lang="ts">
import { Ban, FileClock, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import PaginacionDeCobros from '../componentes/cobros/PaginacionDeCobros.vue';
import { detallesDeCastigo, tituloDeCastigo } from '../composables/castigos/fichas-de-castigo';
import { usarCastigos } from '../composables/castigos/usar-castigos';
import { VENTANAS_DE_CASTIGOS as TEXTOS } from '../textos-de-castigos';

/** Las deudas castigadas, con lo recuperado de cada una. */
const lista = usarCastigos();
const ESTADOS = [
  { valor: '' as const, texto: 'Todos los estados' },
  { valor: 'vigente' as const, texto: 'Vigentes' },
  { valor: 'anulado' as const, texto: 'Anulados' },
];
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="TEXTOS.titulo" :descripcion="TEXTOS.descripcion">
      <BotonBase
        v-permiso="'cuentas-por-cobrar.documentos.ver'"
        variante="secundario"
        :icono="FileClock"
        @click="$router.push({ name: 'cuentas-por-cobrar.documentos' })"
      >
        Ir a Por cobrar
      </BotonBase>
    </EncabezadoPagina>
    <div class="mb-4 grid gap-3 sm:grid-cols-2">
      <CampoSelector v-model="lista.filtros.clienteId" etiqueta="Cliente" :opciones="lista.clientes.value" />
      <CampoSelector v-model="lista.filtros.estado" etiqueta="Estado" :opciones="ESTADOS" />
    </div>
    <p v-if="lista.cargando.value && lista.filas.value.length === 0" class="text-sm text-tierra-500" role="status">
      Cargando…
    </p>
    <EstadoVacio
      v-else-if="lista.fallo.value"
      :icono="RefreshCw"
      titulo="No se pudo traer la lista"
      descripcion="Revise su conexión e inténtelo de nuevo."
    >
      <BotonBase variante="secundario" @click="lista.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="lista.filas.value.length === 0"
      :icono="Ban"
      titulo="No hay castigos"
      descripcion="Para dar una deuda por incobrable, abra la factura en Por cobrar o en el estado de cuenta y use «Castigar»."
    />
    <template v-else>
      <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3" :aria-busy="lista.cargando.value">
        <li v-for="castigo in lista.filas.value" :key="castigo.id">
          <TarjetaDeRegistro
            :titulo="tituloDeCastigo(castigo)"
            :detalles="detallesDeCastigo(castigo)"
            permiso="cuentas-por-cobrar.castigos.ver"
            :insignia="castigo.estado === 'vigente' ? undefined : 'Anulado'"
            :destino="{ name: 'cuentas-por-cobrar.castigos.ficha', params: { id: castigo.id } }"
            solo-lectura
          />
        </li>
      </ul>
      <PaginacionDeCobros
        v-model="lista.pagina.value"
        :paginas="lista.paginas.value"
        :limite="lista.limite"
        :total="lista.total.value"
      />
    </template>
  </div>
</template>
