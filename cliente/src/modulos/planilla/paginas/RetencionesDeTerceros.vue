<script setup lang="ts">
import { HandCoins } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { AYUDA_PLANILLA } from '../ayuda';
import AvisoDeUrgentes from '../componentes/retenciones/AvisoDeUrgentes.vue';
import VentanaDeInforme from '../componentes/orden/VentanaDeInforme.vue';
import ListaFaltaInformar from '../componentes/retenciones/ListaFaltaInformar.vue';
import ListaSinComprobante from '../componentes/retenciones/ListaSinComprobante.vue';
import PagosRecientes from '../componentes/retenciones/PagosRecientes.vue';
import ResultadoDelPago from '../componentes/retenciones/ResultadoDelPago.vue';
import TarjetaDeRetencion from '../componentes/retenciones/TarjetaDeRetencion.vue';
import VentanaDeLiberacion from '../componentes/retenciones/VentanaDeLiberacion.vue';
import VentanaDePagoDeRetencion from '../componentes/retenciones/VentanaDePagoDeRetencion.vue';
import VentanaDeRetenidoDeMas from '../componentes/embargos/VentanaDeRetenidoDeMas.vue';
import { usarPantallaDeRetenciones } from '../composables/retenciones/usar-pantalla-de-retenciones';
import { VENTANAS_PLANILLA } from '../textos';

const pantalla = usarPantallaDeRetenciones();
const { filtro, filtros, datos, grupos, cargando, pagos, pago, liberacion, informes, conFicha, conCaja } = pantalla;
const { urgentes, vacio, deMas, retenidoDeMas } = pantalla;
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="VENTANAS_PLANILLA.retenciones.titulo"
      :descripcion="VENTANAS_PLANILLA.retenciones.descripcion"
      :ayuda="AYUDA_PLANILLA.retenciones"
    />
    <p v-if="cargando && !datos" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <template v-else-if="datos">
      <AvisoDeUrgentes v-if="urgentes" :texto="urgentes" @ver="filtro = 'falta_informar'" />
      <CampoSelector v-model="filtro" etiqueta="Ver" :opciones="filtros" />
      <p v-if="datos.incompleto" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        Hay líneas que usted no ve: los totales no incluyen todo.
      </p>
      <ListaSinComprobante v-if="filtro === 'sin_comprobante'" :pagos="datos.sinComprobante" />
      <ListaFaltaInformar
        v-else-if="filtro === 'falta_informar'"
        :pendientes="datos.faltaInformar"
        @informar="
          informes.nuevo.abrir($event.descuentoId, { planillaId: $event.planillaId, asunto: $event.motivos[0] })
        "
      />
      <EstadoVacio
        v-else-if="!grupos.length"
        :icono="HandCoins"
        :titulo="vacio.titulo"
        :descripcion="vacio.descripcion"
      />
      <TarjetaDeRetencion
        v-for="grupo in grupos"
        v-else
        :key="grupo.clave"
        :grupo="grupo"
        :con-ficha="conFicha"
        :de-mas="deMas"
        @devolver="
          retenidoDeMas.abrir({ descuentoId: $event.descuentoId, persona: $event.trabajador.nombre ?? 'Trabajador' })
        "
        @pagar="pago.abrir(grupo)"
        @pagar-traslados="pago.abrir(grupo, { deTraslados: true })"
        @liberar="liberacion.abrir($event)"
      />
      <PagosRecientes :pagos="pagos" />
    </template>
    <VentanaDePagoDeRetencion
      v-model="pago.edicion.value"
      :destino="pago.destino.value"
      :fallo="pago.fallo.value"
      :medios="pago.medios"
      :errores="pago.errores.value"
      :enviando="pago.enviando.value"
      :aviso-de-caja="conCaja"
      @cerrar="pago.cerrar"
      @guardar="pago.guardar"
    />
    <ResultadoDelPago :pago="pago.resultado.value" @cerrar="pago.entendido" />
    <VentanaDeLiberacion :pantalla="liberacion" />
    <VentanaDeRetenidoDeMas :pantalla="retenidoDeMas" />
    <VentanaDeInforme :pantalla="informes.nuevo" />
  </div>
</template>
