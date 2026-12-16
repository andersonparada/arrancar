<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeProteccion } from '../../composables/proteccion/edicion-de-proteccion';
import AvisoSinDatosMedicos from './AvisoSinDatosMedicos.vue';

/** Registrar el aviso de embarazo o lactancia o corregirlo: solo fechas, nunca diagnóstico ni archivos. */
defineProps<{ errores: Record<string, string>; enviando: boolean; mesesPropuestos: number | null }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeProteccion>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Corregir embarazo y lactancia' : 'Registrar embarazo o lactancia'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-proteccion" class="space-y-4" @submit.prevent="emit('guardar')">
      <AvisoSinDatosMedicos />
      <CampoTexto
        v-model="edicion.fechaDeAviso"
        etiqueta="Fecha del aviso a la empresa"
        tipo="date"
        requerido
        ayuda="El día en que la persona avisó. Desde esa fecha corre la protección."
        :error="errores.fechaDeAviso"
      />
      <CampoTexto
        v-model="edicion.fechaDeCertificacion"
        etiqueta="Fecha en que presentó la certificación médica"
        tipo="date"
        ayuda="Solo la fecha. Déjela vacía si todavía no la presenta."
        :error="errores.fechaDeCertificacion"
      />
      <CampoTexto
        v-model="edicion.fechaProbableDeParto"
        etiqueta="Fecha probable del parto"
        tipo="date"
        :error="errores.fechaProbableDeParto"
      />
      <CampoTexto
        v-model="edicion.fechaRealDeParto"
        etiqueta="Fecha real del parto"
        tipo="date"
        ayuda="Anótela cuando ocurra: con ella se propone el fin de la lactancia."
        :error="errores.fechaRealDeParto"
      />
      <CampoTexto
        v-model="edicion.fechaFinDeLactancia"
        etiqueta="Fecha de fin de la lactancia"
        tipo="date"
        :ayuda="
          mesesPropuestos
            ? `Propuesta: ${mesesPropuestos} meses después del parto (CT art. 153). Puede cambiarla.`
            : 'Necesita la fecha real del parto. Escríbala usted si no hay una propuesta.'
        "
        :error="errores.fechaFinDeLactancia"
      />
      <template v-if="edicion.id">
        <CampoTexto
          v-model="edicion.motivo"
          etiqueta="Motivo de la corrección"
          requerido
          multilinea
          contar
          :longitud-maxima="300"
          ayuda="Por qué se corrige (10 a 300 letras). Queda en la auditoría."
          :error="errores.motivo"
        />
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          Escriba solo el motivo administrativo, por ejemplo «se anotó mal la fecha del aviso».
        </p>
      </template>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-proteccion" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
