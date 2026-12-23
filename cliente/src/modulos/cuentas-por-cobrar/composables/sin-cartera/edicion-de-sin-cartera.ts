import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { normalizarTexto } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { ClaseSinCartera, PendienteSinCartera, SeleccionSinCartera } from '../../servicios/tipos-de-sin-cartera';
import { tituloDeDocumento } from '../detalles-de-documento';

/** Lo más que acepta el servidor en un solo ingreso. */
export const MAXIMO_POR_INGRESO = 200;

export interface FiltrosDeSinCartera {
  texto: string;
  clase: ClaseSinCartera | '';
}

export const OPCIONES_DE_CLASE_SIN_CARTERA: { valor: ClaseSinCartera | ''; texto: string }[] = [
  { valor: '', texto: 'Todo' },
  { valor: 'por_cobrar_sin_cartera', texto: 'Por cobrar' },
  { valor: 'saldo_a_favor_sin_cartera', texto: 'A favor del cliente' },
];

/** Un documento puede salir dos veces (por cobrar y a favor): la marca es del par documento y clase. */
export const claveDePendiente = ({ documentoId, clase }: PendienteSinCartera): string => `${documentoId}:${clase}`;

export const esPorCobrar = ({ clase }: PendienteSinCartera): boolean => clase === 'por_cobrar_sin_cartera';

/** Por nombre del cliente y, del mismo cliente, del documento más antiguo al más nuevo; sin cliente, al final. */
export function ordenarPendientes(pendientes: readonly PendienteSinCartera[]): PendienteSinCartera[] {
  return [...pendientes].sort(
    (a, b) =>
      Number(a.clienteNombre === null) - Number(b.clienteNombre === null) ||
      (a.clienteNombre ?? '').localeCompare(b.clienteNombre ?? '', 'es') ||
      a.fechaEmision.localeCompare(b.fechaEmision),
  );
}

/** Busca por cliente o por número de documento, sin distinguir tildes ni mayúsculas. */
export function filtrarPendientes(
  pendientes: readonly PendienteSinCartera[],
  { texto, clase }: FiltrosDeSinCartera,
): PendienteSinCartera[] {
  const buscado = normalizarTexto(texto.trim());
  return pendientes.filter(
    (pendiente) =>
      (!clase || pendiente.clase === clase) &&
      normalizarTexto(`${pendiente.clienteNombre ?? ''} ${tituloDeDocumento(pendiente)}`).includes(buscado),
  );
}

/** Marca o desmarca; no deja pasar del máximo de un ingreso. */
export function alternarPendiente(marcadas: readonly string[], clave: string): string[] {
  if (marcadas.includes(clave)) return marcadas.filter((marcada) => marcada !== clave);
  return marcadas.length >= MAXIMO_POR_INGRESO ? [...marcadas] : [...marcadas, clave];
}

/** Suma a lo marcado todo lo que se ve y puede entrar, hasta el máximo. */
export function marcarVisibles(marcadas: readonly string[], visibles: readonly PendienteSinCartera[]): string[] {
  const nuevas = visibles.filter(({ impedimento }) => impedimento === null).map(claveDePendiente);
  return [...new Set([...marcadas, ...nuevas])].slice(0, MAXIMO_POR_INGRESO);
}

const sumar = (lista: readonly PendienteSinCartera[]): string =>
  centavosATexto(lista.reduce((suma, { saldo }) => suma + (aCentavos(saldo) ?? 0), 0));

export interface TotalesDeSinCartera {
  cargos: number;
  porCobrar: string;
  abonos: number;
  aFavor: string;
}

export function totalesDePendientes(lista: readonly PendienteSinCartera[]): TotalesDeSinCartera {
  const cargos = lista.filter(esPorCobrar);
  const abonos = lista.filter((pendiente) => !esPorCobrar(pendiente));
  return { cargos: cargos.length, porCobrar: sumar(cargos), abonos: abonos.length, aFavor: sumar(abonos) };
}

export const seleccionDe = (lista: readonly PendienteSinCartera[]): SeleccionSinCartera[] =>
  lista.map(({ documentoId, clase }) => ({ documentoId, clase }));

const cuantos = (cantidad: number): string => (cantidad === 1 ? '1 documento' : `${cantidad} documentos`);

/** Lo que se le dice a la persona antes de ingresar: qué entra, cómo y por cuánto. */
export function resumenDeIngreso(lista: readonly PendienteSinCartera[], avisoDePagos = ''): string {
  const { cargos, porCobrar, abonos, aFavor } = totalesDePendientes(lista);
  return [
    `${lista.length === 1 ? 'Se ingresará' : 'Se ingresarán'} ${cuantos(lista.length)} a la cartera.`,
    cargos > 0 &&
      `Por cobrar: ${cuantos(cargos)} por ${formatearMonto(porCobrar)}. Entran como cargos por el saldo; vencen según las condiciones del cliente contadas desde la emisión, así que pueden entrar ya vencidos.`,
    abonos > 0 &&
      `A favor del cliente: ${cuantos(abonos)} por ${formatearMonto(aFavor)}. Entran como abonos libres: no se aplican solos.`,
    avisoDePagos,
    'Si uno no puede entrar, no entra ninguno. Esta pantalla no permite deshacerlo.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export const mensajeDeIngresados = (cantidad: number): string =>
  cantidad === 1 ? 'Se ingresó 1 documento a la cartera.' : `Se ingresaron ${cantidad} documentos a la cartera.`;

export function detallesDePendiente(pendiente: PendienteSinCartera): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Emisión', valor: formatearFecha(pendiente.fechaEmision) },
    { etiqueta: 'Total del documento', valor: formatearMonto(pendiente.total) },
    {
      etiqueta: esPorCobrar(pendiente) ? 'Entra por cobrar' : 'Entra a favor',
      valor: formatearMonto(pendiente.saldo),
    },
  ];
}
