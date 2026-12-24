import { computed } from 'vue';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { accionesDeDescuento } from './acciones-de-descuento';
import type { PermisosDeAbonos } from './abono-de-descuento';
import { usarAbonos } from './usar-abonos';
import { usarCondonaciones } from './usar-condonaciones';
import { usarCierreDeDescuento } from './usar-cierre-de-descuento';
import { usarResoluciones } from '../embargos/usar-resoluciones';
import { usarListaDeDescuentos } from './usar-lista-de-descuentos';
import { usarPermisosDeDescuentos } from './usar-permisos-de-descuentos';
import { usarReintegros } from './usar-reintegros';
import { usarVentanaDeAnticipo, usarVentanaDePagoDeAnticipo } from './usar-ventana-de-anticipo';
import { usarVentanaDeDescuento } from './usar-ventana-de-descuento';

const permisosDeAbonosDe = (
  permisos: { verMontos: boolean; abonar: boolean },
  bancosActivo: boolean,
): PermisosDeAbonos => ({ verMontos: permisos.verMontos, abonar: permisos.abonar, bancosActivo });

/** Terminar o anular, y las resoluciones que se registran desde ahí o desde la tarjeta. */
function usarCierreConResoluciones(contexto: Parameters<typeof usarCondonaciones>[0], bancosActivo: boolean) {
  const cierre = usarCierreDeDescuento({ ...contexto, bancosActivo });
  const resoluciones = usarResoluciones({ nombreDe: contexto.nombreDe, alCambiar: cierre.cargarResoluciones });
  return { cierre, resoluciones };
}

/**
 * Todo lo de los descuentos de una pantalla: la lista con sus filtros, las ventanas (descuento, anticipo, pago, cierre) y
 * qué puede hacer quien mira. Con `fija` son los descuentos de una persona (su ficha); sin ella, los de toda la empresa.
 */
export function usarDescuentos(fija: { id: string; nombre: string } | null = null) {
  const lista = usarListaDeDescuentos(fija);
  const permisos = usarPermisosDeDescuentos();
  const medios = usarMediosDePago();
  const contexto = { trabajadorId: fija?.id ?? null, nombreDe: lista.personas.nombreDe, recargar: lista.recargar };
  const permisosDeAbonos = permisosDeAbonosDe(permisos, medios.bancosActivo);
  const accionesDe = (descuento: Descuento) => accionesDeDescuento(descuento, permisos, permisosDeAbonos);
  const delCierre = usarCierreConResoluciones(contexto, medios.bancosActivo);

  return {
    ...lista,
    permisos,
    medios,
    accionesDe,
    descuento: usarVentanaDeDescuento(contexto),
    anticipo: usarVentanaDeAnticipo(contexto, medios),
    pago: usarVentanaDePagoDeAnticipo(contexto, medios),
    ...delCierre,
    abonos: usarAbonos(contexto, medios),
    permisosDeAbonos,
    condonaciones: usarCondonaciones(contexto),
    reintegros: usarReintegros({ ...contexto, puedePagar: permisos.pagarReintegros }, medios),
    intercambio: usarIntercambio(apiDescuentos.intercambio, lista.recargar),
    puedeExcel: computed(() => permisos.verMontos && permisos.verEmbargos),
  };
}
