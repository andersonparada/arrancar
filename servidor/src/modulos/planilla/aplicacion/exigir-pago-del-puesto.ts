import { MontosSinPermiso } from '../dominio/errores-de-puesto.js';
import type { PuestoDto } from './dto/puesto.dto.js';
import type { SolicitudDeCondicion } from './dto/trabajador.dto.js';

const CAMPOS_DEL_PAGO = ['tipoDePago', 'jornada', 'horasSemanales'] as const;

const comoNumero = (valor: string | null | undefined) => (valor === null || valor === undefined ? null : Number(valor));

function cambiaElPago(puesto: PuestoDto, solicitud: SolicitudDeCondicion): boolean {
  const ajustes = solicitud.ajustes ?? {};
  return CAMPOS_DEL_PAGO.some((campo) => {
    const pedido = ajustes[campo];
    if (pedido === undefined) return false;
    return campo === 'horasSemanales'
      ? comoNumero(pedido) !== comoNumero(puesto.horasSemanales)
      : pedido !== puesto[campo];
  });
}

function cambiaLosConceptos(puesto: PuestoDto, solicitud: SolicitudDeCondicion): boolean {
  if (solicitud.conceptos === undefined) return false;
  const pedidos = new Set(solicitud.conceptos.map(({ conceptoId }) => conceptoId));
  const delPuesto = new Set(puesto.conceptos.map(({ conceptoId }) => conceptoId));
  return pedidos.size !== delPuesto.size || [...pedidos].some((id) => !delPuesto.has(id));
}

/**
 * Quien no ve montos da de alta con el puesto, sin cambiar lo que cobra la persona (§21.2: ajustar exige `montos.ver`):
 * no cambia el tipo de pago ni la jornada, ni quita o agrega conceptos a los del puesto.
 * @throws MontosSinPermiso si la solicitud cambia lo que se paga.
 */
export function exigirPagoDelPuesto(puesto: PuestoDto, solicitud: SolicitudDeCondicion): void {
  if (cambiaElPago(puesto, solicitud) || cambiaLosConceptos(puesto, solicitud)) {
    throw new MontosSinPermiso(
      'Para cambiar el tipo de pago, la jornada o los conceptos del puesto necesita el permiso de ver montos de la planilla.',
    );
  }
}
