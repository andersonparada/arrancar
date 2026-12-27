import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiLotes, type FichaDeLote } from '../../servicios/lotes.api';
import { usarAccionesDelLote } from './usar-acciones-del-lote';

/** Eliminar un lote, después de explicar qué se pierde: el servidor decide si todavía se puede. */
function usarEliminacionDeLote(ficha: () => FichaDeLote | null, alEliminar: () => Promise<unknown>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(): Promise<void> {
    const lote = ficha();
    if (!lote) return;
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar lote',
      mensaje:
        `¿Eliminar el lote «${lote.nombre}»? Es para un lote que se registró por error y no se puede deshacer. ` +
        'Si ya tuvo animales, el sistema no lo permitirá: ciérrelo.',
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiLotes.eliminar(lote.id)))) return;
    avisos.exito('Lote eliminado.');
    await alEliminar();
  }

  return { eliminar };
}

/** Reabrir un lote cerrado, después de confirmar. */
function usarReapertura(ficha: () => FichaDeLote | null, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function reabrir(): Promise<void> {
    const lote = ficha();
    if (!lote) return;
    const confirmado = await avisos.confirmar({
      titulo: 'Reabrir lote',
      mensaje: `¿Reabrir el lote «${lote.nombre}»? Volverá a recibir animales.`,
      textoConfirmar: 'Reabrir',
    });
    if (!confirmado || !(await enviar(() => apiLotes.reabrir(lote.id)))) return;
    avisos.exito('Lote reabierto.');
    await recargar();
  }

  return { reabrir };
}

/** La ficha de un lote: sus datos, sus animales y lo que se puede hacer con el lote. */
export function usarFichaDeLote(loteId: string) {
  const router = useRouter();
  const {
    datos: ficha,
    cargando,
    cargar,
  } = usarCarga<FichaDeLote | null>(() => apiLotes.obtener(loteId), null, 'No se pudo cargar el lote.');
  const actual = () => ficha.value;

  return {
    ficha,
    cargando,
    cargar,
    acciones: usarAccionesDelLote(ficha, cargar),
    ...usarReapertura(actual, cargar),
    ...usarEliminacionDeLote(actual, () => router.push({ name: 'ganaderia.lotes' })),
    editar: () => router.push({ name: 'ganaderia.lotes.editar', params: { loteId } }),
    alimento: () => router.push({ name: 'ganaderia.suministros', query: { loteId } }),
    mover: () => router.push({ name: 'ganaderia.mover', query: { loteId } }),
  };
}
