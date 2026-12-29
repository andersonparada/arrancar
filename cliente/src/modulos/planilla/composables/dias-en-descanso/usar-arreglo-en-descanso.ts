import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiRevisionDePlanilla, type FechaConRecargos, type FechaEnDescanso } from '../../servicios/revision.api';
import {
  arregloDe,
  arregloDeDiaComun,
  avisoDelArreglo,
  edicionDe,
  personasDe,
  type AccionEnDescanso,
} from './dias-en-descanso';

const PREGUNTA_DE_NO_TRABAJO = {
  titulo: 'No trabajó',
  mensaje: 'Se anula el día anotado; el asueto o el séptimo se paga según sus reglas.',
  textoConfirmar: 'Anular el día',
  peligroso: true,
};

/** Lo resuelve quien ya puede anotar novedades y calcular. */
export function puedeResolverDiasEnDescanso(): boolean {
  const { puede } = usarSesion();
  return puede('planilla.novedades.crear') && puede('planilla.planillas.calcular') && puede('planilla.montos.ver');
}

/** El formulario de una fecha: quiénes, horas y motivo, y las tres salidas. */
export function usarArregloEnDescanso(planillaId: string, fecha: () => FechaEnDescanso, alTerminar: () => void) {
  const avisos = usarAvisos();
  const edicion = ref(edicionDe(fecha()));
  const enviando = ref(false);

  async function resolver(accion: AccionEnDescanso): Promise<void> {
    if (enviando.value || personasDe(fecha(), edicion.value, accion).length === 0) return;
    if (accion === 'no_trabajo' && !(await avisos.confirmar(PREGUNTA_DE_NO_TRABAJO))) return;
    enviando.value = true;
    try {
      const arreglo = arregloDe(fecha(), edicion.value, accion);
      const { tipo, mensaje } = avisoDelArreglo(
        await apiRevisionDePlanilla.resolverDiasEnDescanso(planillaId, arreglo),
      );
      avisos[tipo](mensaje);
      alTerminar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo resolver.');
    } finally {
      enviando.value = false;
    }
  }

  return { edicion, enviando, resolver };
}

const PREGUNTA_DE_DIA_COMUN = {
  titulo: 'Volver día común',
  mensaje: 'Se anula el trabajo con recargo y lo trabajado queda anotado como día común.',
  textoConfirmar: 'Volver día común',
};

/** La fecha dejó de ser asueto o descanso: el recargo anotado pasa a día común. */
export function usarVueltaADiaComun(planillaId: string, fecha: () => FechaConRecargos, alTerminar: () => void) {
  const avisos = usarAvisos();
  const enviando = ref(false);

  async function volver(): Promise<void> {
    if (enviando.value || !(await avisos.confirmar(PREGUNTA_DE_DIA_COMUN))) return;
    enviando.value = true;
    try {
      const arreglo = arregloDeDiaComun(fecha());
      const { tipo, mensaje } = avisoDelArreglo(
        await apiRevisionDePlanilla.resolverDiasEnDescanso(planillaId, arreglo),
      );
      avisos[tipo](mensaje);
      alTerminar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo resolver.');
    } finally {
      enviando.value = false;
    }
  }

  return { enviando, volver };
}
