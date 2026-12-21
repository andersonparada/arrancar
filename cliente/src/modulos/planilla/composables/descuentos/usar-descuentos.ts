import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { accionesDeDescuento, type PermisosDeDescuentos } from './acciones-de-descuento';
import { usarCierreDeDescuento } from './usar-cierre-de-descuento';
import { usarListaDeDescuentos } from './usar-lista-de-descuentos';
import { usarVentanaDeAnticipo, usarVentanaDePagoDeAnticipo } from './usar-ventana-de-anticipo';
import { usarVentanaDeDescuento } from './usar-ventana-de-descuento';

/** Escribir descuentos mueve dinero de la persona: el servidor exige ver montos, así que sin eso no se ofrece. */
function usarPermisos(): PermisosDeDescuentos & { verMontos: boolean; verEmbargos: boolean } {
  const sesion = usarSesion();
  const verMontos = sesion.puede('planilla.montos.ver');
  return {
    verMontos,
    verEmbargos: sesion.puede('planilla.embargos.ver'),
    editar: verMontos && sesion.puede('planilla.descuentos.editar'),
    anular: verMontos && sesion.puede('planilla.descuentos.anular'),
    crear: verMontos && sesion.puede('planilla.descuentos.crear'),
    pagarAnticipos: verMontos && sesion.puede('planilla.anticipos.pagar'),
  };
}

/**
 * Todo lo de los descuentos de una pantalla: la lista con sus filtros, las ventanas (descuento, anticipo, pago, cierre) y
 * qué puede hacer quien mira. Con `fija` son los descuentos de una persona (su ficha); sin ella, los de toda la empresa.
 */
export function usarDescuentos(fija: { id: string; nombre: string } | null = null) {
  const lista = usarListaDeDescuentos(fija);
  const permisos = usarPermisos();
  const medios = usarMediosDePago();
  const contexto = { trabajadorId: fija?.id ?? null, nombreDe: lista.personas.nombreDe, recargar: lista.recargar };
  const accionesDe = (descuento: Descuento) => accionesDeDescuento(descuento, permisos);

  return {
    ...lista,
    permisos,
    medios,
    accionesDe,
    descuento: usarVentanaDeDescuento(contexto),
    anticipo: usarVentanaDeAnticipo(contexto, medios),
    pago: usarVentanaDePagoDeAnticipo(contexto, medios),
    cierre: usarCierreDeDescuento(contexto),
    intercambio: usarIntercambio(apiDescuentos.intercambio, lista.recargar),
    puedeExcel: computed(() => permisos.verMontos && permisos.verEmbargos),
  };
}
