import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { Movimiento } from '../../servicios/movimientos.api';
import { datosDeTercero } from '../comunes/tercero-del-movimiento';
import type { DatosNota } from '../../servicios/notas.api';

export const OPCIONES_DE_TIPO = { credito: 'Nota de crédito', debito: 'Nota de débito' };

/** Lo que muestra cada campo de la ventana mientras se edita una nota. */
export interface EdicionDeNota {
  abierta: boolean;
  id: string | null;
  cuentaBancariaId: string | null;
  tipo: 'credito' | 'debito';
  fecha: string;
  monto: string | number;
  /** Solo con un concepto que pide datos de intereses (H8): el monto es entonces el neto (bruto - ISR). */
  interesBruto: string | number;
  isrRetenido: string | number;
  /** Solo en una cuenta en moneda extranjera (U-8): el ISR en quetzales de la constancia del banco; vacío si no se escribe. */
  isrConstanciaEnQuetzales: string | number;
  conceptoId: string | null;
  referencia: string;
  beneficiario: string;
  /** De quién es el dinero (CT-TER-B), con lo que ya estaba guardado. */
  terceroId: string | null;
  terceroGuardado: string | null;
  terceroNombre: string | null;
  observaciones: string;
  /** Solo en una nota de débito nueva y con Cuentas por pagar activo: se registra ya marcada (el concepto lo fija la marca). */
  marcarParaCuentasPorPagar: boolean;
  /** En una cuenta en moneda extranjera: confirma el tipo de cambio de un día anterior. */
  confirmarTipoAnterior: boolean;
}

const NOTA_NUEVA: Omit<EdicionDeNota, 'abierta' | 'id'> = {
  cuentaBancariaId: null,
  tipo: 'credito',
  fecha: '',
  monto: '',
  interesBruto: '',
  isrRetenido: '',
  isrConstanciaEnQuetzales: '',
  conceptoId: null,
  referencia: '',
  beneficiario: '',
  terceroId: null,
  terceroGuardado: null,
  terceroNombre: null,
  observaciones: '',
  marcarParaCuentasPorPagar: false,
  confirmarTipoAnterior: false,
};

/** La ventana abierta con los datos de la nota, o vacía (con `tipo`) si es nueva. */
export function edicionDe(nota?: Movimiento, tipo: 'credito' | 'debito' = 'credito'): EdicionDeNota {
  if (!nota) return { abierta: true, id: null, ...NOTA_NUEVA, tipo };
  return {
    abierta: true,
    id: nota.id,
    cuentaBancariaId: nota.cuentaBancariaId,
    tipo: nota.tipo === 'credito' ? 'credito' : 'debito',
    fecha: textoDeEdicion(nota.fecha),
    monto: textoDeEdicion(nota.monto),
    interesBruto: textoDeEdicion(nota.interesBruto),
    isrRetenido: textoDeEdicion(nota.isrRetenido),
    isrConstanciaEnQuetzales: textoDeEdicion(nota.isrConstanciaEnQuetzales),
    conceptoId: nota.conceptoId,
    referencia: textoDeEdicion(nota.referencia),
    beneficiario: textoDeEdicion(nota.beneficiario),
    observaciones: textoDeEdicion(nota.observaciones),
    terceroId: nota.terceroId,
    terceroGuardado: nota.terceroId,
    terceroNombre: nota.terceroNombre,
    marcarParaCuentasPorPagar: false,
    confirmarTipoAnterior: false,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeNota = (edicion: EdicionDeNota): DatosNota => ({
  cuentaBancariaId: edicion.cuentaBancariaId ?? '',
  tipo: edicion.tipo,
  fecha: edicion.fecha,
  monto: textoDeEdicion(edicion.monto),
  interesBruto: textoONulo(edicion.interesBruto),
  isrRetenido: textoONulo(edicion.isrRetenido),
  isrConstanciaEnQuetzales: textoONulo(edicion.isrConstanciaEnQuetzales),
  referencia: textoONulo(edicion.referencia),
  beneficiario: textoONulo(edicion.beneficiario),
  observaciones: textoONulo(edicion.observaciones),
  ...(edicion.confirmarTipoAnterior ? { confirmarTipoAnterior: true } : {}),
  ...(edicion.marcarParaCuentasPorPagar && edicion.tipo === 'debito'
    ? { marcarParaCuentasPorPagar: true }
    : { conceptoId: edicion.conceptoId ?? '', ...datosDeTercero(edicion) }),
});
