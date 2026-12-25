import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCatalogoDelMostrador } from '../usar-catalogo-del-mostrador';
import { usarLecturaDeExistencias } from '../usar-existencias-del-mostrador';
import { usarPuestoDeVenta } from '../usar-puesto-de-venta';
import { facturaVacia, type FacturaEnEdicion } from './edicion-de-factura';
import { usarTipoDeFactura } from './usar-tipo-de-factura';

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
  const factura = ref<FacturaEnEdicion>(facturaVacia());
  proponerLocalidad(factura, catalogo, puesto);
  const sesion = usarSesion();
  const enDirecta =
    !sesion.config('cuentas-por-cobrar.funciones.caja', false) &&
    sesion.puede('cuentas-por-cobrar.ventas.vender-sin-turno');
  preferirLaQueSirve(catalogo, puesto, enDirecta);
  watch(lectura.existencias, (leidas) => {
    if (leidas && !factura.value.fechaDeEmision) factura.value.fechaDeEmision = leidas.hoy;
  });
  const tipo = usarTipoDeFactura(factura);
  const localidades = computed(() => catalogo.datos.value.localidades ?? []);
  /** La factura en blanco para la siguiente: se queda la localidad y la fecha de hoy, y se vuelve a proponer el tipo. */
  const limpiar = () => {
    const { localidadId } = factura.value;
    factura.value = { ...facturaVacia(), localidadId, fechaDeEmision: lectura.existencias.value?.hoy ?? '' };
    tipo.reiniciar();
  };
  return { catalogo, puesto, lectura, factura, localidades, tipo, limpiar };
}
