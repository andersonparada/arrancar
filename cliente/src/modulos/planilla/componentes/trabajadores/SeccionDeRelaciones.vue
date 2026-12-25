<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ordenarRelaciones } from '../../composables/trabajadores/detalles-de-trabajador';
import type { usarFichaDeTrabajador } from '../../composables/trabajadores/usar-ficha-de-trabajador';
import TarjetaDeRelacion from './TarjetaDeRelacion.vue';

/**
 * Las relaciones de la persona con sus condiciones. Agregar, corregir o eliminar condiciones exige poder editar al
 * trabajador, ver montos y ver los puestos (la condición copia el puesto).
 */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDeTrabajador> }>();
const sesion = usarSesion();
const { condiciones, referencias, contrato, certificado } = props.ficha;
const puedeAnotar = sesion.puede('planilla.trabajadores.editar');
const puedeCertificar = sesion.puede('planilla.trabajadores.ver') && sesion.puede('planilla.montos.ver');
const puedeCambiarCondiciones = computed(
  () =>
    sesion.puede('planilla.trabajadores.editar') &&
    sesion.puede('planilla.montos.ver') &&
    referencias.puedeElegir.puestos,
);
const relaciones = computed(() => ordenarRelaciones(props.ficha.ficha.value?.relaciones ?? []));
const formas = computed(() => Object.fromEntries(referencias.catalogo.value.map((c) => [c.id, c.formaDeCalculo])));
</script>

<template>
  <section class="space-y-3" aria-label="Relaciones laborales">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-base font-semibold">Contrato y condiciones de pago</h2>
      <BotonBase
        v-if="puedeCambiarCondiciones && ficha.vigente.value"
        variante="secundario"
        :icono="Plus"
        @click="condiciones.abrirNueva(ficha.vigente.value)"
      >
        Nueva condición
      </BotonBase>
    </div>
    <TarjetaDeRelacion
      v-for="relacion in relaciones"
      :key="relacion.id"
      :relacion="relacion"
      :condiciones="ficha.ficha.value?.condiciones ?? []"
      :nombres="ficha.nombres.value"
      :ver-montos="condiciones.verMontos"
      :formas="formas"
      :puede-editar="puedeCambiarCondiciones"
      :puede-anotar="puedeAnotar"
      :puede-certificar="puedeCertificar"
      @corregir="condiciones.abrirCorreccion"
      @eliminar="condiciones.eliminar"
      @corregir-antiguedad="contrato.abrirAntiguedad(relacion)"
      @corregir-inicio="contrato.inicio.abrir(relacion)"
      @anotar-papel="contrato.abrirPapelDeRelacion(relacion)"
      @anotar-envio="contrato.abrirPapelDeCondicion"
      @certificado="certificado.abrir(relacion.id)"
    />
  </section>
</template>
