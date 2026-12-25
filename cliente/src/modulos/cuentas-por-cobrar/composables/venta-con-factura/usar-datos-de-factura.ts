import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { TipoDeFactura } from '../../servicios/tipos-de-venta-con-factura';
import { usarCatalogoDelMostrador } from '../usar-catalogo-del-mostrador';
import { usarLecturaDeExistencias } from '../usar-existencias-del-mostrador';
import { usarPuestoDeVenta } from '../usar-puesto-de-venta';
import { facturaVacia, TIPOS_DE_FACTURA, type FacturaEnEdicion } from './edicion-de-factura';

const RECUERDO_DEL_TIPO = 'arrancar.venta-con-factura.tipo';

/** El tipo de factura que se usó la última vez en este navegador: casi siempre es el mismo. */
function tipoRecordado(): TipoDeFactura {
  const recordado = localStorage.getItem(RECUERDO_DEL_TIPO);
  return TIPOS_DE_FACTURA.find((tipo) => tipo.valor === recordado)?.valor ?? 'FACT';
}

type Catalogo = ReturnType<typeof usarCatalogoDelMostrador>;
type Puesto = ReturnType<typeof usarPuestoDeVenta>;

/** La localidad sale de la caja, o es la única; si hay varias, se elige. */
function proponerLocalidad(factura: ReturnType<typeof ref<FacturaEnEdicion>>, catalogo: Catalogo, puesto: Puesto) {
  watch([puesto.caja, catalogo.datos], () => {
    const localidades = catalogo.datos.value.localidades ?? [];
    const deLaCaja = puesto.caja.value?.localidadId;
    const propuesta = deLaCaja ?? (localidades.length === 1 ? localidades[0]!.id : null);
    if (propuesta && factura.value) factura.value.localidadId = propuesta;
  });
}

/** Si la caja propuesta no tiene turno abierto y hay una directa que puede usar, se pasa a ella (una sola vez). */
function preferirLaQueSirve(catalogo: Catalogo, puesto: Puesto, conPermisoDeDirecta: boolean) {
  const soltar = watch(puesto.buscando, (buscando) => {
    if (buscando) return;
    soltar();
    const directa = catalogo.datos.value.cajas.find((caja) => caja.clase === 'directa');
    if (!puesto.turno.value && !puesto.esDirecta.value && directa && conPermisoDeDirecta) {
      puesto.cajaId.value = directa.id;
    }
  });
}

/**
 * La factura que se está escribiendo y dónde se registra: la caja (la última que usó este navegador), su turno y su
 * bodega. La fecha de emisión empieza en el hoy de la empresa.
 */
export function usarDatosDeFactura() {
  const catalogo = usarCatalogoDelMostrador();
  const puesto = usarPuestoDeVenta(catalogo.datos);
  const lectura = usarLecturaDeExistencias(puesto.cajaId);
  const factura = ref<FacturaEnEdicion>(facturaVacia(tipoRecordado()));
  proponerLocalidad(factura, catalogo, puesto);
  const sesion = usarSesion();
  const enDirecta =
    !sesion.config('cuentas-por-cobrar.funciones.caja', false) &&
    sesion.puede('cuentas-por-cobrar.ventas.vender-sin-turno');
  preferirLaQueSirve(catalogo, puesto, enDirecta);
  watch(lectura.existencias, (leidas) => {
    if (leidas && !factura.value.fechaDeEmision) factura.value.fechaDeEmision = leidas.hoy;
  });
  watch(
    () => factura.value.tipoDte,
    (tipo) => localStorage.setItem(RECUERDO_DEL_TIPO, tipo),
  );
  const localidades = computed(() => catalogo.datos.value.localidades ?? []);
  /** La factura en blanco para la siguiente: se queda el tipo, la localidad y la fecha de hoy. */
  const limpiar = () => {
    const { tipoDte, localidadId } = factura.value;
    factura.value = { ...facturaVacia(tipoDte), localidadId, fechaDeEmision: lectura.existencias.value?.hoy ?? '' };
  };
  return { catalogo, puesto, lectura, factura, localidades, limpiar };
}
