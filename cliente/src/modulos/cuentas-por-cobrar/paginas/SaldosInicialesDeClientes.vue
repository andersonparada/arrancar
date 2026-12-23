<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { PackageOpen, Plus, Wallet } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import PaginacionDeCobros from '../componentes/cobros/PaginacionDeCobros.vue';
import PanelDeLaCarga from '../componentes/saldos-iniciales/PanelDeLaCarga.vue';
import TarjetasDeSaldos from '../componentes/saldos-iniciales/TarjetasDeSaldos.vue';
import VentanaDeSaldoInicial from '../componentes/saldos-iniciales/VentanaDeSaldoInicial.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import { SALDOS_POR_PAGINA, usarSaldosIniciales } from '../composables/saldos-iniciales/usar-saldos-iniciales';
import { VENTANAS_DE_SALDOS_INICIALES as TEXTOS } from '../textos-de-saldos-iniciales';

const P = 'cuentas-por-cobrar';
const pantalla = usarSaldosIniciales();
const { datos, cuadre, ventana, eliminar, intercambio } = pantalla;
const router = useRouter();
const { puede } = usarSesion();
const apertura = computed(
  () => pantalla.cartera.value && !!datos.value?.carga.fechaDeInicio && puede(`${P}.cobros.aplicar-a-apertura`),
);
const permisosDeExcel = computed(() => ({
  exportar: `${P}.saldos-iniciales.exportar`,
  importar: pantalla.sePuedeCargar.value ? `${P}.saldos-iniciales.importar` : undefined,
}));
const aApertura = (clienteId?: string | null) =>
  router.push({ name: `${P}.apertura`, query: clienteId ? { clienteId } : {} });
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="TEXTOS.titulo" :descripcion="TEXTOS.descripcion">
      <AccionesDeIntercambio
        :permisos="permisosDeExcel"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-if="apertura" variante="secundario" :icono="Wallet" @click="aApertura(pantalla.clienteId.value)">
        {{ TEXTOS.apertura }}
      </BotonBase>
      <BotonBase
        v-if="pantalla.sePuedeCargar.value"
        v-permiso="'cuentas-por-cobrar.saldos-iniciales.crear'"
        :icono="Plus"
        @click="ventana.abrirNuevo(pantalla.clienteId.value)"
      >
        Agregar saldo
      </BotonBase>
    </EncabezadoPagina>
    <p v-if="!datos && pantalla.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <BotonBase v-else-if="pantalla.fallo.value" variante="secundario" @click="pantalla.cargar">Reintentar</BotonBase>
    <template v-if="datos && cuadre">
      <PanelDeLaCarga :cuadre="cuadre" :motivo="pantalla.motivo.value" />
      <CampoSelector
        v-model="pantalla.clienteId.value"
        etiqueta="Cliente"
        :opciones="pantalla.clientes.opciones.value"
      />
      <EstadoVacio
        v-if="!datos.elementos.length"
        :icono="PackageOpen"
        titulo="No hay saldos iniciales"
        descripcion="Si sus clientes le debían algo (o tenían dinero a favor) al empezar, cárguelo con «Agregar saldo» o desde un Excel."
      />
      <TarjetasDeSaldos
        v-else
        :aria-busy="pantalla.cargando.value"
        :saldos="datos.elementos"
        :solo-lectura="!pantalla.sePuedeCargar.value"
        :apertura="apertura"
        @editar="ventana.abrirCorreccion"
        @eliminar="eliminar.pedir"
        @apertura="aApertura($event.clienteId)"
      />
      <PaginacionDeCobros
        v-model="pantalla.pagina.value"
        :paginas="pantalla.paginas.value"
        :limite="SALDOS_POR_PAGINA"
        :total="datos.total"
      />
    </template>
    <VentanaDeSaldoInicial
      v-model="ventana.edicion.value"
      :abierta="ventana.abierta.value"
      :errores="ventana.errores.value"
      :enviando="ventana.enviando.value"
      :clientes="pantalla.clientes.opciones.value"
      :clase-sugerida="datos?.claseSugerida"
      @guardar="ventana.guardar"
      @cerrar="ventana.cerrar"
    />
    <VentanaDeMotivo
      v-model="eliminar.edicion.value"
      :abierta="eliminar.abierta.value"
      titulo="Eliminar saldo inicial"
      :resumen="eliminar.resumen.value"
      texto-del-boton="Eliminar"
      :enviando="eliminar.enviando.value"
      :errores="eliminar.errores.value"
      @cerrar="eliminar.cerrar"
      @guardar="eliminar.guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar saldos iniciales"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
