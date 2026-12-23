import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CuadreDeSaldosIniciales, EstadoDeLaCarga } from '../../servicios/tipos-de-saldos-iniciales';

/** El día al que se cargan los saldos: el anterior a la fecha de inicio. */
export function diaDelCorte(fechaDeInicio: string): string {
  const fecha = new Date(`${fechaDeInicio}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() - 1);
  return fecha.toISOString().slice(0, 10);
}

/** Por qué no se puede cargar ni cambiar, o `null` si la carga está abierta. */
export function motivoDeSoloLectura(carga: EstadoDeLaCarga, cartera: boolean): string | null {
  if (!cartera) return 'La cartera está apagada: lo cargado solo se puede consultar.';
  if (!carga.fechaDeInicio) {
    return 'La empresa todavía no tiene fecha de inicio. Regístrela en la carga inicial de la empresa y vuelva aquí.';
  }
  return carga.cerrada ? 'La carga inicial ya se cerró: los saldos no se pueden agregar, corregir ni eliminar.' : null;
}

/** Las cifras del cuadre, ya con formato. */
export function cifrasDelCuadre(revision: CuadreDeSaldosIniciales['revision']) {
  return (revision?.cifras ?? []).map(({ clave, etiqueta, tipo, valor }) => ({
    clave,
    etiqueta,
    valor: tipo === 'monto' ? formatearMonto(valor) : valor,
  }));
}

export const textoDelCorte = (carga: EstadoDeLaCarga): string | null =>
  carga.fechaDeInicio ? `Saldos al ${formatearFecha(diaDelCorte(carga.fechaDeInicio))}` : null;
