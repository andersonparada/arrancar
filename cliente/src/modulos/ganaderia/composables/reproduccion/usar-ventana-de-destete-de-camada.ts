import { watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiAnimales } from '../../servicios/animales.api';
import { apiCamadas, type DesteteDeCamadaRegistrado } from '../../servicios/camadas.api';
import { apiLotes, type Lote, type LoteEnLista } from '../../servicios/lotes.api';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import {
  avisoDeLechonesSinMuerte,
  datosDeDesteteDeCamada,
  desteteDeCamadaCerrado,
  desteteDeCamadaNuevo,
  destinoValido,
  type CamadaElegida,
  type DesteteAnterior,
  type EdicionDeDesteteDeCamada,
} from './edicion-de-destete-de-camada';
import { fincaYDuenoDeLaFicha } from './lotes-de-camada';
import { alTraerLosLotes, type OrigenFalta } from './origen-del-destete';
import { usarVentanaDeEvento } from './usar-ventana-de-evento';

/** Cuántos lechones hay en el lote de origen, para mostrarlo al lado de lo que se escribe. */
async function contarLechones(edicion: Ref<EdicionDeDesteteDeCamada>): Promise<void> {
  const loteId = edicion.value.loteDeOrigenId;
  edicion.value.enElLote = null;
  if (!loteId) return;
  const { saldos } = await apiLotes.obtener(loteId);
  if (edicion.value.loteDeOrigenId !== loteId) return;
  edicion.value.enElLote = saldos?.find((saldo) => saldo.categoria === 'lechon')?.cabezas ?? 0;
}

/** El aviso del destete ofrece vender los lechones: primero se anota el destete y después la venta. */
function avisarElDestete({ destete, nacidosVivos }: DesteteDeCamadaRegistrado, pendiente: string): void {
  const avisos = usarAvisos();
  const { cabezas, loteDeDestinoId } = destete;
  if (!cabezas) return avisos.exito(['Camada cerrada sin destetados.', pendiente].filter(Boolean).join(' '));
  const mensaje = `Destete anotado: ${cabezas} de ${nacidosVivos} nacidos vivos.`;
  const vender = usarSesion().puede('ganaderia.ventas.crear') && loteDeDestinoId;
  const enlace = {
    texto: 'Vender lechones',
    ruta: { name: 'ganaderia.ventas.nueva', query: { loteId: loteDeDestinoId } },
  };
  avisos.exito(mensaje, vender ? enlace : undefined);
}

const alFallar = (fallo: unknown) =>
  usarAvisos().error(fallo instanceof Error ? fallo.message : 'No se pudieron traer los lotes.');

/** La finca y el dueño de la cerda; nulo si su ficha no se puede ver (entonces solo vale el lote de la camada). */
const traerCerda = (madreId: string) => apiAnimales.obtener(madreId).then(fincaYDuenoDeLaFicha, () => null);

/** Si el lote de la camada se deja leer, es que se cerró; si no, el usuario no lo puede ver. */
const porQueFalta = (loteId: string): Promise<OrigenFalta> =>
  apiLotes.obtener(loteId).then(
    () => 'cerrado' as const,
    () => 'sin_acceso' as const,
  );

const traerLotes = async (edicion: Ref<EdicionDeDesteteDeCamada>): Promise<void> => {
  const camada = edicion.value.camada!;
  const [lotes, cerda] = await Promise.all([apiLotes.listar({ estado: 'abierto' }), traerCerda(camada.madre.id)]);
  const abierto = lotes.some((lote) => lote.id === camada.loteId);
  const falta = abierto ? 'cerrado' : await porQueFalta(camada.loteId);
  if (edicion.value.camada?.partoId !== camada.partoId) return;
  Object.assign(edicion.value, alTraerLosLotes(edicion.value, { lotes, cerda, falta }));
  await contarLechones(edicion);
};

/** Al cambiar de lote de origen se vuelve a contar lo que hay, y el destino que ya no vale pasa a ser ese lote. */
function recontarAlCambiarDeOrigen(edicion: Ref<EdicionDeDesteteDeCamada>): void {
  watch(
    () => edicion.value.loteDeOrigenId,
    () => {
      if (!edicion.value.abierta || !edicion.value.lotes.length) return;
      edicion.value.loteDeDestinoId = destinoValido(edicion.value);
      contarLechones(edicion).catch(alFallar);
    },
  );
}

/** El lote recién creado queda como destino sin perder lo escrito. */
function ponerLoteNuevo(edicion: Ref<EdicionDeDesteteDeCamada>, lote: Lote): void {
  const nuevo: LoteEnLista = { ...lote, avance: null };
  edicion.value.lotes = [...edicion.value.lotes, nuevo];
  edicion.value.loteDeDestinoId = lote.id;
}

/** El día y el destino (nulo: en el mismo lote) con que se anotó, para proponerlos a la siguiente. */
function paraLaSiguiente({ destete }: DesteteDeCamadaRegistrado): DesteteAnterior {
  const { fecha, loteDeOrigenId, loteDeDestinoId } = destete;
  return { fecha, loteDeDestinoId: loteDeDestinoId === loteDeOrigenId ? null : loteDeDestinoId };
}

/** La ventana del destete de una camada; conserva el día y el destino para la siguiente cerda. */
export function usarVentanaDeDesteteDeCamada(alCambiar: () => Promise<void> | void) {
  const unidad = usarUnidadDePeso();
  let anterior: DesteteAnterior | null = null;
  const ventana = usarVentanaDeEvento({
    cerrada: desteteDeCamadaCerrado,
    preparar: (edicion, clave) => datosDeDesteteDeCamada(edicion, { clave, unidad: unidad.unidad.value }),
    enviar: (datos) => apiCamadas.destetar(datos),
    alGuardar: async (respuesta, edicion) => {
      anterior = paraLaSiguiente(respuesta);
      avisarElDestete(respuesta, avisoDeLechonesSinMuerte(edicion));
      await alCambiar();
    },
  });
  recontarAlCambiarDeOrigen(ventana.edicion);

  async function abrir(camada: CamadaElegida): Promise<void> {
    ventana.abrir(desteteDeCamadaNuevo(camada, anterior));
    await traerLotes(ventana.edicion).catch(alFallar);
  }

  const elegirLoteNuevo = (lote: Lote) => ponerLoteNuevo(ventana.edicion, lote);
  return { ...ventana, abrir, elegirLoteNuevo, unidad: unidad.unidad };
}
