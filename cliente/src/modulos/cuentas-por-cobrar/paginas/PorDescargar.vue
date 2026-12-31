<script setup lang="ts">
import { PackageCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import BarraDeDescarga from '../componentes/por-descargar/BarraDeDescarga.vue';
import LineaPorDescargar from '../componentes/por-descargar/LineaPorDescargar.vue';
import PestanasDeLaBandeja from '../componentes/por-descargar/PestanasDeLaBandeja.vue';
import SalidasDeLaBandeja from '../componentes/por-descargar/SalidasDeLaBandeja.vue';
import VentanaDeLoteVencido from '../componentes/VentanaDeLoteVencido.vue';
import { usarPorDescargar } from '../composables/por-descargar/usar-por-descargar';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.porDescargar;
const bandeja = usarPorDescargar();
const { estado, datos, cargando, fallo, cargar, repartos, marcadas, listas, elegidas, errores, enviando } = bandeja;
const { autorizacion, descargar, cambiarIngrediente, cambiando } = bandeja;
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <PestanasDeLaBandeja v-model="estado" />
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <div v-else-if="fallo" class="flex items-center gap-3" role="alert">
      <p class="text-sm">No se pudo leer la bandeja.</p>
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </div>
    <EstadoVacio
      v-else-if="datos.lineas.length === 0"
      :icono="PackageCheck"
      :titulo="estado === 'pendiente' ? 'Nada por descargar' : 'Nada quedó sin descargar'"
      descripcion="Aquí aparece lo que se vende sin existencia registrada."
    />
    <template v-else>
      <template v-if="estado === 'pendiente'">
        <SalidasDeLaBandeja />
        <BarraDeDescarga
          v-model="marcadas"
          :listas="listas.map((linea) => linea.lineaId)"
          :elegidas="elegidas.length"
          :enviando="enviando"
          @descargar="descargar"
        />
      </template>
      <p v-else class="text-sm">Se anuló la venta antes de descargarlas: ya no salen del inventario.</p>
      <p v-if="datos.hayMas" role="status" class="text-sm">Se muestran las más antiguas; hay más.</p>
      <ul class="space-y-3">
        <li v-for="linea in datos.lineas" :key="linea.lineaId">
          <LineaPorDescargar
            v-model:reparto="repartos[linea.lineaId]"
            v-model:marcadas="marcadas"
            :linea="linea"
            :autoriza="datos.loteVencido === 'autorizar'"
            :seleccionable="estado === 'pendiente'"
            :error="errores[linea.lineaId]"
            :cambiando="cambiando"
            @cambiar="cambiarIngrediente"
          />
        </li>
      </ul>
    </template>
    <VentanaDeLoteVencido
      :salida="autorizacion.pedida.value?.salida ?? null"
      :enviando="autorizacion.enviando.value"
      :errores="autorizacion.errores.value"
      @autorizar="autorizacion.autorizar"
      @cerrar="autorizacion.cancelar"
    />
  </div>
</template>
