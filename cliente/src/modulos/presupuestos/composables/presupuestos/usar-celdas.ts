import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiPresupuestos } from '../../servicios/presupuestos.api';
import { accionDeCelda, type AccionDeCelda } from './celda';
import { renglonesDe, totalDeFila, type Fila } from './filas';
import type { Guardados } from './usar-guardados';

function pedir(presupuestoId: string, accion: Exclude<AccionDeCelda, { tipo: 'nada' }>) {
  if (accion.tipo === 'crear') return apiPresupuestos.lote(presupuestoId, { agregar: [accion.datos] });
  if (accion.tipo === 'quitar') return apiPresupuestos.lote(presupuestoId, { quitar: [accion.renglonId] });
  return apiPresupuestos.actualizarRenglon(presupuestoId, accion.renglonId, accion.datos);
}

interface Guardado {
  presupuestoId: string;
  enviar: (accion: () => Promise<unknown>) => Promise<boolean>;
  recargar: () => Promise<void>;
  guardados: Guardados;
}

/** Quitar una línea entera, con su confirmación. */
function usarQuitarLinea({ presupuestoId, enviar, recargar, guardados }: Guardado) {
  const avisos = usarAvisos();
  return async (fila: Fila): Promise<void> => {
    const ids = renglonesDe(fila).map((r) => r.id);
    const meses = ids.length === 1 ? 'un mes' : `${ids.length} meses`;
    const confirmado = await avisos.confirmar({
      titulo: 'Quitar del presupuesto',
      mensaje: `Se quitará «${fila.rubroNombre}»: ${meses}, ${formatearMonto(totalDeFila(fila))}.`,
      textoConfirmar: 'Quitar',
      peligroso: true,
    });
    if (!confirmado) return;
    await guardados.encolar(async () => {
      if (!(await enviar(() => apiPresupuestos.lote(presupuestoId, { quitar: ids })))) return false;
      avisos.exito('Quitado del presupuesto.');
      await recargar();
      return true;
    });
  };
}

/** Las casillas de la cuadrícula se guardan solas al salir de ellas; una línea entera se quita con confirmación. */
export function usarCeldas(presupuestoId: string, recargar: () => Promise<void>, guardados: Guardados) {
  const { enviando, enviar } = usarFormulario();
  /** Cambia cuando el servidor rechaza algo, para devolver las casillas a lo guardado. */
  const revision = ref(0);

  async function escribir(fila: Fila, mes: string, texto: string): Promise<void> {
    const accion = accionDeCelda(fila, mes, texto);
    if (accion.tipo === 'nada') return;
    await guardados.encolar(async () => {
      const bien = await enviar(() => pedir(presupuestoId, accion));
      if (!bien) revision.value++;
      await recargar();
      return bien;
    });
  }

  const quitar = usarQuitarLinea({ presupuestoId, enviar, recargar, guardados });
  return { enviando, revision, escribir, quitar };
}
