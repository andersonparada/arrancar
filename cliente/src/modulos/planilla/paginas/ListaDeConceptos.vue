<script setup lang="ts">
import { Inbox, Plus, SearchX } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeConceptos from '../componentes/conceptos/FiltrosDeConceptos.vue';
import { detallesDeConcepto, marcasDeConcepto } from '../composables/conceptos/detalles-de-concepto';
import { usarConceptos } from '../composables/conceptos/usar-conceptos';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.conceptos;
const PERMISOS_DE_INTERCAMBIO = { importar: 'planilla.conceptos.importar', exportar: 'planilla.conceptos.exportar' };
const router = useRouter();
const { registros, visibles, filtros, cargando, intercambio, eliminar } = usarConceptos();
const irA = (conceptoId: string) => router.push({ name: 'planilla.conceptos.editar', params: { conceptoId } });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase
        v-permiso="'planilla.conceptos.crear'"
        :icono="Plus"
        @click="router.push({ name: 'planilla.conceptos.nuevo' })"
      >
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay conceptos"
      descripcion="Los de ley aparecen al abrir esta pantalla; cree los propios (bonos, descuentos) con «Nuevo concepto»."
    />
    <template v-else>
      <FiltrosDeConceptos v-model="filtros" />
      <EstadoVacio
        v-if="!visibles.length"
        :icono="SearchX"
        titulo="Ningún concepto coincide"
        descripcion="Pruebe con otro texto, otro tipo o active «Ver inactivos»."
      />
      <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
        <li v-for="concepto in visibles" :key="concepto.id">
          <TarjetaDeRegistro
            :titulo="`${concepto.codigo} · ${concepto.nombre}`"
            :detalles="detallesDeConcepto(concepto)"
            permiso="planilla.conceptos.editar"
            permiso-eliminar="planilla.conceptos.eliminar"
            :inactivo="!concepto.activo"
            :eliminable="concepto.claveDeSistema === null"
            @editar="irA(concepto.id)"
            @eliminar="eliminar(concepto)"
          >
            <template #destacado>
              <span class="mt-1 flex flex-wrap gap-1">
                <InsigniaBase v-for="marca in marcasDeConcepto(concepto)" :key="marca.texto" :tono="marca.tono">{{
                  marca.texto
                }}</InsigniaBase>
              </span>
            </template>
          </TarjetaDeRegistro>
        </li>
      </ul>
    </template>

    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar conceptos"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
