import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiPresupuestos, type Renglon } from '../../servicios/presupuestos.api';
import { accionDeCelda, filaAlGuardar, renglonesPorQuitar, type AccionDeCelda } from './celda';
import type { Fila } from './filas';
import { sumar } from './montos';
import type { Guardados } from './usar-guardados';

function pedir(presupuestoId: string, accion: Exclude<AccionDeCelda, { tipo: 'nada' }>) {
  if (accion.tipo === 'crear') return apiPresupuestos.lote(presupuestoId, { agregar: [accion.datos] });
  if (accion.tipo === 'quitar') return apiPresupuestos.lote(presupuestoId, { quitar: [accion.renglonId] });
  return apiPresupuestos.actualizarRenglon(presupuestoId, accion.renglonId, accion.datos);
}

interface Contexto {
  presupuestoId: string;
  renglones: Ref<Renglon[]>;
  recargar: () => Promise<void>;
  /** `false` si lo de la pantalla puede estar viejo y no se pudo volver a leer. */
  alDia: () => Promise<boolean>;
  guardados: Guardados;
}

type Guardado = Contexto & { enviar: (accion: () => Promise<unknown>) => Promise<boolean> };

const resumenDeQuitar = (fila: Fila, renglones: readonly Renglon[]) => {
  const meses = renglones.length === 1 ? 'un mes' : `${renglones.length} meses`;
  const total = formatearMonto(sumar(renglones.map((r) => r.montoVigente)));
  return `Se quitará «${fila.rubroNombre}»: ${meses}, ${total}.`;
};

/**
 * Quitar una línea entera, con su confirmación. Primero espera las casillas que se están guardando, y al borrar vuelve
 * a mirar cuáles son sus renglones.
 */
function usarQuitarLinea({ presupuestoId, renglones, enviar, recargar, alDia, guardados }: Guardado) {
  const avisos = usarAvisos();
  return async (fila: Fila): Promise<void> => {
    const antes = renglones.value;
    const porQuitar = () => renglonesPorQuitar(fila, { antes, ahora: renglones.value });
    let listo = false;
    await guardados.encolar(async () => (listo = await alDia()));
    if (!listo || !porQuitar().length) return;
    const mensaje = resumenDeQuitar(fila, porQuitar());
    const pregunta = { titulo: 'Quitar del presupuesto', mensaje, textoConfirmar: 'Quitar', peligroso: true };
    if (!(await avisos.confirmar(pregunta))) return;
    await guardados.encolar(async () => {
      if (!(await alDia())) return false;
      const quitar = porQuitar().map((r) => r.id);
      const bien = await enviar(() => apiPresupuestos.lote(presupuestoId, { quitar }));
      if (bien) avisos.exito('Quitado del presupuesto.');
      await recargar();
      return bien;
    });
  };
}

/** Las casillas de la cuadrícula se guardan solas al salir de ellas; una línea entera se quita con confirmación. */
export function usarCeldas(contexto: Contexto) {
  const { presupuestoId, renglones, recargar, alDia, guardados } = contexto;
  const { enviando, enviar } = usarFormulario();
  /** Cambia cuando algo no se guarda, para devolver las casillas a lo guardado. */
  const revision = ref(0);

  async function escribir(fila: Fila, mes: string, texto: string): Promise<void> {
    const antes = renglones.value;
    // Qué pedir se decide en su turno: un guardado anterior de la misma casilla pudo crear, cambiar o quitar.
    await guardados.encolar(async () => {
      if (!(await alDia())) {
        revision.value++;
        return false;
      }
      const actual = filaAlGuardar(fila, mes, { antes, ahora: renglones.value });
      const accion = accionDeCelda(actual, mes, texto);
      if (accion.tipo === 'nada') return true;
      const bien = await enviar(() => pedir(presupuestoId, accion));
      if (!bien) revision.value++;
      await recargar();
      return bien;
    });
  }

  return { enviando, revision, escribir, quitar: usarQuitarLinea({ ...contexto, enviar }) };
}
