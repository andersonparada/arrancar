import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { MovimientoDisponible, OpcionesDePago } from '../../servicios/pagos.api';
import { efectivoSegunElGuardado, type GuardadoDelPago } from './dinero-guardado-del-pago';
import { FORMAS, TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';

export interface OpcionDeRadio<T extends string> {
  valor: T;
  texto: string;
  ayuda?: string;
  deshabilitada?: boolean;
}

export interface ContextoDeLasFormas {
  /** `undefined` si no se ha podido saber: se ofrece sin afirmar que falte. */
  tipoDePersona: OpcionesDePago['tipoDePersona'] | undefined;
  conContabilidad: boolean;
  /** «pide_motivo» cambia la ayuda de «No sé todavía». */
  alCerrarElAnio: string;
  devolucion?: boolean;
  /** Al aclarar no cabe «No sé todavía», pero sí «Mi contador ya hizo la partida». */
  aclarar?: boolean;
  /** Cómo está el dinero guardado de la empresa; sin saberlo, el efectivo se ofrece sin más. */
  guardado?: GuardadoDelPago | undefined;
}

function delDueno(tipoDePersona: ContextoDeLasFormas['tipoDePersona']): OpcionDeRadio<'propietario'> {
  if (tipoDePersona === undefined) return { valor: 'propietario', texto: FORMAS.propietario };
  if (tipoDePersona === null) {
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
    { valor: 'efectivo' as const, texto: textos.efectivo, ...efectivoSegunElGuardado(contexto.guardado, contexto) },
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

/** «Cheque 101»: la referencia de Bancos ya puede decir qué es, y entonces no se repite. */
function nombreDelMovimiento({ tipo, numero }: MovimientoDisponible): string {
  const clase = TIPOS[tipo];
  if (!numero) return clase;
  return numero.toLowerCase().startsWith(clase.toLowerCase()) ? numero : `${clase} ${numero}`;
}

/** De un cheque se dice siempre a nombre de quién salió. */
export function textoDelMovimiento(m: MovimientoDisponible): string {
  const sinNombre = m.tipo === 'cheque' ? ' · sin beneficiario anotado' : '';
  const quien = m.beneficiario ? ` · ${m.beneficiario}` : sinNombre;
  const queda = m.disponible === m.monto ? '' : ` (quedan ${formatearMonto(m.disponible)})`;
  return `${formatearFecha(m.fecha)} · ${nombreDelMovimiento(m)} · ${formatearMonto(m.monto)}${queda}${quien} · ${m.cuenta}`;
}

/**
 * Al buscar, la lista trae solo lo que coincide; no se pierden de las opciones el que ya se eligió ni el que el pago que
 * se corrige ya tiene (para volver a él).
 */
export function opcionesDeMovimiento(
  movimientos: readonly MovimientoDisponible[],
  elegido: MovimientoDisponible | null = null,
  yaTiene?: MovimientoDisponible,
) {
  const fijos = [yaTiene, elegido?.id === yaTiene?.id ? null : elegido];
  const faltan = fijos.filter(
    (fijo): fijo is MovimientoDisponible => !!fijo && !movimientos.some((m) => m.id === fijo.id),
  );
  const todos = [...faltan, ...movimientos];
  return [
    { valor: null, texto: 'Elija el movimiento' },
    ...todos.map((m) => ({ valor: m.id as string | null, texto: textoDelMovimiento(m) })),
  ];
}

/** El movimiento elegido y el proveedor con que se trajo la lista donde se vio. */
export interface MovimientoRecordado {
  movimiento: MovimientoDisponible;
  proveedorId: string | undefined;
}

/** Lo que se ve al recordar: la lista, su proveedor y el movimiento que el pago que se corrige ya tiene. */
export interface ListaALaVista {
  movimientos: readonly MovimientoDisponible[];
  proveedorDeLaLista?: string | undefined;
  yaTiene?: MovimientoDisponible | undefined;
}

/**
 * El de la lista que se ve; si buscar otro lo quitó, el que ya se recordaba. El que el pago ya tiene se pudo recordar
 * antes de que llegara la lista, sin proveedor: ese se toma de nuevo, o se avisaría de un cambio que no hubo.
 */
export function recordarElegido(
  id: string | null,
  vista: ListaALaVista,
  anterior: MovimientoRecordado | null,
): MovimientoRecordado | null {
  const { movimientos, proveedorDeLaLista: proveedorId, yaTiene } = vista;
  const enLaLista = movimientos.find((m) => m.id === id);
  if (enLaLista) return { movimiento: enLaLista, proveedorId };
  const elQueTiene = yaTiene && yaTiene.id === id ? { movimiento: yaTiene, proveedorId } : null;
  const sirve = anterior?.movimiento.id === id && (anterior.proveedorId !== undefined || !elQueTiene);
  return sirve ? anterior : elQueTiene;
}

/** Lo que se dice al pie de la lista: que está cortada o que la búsqueda no encontró nada. */
export function avisoDeMovimientos(lista: { buscado: string; cantidad: number; hayMas: boolean }): string | null {
  const { buscado, cantidad, hayMas } = lista;
  if (hayMas && buscado) return `Hay más de ${cantidad} que coinciden. Escriba más para acotar.`;
  if (hayMas) {
    return `Se muestran solo los ${cantidad} más recientes. Escriba el número, el beneficiario o el monto para buscar los demás.`;
  }
  return buscado && !cantidad ? 'Ningún movimiento disponible coincide.' : null;
}

/**
 * Lo que se dice del cheque elegido. Si cambió el proveedor y el cheque ya no vino en la lista, su aviso era del
 * anterior: solo se pide revisar a nombre de quién está.
 */
export function avisoDelElegido(
  recordado: MovimientoRecordado | null,
  proveedorDeLaLista: string | undefined,
): string | undefined {
  if (!recordado) return undefined;
  const { movimiento, proveedorId } = recordado;
  if (proveedorId === proveedorDeLaLista) return movimiento.aviso;
  if (movimiento.tipo !== 'cheque') return undefined;
  const aNombre = movimiento.beneficiario?.trim()
    ? `está a nombre de ${movimiento.beneficiario}`
    : 'no tiene beneficiario anotado';
  // «…, S.A.» ya trae su punto.
  const punto = aNombre.endsWith('.') ? '' : '.';
  return `Cambió el proveedor y este cheque ${aNombre}${punto} Revise que sea el de esta compra; si lo es, puede guardar.`;
}

// Los dos permisos: sin el de ver no se entra a la pantalla, y sin el otro no se puede anotar en ella.
const NOTAS = { to: '/bancos/notas', permisos: ['bancos.notas.ver', 'bancos.notas.crear'] };
const CHEQUES = { to: '/bancos/cheques', permisos: ['bancos.cheques.ver', 'bancos.cheques.emitir'] };

/** Dónde se anota el movimiento que falta, según lo que se busca; solo a donde este usuario puede entrar y anotar. */
export function dondeAnotar(devolucion: boolean, puede: (permiso: string) => boolean) {
  const enlaces = devolucion
    ? [{ ...NOTAS, texto: textos.anotarElCredito }]
    : [
        { ...NOTAS, texto: textos.anotarElDebito },
        { ...CHEQUES, texto: textos.emitirElCheque },
      ];
  return enlaces.filter(({ permisos }) => permisos.every(puede));
}
