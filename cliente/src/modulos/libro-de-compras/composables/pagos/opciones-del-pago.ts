import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { MovimientoDisponible, OpcionesDePago } from '../../servicios/pagos.api';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';

export interface OpcionDeRadio<T extends string> {
  valor: T;
  texto: string;
  ayuda?: string;
  deshabilitada?: boolean;
}

export interface ContextoDeLasFormas {
  tipoDePersona: OpcionesDePago['tipoDePersona'];
  conContabilidad: boolean;
  /** «pide_motivo» cambia la ayuda de «No sé todavía». */
  alCerrarElAnio: string;
  devolucion?: boolean;
  /** Al aclarar no cabe «No sé todavía», pero sí «Mi contador ya hizo la partida». */
  aclarar?: boolean;
}

function delDueno(tipoDePersona: OpcionesDePago['tipoDePersona']): OpcionDeRadio<'propietario'> {
  if (!tipoDePersona) {
    return { valor: 'propietario', texto: textos.dueno, ayuda: textos.faltaTipoDePersona, deshabilitada: true };
  }
  const socio = tipoDePersona === 'juridica';
  return {
    valor: 'propietario',
    texto: socio ? textos.socio : textos.dueno,
    ayuda: socio ? textos.socioAyuda : textos.duenoAyuda,
  };
}

function ayudaDeNoSe({ conContabilidad, alCerrarElAnio }: ContextoDeLasFormas): string {
  if (!conContabilidad) return textos.noSeSinContabilidad;
  return alCerrarElAnio === 'pide_motivo' ? textos.noSePideMotivo : textos.noSeAyuda;
}

/** «¿Con qué se pagó?»: la devolución no admite «No sé todavía». */
export function opcionesDeForma(
  contexto: ContextoDeLasFormas,
): OpcionDeRadio<'efectivo' | 'banco' | 'propietario' | 'por_aclarar' | 'contador'>[] {
  const formas = [
    { valor: 'efectivo' as const, texto: textos.efectivo },
    { valor: 'banco' as const, texto: textos.banco, ayuda: textos.bancoAyuda },
    delDueno(contexto.tipoDePersona),
  ];
  if (contexto.devolucion) return formas;
  if (contexto.aclarar) {
    return [...formas, { valor: 'contador' as const, texto: textos.contador, ayuda: textos.contadorAyuda }];
  }
  return [...formas, { valor: 'por_aclarar' as const, texto: textos.noSe, ayuda: ayudaDeNoSe(contexto) }];
}

const TIPOS = { cheque: 'Cheque', debito: 'Nota de débito', credito: 'Nota de crédito' };

function textoDelMovimiento(m: MovimientoDisponible): string {
  const quien = m.beneficiario ? ` · ${m.beneficiario}` : '';
  const queda = m.disponible === m.monto ? '' : ` (quedan ${formatearMonto(m.disponible)})`;
  const numero = m.numero ? ` ${m.numero}` : '';
  return `${formatearFecha(m.fecha)} · ${TIPOS[m.tipo]}${numero} · ${formatearMonto(m.monto)}${queda}${quien} · ${m.cuenta}`;
}

export const opcionesDeMovimiento = (movimientos: readonly MovimientoDisponible[]) => [
  { valor: null, texto: 'Elija el movimiento' },
  ...movimientos.map((m) => ({ valor: m.id as string | null, texto: textoDelMovimiento(m) })),
];
