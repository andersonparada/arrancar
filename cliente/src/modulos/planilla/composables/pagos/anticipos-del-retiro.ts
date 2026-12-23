import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { AnticipoDelRetiro, Retiro } from '../../servicios/pagos.tipos';

export interface QuienMiraElRetiro {
  usuarioId: string | null;
  /** `planilla.anticipos.pagar` con ver montos: asignar y quitar. */
  asignar: boolean;
  /** `planilla.pagos.pagar`: entregar, si además es el custodio. */
  entregar: boolean;
}

export interface AccionesDeEntrega {
  quitar: boolean;
  entregar: boolean;
}

/** Sobre un anticipo sin entregar de un retiro abierto: quitarlo, o entregarlo si quien mira es el custodio. */
export function accionesDeEntrega(
  anticipo: AnticipoDelRetiro,
  retiro: Pick<Retiro, 'estado' | 'custodioUsuarioId'>,
  quien: QuienMiraElRetiro,
): AccionesDeEntrega {
  const pendiente = retiro.estado === 'abierto' && anticipo.entregadoEn === null;
  return {
    quitar: pendiente && quien.asignar,
    entregar: pendiente && quien.entregar && retiro.custodioUsuarioId === quien.usuarioId,
  };
}

/** Los anticipos por pagar que todavía no están en este retiro, por nombre de la persona. */
export function anticiposPorAsignar(
  porPagar: Descuento[],
  asignados: AnticipoDelRetiro[],
  nombreDe: (trabajadorId: string) => string,
): OpcionDeRegistro[] {
  const ya = new Set(asignados.map((anticipo) => anticipo.descuentoId));
  return porPagar
    .filter((descuento) => !ya.has(descuento.id) && !descuento.entregaPendiente)
    .map((descuento) => ({
      valor: descuento.id,
      nombre: nombreDe(descuento.trabajadorId) || 'Persona fuera de su acceso',
      monto: formatearMonto(descuento.montoTotal),
      fecha: formatearFecha(descuento.fechaDeInicio),
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ valor, nombre, monto, fecha }) => ({ valor, texto: `${nombre} · ${monto} · ${fecha}` }));
}

export const AYUDA_DEL_CUSTODIO =
  'Si marcó por error la entrega de un anticipo, avise hoy mismo a quien administra. Ese efectivo se deposita aparte y ' +
  'se registra en "Abonos", con el motivo "Efectivo no entregado", antes de aprobar la próxima planilla. No le pida a la ' +
  'persona que firme';

/** «Entregado el 3/12 (firmó)» o «Sin entregar». */
export function estadoDeLaEntrega(anticipo: AnticipoDelRetiro): string {
  if (anticipo.entregadoEn === null) return 'Sin entregar: no se descuenta todavía';
  const como = anticipo.constancia === 'huella' ? 'puso su huella' : 'firmó';
  return `Entregado el ${formatearFecha(anticipo.entregadoEn)} (${como})`;
}

/** Antes de marcar la entrega se confirma a quién y cuánto: todavía no se puede revertir (§37.23, punto 2). */
export const mensajeDeEntrega = ({ trabajador, monto }: Pick<AnticipoDelRetiro, 'trabajador' | 'monto'>): string => {
  const cuanto = monto === null ? 'el anticipo' : `el anticipo de ${formatearMonto(monto)}`;
  return `Va a marcar que ${trabajador} recibió ${cuanto}. La marca no se puede deshacer: confirme que el dinero ya está en sus manos.`;
};
