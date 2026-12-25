import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiSaldos } from '../../servicios/saldos.api';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import { AutorizacionCancelada } from '../usar-autorizacion';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { hashDeAnulacionDeCobro } from './hashes-de-saldos';
import { usarSegundaPersona, type SegundaPersona } from './usar-segunda-persona';

/** El depósito creó su movimiento y se anula con él; la nota ligada no la creó el cobro y sigue en Bancos. */
function lineaDeBancos({ forma, movimientoId }: CobroConDetalle): string | null {
  if (forma === 'nota_ligada') {
    return 'La nota de crédito sigue en la cuenta y el saldo del banco no cambia. Queda libre para ligarla a otro cobro.';
  }
  return forma === 'deposito' && movimientoId
    ? 'El movimiento que este cobro creó en el banco también se anula.'
    : null;
}

const FORMAS_SIN_DINERO = ['solo_retenciones', 'cuenta_de_apertura'];

const queSeAnula = ({ forma, numero, numeroImpreso }: CobroConDetalle): string =>
  forma === 'cuenta_de_apertura' ? `la cuenta de apertura ${numero}` : `el recibo ${numeroImpreso ?? numero}`;

/** Lo que va a pasar al anular, para leerlo antes de confirmar. */
export function resumenDeAnulacion(cobro: CobroConDetalle): string {
  const lineas = [
    `Se anula ${queSeAnula(cobro)} de ${cobro.clienteNombre} por ${formatearMonto(cobro.monto)}.`,
    'Las facturas que cubrió vuelven a deber, las retenciones quedan sin descontar y las diferencias perdonadas se anulan.',
  ];
  const deBancos = lineaDeBancos(cobro);
  if (deBancos) lineas.push(deBancos);
  if (!FORMAS_SIN_DINERO.includes(cobro.forma)) {
    lineas.push('Si recibió el dinero y se lo regresa al cliente, use Devolver.');
  }
  if (cobro.forma === 'directo') {
    lineas.push(
      'Por ser un cobro directo, otra persona con permiso debe autorizarlo con su usuario y contraseña. Si usted es la única con ese permiso, escriba los suyos.',
    );
  }
  return lineas.join(' ');
}

/** Un cobro directo pide la autorización de otra persona antes de enviar. */
async function autorizacionDe(cobro: CobroConDetalle, segunda: SegundaPersona): Promise<string | null> {
  if (cobro.forma !== 'directo') return null;
  const id = await segunda.pedir({
    accion: 'anular_cobro_directo',
    puedeSerUsted: true,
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
