import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import { agregadoDespues } from './filas';
import { aCentavos, deCentavos } from './montos';
import type { ClaseDeCambio, Renglon, SolicitudDeCambio } from '../../servicios/presupuestos.api';

export const CLASES_DE_CAMBIO: Record<ClaseDeCambio, string> = {
  ampliacion: 'Ampliar (agregar dinero)',
  reduccion: 'Reducir (quitar dinero)',
  traslado: 'Trasladar a otro renglón',
};

/** Cómo se nombra en el historial: un traslado son dos líneas y debe verse que van juntas. */
export const CAMBIOS_HECHOS: Record<ClaseDeCambio, string> = {
  ampliacion: 'Ampliación',
  reduccion: 'Reducción',
  traslado: 'Traslado',
};

export interface EdicionDeCambio {
  renglon: Renglon | null;
  clase: ClaseDeCambio;
  renglonDestinoId: string | null;
  monto: string;
  motivo: string;
  /** Una por ventana abierta: repetir el envío no vuelve a sumar. */
  clave: string;
}

export const cambioNuevo = (renglon: Renglon | null = null): EdicionDeCambio => ({
  ...{ renglon, clase: 'ampliacion', renglonDestinoId: null, monto: '', motivo: '' },
  clave: crypto.randomUUID(),
});

export const nombreDeRenglon = (r: Renglon): string =>
  [r.rubroNombre, r.descripcion, formatearMes(r.mes), agregadoDespues(r) ? 'Agregado después' : null]
    .filter(Boolean)
    .join(' · ');

/** A dónde se puede trasladar: otro renglón que mida lo mismo, por nombre. */
export const destinosDe = (renglon: Renglon, todos: readonly Renglon[]) =>
  todos
    .filter((r) => r.id !== renglon.id && r.mide === renglon.mide)
    .map((r) => ({ valor: r.id, texto: `${nombreDeRenglon(r)} (${formatearMonto(r.montoVigente)})` }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** Cómo quedará el renglón; `null` mientras no haya un monto. */
export function vigenteTrasElCambio({ renglon, clase, monto }: EdicionDeCambio): string | null {
  if (!renglon || !(Number(monto) > 0)) return null;
  const signo = clase === 'ampliacion' ? 1 : -1;
  return deCentavos(aCentavos(renglon.montoVigente) + signo * aCentavos(monto));
}

export const solicitudDeCambio = (edicion: EdicionDeCambio): SolicitudDeCambio => ({
  clase: edicion.clase,
  renglonId: edicion.renglon?.id ?? '',
  renglonDestinoId: edicion.clase === 'traslado' ? edicion.renglonDestinoId : null,
  monto: edicion.monto.trim(),
  motivo: textoONulo(edicion.motivo),
  claveDeIdempotencia: edicion.clave,
});
