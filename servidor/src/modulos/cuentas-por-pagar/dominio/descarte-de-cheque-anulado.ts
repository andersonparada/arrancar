import {
  MEDIOS_DEL_PAGO_SUSTITUTO,
  NATURALEZAS_DE_DEUDA,
  type CausaDeDescarte,
  type MedioDelPagoSustituto,
  type NaturalezaDeDeuda,
} from './cheques-de-apertura-anulados.js';
import {
  DatoDeDecisionInvalido,
  FechaDelPagoSustitutoInvalida,
  FechaDePrescripcionInvalida,
  PagoSustitutoRegistradoAqui,
} from './errores-de-cheques-anulados.js';

/** Lo que el usuario manda al descartar; cada causa usa solo lo suyo y el resto se ignora. */
export interface PeticionDeDescarte {
  causa: CausaDeDescarte;
  proveedorId?: string | null;
  naturaleza?: string | null;
  medio?: string | null;
  movimientoDePagoId?: string | null;
  moduloDelPago?: string | null;
  documentoDelPagoId?: string | null;
  fecha?: string | null;
}

/** Lo que se sabe del cheque y del día al descartar. */
export interface ContextoDelDescarte {
  fechaDelInverso: string;
  hoy: string;
  /** Primer día de operaciones de la empresa (el día siguiente al corte). */
  inicio: string;
}

/** Las columnas de la decisión que dependen de la causa; `fecha` nula = la pone el pago de Bancos al ligarlo. */
export interface DatosDeDescarte {
  causaDeDescarte: CausaDeDescarte;
  proveedorId: string | null;
  naturaleza: NaturalezaDeDeuda | null;
  fecha: string | null;
  medioDePago: MedioDelPagoSustituto | null;
  movimientoDePagoId: string | null;
  moduloDelPago: string | null;
  documentoDelPagoId: string | null;
}

const MAXIMO_DEL_MODULO = 60;

const sinPago = (causa: CausaDeDescarte, fecha: string | null): DatosDeDescarte => ({
  causaDeDescarte: causa,
  proveedorId: null,
  naturaleza: null,
  fecha,
  medioDePago: null,
  movimientoDePagoId: null,
  moduloDelPago: null,
  documentoDelPagoId: null,
});

/** @throws DatoDeDecisionInvalido si falta o no es una de las cuatro. */
export function naturalezaValida(valor: string | null | undefined): NaturalezaDeDeuda {
  if (!NATURALEZAS_DE_DEUDA.includes(valor as NaturalezaDeDeuda))
    throw new DatoDeDecisionInvalido(
      'Elija qué es la deuda: proveedor, acreedor vario, remuneración o socio.',
      'naturaleza',
    );
  return valor as NaturalezaDeDeuda;
}

function exigir(valor: string | null | undefined, mensaje: string, campo: string): string {
  if (!valor) throw new DatoDeDecisionInvalido(mensaje, campo);
  return valor;
}

function pagadaAntesDelCorte(p: PeticionDeDescarte, c: ContextoDelDescarte): DatosDeDescarte {
  return {
    ...sinPago('pagada_antes_del_corte', c.fechaDelInverso),
    proveedorId: exigir(p.proveedorId, 'Elija el proveedor al que se pagó dos veces.', 'proveedorId'),
    naturaleza: naturalezaValida(p.naturaleza),
  };
}

/** `prescrita`: la fecha la elige el usuario, desde el inverso y hasta hoy. */
function prescrita(p: PeticionDeDescarte, c: ContextoDelDescarte): DatosDeDescarte {
  const fecha = exigir(p.fecha, 'Indique la fecha en que se cumplió el plazo.', 'fecha');
  if (fecha < c.fechaDelInverso || fecha > c.hoy) throw new FechaDePrescripcionInvalida(c.fechaDelInverso);
  return sinPago('prescrita', fecha);
}

function conEfectivo(p: PeticionDeDescarte, c: ContextoDelDescarte): DatosDeDescarte {
  const modulo = exigir(p.moduloDelPago, 'Indique el módulo que registró el pago.', 'moduloDelPago').trim();
  if (modulo.length > MAXIMO_DEL_MODULO)
    throw new DatoDeDecisionInvalido('El módulo es demasiado largo.', 'moduloDelPago');
  if (modulo === 'cuentas-por-pagar') throw new PagoSustitutoRegistradoAqui();
  const fecha = exigir(p.fecha, 'Indique la fecha del pago.', 'fecha');
  if (fecha < c.inicio || fecha > c.hoy) throw new FechaDelPagoSustitutoInvalida(c.inicio);
  return {
    ...sinPago('ya_pagada', fecha),
    medioDePago: 'efectivo',
    moduloDelPago: modulo,
    documentoDelPagoId: exigir(p.documentoDelPagoId, 'Indique el documento que pagó.', 'documentoDelPagoId'),
  };
}

function yaPagada(p: PeticionDeDescarte, c: ContextoDelDescarte): DatosDeDescarte {
  const medio = p.medio as MedioDelPagoSustituto;
  if (!MEDIOS_DEL_PAGO_SUSTITUTO.includes(medio))
    throw new DatoDeDecisionInvalido('Elija con qué se pagó: cuenta bancaria o efectivo.', 'medio');
  if (medio === 'efectivo') return conEfectivo(p, c);
  return {
    ...sinPago('ya_pagada', null),
    medioDePago: 'cuenta_bancaria',
    movimientoDePagoId: exigir(p.movimientoDePagoId, 'Elija el pago hecho en Bancos.', 'movimientoDePagoId'),
  };
}

const POR_CAUSA: Record<CausaDeDescarte, (p: PeticionDeDescarte, c: ContextoDelDescarte) => DatosDeDescarte> = {
  ya_pagada: yaPagada,
  pagada_antes_del_corte: pagadaAntesDelCorte,
  no_se_debe: (_p, c) => sinPago('no_se_debe', c.fechaDelInverso),
  prescrita,
};

/**
 * Lo que pide cada causa de descarte (diseño CP-AP §2.5): `ya_pagada` el pago sustituto, `pagada_antes_del_corte` el
 * proveedor y la naturaleza, `prescrita` la fecha que elige el usuario, `no_se_debe` nada más que el motivo.
 * @throws DatoDeDecisionInvalido, FechaDePrescripcionInvalida, FechaDelPagoSustitutoInvalida, PagoSustitutoRegistradoAqui
 */
export function datosDeDescarte(peticion: PeticionDeDescarte, contexto: ContextoDelDescarte): DatosDeDescarte {
  return POR_CAUSA[peticion.causa](peticion, contexto);
}
