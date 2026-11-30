import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Conciliacion, type FotoDelCalculo } from '../../dominio/conciliacion.js';
import type { conciliaciones } from './conciliaciones.tablas.js';

type Fila = typeof conciliaciones.$inferSelect;

function fotoDesdeLaFila(fila: Fila): FotoDelCalculo | null {
  if (fila.fotoSaldoSegunLibros === null || fila.fotoSaldoCalculadoEstadoDeCuenta === null) return null;
  return {
    saldoSegunLibros: fila.fotoSaldoSegunLibros,
    saldoCalculadoEstadoDeCuenta: fila.fotoSaldoCalculadoEstadoDeCuenta,
    totalChequesEnCirculacion: fila.fotoTotalChequesEnCirculacion ?? '0.00',
    totalOtrosDebitosEnTransito: fila.fotoTotalOtrosDebitosEnTransito ?? '0.00',
    totalCreditosEnTransito: fila.fotoTotalCreditosEnTransito ?? '0.00',
    totalCobradosAntesDeSuFecha: fila.fotoTotalCobradosAntesDeSuFecha ?? '0.00',
    totalCuotasPorFacturar: fila.fotoTotalCuotasPorFacturar,
  };
}

const SIN_FOTO = {
  fotoSaldoSegunLibros: null,
  fotoSaldoCalculadoEstadoDeCuenta: null,
  fotoTotalChequesEnCirculacion: null,
  fotoTotalOtrosDebitosEnTransito: null,
  fotoTotalCreditosEnTransito: null,
  fotoTotalCobradosAntesDeSuFecha: null,
  fotoTotalCuotasPorFacturar: null,
};

function columnasDeLaFoto(foto: FotoDelCalculo | null) {
  if (!foto) return SIN_FOTO;
  return {
    fotoSaldoSegunLibros: foto.saldoSegunLibros,
    fotoSaldoCalculadoEstadoDeCuenta: foto.saldoCalculadoEstadoDeCuenta,
    fotoTotalChequesEnCirculacion: foto.totalChequesEnCirculacion,
    fotoTotalOtrosDebitosEnTransito: foto.totalOtrosDebitosEnTransito,
    fotoTotalCreditosEnTransito: foto.totalCreditosEnTransito,
    fotoTotalCobradosAntesDeSuFecha: foto.totalCobradosAntesDeSuFecha,
    fotoTotalCuotasPorFacturar: foto.totalCuotasPorFacturar ?? null,
  };
}

function propiedadesDeLaEntidad(fila: Fila) {
  const { id, empresaId, cuentaBancariaId, anio, mes, estado, elaboradaPor, elaboradaEn } = fila;
  const { autorizadaPor, autorizadaEn, saldoEstadoDeCuenta, previaAlSaldoTranscrito } = fila;
  const { estadoDeCuentaArchivoId, hasta, corteId } = fila;
  return {
    id: Identificador.desde<'Conciliacion'>(id),
    empresaId: Identificador.desde<'Empresa'>(empresaId),
    cuentaBancariaId,
    anio,
    mes,
    estado: estado as 'en_proceso' | 'elaborada' | 'autorizada',
    elaboradaPor,
    elaboradaEn,
    autorizadaPor,
    autorizadaEn,
    saldoEstadoDeCuenta,
    previaAlSaldoTranscrito,
    estadoDeCuentaArchivoId,
    hasta,
    corteId,
  };
}

/** Traduce entre la fila de la tabla y la entidad; la foto viaja en siete columnas planas. */
export const mapeadorDeConciliacion = {
  aEntidad(fila: Fila): Conciliacion {
    return Conciliacion.reconstruir({ ...propiedadesDeLaEntidad(fila), foto: fotoDesdeLaFila(fila) });
  },

  aFila(conciliacion: Conciliacion): typeof conciliaciones.$inferInsert {
    const { id, empresaId, foto, ...datos } = conciliacion.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor, ...columnasDeLaFoto(foto) };
  },
};
