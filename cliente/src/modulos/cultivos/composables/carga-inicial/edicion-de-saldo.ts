/** Lo gastado en una siembra antes de empezar: cómo se escribe, qué falta y cómo se resume. Sin Vue. */

import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { centavosDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDeSaldo, SaldoInicialDelCiclo } from '../../servicios/carga-inicial.api';
import type { Rubro } from '../../servicios/rubros.api';

export interface RenglonEscrito {
  rubroId: string;
  nombre: string;
  monto: string;
  /** El rubro está inactivo: su monto hay que quitarlo para poder guardar. */
  inactivo: boolean;
}

export interface EdicionDeSaldo {
  abierta: boolean;
  modo: 'cargar' | 'corregir';
  fechaDeCorte: string;
  renglones: RenglonEscrito[];
  motivo: string;
}

export const EDICION_DE_SALDO_CERRADA: EdicionDeSaldo = {
  abierta: false,
  modo: 'cargar',
  fechaDeCorte: '',
  renglones: [],
  motivo: '',
};

/** Un renglón por rubro activo (y por cada uno que ya trae monto), en orden de nombre. */
export function renglonesDeEdicion(rubros: readonly Rubro[], saldo: SaldoInicialDelCiclo['saldo']): RenglonEscrito[] {
  const cargado = new Map(saldo?.renglones.map((renglon) => [renglon.rubroId, renglon.monto]) ?? []);
  return rubros
    .filter((rubro) => rubro.activo || cargado.has(rubro.id))
    .map((rubro) => ({
      rubroId: rubro.id,
      nombre: rubro.nombre,
      monto: cargado.get(rubro.id) ?? '',
      inactivo: !rubro.activo,
    }))
    .sort((uno, otro) => uno.nombre.localeCompare(otro.nombre, 'es'));
}

/** Los renglones que sí llevan gasto: vacío o cero es «en este rubro no hubo». */
function conGasto(renglones: readonly RenglonEscrito[]): { rubroId: string; monto: string }[] {
  return renglones.flatMap(({ rubroId, monto }) => {
    const centavos = centavosDeMonto(monto);
    return centavos ? [{ rubroId, monto: centavosATexto(centavos) }] : [];
  });
}

/** La suma de lo escrito, o `null` si alguna cifra está mal escrita. */
export function totalEscrito(renglones: readonly RenglonEscrito[]): string | null {
  let total = 0;
  for (const { monto } of renglones) {
    const centavos = centavosDeMonto(monto);
    if (centavos === null) return null;
    total += centavos;
  }
  return centavosATexto(total);
}

function faltaEnLaFecha(fecha: string, fechaDeInicio: string | null): string | null {
  if (!fecha) return 'Diga hasta qué día cuenta lo gastado.';
  if (fechaDeInicio === null || fecha < fechaDeInicio) return null;
  return `La fecha debe ser anterior al ${formatearFecha(fechaDeInicio)}, el día en que la empresa empezó.`;
}

function faltaEnLosMontos(renglones: readonly RenglonEscrito[]): string | null {
  if (totalEscrito(renglones) === null) return 'Revise los montos marcados.';
  const inactivo = renglones.find((renglon) => renglon.inactivo && centavosDeMonto(renglon.monto));
  if (inactivo) return `El rubro «${inactivo.nombre}» está inactivo: deje su monto vacío o actívelo en Rubros.`;
  return conGasto(renglones).length ? null : 'Escriba lo gastado en al menos un rubro.';
}

/** Lo que falta antes de guardar, dicho como se corrige; `null` si se puede. */
export function faltaParaGuardar(edicion: EdicionDeSaldo, fechaDeInicio: string | null): string | null {
  const falta = faltaEnLaFecha(edicion.fechaDeCorte, fechaDeInicio) ?? faltaEnLosMontos(edicion.renglones);
  if (falta) return falta;
  return edicion.modo === 'corregir' && !edicion.motivo.trim() ? 'Escriba por qué lo corrige.' : null;
}

export const datosDeSaldo = (edicion: EdicionDeSaldo): DatosDeSaldo => ({
  fechaDeCorte: edicion.fechaDeCorte,
  renglones: conGasto(edicion.renglones),
});

/** Lo que va a pasar, para confirmar antes de guardar. */
export function resumenDeGuardado(edicion: EdicionDeSaldo, ciclo: string): string {
  const nombres = new Map(edicion.renglones.map((renglon) => [renglon.rubroId, renglon.nombre]));
  const detalle = conGasto(edicion.renglones)
    .map(({ rubroId, monto }) => `${nombres.get(rubroId)} ${formatearMonto(monto)}`)
    .join(', ');
  const total = formatearMonto(totalEscrito(edicion.renglones));
  const verbo = edicion.modo === 'corregir' ? 'Lo ya gastado queda en' : 'Se anota como ya gastado';
  return `${verbo} ${total} en «${ciclo}», hasta el ${formatearFecha(edicion.fechaDeCorte)}: ${detalle}.`;
}

/**
 * Si la ficha del ciclo ofrece la pestaña. No tiene caso cuando no hay saldo ni compras que mostrar y el ciclo ya no lo
 * admite (carga cerrada o ciclo cerrado).
 */
export function seOfreceElSaldo(lectura: SaldoInicialDelCiclo | null): boolean {
  if (!lectura) return false;
  if (lectura.saldo) return true;
  const sinRemedio = ['saldo_inicial_con_carga_cerrada', 'ciclo_no_abierto'];
  return !sinRemedio.includes(lectura.impedimento?.codigo ?? '');
}

/** Cuánto ya está cargado aparte en un rubro del ciclo, para no sumarlo otra vez. */
export function cargadoAparte(lectura: SaldoInicialDelCiclo | null, rubroId: string): string | null {
  const compras = lectura?.comprasAnteriores.filter((c) => c.destino === 'ciclo' && c.rubroId === rubroId) ?? [];
  if (!compras.length) return null;
  return centavosATexto(compras.reduce((suma, compra) => suma + (centavosDeMonto(compra.monto) ?? 0), 0));
}
