import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import { apiEmbargos, type Resolucion, type ResumenDeResoluciones } from '../../servicios/embargos.api';
import { resolucionQueTermina } from './avisos-de-la-orden';
import { camposDeLaClase } from '../descuentos/campos-de-la-clase';
import { NOMBRES_DE_CLASE } from '../descuentos/textos-de-descuentos';
import { usarAnulacionDeResolucion } from './usar-anulacion-de-resolucion';
import { usarDevolucion } from './usar-devolucion';
import { usarRetenidoDeMas, type OrdenConDeMas } from './usar-retenido-de-mas';
import { usarRegistroDeResolucion, type PartesDelRegistro } from './usar-registro-de-resolucion';

export interface VentanaDeLaOrden {
  abierta: boolean;
  descuento: Descuento | null;
  persona: string;
}

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  /** La lista de resoluciones cambió: quien tenga la orden abierta en otra ventana la vuelve a traer. */
  alCambiar: () => Promise<void>;
  /** Terminar la orden por lo que mandó esa resolución; `null` para quien no puede. */
  alTerminar: ((descuento: Descuento, resolucion: ResolucionQueTermina) => void) | null;
}

export type ResolucionQueTermina = Pick<Resolucion, 'id' | 'tipo' | 'numero' | 'fecha'>;

const cerrada = (): VentanaDeLaOrden => ({ abierta: false, descuento: null, persona: '' });

/** Las otras órdenes de embargo de la persona, para decir cuáles nombra la resolución. */
const otrasOrdenesDe = async ({ id, trabajadorId }: Descuento) =>
  (await apiDescuentos.listar({ trabajadorId }))
    .filter((otra) => otra.id !== id && otra.estado !== 'anulado' && camposDeLaClase(otra.clase).esEmbargo)
    .map((otra) => ({ id: otra.id, texto: `${NOMBRES_DE_CLASE[otra.clase]} · expediente ${otra.expediente ?? '—'}` }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** Lo que se trae de la orden de la ventana. */
function usarDatosDeLaOrden(ventana: { value: VentanaDeLaOrden }) {
  const avisos = usarAvisos();
  const resumen = ref<ResumenDeResoluciones | null>(null);
  const otras = ref<{ id: string; texto: string }[]>([]);
  const cargando = ref(false);

  async function cargar(): Promise<void> {
    const descuento = ventana.value.descuento;
    if (!descuento) return;
    cargando.value = true;
    try {
      const [traido, ordenes] = await Promise.all([apiEmbargos.resoluciones(descuento.id), otrasOrdenesDe(descuento)]);
      // Si se cerró o se abrió otra mientras cargaba, no se escribe sobre ella.
      if (ventana.value.descuento?.id !== descuento.id) return;
      resumen.value = traido;
      otras.value = ordenes;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las resoluciones.');
    } finally {
      cargando.value = false;
    }
  }
  const limpiar = (): void => void ([resumen.value, otras.value] = [null, []]);
  return { resumen, otras, cargando, cargar, limpiar };
}

/** Registrar una resolución, anularla y pedir la devolución; las tres refrescan lo que se ve. */
function usarAccionesDeLaVentana(partes: {
  ventana: Ref<VentanaDeLaOrden>;
  resumen: Ref<ResumenDeResoluciones | null>;
  cargar: () => Promise<void>;
  alCambiar: () => Promise<void>;
  terminar: PartesDelRegistro['terminar'];
}) {
  const { ventana, resumen, terminar } = partes;
  const despues = async (): Promise<void> => {
    await partes.cargar();
    devolucion.reiniciar();
    await partes.alCambiar();
  };
  const comunes = { ventana, resumen, despues };
  const devolucion = usarDevolucion(comunes);
  const registro = usarRegistroDeResolucion({ ...comunes, terminar });
  return { registro, devolucion, anulacion: usarAnulacionDeResolucion(comunes) };
}

/** Lo retenido de más de la orden de la ventana; solo para quien puede pedir devolverlo. */
function usarDeMasDeLaVentana(cargarDatos: () => Promise<void>, alCambiar: () => Promise<void>) {
  const sesion = usarSesion();
  const deMas = usarRetenidoDeMas({ alCambiar });
  const cargar = async (): Promise<void> => void (await Promise.all([cargarDatos(), deMas.cargar()]));
  const abrirDeMas = async (orden: OrdenConDeMas): Promise<void> => {
    if (sesion.puede('planilla.retenciones.solicitar_liberacion')) await deMas.abrir(orden);
  };
  return { deMas, cargar, abrirDeMas };
}

const alTerminarLaOrden =
  (
    ventana: Ref<VentanaDeLaOrden>,
    resumen: Ref<ResumenDeResoluciones | null>,
    terminar: ((resolucion: ResolucionQueTermina) => void) | null,
  ) =>
  (): void => {
    const { descuento } = ventana.value;
    const resolucion = descuento && resolucionQueTermina(resumen.value, descuento.id);
    if (resolucion) terminar?.(resolucion);
  };

/** Lo que quedó de la orden que se vio antes no se le muestra a la que se abre. */
function olvidar(partes: {
  datos: { limpiar: () => void };
  registro: { cancelar: () => void };
  anulacion: { cancelar: () => void };
  deMas: { cerrar: () => void };
}): void {
  partes.datos.limpiar();
  partes.registro.cancelar();
  partes.anulacion.cancelar();
  partes.deMas.cerrar();
}

/** Las resoluciones de una orden de embargo: verlas, registrar una, anularla y pedir la devolución. */
export function usarResoluciones({ nombreDe, alCambiar, alTerminar }: Contexto) {
  const ventana = ref<VentanaDeLaOrden>(cerrada());
  const datos = usarDatosDeLaOrden(ventana);
  const terminar =
    alTerminar && ((resolucion: ResolucionQueTermina) => alTerminar(ventana.value.descuento!, resolucion));
  const { deMas, cargar, abrirDeMas } = usarDeMasDeLaVentana(datos.cargar, alCambiar);
  const { registro, anulacion, devolucion } = usarAccionesDeLaVentana({
    ...{ ventana, resumen: datos.resumen, cargar },
    ...{ alCambiar, terminar },
  });

  async function abrir(descuento: Descuento): Promise<void> {
    olvidar({ datos, registro, anulacion, deMas });
    const persona = nombreDe(descuento.trabajadorId) || 'la persona';
    ventana.value = { abierta: true, descuento, persona };
    await datos.cargar();
    // Si se cerró o se abrió otra mientras cargaba, lo que sigue sería de la anterior con la persona de la nueva.
    if (ventana.value.descuento?.id !== descuento.id) return;
    devolucion.reiniciar();
    await abrirDeMas({ descuentoId: descuento.id, persona });
  }

  const cerrar = () => (ventana.value = cerrada());
  const terminarLaOrden = alTerminarLaOrden(ventana, datos.resumen, terminar);
  return { ventana, ...datos, registro, anulacion, devolucion, deMas, abrir, cerrar, terminarLaOrden };
}
