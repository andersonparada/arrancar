import { computed, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSugerencias } from '../../servicios/sugerencias.api';
import { pagaComprasSinCuentasPorPagar } from '../conceptos/compras-pagadas-sin-cuentas-por-pagar';
import {
  conceptoVigente,
  opcionesCompatiblesConElGuardado,
  liberarReservados,
  opcionesDeConcepto,
} from '../conceptos/opciones-de-concepto';
import { usarCatalogoDeConceptos } from '../conceptos/usar-catalogo-de-conceptos';
import { usarSugerenciaAlCapturar } from '../sugerencias/usar-sugerencia-al-capturar';
import type { EdicionDeNota } from './edicion-de-nota';
import { usarInteresesDeNota } from './usar-intereses-de-nota';

/**
 * El concepto en la ventana de la nota: ofrece los que caben según el tipo (más el que ya tenía la nota, aunque hoy
 * esté inactivo), limpia la elección si al cambiar de tipo deja de servir y, al registrar una nota nueva, propone
 * el concepto que calcula el servidor con el beneficiario o la referencia (sin pisar lo ya elegido). Si el concepto
 * pide datos de intereses (H8), `pideIntereses` lo dice para mostrar el bruto y el ISR.
 */
export function usarConceptosDeNota(edicion: Ref<EdicionDeNota>, conceptoGuardado: Ref<string | null>) {
  const sesion = usarSesion();
  const { conceptos: catalogo } = usarCatalogoDeConceptos();
  const conPago = pagaComprasSinCuentasPorPagar(sesion);
  const conceptos = computed(() => liberarReservados(catalogo.value, sesion.moduloActivo, conPago));
  const { pideIntereses } = usarInteresesDeNota(edicion, catalogo);
  const paraElegir = computed(() => opcionesDeConcepto(conceptos.value, [edicion.value.tipo]));
  const opcionesDeConceptos = computed(() =>
    opcionesDeConcepto(conceptos.value, [edicion.value.tipo], conceptoGuardado.value),
  );
  const { sugerencia } = usarSugerenciaAlCapturar({
    edicion,
    opciones: paraElegir,
    pregunta: (datos) => apiSugerencias.paraNota({ ...datos, tipo: edicion.value.tipo }),
    habilitada: () => edicion.value.abierta && !edicion.value.id && sesion.puede('bancos.notas.crear'),
  });

  const compatibles = computed(() =>
    opcionesCompatiblesConElGuardado(conceptos.value, [edicion.value.tipo], conceptoGuardado.value),
  );
  watch(
    () => edicion.value.tipo,
    () => (edicion.value.conceptoId = conceptoVigente(compatibles.value, edicion.value.conceptoId)),
  );

  return { opcionesDeConceptos, sugerencia, pideIntereses };
}
