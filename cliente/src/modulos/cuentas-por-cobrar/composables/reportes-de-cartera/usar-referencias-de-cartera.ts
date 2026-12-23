import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiReportesDeCartera, type ClienteDelReporte } from '../../servicios/reportes-de-cartera.api';
import { opcionesDeCuentas, usarCuentasParaDepositar } from '../cobros/usar-datos-del-cobro';
import type { DefinicionDeCartera } from './definiciones-de-cartera';
import { opcionesDeClientesDelReporte } from './opciones-de-cartera';

/** Los selectores de los filtros: clientes (si puede verlos) y cuentas bancarias (con Bancos activo). */
export function usarReferenciasDeCartera(definicion: Ref<DefinicionDeCartera | undefined>) {
  const puedeVerClientes = usarSesion().puede('terceros.ver');
  const { datos: clientes } = usarCarga(
    async () => (puedeVerClientes ? apiReportesDeCartera.clientes() : []),
    [] as ClienteDelReporte[],
    'No se pudo cargar la lista de clientes.',
  );
  const { cuentas, bancosActivo } = usarCuentasParaDepositar();
  return {
    hayClientes: puedeVerClientes,
    hayCuentas: bancosActivo,
    opcionesDeClientes: computed(() =>
      opcionesDeClientesDelReporte(clientes.value, !!definicion.value?.clienteObligatorio),
    ),
    opcionesDeCuentas: computed(() => [
      { valor: '', texto: 'Todas las cuentas' },
      ...opcionesDeCuentas(cuentas.value.map((cuenta) => ({ ...cuenta, activo: true })))
        .slice(1)
        .map(({ valor, texto }) => ({ valor: valor ?? '', texto })),
    ]),
  };
}
