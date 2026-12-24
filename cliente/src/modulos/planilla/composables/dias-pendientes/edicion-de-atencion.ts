import type { AtencionPorGuardar, CausaDeRevision, PorAtender } from '../../servicios/dias-de-cuadrilla.tipos';
import { precioEscrito } from '../labores/edicion-de-precio';

/** Qué se está atendiendo: una revisión («Atender») o «No se le dio trabajo». */
export interface EdicionDeAtencion {
  tipo: 'revision' | 'sin_trabajo';
  pendiente: PorAtender;
  atencion: 'pagada_como_extra' | 'pagada_aparte';
  /** «Se pagó aparte»: se escribe el monto ahora o se señala uno ya anotado. */
  origen: 'nuevo' | 'existente';
  conceptoId: string | null;
  monto: string;
  novedadId: string | null;
  motivo: string;
}

/** Solo las que pasan del máximo y las de una labor peligrosa se pagan como extra (§6.3); el servidor lo revisa. */
export const sePuedeComoExtra = (causa: CausaDeRevision | null): boolean =>
  causa === 'horas_sobre_el_maximo' || causa === 'horas_en_labor_peligrosa';

export function atencionNueva(tipo: EdicionDeAtencion['tipo'], pendiente: PorAtender): EdicionDeAtencion {
  return {
    tipo,
    pendiente,
    atencion: sePuedeComoExtra(pendiente.causa) ? 'pagada_como_extra' : 'pagada_aparte',
    origen: 'nuevo',
    conceptoId: null,
    monto: '',
    novedadId: null,
    motivo: '',
  };
}

function faltaDelPago({ origen, conceptoId, monto, novedadId }: EdicionDeAtencion): string | null {
  if (origen === 'existente') return novedadId ? null : 'Elija el monto que ya está anotado.';
  if (!conceptoId) return 'Elija el concepto con que se paga.';
  return Number(precioEscrito(monto)) > 0 ? null : 'Escriba el monto.';
}

/** Lo que falta antes de enviar; nulo si se puede. */
export function queFaltaAlAtender(edicion: EdicionDeAtencion): string | null {
  const conPago = edicion.tipo === 'revision' && edicion.atencion === 'pagada_aparte';
  const delPago = conPago ? faltaDelPago(edicion) : null;
  return delPago ?? (edicion.motivo.trim().length >= 10 ? null : 'Escriba el motivo (al menos 10 letras).');
}

export function atencionAEnviar(edicion: EdicionDeAtencion): AtencionPorGuardar {
  const { atencion, origen, conceptoId, monto, novedadId } = edicion;
  const motivo = edicion.motivo.trim();
  if (atencion === 'pagada_como_extra') return { atencion, motivo };
  if (origen === 'existente') return { atencion, motivo, novedadId: novedadId! };
  return { atencion, motivo, conceptoId: conceptoId!, monto: precioEscrito(monto) };
}
