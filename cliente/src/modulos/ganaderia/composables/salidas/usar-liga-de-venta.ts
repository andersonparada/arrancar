import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiVentas, type ModuloDeDocumentoDeVenta, type Venta } from '../../servicios/ventas.api';
import { tituloDeVenta } from './detalles-de-salidas';
import {
  datosDeLiga,
  erroresDeLiga,
  ligaCerrada,
  preguntaSiNoCoincide,
  type EdicionDeLiga,
  type VentaPorComparar,
} from './edicion-de-liga';
import { NOMBRES_DE_MODULO_DE_VENTA } from './textos-de-salidas';

const MODULOS: ModuloDeDocumentoDeVenta[] = ['libro-de-ventas', 'cuentas-por-cobrar'];

type VentaParaLigar = Pick<Venta, 'id' | 'numero' | 'anioDeNumero'>;

/** Desligar el documento de una venta, después de confirmar: la venta vuelve a Pendientes. */
function usarDesligado(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function desligar(venta: VentaParaLigar): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Desligar el documento',
      mensaje: `¿Desligar el documento de la ${tituloDeVenta(venta).toLowerCase()}? La venta volverá a Pendientes como venta sin documento y el cambio queda en la auditoría.`,
      textoConfirmar: 'Desligar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiVentas.desligar(venta.id)))) return;
    avisos.exito('Documento desligado.');
    await recargar();
  }

  return { desligar };
}

/**
 * Trae los documentos que se pueden elegir cada vez que se abre la ventana o se cambia de módulo. Si no se pueden traer,
 * queda la opción de escribirlo.
 */
function usarListaDeDocumentos(edicion: Ref<EdicionDeLiga>) {
  async function traer() {
    const { abierta, modulo, ventaId } = edicion.value;
    Object.assign(edicion.value, { documentos: [], elegido: '' });
    if (!abierta || !ventaId) return;
    try {
      const { documentos } = await apiVentas.documentosParaLigar(ventaId, modulo);
      const sigue = edicion.value.ventaId === ventaId && edicion.value.modulo === modulo;
      if (sigue) edicion.value.documentos = documentos;
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo traer la lista de documentos.');
    }
  }

  watch([() => edicion.value.abierta, () => edicion.value.modulo, () => edicion.value.ventaId], traer);
}

/** Un documento de otro comprador o de otro monto se confirma antes de ligarlo; no se impide. */
async function esElCorrecto(edicion: EdicionDeLiga, venta: VentaPorComparar | null): Promise<boolean> {
  const mensaje = venta && preguntaSiNoCoincide(edicion, venta);
  return (
    !mensaje ||
    usarAvisos().confirmar({
      titulo: 'El documento no coincide con la venta',
      mensaje,
      textoConfirmar: 'Sí, ligarla',
      textoCancelar: 'Elegir otra',
    })
  );
}

/** Solo se ofrecen los módulos que la empresa tiene activos; el servidor decide si el documento existe. */
function usarModulosDeLaVenta() {
  const sesion = usarSesion();
  const activos = MODULOS.filter((modulo) => sesion.moduloActivo(modulo));
  return computed(() => activos.map((valor) => ({ valor, texto: NOMBRES_DE_MODULO_DE_VENTA[valor] })));
}

/** Ligar el documento de una venta (la factura o la venta de control) y desligarlo con confirmación. */
export function usarLigaDeVenta(recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeLiga>(ligaCerrada());
  usarListaDeDocumentos(edicion);

  const modulos = usarModulosDeLaVenta();

  let porComparar: VentaPorComparar | null = null;

  function abrir(venta: VentaParaLigar & VentaPorComparar): void {
    porComparar = venta;
    const modulo = modulos.value[0]?.valor ?? 'libro-de-ventas';
    const ventaTitulo = tituloDeVenta(venta);
    edicion.value = { ...ligaCerrada(), abierta: true, ventaId: venta.id, ventaTitulo, modulo };
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const datos = datosDeLiga(edicion.value);
    const { ventaId, ventaTitulo } = edicion.value;
    if (!datos || !ventaId) return void (errores.value = erroresDeLiga(edicion.value));
    if (!(await esElCorrecto(edicion.value, porComparar))) return;
    if (!(await enviar(() => apiVentas.ligar(ventaId, datos)))) return;
    usarAvisos().exito(`Documento ligado a la ${ventaTitulo.toLowerCase()}.`);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, modulos, abrir, guardar, ...usarDesligado(recargar) };
}
