<script setup lang="ts">
import { FileSignature, Plus, SearchX } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import EtiquetasDeContrato from '../componentes/contratos/EtiquetasDeContrato.vue';
import FiltrosDeContratos from '../componentes/contratos/FiltrosDeContratos.vue';
import { nombreDeContrato, resumenDeContrato } from '../composables/contratos/detalles-de-contrato';
import { usarContratos } from '../composables/contratos/usar-contratos';
import { VENTANAS_PARCELAS } from '../textos';

const ventana = VENTANAS_PARCELAS.contratos;
const PERMISOS_DE_INTERCAMBIO = { importar: 'parcelas.contratos.importar', exportar: 'parcelas.contratos.exportar' };
const router = useRouter();
const lista = usarContratos();
const { filtros, contratos, cargando, intercambio } = lista;
const nuevo = () => router.push({ name: 'parcelas.contratos.nuevo' });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'parcelas.contratos.crear'" :icono="Plus" @click="nuevo">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>

    <FiltrosDeContratos
      v-model="filtros"
      :localidades="lista.localidadesConocidas.value"
      :hay-filtros="lista.hayFiltros.value"
      @limpiar="lista.limpiarFiltros"
    />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!contratos.length && lista.hayFiltros.value"
      :icono="SearchX"
      titulo="Ningún contrato coincide"
      descripcion="Pruebe con otro estado o con menos filtros: los terminados y anulados solo se ven si los pide."
    >
      <BotonBase variante="secundario" @click="lista.limpiarFiltros">Volver a los vigentes</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="!contratos.length"
      :icono="FileSignature"
      titulo="Todavía no hay contratos de tenencia"
      descripcion="Registre cada arrendamiento, usufructo, comodato o aparcería, recibido u otorgado, con su renta, su vigencia y si está inscrito. Puede importarlos de un Excel."
    >
      <BotonBase v-permiso="'parcelas.contratos.crear'" :icono="Plus" @click="nuevo">{{ ventana.nuevo }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="contrato in contratos" :key="contrato.id">
        <TarjetaDeRegistro
          :titulo="`${nombreDeContrato(contrato)} · ${contrato.contraparte}`"
          :detalles="resumenDeContrato(contrato)"
          permiso="parcelas.contratos.editar"
          :destino="{ name: 'parcelas.contratos.ficha', params: { contratoId: contrato.id } }"
        >
          <template #destacado><EtiquetasDeContrato :contrato="contrato" /></template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar contratos"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
