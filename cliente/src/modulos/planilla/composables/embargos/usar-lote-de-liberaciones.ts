import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiEmbargos, type DetalleDeAutorizacion } from '../../servicios/embargos.api';
import type { LoteDeLiberaciones } from './lo-revisado';

const mensajeDe = (error: unknown): string => (error instanceof Error ? error.message : 'No se pudo autorizar.');

/** Autoriza una por una, cada cual con su huella; devuelve cuántas quedaron y por qué fallaron las demás. */
export async function autorizarEnOrden(
  detalles: readonly DetalleDeAutorizacion[],
  resolver: (detalle: DetalleDeAutorizacion) => Promise<unknown>,
): Promise<{ hechas: number; fallos: string[] }> {
  let hechas = 0;
  const fallos: string[] = [];
  for (const detalle of detalles) {
    try {
      await resolver(detalle);
      hechas += 1;
    } catch (error) {
      fallos.push(`${detalle.autorizacion.trabajadorNombre}: ${mensajeDe(error)}`);
    }
  }
  return { hechas, fallos };
}

const autorizar = ({ autorizacion, loRevisado }: DetalleDeAutorizacion) =>
  apiEmbargos.resolver(autorizacion.id, {
    decision: 'autorizar',
    revisoElDocumento: true,
    huellaDeLoRevisado: loRevisado?.huellaDeLoRevisado,
  });

/** Lo que se ve de cada solicitud del lote, y cuáles se marcaron. */
function usarContenidoDelLote() {
  const avisos = usarAvisos();
  const abierta = ref(false);
  const detalles = ref<DetalleDeAutorizacion[] | null>(null);
  const marcadas = ref<string[]>([]);

  async function abrir({ solicitudes }: LoteDeLiberaciones): Promise<void> {
    abierta.value = true;
    detalles.value = null;
    marcadas.value = [];
    try {
      detalles.value = await Promise.all(solicitudes.map(({ id }) => apiEmbargos.autorizacion(id)));
    } catch (error) {
      abierta.value = false;
      avisos.error(mensajeDe(error));
    }
  }
  const cerrar = () => (abierta.value = false);
  return { abierta, detalles, marcadas, abrir, cerrar };
}

/** La ventana del lote: trae lo que hay que ver de cada una y autoriza las marcadas. */
export function usarLoteDeLiberaciones(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const contenido = usarContenidoDelLote();
  const enviando = ref(false);

  async function guardar(): Promise<void> {
    const { detalles, marcadas, cerrar } = contenido;
    const elegidas = (detalles.value ?? []).filter((d) => marcadas.value.includes(d.autorizacion.id));
    if (enviando.value || !elegidas.length) return;
    const mensaje = `Va a autorizar ${elegidas.length} liberaciones: ese dinero se podrá pagar.`;
    if (!(await avisos.confirmar({ titulo: 'Autorizar las marcadas', mensaje, textoConfirmar: 'Autorizar' }))) return;
    enviando.value = true;
    const { hechas, fallos } = await autorizarEnOrden(elegidas, autorizar).finally(() => (enviando.value = false));
    if (hechas) avisos.exito(`Se autorizaron ${hechas}.`);
    if (fallos.length) avisos.error(fallos.join(' '));
    cerrar();
    await recargar();
  }

  return { ...contenido, enviando, guardar };
}
