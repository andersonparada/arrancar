import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { nombreDeRenglon } from './cambio';
import type { Renglon, SolicitudDeNoPrevisto } from '../../servicios/presupuestos.api';
import type { Rubro } from '../../servicios/rubros.api';

export interface EdicionDeNoPrevisto {
  abierta: boolean;
  rubroId: string | null;
  mes: string;
  monto: string;
  descripcion: string;
  /** Vacío: es dinero adicional. */
  renglonOrigenId: string | null;
  motivo: string;
  /** Una por ventana abierta: repetir el envío no lo agrega dos veces. */
  clave: string;
}

export const noPrevistoNuevo = (abierta = false, mes = ''): EdicionDeNoPrevisto => ({
  ...{ abierta, rubroId: null, mes, monto: '', descripcion: '', renglonOrigenId: null, motivo: '' },
  clave: crypto.randomUUID(),
});

/** El mes de hoy, en la zona horaria de la empresa, si el presupuesto lo cubre; si no, el primero. */
export function mesPorOmision(meses: readonly string[], zonaHoraria: string, ahora: Date = new Date()): string {
  const mesDeHoy = new Intl.DateTimeFormat('en-CA', { timeZone: zonaHoraria, year: 'numeric', month: '2-digit' })
    .format(ahora)
    .slice(0, 7);
  return meses.find((mes) => mes.slice(0, 7) === mesDeHoy) ?? meses[0] ?? '';
}

/** De dónde puede salir el dinero: un renglón que mida lo mismo que el rubro elegido y todavía tenga algo. */
export function origenesDe(rubro: Rubro | undefined, renglones: readonly Renglon[]) {
  if (!rubro) return [];
  return renglones
    .filter((r) => r.mide === rubro.mide && Number(r.montoVigente) > 0)
    .map((r) => ({
      valor: r.id as string | null,
      texto: `${nombreDeRenglon(r)} (${formatearMonto(r.montoVigente)})`,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}

export function faltantesDeNoPrevisto({ rubroId, monto }: EdicionDeNoPrevisto): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!rubroId) errores.rubroId = 'Elija a qué rubro pertenece.';
  if (!(Number(monto) > 0)) errores.monto = 'Escriba cuánto es.';
  return errores;
}

export const solicitudDeNoPrevisto = (edicion: EdicionDeNoPrevisto): SolicitudDeNoPrevisto => ({
  rubroId: edicion.rubroId ?? '',
  mes: edicion.mes,
  monto: edicion.monto.trim(),
  descripcion: textoONulo(edicion.descripcion),
  mesesParaPagar: 0,
  renglonOrigenId: edicion.renglonOrigenId,
  motivo: textoONulo(edicion.motivo),
  claveDeIdempotencia: edicion.clave,
});
