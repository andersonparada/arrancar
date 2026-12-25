<script setup lang="ts">
import { computed } from 'vue';
import type { usarFichaDeTrabajador } from '../../composables/trabajadores/usar-ficha-de-trabajador';
import VentanaDeAfiliacion from './VentanaDeAfiliacion.vue';
import VentanaDeAntiguedad from './VentanaDeAntiguedad.vue';
import VentanaDeInicio from './VentanaDeInicio.vue';
import VentanaDePapelDelContrato from './VentanaDePapelDelContrato.vue';
import VentanaDeCertificado from './VentanaDeCertificado.vue';
import VentanaDeCompletarDatos from './VentanaDeCompletarDatos.vue';
import VentanaDeCondicion from './VentanaDeCondicion.vue';
import VentanaDeReingreso from './VentanaDeReingreso.vue';
import VentanaDeTerminacion from './VentanaDeTerminacion.vue';

/** Las ventanas de la ficha: terminar, certificado de trabajo, afiliación, completar datos, condición y reingreso. */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDeTrabajador> }>();
const { terminar, afiliacion, completar, condiciones, reingreso, referencias, contrato, certificado } = props.ficha;
const inicioDe = (relacionId: string): string =>
  props.ficha.ficha.value?.relaciones.find(({ id }) => id === relacionId)?.fechaDeInicio ?? '';
/** De «fecha de ingreso» a «antigüedad», que es lo que se corrige cuando ya hay pagos. */
function pasarAAntiguedad(): void {
  const { relacionId } = contrato.inicio.edicion.value;
  const relacion = props.ficha.ficha.value?.relaciones.find(({ id }) => id === relacionId);
  contrato.inicio.cerrar();
  if (relacion) contrato.abrirAntiguedad(relacion);
}
const listas = computed(() => ({
  puestos: referencias.puestos.value,
  grupos: referencias.grupos.value,
  localidades: referencias.localidades.value,
  catalogo: referencias.catalogo.value,
  puedeElegir: referencias.puedeElegir,
}));
</script>

<template>
  <template v-if="ficha.ficha.value">
    <VentanaDeTerminacion
      v-model="terminar.edicion.value"
      :errores="terminar.errores.value"
      :enviando="terminar.enviando.value"
      :nombre="ficha.ficha.value.trabajador.nombre"
      :es-madre="ficha.ficha.value.trabajador.esMadre"
      @cerrar="terminar.cerrar"
      @guardar="terminar.guardar"
    />
    <VentanaDeCertificado
      v-model="certificado.edicion.value"
      :errores="certificado.errores.value"
      :enviando="certificado.imprimiendo.value"
      :nombre="ficha.ficha.value.trabajador.nombre"
      @cerrar="certificado.cerrar"
      @imprimir="certificado.imprimir"
    />
    <VentanaDeAfiliacion
      v-model="afiliacion.edicion.value"
      :errores="afiliacion.errores.value"
      :enviando="afiliacion.enviando.value"
      @cerrar="afiliacion.cerrar"
      @guardar="afiliacion.guardar"
    />
    <VentanaDeCompletarDatos
      v-model="completar.edicion.value"
      :errores="completar.errores.value"
      :enviando="completar.enviando.value"
      :afiliado="ficha.ficha.value.trabajador.afiliadoIgss"
      @cerrar="completar.cerrar"
      @guardar="completar.guardar"
    />
    <VentanaDeAntiguedad
      v-model="contrato.antiguedad.edicion.value"
      :errores="contrato.antiguedad.errores.value"
      :enviando="contrato.antiguedad.enviando.value"
      :inicio="inicioDe(contrato.antiguedad.edicion.value.relacionId)"
      @cerrar="contrato.antiguedad.cerrar"
      @guardar="contrato.antiguedad.guardar"
    />
    <VentanaDeInicio
      v-model="contrato.inicio.edicion.value"
      :errores="contrato.inicio.errores.value"
      :enviando="contrato.inicio.enviando.value"
      @cerrar="contrato.inicio.cerrar"
      @guardar="contrato.inicio.guardar"
      @antiguedad="pasarAAntiguedad"
    />
    <VentanaDePapelDelContrato
      v-model="contrato.papel.edicion.value"
      :errores="contrato.papel.errores.value"
      :enviando="contrato.papel.enviando.value"
      @cerrar="contrato.papel.cerrar"
      @guardar="contrato.papel.guardar"
    />
    <VentanaDeCondicion
      v-model="condiciones.condicion.value"
      :abierta="condiciones.edicion.value.abierta"
      :es-correccion="condiciones.edicion.value.condicionId !== null"
      :errores="condiciones.errores.value"
      :enviando="condiciones.enviando.value"
      v-bind="listas"
      :puesto="condiciones.enCondicion.puesto.value"
      :diferencias="condiciones.enCondicion.diferencias.value"
      :ver-montos="condiciones.verMontos"
      @cerrar="condiciones.cerrar"
      @guardar="condiciones.guardar"
      @elegir-puesto="condiciones.enCondicion.elegirPuesto"
      @volver-al-puesto="condiciones.enCondicion.volverAlPuesto"
      @cambiar-tipo="condiciones.enCondicion.cambiarTipoDePago"
    />
    <VentanaDeReingreso
      v-model:relacion="reingreso.relacion.value"
      v-model:condicion="reingreso.condicion.value"
      :abierta="reingreso.edicion.value.abierta"
      :errores="reingreso.errores.value"
      :enviando="reingreso.enviando.value"
      v-bind="listas"
      :puesto="reingreso.enCondicion.puesto.value"
      :diferencias="reingreso.enCondicion.diferencias.value"
      :ver-montos="reingreso.verMontos"
      @cerrar="reingreso.cerrar"
      @guardar="reingreso.guardar"
      @elegir-puesto="reingreso.enCondicion.elegirPuesto"
      @volver-al-puesto="reingreso.enCondicion.volverAlPuesto"
      @cambiar-tipo="reingreso.enCondicion.cambiarTipoDePago"
    />
  </template>
</template>
