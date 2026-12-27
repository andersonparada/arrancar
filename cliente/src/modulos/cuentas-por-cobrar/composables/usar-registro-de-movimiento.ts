import { ref } from 'vue';
import { sinErrorDe } from '@/modulos/core/composables/usar-formulario';
import { PDF_O_FOTO, problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiCaja } from '../servicios/caja.api';
import type { Movimiento, MovimientoSolicitado, TipoManual, Turno } from '../servicios/tipos-de-caja';
import { ETIQUETA_DEL_MOVIMIENTO } from '../textos';
import {
  cuerpoDelMovimiento,
  edicionDeMovimiento,
  faltantesDelMovimiento,
  type EdicionDeMovimiento,
} from './edicion-de-movimiento';
import { traerCatalogosConAviso } from './catalogos-con-aviso';
import { accionDelMovimiento, hashDeMovimiento } from './hash-de-operacion';
import { conAutorizacion, type Autorizacion } from './usar-autorizacion';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';
import { usarVentanaDeAccion } from './usar-ventana-de-accion';

/** Pide a otra persona que autorice este retiro o gasto; la autorización sirve solo para esta operación. */
async function pedirAutorizacion(autorizacion: Autorizacion, turno: Turno, base: MovimientoSolicitado) {
  const accion = accionDelMovimiento(base.tipo);
  const { medioId, monto } = base;
  const hashDeOperacion = await hashDeMovimiento({ accion, cajaId: turno.cajaId, turnoId: turno.id, medioId, monto });
  const queEs = ETIQUETA_DEL_MOVIMIENTO[base.tipo].toLowerCase();
  return autorizacion.pedir({
    cajaId: turno.cajaId,
    accion,
    monto,
    hashDeOperacion,
    resumen: `${queEs} de ${formatearMonto(monto)} en la caja «${turno.cajaNombre}»`,
  });
}

/** Registra el movimiento; si el servidor pide a otra persona que autorice, la pide y repite con ella. */
function crearRegistro(datos: DatosDeLaCaja, autorizacion: Autorizacion, clave: { valor: string }) {
  return async function registrar(edicion: EdicionDeMovimiento): Promise<Movimiento> {
    const turno = datos.turno.value;
    if (!turno) throw new Error('No hay un turno abierto en esta caja.');
    const base = cuerpoDelMovimiento(edicion, turno.id, clave.valor);
    return conAutorizacion(
      (autorizacionId) => apiCaja.registrarMovimiento({ ...base, autorizacionId }),
      () => pedirAutorizacion(autorizacion, turno, base),
    );
  };
}

/** Sube el comprobante (foto o PDF) antes de registrar y deja su id en lo escrito. */
function usarComprobante(ventana: {
  edicion: { value: EdicionDeMovimiento };
  errores: { value: Record<string, string> };
}) {
  const subiendo = ref(false);
  const nombre = ref<string | null>(null);
  const marcar = (mensaje: string): void => {
    ventana.errores.value = { ...ventana.errores.value, fotoArchivoId: mensaje };
  };

  async function subir(archivo: File): Promise<void> {
    const problema = problemaDelDocumento(archivo, PDF_O_FOTO);
    if (problema) return marcar(problema);
    subiendo.value = true;
    try {
      ventana.edicion.value.fotoArchivoId = (await apiCaja.subirComprobante(archivo)).archivoId;
      nombre.value = archivo.name;
      ventana.errores.value = sinErrorDe(ventana.errores.value, 'fotoArchivoId');
    } catch (error) {
      marcar(error instanceof Error ? error.message : 'No se pudo subir el archivo. Intente de nuevo.');
    } finally {
      subiendo.value = false;
    }
  }

  return { subiendo, nombreDelComprobante: nombre, subirComprobante: subir };
}

/** La ventana de registrar un movimiento: elegir el tipo, llenar, adjuntar el comprobante y, si el servidor lo pide, autorizar. */
export function usarRegistroDeMovimiento(datos: DatosDeLaCaja, autorizacion: Autorizacion) {
  const clave = { valor: crypto.randomUUID() };
  const ventana = usarVentanaDeAccion<EdicionDeMovimiento, Movimiento>({
    inicial: () => edicionDeMovimiento('ingreso'),
    validar: faltantesDelMovimiento,
    enviar: crearRegistro(datos, autorizacion, clave),
    exito: ({ tipo, monto }) => `${ETIQUETA_DEL_MOVIMIENTO[tipo]} registrado por ${formatearMonto(monto)}.`,
    alTerminar: () => datos.recargar(),
  });
  const comprobante = usarComprobante(ventana);

  async function abrir(tipo: TipoManual): Promise<void> {
    if (!(await traerCatalogosConAviso(datos))) return;
    clave.valor = crypto.randomUUID();
    comprobante.nombreDelComprobante.value = null;
    const efectivo = datos.catalogos.medios.value.find((medio) => medio.esEfectivo);
    ventana.abrir({ ...edicionDeMovimiento(tipo), medioId: efectivo?.id ?? null });
  }

  return { ...ventana, ...comprobante, abrir };
}
