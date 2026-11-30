<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { exigeRenta, type EdicionDeContrato } from '../../composables/contratos/edicion-de-contrato';
import { OPCIONES_DE_FORMA_DE_RENTA, OPCIONES_DE_PERIODICIDAD } from '../../composables/contratos/opciones-de-contrato';

/**
 * La renta del contrato: cómo se paga, cada cuánto y cuánto. Cada forma pide lo suyo. Parcelas no calcula impuestos: el
 * IVA solo se anota para saber qué esperar al llegar la factura.
 */
const props = defineProps<{ errores: Record<string, string>; monedas: OpcionDeRegistro[] }>();
const edicion = defineModel<EdicionDeContrato>({ required: true });

const formas = computed(() => {
  const opciones = opcionesDeLista(OPCIONES_DE_FORMA_DE_RENTA, false);
  return exigeRenta(edicion.value.clase) ? opciones : [{ valor: null, texto: 'Sin renta (gratuito)' }, ...opciones];
});
const enDinero = computed(() => edicion.value.formaDeRenta === 'dinero');
const enCantidad = computed(() => edicion.value.formaDeRenta === 'especie_cantidad');
const enPorcentaje = computed(() => edicion.value.formaDeRenta === 'especie_porcentaje');
const conProducto = computed(() => enCantidad.value || enPorcentaje.value);
const error = (campo: string): string | undefined => props.errores[campo];
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="edicion.formaDeRenta"
      etiqueta="Cómo se paga la renta"
      :opciones="formas"
      :requerido="exigeRenta(edicion.clase)"
      :error="error('formaDeRenta')"
    />
    <template v-if="edicion.formaDeRenta">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <CampoSelector
          v-model="edicion.periodicidad"
          etiqueta="Cada cuánto"
          :opciones="opcionesDeLista(OPCIONES_DE_PERIODICIDAD, false)"
          requerido
          :error="error('periodicidad')"
        />
        <CampoTexto
          v-model="edicion.diaDeVencimiento"
          etiqueta="Día del mes en que vence"
          tipo="number"
          ayuda="Vacío: el mismo día del inicio."
          :error="error('diaDeVencimiento')"
        />
        <CampoTexto
          v-model="edicion.mesesDeRentaAnticipada"
          etiqueta="Meses pagados por anticipado"
          tipo="number"
          :error="error('mesesDeRentaAnticipada')"
        />
      </div>

      <div v-if="enDinero" class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <CampoTexto
          v-model="edicion.montoPorPeriodo"
          etiqueta="Monto por período"
          tipo="number"
          paso="0.01"
          requerido
          :error="error('montoPorPeriodo')"
        />
        <CampoSelector
          v-model="edicion.moneda"
          etiqueta="Moneda"
          :opciones="monedas"
          requerido
          :error="error('moneda')"
        />
        <div class="sm:pt-6">
          <CampoInterruptor
            v-model="edicion.montoIncluyeIva"
            etiqueta="El monto incluye IVA"
            descripcion="Solo para saber qué esperar en la factura."
          />
        </div>
      </div>

      <div v-if="enCantidad" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.cantidadPorPeriodo"
          etiqueta="Cantidad por período"
          tipo="number"
          paso="0.001"
          requerido
          :error="error('cantidadPorPeriodo')"
        />
        <CampoTexto
          v-model="edicion.unidadDeEspecie"
          etiqueta="Unidad (quintales, cargas, arrobas)"
          requerido
          :longitud-maxima="30"
          :error="error('unidadDeEspecie')"
        />
      </div>

      <CampoTexto
        v-if="enPorcentaje"
        v-model="edicion.porcentajeDeCosecha"
        etiqueta="Porcentaje de la cosecha (la medianía es 50)"
        tipo="number"
        paso="0.01"
        requerido
        :error="error('porcentajeDeCosecha')"
      />
      <CampoTexto
        v-if="conProducto"
        v-model="edicion.producto"
        etiqueta="Producto (maíz, café pergamino)"
        requerido
        :longitud-maxima="80"
        :error="error('producto')"
      />
    </template>
    <p v-else class="text-sm text-tierra-500">Un contrato gratuito no lleva renta ni calendario de pagos.</p>
  </div>
</template>
