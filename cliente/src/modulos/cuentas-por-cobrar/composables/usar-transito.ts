import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiCaja } from '../servicios/caja.api';
import type { Movimiento, Turno } from '../servicios/tipos-de-caja';
import { ETIQUETA_DEL_MOVIMIENTO } from '../textos';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';
import { usarVentanaDeAccion } from './usar-ventana-de-accion';

const queEs = (movimiento: Movimiento): string =>
  `${ETIQUETA_DEL_MOVIMIENTO[movimiento.tipo].toLowerCase()} #${movimiento.numero} por ${formatearMonto(movimiento.monto)}`;

/** Los turnos abiertos de otras cajas, por nombre de caja: donde puede entrar un traslado. */
export const turnosDeDestino = (turnos: readonly Turno[], cajaDeOrigen: string): Turno[] =>
  turnos
    .filter((turno) => turno.cajaId !== cajaDeOrigen)
    .sort((a, b) => a.cajaNombre.localeCompare(b.cajaNombre, 'es'));

/** Los turnos abiertos donde puede entrar el traslado; si falla, avisa y devuelve `null`. */
async function traerDestinos(movimiento: Movimiento): Promise<Turno[] | null> {
  try {
    return turnosDeDestino(await apiCaja.turnos({ estado: 'abierto' }), movimiento.cajaId);
  } catch (error) {
    usarAvisos().error(error instanceof Error ? error.message : 'No se pudieron traer los turnos abiertos.');
    return null;
  }
}

/** Confirma con la persona (con el resumen de lo que va a pasar), lo hace y deja la pantalla al día. */
async function confirmarYHacer(
  datos: DatosDeLaCaja,
  pregunta: { titulo: string; mensaje: string; textoConfirmar: string; peligroso?: boolean },
  hacer: { accion: () => Promise<unknown>; exito: string },
): Promise<void> {
  const avisos = usarAvisos();
  if (!(await avisos.confirmar(pregunta))) return;
  try {
    await hacer.accion();
    avisos.exito(hacer.exito);
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo completar. Intente de nuevo.');
  } finally {
    await datos.recargar();
  }
}

/** La ventana donde se elige el turno que recibe el traslado. */
function usarVentanaDelDestino(datos: DatosDeLaCaja, pendiente: Ref<Movimiento | null>) {
  return usarVentanaDeAccion<{ turnoDestinoId: string | null }, unknown>({
    inicial: () => ({ turnoDestinoId: null }),
    validar: ({ turnoDestinoId }): Record<string, string> =>
      turnoDestinoId ? {} : { turnoDestinoId: 'Elija el turno donde entra el dinero.' },
    enviar: ({ turnoDestinoId }) => apiCaja.confirmarMovimiento(pendiente.value!.id, turnoDestinoId),
    exito: 'Traslado aceptado: el dinero entró al turno elegido.',
    alTerminar: () => datos.recargar(),
  });
}

/** Aceptar o rechazar lo que está en tránsito: un depósito espera su boleta; un traslado, el turno que lo recibe. */
export function usarTransito(datos: DatosDeLaCaja) {
  const pendiente = ref<Movimiento | null>(null);
  const destinos = ref<Turno[]>([]);
  const ventana = usarVentanaDelDestino(datos, pendiente);

  async function aceptar(movimiento: Movimiento): Promise<void> {
    pendiente.value = movimiento;
    if (movimiento.tipo !== 'traslado') return aceptarDeposito(datos, movimiento);
    const turnos = await traerDestinos(movimiento);
    if (!turnos) return;
    destinos.value = turnos;
    ventana.abrir();
  }

  return {
    ...ventana,
    pendiente,
    destinos,
    aceptar,
    rechazar: (movimiento: Movimiento) => rechazar(datos, movimiento),
  };
}

const aceptarDeposito = (datos: DatosDeLaCaja, movimiento: Movimiento): Promise<void> =>
  confirmarYHacer(
    datos,
    {
      titulo: 'Confirmar el depósito',
      mensaje: `Se confirma el ${queEs(movimiento)}: el banco lo recibió y ya no está en tránsito.`,
      textoConfirmar: 'Confirmar',
    },
    { accion: () => apiCaja.confirmarMovimiento(movimiento.id, null), exito: 'Depósito confirmado.' },
  );

const rechazar = (datos: DatosDeLaCaja, movimiento: Movimiento): Promise<void> =>
  confirmarYHacer(
    datos,
    {
      titulo: 'Rechazar',
      mensaje: `Se rechaza el ${queEs(movimiento)}: queda registrado y el dinero no se da por recibido.`,
      textoConfirmar: 'Rechazar',
      peligroso: true,
    },
    { accion: () => apiCaja.rechazarMovimiento(movimiento.id), exito: 'Movimiento rechazado.' },
  );
