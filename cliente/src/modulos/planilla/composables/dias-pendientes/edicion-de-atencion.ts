import type { AtencionPorGuardar, CausaDeRevision, PorAtender } from '../../servicios/dias-de-cuadrilla.tipos';
import { precioEscrito } from '../labores/edicion-de-precio';
import { cantidadEsValida, cantidadEscrita } from '../novedades/novedades-de-captura';

/** Qué se está atendiendo: una revisión («Atender») o «No se le dio trabajo». */
export interface EdicionDeAtencion {
  tipo: 'revision' | 'sin_trabajo';
  pendiente: PorAtender;
  atencion: 'pagada_como_extra' | 'pagada_con_recargo' | 'pagada_aparte';
  /** «Se pagó aparte»: se escribe el monto ahora o se señala uno ya anotado. */
  origen: 'nuevo' | 'existente';
  conceptoId: string | null;
  monto: string;
  novedadId: string | null;
  /** «Pagar con recargo»: en blanco, las de su jornada según lo anotado. */
  horas: string;
  motivo: string;
}

/** Lo que queda anotado si al pagar con recargo no se escribe otro motivo. */
export const MOTIVO_DEL_RECARGO = 'Trabajó en día de descanso o asueto.';

/** Solo las que pasan del máximo y las de una labor peligrosa se pagan como extra (§6.3); el servidor lo revisa. */
export const sePuedeComoExtra = (causa: CausaDeRevision | null): boolean =>
  causa === 'horas_sobre_el_maximo' || causa === 'horas_en_labor_peligrosa' || causa === 'horas_antes_del_limite';

export const sePagaConRecargo = (causa: CausaDeRevision | null): boolean => causa === 'descanso_o_asueto';

/** Lo que se propone según la causa: lo que la oficina hace casi siempre. */
function atencionPropuesta(causa: CausaDeRevision | null): EdicionDeAtencion['atencion'] {
  if (sePagaConRecargo(causa)) return 'pagada_con_recargo';
  return sePuedeComoExtra(causa) ? 'pagada_como_extra' : 'pagada_aparte';
}

export function atencionNueva(tipo: EdicionDeAtencion['tipo'], pendiente: PorAtender): EdicionDeAtencion {
  return {
    tipo,
    pendiente,
    atencion: atencionPropuesta(pendiente.causa),
    origen: 'nuevo',
    conceptoId: null,
    monto: '',
    novedadId: null,
    horas: '',
    motivo: '',
  };
}

function faltaDelPago({ origen, conceptoId, monto, novedadId }: EdicionDeAtencion): string | null {
  if (origen === 'existente') return novedadId ? null : 'Elija el monto que ya está anotado.';
  if (!conceptoId) return 'Elija el concepto con que se paga.';
  return Number(precioEscrito(monto)) > 0 ? null : 'Escriba el monto.';
}

const conRecargo = ({ tipo, atencion }: EdicionDeAtencion): boolean =>
  tipo === 'revision' && atencion === 'pagada_con_recargo';

function faltaDeLaAtencion(edicion: EdicionDeAtencion): string | null {
  if (conRecargo(edicion)) {
    return cantidadEsValida(edicion.horas) ? null : 'Las horas son un número mayor que cero, con hasta dos decimales.';
  }
  return edicion.tipo === 'revision' && edicion.atencion === 'pagada_aparte' ? faltaDelPago(edicion) : null;
}

/** Con recargo el motivo se puede dejar en blanco: queda el de siempre. */
const motivoDe = (edicion: EdicionDeAtencion): string =>
  edicion.motivo.trim() || (conRecargo(edicion) ? MOTIVO_DEL_RECARGO : '');

/** Lo que falta antes de enviar; nulo si se puede. */
export function queFaltaAlAtender(edicion: EdicionDeAtencion): string | null {
  return (
    faltaDeLaAtencion(edicion) ?? (motivoDe(edicion).length >= 10 ? null : 'Escriba el motivo (al menos 10 letras).')
  );
}

export function atencionAEnviar(edicion: EdicionDeAtencion): AtencionPorGuardar {
  const { atencion, origen, conceptoId, monto, novedadId } = edicion;
  const motivo = motivoDe(edicion);
  if (atencion === 'pagada_como_extra') return { atencion, motivo };
  if (atencion === 'pagada_con_recargo') {
    const horas = cantidadEscrita(edicion.horas);
    return { atencion, motivo, ...(horas && { horas }) };
  }
  if (origen === 'existente') return { atencion, motivo, novedadId: novedadId! };
  return { atencion, motivo, conceptoId: conceptoId!, monto: precioEscrito(monto) };
}
