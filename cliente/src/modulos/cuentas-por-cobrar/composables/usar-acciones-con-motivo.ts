import { ref } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiCaja } from '../servicios/caja.api';
import type { Arqueo, Movimiento, Turno } from '../servicios/tipos-de-caja';
import { ETIQUETA_DEL_MOVIMIENTO } from '../textos';
import { hashDeAnulacionDeArqueo } from './hash-de-operacion';
import { conAutorizacion, type Autorizacion } from './usar-autorizacion';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';
import { usarVentanaDeAccion } from './usar-ventana-de-accion';

/** Una acción que pide el motivo: qué va a pasar, cómo se llama el botón y qué se hace con el motivo escrito. */
export interface AccionConMotivo {
  titulo: string;
  resumen: string;
  textoDelBoton: string;
  exito: string;
  ejecutar: (motivo: string) => Promise<unknown>;
}

const accionDeAnularMovimiento = (movimiento: Movimiento): AccionConMotivo => ({
  titulo: 'Anular el movimiento',
  resumen:
    `Se anula ${ETIQUETA_DEL_MOVIMIENTO[movimiento.tipo].toLowerCase()} #${movimiento.numero} por ` +
    `${formatearMonto(movimiento.monto)}: deja de contar en el efectivo esperado del turno.`,
  textoDelBoton: 'Anular movimiento',
  exito: 'Movimiento anulado.',
  ejecutar: (motivo) => apiCaja.anularMovimiento(movimiento.id, motivo),
});

/** Anular un arqueo siempre lo autoriza otra persona (nadie prueba conteos hasta cuadrar). */
const accionDeAnularArqueo = (arqueo: Arqueo, autorizacion: Autorizacion): AccionConMotivo => ({
  titulo: 'Anular el arqueo',
  resumen:
    'El arqueo anulado se conserva a la vista y otra persona con permiso debe autorizarlo. ' +
    'Después se puede contar de nuevo.',
  textoDelBoton: 'Anular arqueo',
  exito: 'Arqueo anulado.',
  ejecutar: async (motivo) => {
    const { cajaId, id } = arqueo;
    const hashDeOperacion = await hashDeAnulacionDeArqueo(cajaId, id);
    const resumen = 'anular un arqueo de caja';
    const base = { cajaId, accion: 'anular_arqueo' as const, monto: null, puedeSerUsted: true };
    const pedir = () => autorizacion.pedir({ ...base, hashDeOperacion, resumen });
    return conAutorizacion((autorizacionId) => apiCaja.anularArqueo(id, motivo, autorizacionId), pedir);
  },
});

const accionDeReabrir = (turno: Turno): AccionConMotivo => ({
  titulo: 'Reabrir el turno',
  resumen:
    `El turno ${turno.numero} de «${turno.cajaNombre}» vuelve a quedar abierto. ` +
    'Solo se reabre el último turno de la caja.',
  textoDelBoton: 'Reabrir turno',
  exito: 'Turno reabierto.',
  ejecutar: (motivo) => apiCaja.reabrir(turno.id, motivo),
});

/** Anular un movimiento o un arqueo y reabrir el turno: todas piden el motivo, que queda en la auditoría. */
export function usarAccionesConMotivo(datos: DatosDeLaCaja, autorizacion: Autorizacion) {
  const accion = ref<AccionConMotivo | null>(null);
  const ventana = usarVentanaDeAccion<{ motivo: string }, unknown>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: ({ motivo }) => accion.value!.ejecutar(motivo.trim()),
    exito: () => accion.value?.exito ?? 'Listo.',
    alTerminar: () => datos.recargar(),
  });

  const pedirMotivo = (nueva: AccionConMotivo): void => {
    accion.value = nueva;
    ventana.abrir();
  };

  return {
    ...ventana,
    accion,
    anularMovimiento: (movimiento: Movimiento) => pedirMotivo(accionDeAnularMovimiento(movimiento)),
    anularArqueo: (arqueo: Arqueo) => pedirMotivo(accionDeAnularArqueo(arqueo, autorizacion)),
    reabrirTurno: (turno: Turno) => pedirMotivo(accionDeReabrir(turno)),
  };
}
