import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { SolicitudDeApertura } from '../../servicios/tipos-de-saldos-iniciales';

/** Lo escrito: cuánto se da por cobrado de cada documento marcado (la llave es el cargo), el motivo y la fecha. */
export interface EdicionDeApertura {
  montos: Record<string, string>;
  motivo: string;
  fecha: string;
}

export const aperturaVacia = (): EdicionDeApertura => ({ montos: {}, motivo: '', fecha: '' });

interface Cargo {
  id: string;
  saldo: string;
  clase: 'formal' | 'control';
}

export const AVISO_DE_DOS_CLASES =
  'Las facturas y los cargos sin factura van en registros separados. Guarde primero unos y después los otros.';

/** Con qué se cobra cada documento: «Otro cargo» no tiene factura. */
export const claseDeApertura = (clase: Cargo['clase']): string => (clase === 'control' ? 'Sin factura' : 'Con factura');

/** Con la carga abierta, un saldo sin movimientos no se aplica: se corrige en Saldos iniciales. */
export const seCorrigeEnSuSaldo = (cargo: { tieneMovimientos: boolean }, cargaAbierta: boolean): boolean =>
  cargaAbierta && !cargo.tieneMovimientos;

/** Verdadero si lo marcado mezcla facturas y cargos sin factura. */
export function mezclaClases(montos: Record<string, string>, cargos: readonly Cargo[]): boolean {
  const marcadas = cargos.filter(({ id }) => id in montos).map(({ clase }) => claseDeApertura(clase));
  return new Set(marcadas).size > 1;
}

const centavos = (texto: string): number => aCentavos(String(texto).trim()) ?? 0;

/** Marca un documento con todo lo que debe, o lo desmarca. */
export function alternarCargo(montos: Record<string, string>, cargo: Cargo): Record<string, string> {
  const resto = { ...montos };
  if (cargo.id in resto) delete resto[cargo.id];
  else resto[cargo.id] = cargo.saldo;
  return resto;
}

export const marcarTodos = (cargos: readonly Cargo[]): Record<string, string> =>
  Object.fromEntries(cargos.map(({ id, saldo }) => [id, saldo]));

export const totalDeApertura = (montos: Record<string, string>): string =>
  centavosATexto(Object.values(montos).reduce((suma, monto) => suma + centavos(monto), 0));

/** Los errores por documento (su id), más «documentos» y «motivo». */
export function erroresDeApertura(edicion: EdicionDeApertura, cargos: readonly Cargo[]): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const { id, saldo } of cargos.filter((cargo) => cargo.id in edicion.montos)) {
    const monto = centavos(edicion.montos[id] ?? '');
    if (monto <= 0) errores[id] = 'Escriba un monto mayor que cero.';
    else if (monto > centavos(saldo)) errores[id] = `No puede pasar de ${formatearMonto(saldo)}.`;
  }
  if (Object.keys(edicion.montos).length === 0) errores.documentos = 'Marque al menos un documento.';
  else if (mezclaClases(edicion.montos, cargos)) errores.documentos = AVISO_DE_DOS_CLASES;
  if (!edicion.motivo.trim()) errores.motivo = 'Escriba el motivo: queda registrado en la auditoría.';
  return errores;
}

export function solicitudDeApertura(clienteId: string, edicion: EdicionDeApertura): SolicitudDeApertura {
  return {
    clienteId,
    aplicaciones: Object.entries(edicion.montos).map(([cargoId, monto]) => ({
      cargoId,
      monto: String(monto).trim(),
    })),
    motivo: edicion.motivo.trim(),
    ...(edicion.fecha ? { fecha: edicion.fecha } : {}),
  };
}

export function resumenDeApertura(montos: Record<string, string>, cliente: string): string {
  const cantidad = Object.keys(montos).length;
  const documentos = cantidad === 1 ? '1 documento' : `${cantidad} documentos`;
  return `Se dan por cobrados ${documentos} de ${cliente} por ${formatearMonto(totalDeApertura(montos))}. No entra dinero y no se entrega recibo.`;
}
