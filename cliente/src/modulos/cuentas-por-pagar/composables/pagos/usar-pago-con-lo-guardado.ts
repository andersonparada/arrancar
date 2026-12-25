import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPagos } from '../../servicios/pagos.api';
import type { PagoRegistrado } from '../../servicios/tipos-de-pagos';
import { fechaDeHoy } from '../dinero';
import {
  erroresConLoGuardado,
  erroresDelServidorConLoGuardado,
  pideMotivoLaFecha,
  resumenConLoGuardado,
  solicitudConLoGuardado,
} from './lo-guardado';
import { opcionesDeProveedores } from './opciones-del-pago';
import { documentosDelReparto, totalDelReparto, type ProveedorDelReparto } from './reparto-de-efectivo';
import { usarProveedoresDelReparto, type PuntoDeInicioDelReparto } from './usar-proveedores-del-reparto';
import { PERMISO_SIN_BANCARIZAR } from './usar-registro-del-reparto';

type Errores = Record<string, string>;

/** Revisa lo escrito y confirma con el resumen; si hay algo que corregir, abre al proveedor para que se vea. */
async function validarYConfirmar(proveedor: ProveedorDelReparto, motivo: string, errores: Ref<Errores>) {
  errores.value = erroresConLoGuardado(proveedor, motivo, fechaDeHoy());
  if (Object.keys(errores.value).length > 0) {
    proveedor.abierto = true;
    return false;
  }
  return usarAvisos().confirmar({
    titulo: 'Confirmar el pago',
    mensaje: resumenConLoGuardado(proveedor),
    textoConfirmar: 'Registrar el pago',
  });
}

/** Envía el pago; la misma clave sirve hasta que queda guardado. */
function usarRegistro(proveedores: ProveedorDelReparto[], motivo: Ref<string>) {
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const resultado = ref<PagoRegistrado | null>(null);
  let clave: string = crypto.randomUUID();

  async function registrar(): Promise<void> {
    const proveedor = proveedores[0];
    if (!proveedor || !(await validarYConfirmar(proveedor, motivo.value, errores))) return;
    const guardado = await enviar(async () => {
      resultado.value = await apiPagos.pagarConLoGuardado(solicitudConLoGuardado(proveedor, motivo.value, clave));
    });
    if (guardado) return;
    errores.value = erroresDelServidorConLoGuardado(errores.value, proveedor, sesion.puede(PERMISO_SIN_BANCARIZAR));
  }

  function limpiar(): void {
    resultado.value = null;
    errores.value = {};
    motivo.value = '';
    clave = crypto.randomUUID();
  }
  return { enviando, errores, resultado, registrar, limpiar };
}

/** Lo que la pantalla muestra del pago que se está armando. */
function usarResumenDelPago(proveedores: ProveedorDelReparto[]) {
  const sesion = usarSesion();
  return {
    proveedor: computed(() => proveedores[0] ?? null),
    proveedores,
    total: computed(() => totalDelReparto(proveedores)),
    documentos: computed(() => documentosDelReparto(proveedores)),
    pideMotivo: computed(() => pideMotivoLaFecha(proveedores[0]?.edicion.fecha ?? '', fechaDeHoy())),
    puedeSinBancarizar: computed(() => sesion.puede(PERMISO_SIN_BANCARIZAR)),
  };
}

/**
 * La pantalla «Pagar con el dinero guardado»: un proveedor, sus documentos autorizados y el registro del pago. El saldo
 * guardado no se muestra (quien cuenta, cuenta a ciegas): si no alcanza lo dice el servidor.
 */
export function usarPagoConLoGuardado(inicio: PuntoDeInicioDelReparto) {
  const lista = usarProveedoresDelReparto(inicio);
  const motivo = ref('');
  const registro = usarRegistro(lista.proveedores, motivo);

  function vaciar(): void {
    registro.limpiar();
    lista.proveedores.splice(0);
  }

  /** Cambia de proveedor: es un pago por operación. */
  async function elegir(proveedorId: string): Promise<void> {
    // Escoger otra vez el mismo no borra lo escrito.
    if (proveedorId === lista.proveedores[0]?.proveedorId) return;
    vaciar();
    await lista.agregar(proveedorId);
  }

  return {
    ...registro,
    ...usarResumenDelPago(lista.proveedores),
    motivo,
    elegir,
    pagarOtro: () => (vaciar(), lista.recargarProveedores()),
    opciones: computed(() => opcionesDeProveedores(lista.todosLosProveedores.value)),
    sinProveedores: lista.sinProveedores,
  };
}
