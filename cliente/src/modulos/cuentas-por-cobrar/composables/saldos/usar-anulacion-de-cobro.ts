import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiSaldos } from '../../servicios/saldos.api';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import { AutorizacionCancelada } from '../usar-autorizacion';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { hashDeAnulacionDeCobro } from './hashes-de-saldos';
import { usarSegundaPersona, type SegundaPersona } from './usar-segunda-persona';

/** Lo que va a pasar al anular, para leerlo antes de confirmar. */
export function resumenDeAnulacion(cobro: CobroConDetalle): string {
  const lineas = [
    `Se anula el recibo ${cobro.numeroImpreso ?? cobro.numero} de ${cobro.clienteNombre} por ${formatearMonto(cobro.monto)}.`,
    'Las facturas que cubrió vuelven a deber, las retenciones quedan sin descontar y las diferencias perdonadas se anulan.',
  ];
  if (cobro.movimientoId) lineas.push('El movimiento que creó en Bancos también se anula.');
  if (cobro.forma === 'directo') lineas.push('Por ser un cobro directo, otra persona debe autorizarlo.');
  return lineas.join(' ');
}

/** Un cobro directo pide la autorización de otra persona antes de enviar. */
async function autorizacionDe(cobro: CobroConDetalle, segunda: SegundaPersona): Promise<string | null> {
  if (cobro.forma !== 'directo') return null;
  const id = await segunda.pedir({
    accion: 'anular_cobro_directo',
    monto: cobro.monto,
    hashDeOperacion: await hashDeAnulacionDeCobro(cobro.id),
    resumen: `anular el recibo ${cobro.numeroImpreso ?? cobro.numero} de ${cobro.clienteNombre}`,
  });
  if (!id) throw new AutorizacionCancelada();
  return id;
}

export function usarAnulacionDeCobro(cobro: () => CobroConDetalle | null, alTerminar: () => Promise<unknown>) {
  const segunda = usarSegundaPersona();
  const ventana = usarVentanaDeAccion<{ motivo: string }, unknown>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: async ({ motivo }) => {
      const actual = cobro()!;
      return apiSaldos.anularCobro(actual.id, motivo.trim(), await autorizacionDe(actual, segunda));
    },
    exito: 'Cobro anulado.',
    alTerminar,
  });
  return { ...ventana, segunda };
}
