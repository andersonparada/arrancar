import type { Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiOrdenes, type OpcionesDeOrden, type Orden } from '../../servicios/ordenes.api';
import { numeroDeOrden } from './detalles-de-orden';
import { datosDeOrden, type FormularioDeOrden } from './edicion-de-orden';
import { faltantesDe, sumaEscrita } from './revision-de-orden';

export interface OrdenEnEdicion {
  edicion: Ref<FormularioDeOrden>;
  original: Ref<Orden | null>;
  opciones: Ref<OpcionesDeOrden>;
}

function resumenDeEnvio(f: FormularioDeOrden, opciones: OpcionesDeOrden): string {
  const proveedor = opciones.proveedores.find((p) => p.id === f.proveedorId)?.nombre ?? '';
  const cuantas = f.lineas.length === 1 ? '1 cosa' : `${f.lineas.length} cosas`;
  const suma = sumaEscrita(f.lineas);
  const masIva = f.lineas.some((linea) => !linea.precioConIva && !linea.exento) ? ' más IVA' : '';
  const total = suma === null ? '' : ` por ${formatearMonto(suma, f.moneda)}${masIva}`;
  return `Va a pedir ${cuantas} a ${proveedor}${total}. Después solo se cambia haciendo otra versión.`;
}

/** Crea la orden o corrige la que ya estaba guardada; con lo que falte, lo dice junto a cada campo. */
function usarGuardar({ edicion, original, opciones }: OrdenEnEdicion) {
  const formulario = usarFormulario();
  const falta = () => Object.keys(faltantesDe(edicion.value, opciones.value)).length > 0;

  async function guardar(): Promise<Orden | null> {
    formulario.errores.value = faltantesDe(edicion.value, opciones.value);
    if (falta()) return null;
    let guardada: Orden | null = null;
    await formulario.enviar(async () => {
      const datos = datosDeOrden(edicion.value, opciones.value);
      const actual = original.value;
      guardada = actual
        ? await apiOrdenes.corregir(actual.id, { ...datos, revision: actual.revision })
        : await apiOrdenes.crear(datos);
      original.value = guardada;
    });
    return guardada;
  }

  return { ...formulario, falta, guardar };
}

function usarIrALaFicha() {
  const router = useRouter();
  return (ordenId: string, compartir = false) =>
    router.replace({
      name: 'compras.ordenes.ficha',
      params: { ordenId },
      query: compartir ? { compartir: '1' } : undefined,
    });
}

function confirmarEnvio({ edicion, opciones }: OrdenEnEdicion): Promise<boolean> {
  const mensaje = resumenDeEnvio(edicion.value, opciones.value);
  return usarAvisos().confirmar({ titulo: 'Enviar la orden', mensaje, textoConfirmar: 'Enviar' });
}

export function usarGuardadoDeOrden(base: OrdenEnEdicion) {
  const avisos = usarAvisos();
  const irALaFicha = usarIrALaFicha();
  const { enviando, errores, enviar, falta, guardar } = usarGuardar(base);

  async function guardarSinEnviar(): Promise<void> {
    const guardada = await guardar();
    if (!guardada) return;
    const vigente = guardada.estado === 'vigente';
    avisos.exito(vigente ? `Cambios guardados como versión ${guardada.version}.` : 'Borrador guardado.');
    await irALaFicha(guardada.id, vigente);
  }

  async function guardarYEnviar(): Promise<void> {
    // Con algo pendiente, `guardar` solo lo marca.
    if (!falta() && !(await confirmarEnvio(base))) return;
    const borrador = await guardar();
    if (!borrador) return;
    const listo = await enviar(async () => {
      const vigente = await apiOrdenes.enviar(borrador.id, borrador.revision);
      avisos.exito(`${numeroDeOrden(vigente)} lista. Ahora mándesela al proveedor.`);
    });
    // Si no se pudo enviar, queda el borrador guardado y se ve en su ficha.
    await irALaFicha(borrador.id, listo);
  }

  return { enviando, errores, guardarSinEnviar, guardarYEnviar };
}
