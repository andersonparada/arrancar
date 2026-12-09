import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { MovimientoSolicitado, TipoManual } from '../servicios/tipos-de-caja';

type Campo = string | number | null;

/** Qué se escribe para registrar un movimiento de caja. */
export interface EdicionDeMovimiento {
  tipo: TipoManual;
  medioId: string | null;
  monto: Campo;
  conceptoId: string | null;
  descripcion: string;
  referencia: string;
  fotoArchivoId: string | null;
}

/** Los tipos que se registran en esta pantalla, con el permiso de cada uno (el servidor valida el mismo). */
export const TIPOS_DE_MOVIMIENTO: readonly {
  tipo: TipoManual;
  titulo: string;
  permiso: string;
  resumen: string;
}[] = [
  {
    tipo: 'ingreso',
    titulo: 'Ingreso',
    permiso: 'cuentas-por-cobrar.movimientos.ingresar',
    resumen: 'Entra dinero que no es una venta (cambio, aporte).',
  },
  {
    tipo: 'gasto',
    titulo: 'Gasto',
    permiso: 'cuentas-por-cobrar.movimientos.gastar',
    resumen: 'Se paga algo con el dinero de la caja.',
  },
  {
    tipo: 'retiro',
    titulo: 'Retiro',
    permiso: 'cuentas-por-cobrar.movimientos.retirar',
    resumen: 'El dueño saca dinero de la caja.',
  },
  {
    tipo: 'deposito',
    titulo: 'Depósito al banco',
    permiso: 'cuentas-por-cobrar.movimientos.depositar',
    resumen: 'Se lleva dinero al banco; queda en tránsito hasta confirmarse.',
  },
  {
    tipo: 'traslado',
    titulo: 'Traslado a otra caja',
    permiso: 'cuentas-por-cobrar.movimientos.trasladar',
    resumen: 'Pasa dinero a otra caja; queda en tránsito hasta que la otra caja lo acepte.',
  },
];

export const edicionDeMovimiento = (tipo: TipoManual): EdicionDeMovimiento => ({
  tipo,
  medioId: null,
  monto: '',
  conceptoId: null,
  descripcion: '',
  referencia: '',
  fotoArchivoId: null,
});

/** El ingreso y el gasto dicen para qué fueron; los demás tipos no llevan concepto. */
export const llevaConcepto = (tipo: TipoManual): boolean => tipo === 'ingreso' || tipo === 'gasto';

/** El comprobante se pide en el gasto y la boleta en el depósito; el servidor dice cuándo es obligatorio. */
export const llevaComprobante = (tipo: TipoManual): boolean => tipo === 'gasto' || tipo === 'deposito';

/** Lo que falta escribir antes de enviar, por campo; vacío si está completo. */
export function faltantesDelMovimiento(edicion: EdicionDeMovimiento): Record<string, string> {
  const faltantes: Record<string, string> = {};
  const centavos = aCentavos(textoDeEdicion(edicion.monto));
  if (centavos === null || centavos <= 0) faltantes.monto = 'Escriba un monto mayor que cero, con hasta dos decimales.';
  if (!edicion.medioId) faltantes.medioId = 'Elija con qué se mueve el dinero (efectivo, cheque…).';
  if (llevaConcepto(edicion.tipo) && !edicion.conceptoId) faltantes.conceptoId = 'Elija para qué es este movimiento.';
  return faltantes;
}

/** El cuerpo de registrar; `clave` evita que un doble toque cree dos movimientos. */
export function cuerpoDelMovimiento(
  edicion: EdicionDeMovimiento,
  turnoId: string,
  clave: string,
): MovimientoSolicitado {
  return {
    turnoId,
    tipo: edicion.tipo,
    medioId: edicion.medioId ?? '',
    monto: textoDeEdicion(edicion.monto).trim(),
    conceptoId: llevaConcepto(edicion.tipo) ? edicion.conceptoId : null,
    descripcion: textoONulo(edicion.descripcion),
    referencia: textoONulo(edicion.referencia),
    fotoArchivoId: edicion.fotoArchivoId,
    autorizacionId: null,
    claveDeIdempotencia: clave,
  };
}
