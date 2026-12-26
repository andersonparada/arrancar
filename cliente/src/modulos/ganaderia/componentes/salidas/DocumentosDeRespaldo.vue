<script setup lang="ts">
import { FilePlus, Trash2 } from 'lucide-vue-next';
import { reactive } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_CLASE_DE_DOCUMENTO } from '../../composables/salidas/textos-de-salidas';
import type { usarDocumentosDeRespaldo } from '../../composables/salidas/usar-documentos-de-respaldo';
import type { DocumentoDeRespaldo } from '../../servicios/documentos-de-respaldo.api';
import ArchivoProtegido from '../archivos/ArchivoProtegido.vue';
import VentanaDeDocumento from './VentanaDeDocumento.vue';

/**
 * Los papeles que respaldan un registro (guía, acta, informe…) con el botón para agregar y quitar. Quien no tiene
 * `permisoEscribir` solo los ve. `ayuda` dice qué papel conviene según el caso.
 */
const props = defineProps<{
  documentos: DocumentoDeRespaldo[];
  permisoEscribir: string;
  controlador: ReturnType<typeof usarDocumentosDeRespaldo>;
  ayuda?: string;
  /** Un registro anulado no admite más papeles. */
  cerrado?: boolean;
  /** Cuando la lista ya está dentro de una ventana. */
  dentroDeVentana?: boolean;
}>();
const c = reactive(props.controlador);
</script>

<template>
  <TarjetaBase>
    <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-semibold">Papeles de respaldo</h2>
      <BotonBase
        v-if="!cerrado"
        v-permiso="permisoEscribir"
        variante="secundario"
        pequeno
        :icono="FilePlus"
        @click="c.abrir"
      >
        Agregar un papel
      </BotonBase>
    </div>
    <p v-if="ayuda" class="mb-2 text-sm text-tierra-600 dark:text-tierra-300">{{ ayuda }}</p>
    <p v-if="!documentos.length" class="text-sm text-tierra-500">Todavía no hay papeles guardados.</p>
    <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="documento in documentos" :key="documento.id" class="space-y-1.5 py-2.5">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="font-medium break-words">
              {{ NOMBRES_DE_CLASE_DE_DOCUMENTO[documento.clase] }} {{ documento.numero }}
            </p>
            <p class="text-sm break-words text-tierra-600 dark:text-tierra-300">
              {{ formatearFecha(documento.fecha) }} · {{ documento.emitidoPor }}
            </p>
          </div>
          <BotonBase
            v-if="!cerrado"
            v-permiso="permisoEscribir"
            variante="fantasma"
            pequeno
            :icono="Trash2"
            :aria-label="`Quitar ${NOMBRES_DE_CLASE_DE_DOCUMENTO[documento.clase]} ${documento.numero}`"
            @click="c.quitar(documento)"
          >
            Quitar
          </BotonBase>
        </div>
        <ArchivoProtegido
          nombre="el archivo"
          :contexto="`${NOMBRES_DE_CLASE_DE_DOCUMENTO[documento.clase]} ${documento.numero}`"
          :tiene="documento.archivoId !== null"
          :direccion="c.direccion(documento)"
          :permiso="permisoEscribir"
          :puede-subir="!cerrado"
          :enviando="c.enCurso === documento.id"
          @subir="c.subirArchivo(documento.id, $event)"
        />
      </li>
    </ul>
    <VentanaDeDocumento
      v-model="c.edicion"
      :errores="c.errores"
      :enviando="c.enviando"
      :ayuda="ayuda"
      :encima="dentroDeVentana"
      @cerrar="c.edicion.abierta = false"
      @guardar="c.guardar"
    />
  </TarjetaBase>
</template>
