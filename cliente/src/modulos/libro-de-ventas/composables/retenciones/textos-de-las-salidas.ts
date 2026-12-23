import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  OPCIONES_DEL_MES,
  TEXTOS_DEL_MES as textos,
  type FamiliaDeRetencion,
} from '../../textos-del-mes-de-la-retencion';
import { sumarMontos } from '../comunes/dinero';
import {
  enumerar,
  nombreDelMes,
  REGLAS_DE_CLIENTES_PRIVADOS,
  sinRepetir,
  type MesesDeRetencion,
} from './mes-de-la-retencion';
import { mismoPlan, motivoDelDestino, type EstadoDelMes, type Planes } from './planes-del-mes';

/** Lo que hace falta para escribir las opciones: el estado, sus filas, las salidas y todos los meses que aparecen. */
export interface Contexto {
  estado: EstadoDelMes;
  filas: MesesDeRetencion[];
  planes: Planes;
  meses: string[];
}

export const nombres = (contexto: Contexto, meses: readonly string[]): string =>
  enumerar(sinRepetir(meses).map((mes) => nombreDelMes(mes, contexto.meses)));

const variasFacturas = ({ planes }: Contexto): boolean => sinRepetir(planes.factura ?? []).length > 1;

/** «marzo Q1,800.00 y abril Q900.00»: cuánto cae en cada mes. */
export function montosPorMes(contexto: Contexto, destinos: readonly string[]): string {
  const partes = sinRepetir(destinos).map((mes) => {
    const montos = contexto.filas.filter((_, i) => destinos[i] === mes).map((fila) => fila.retencion.monto);
    return `${nombreDelMes(mes, contexto.meses)} ${formatearMonto(sumarMontos(montos))}`;
  });
  return enumerar(partes);
}

function familiaDe({ filas }: Contexto): FamiliaDeRetencion {
  const todas = (es: (fila: MesesDeRetencion) => boolean) => filas.every(es);
  if (todas(({ retencion }) => retencion.documentoId !== null && retencion.regla === 'iva_sector_publico')) {
    return 'estado';
  }
  const privadas = todas(
    ({ retencion }) => retencion.documentoId !== null && REGLAS_DE_CLIENTES_PRIVADOS.includes(retencion.regla),
  );
  return privadas ? 'privados' : 'otra';
}

const declaradosDe = (contexto: Contexto): string[] =>
  contexto.estado.declarado?.declarados.map((declarado) => declarado.periodo) ?? [];

/** Si alguno de esos meses está declarado con el bloqueo encendido, el texto que pide reabrirlo. */
export function bloqueoDe(contexto: Contexto, destinos: readonly string[]): string | null {
  const bloqueados = (contexto.estado.declarado?.declarados ?? [])
    .filter((declarado) => declarado.bloquea && destinos.includes(declarado.periodo))
    .map((declarado) => declarado.periodo);
  return bloqueados.length ? textos.reabrir(nombres(contexto, bloqueados)) : null;
}

/** La opción cuando hay un mes declarado: rectificarlo, reabrirlo primero o no tocarlo. */
function textoConDeclarado(contexto: Contexto, destinos: string[]): string {
  const bloqueo = bloqueoDe(contexto, destinos);
  if (bloqueo) return bloqueo;
  const declarados = declaradosDe(contexto);
  const tocados = destinos.filter((mes) => declarados.includes(mes));
  const todos = nombres(contexto, destinos);
  if (tocados.length === 0) {
    const { obligatorio } = motivoDelDestino(destinos, contexto.planes);
    return textos.sinTocar(todos, nombres(contexto, declarados), obligatorio);
  }
  return sinRepetir(tocados).length === sinRepetir(destinos).length
    ? textos.rectificar(todos)
    : textos.rectificarUnaParte(todos, nombres(contexto, tocados));
}

export function textoDeLaSalida(contexto: Contexto, salida: 'factura' | 'constancia' | 'regla'): string {
  const destinos = contexto.planes[salida] ?? [];
  if (contexto.estado.declarado) return textoConDeclarado(contexto, destinos);
  if (salida === 'regla') return textos.opcionSegunCorresponde(montosPorMes(contexto, destinos));
  if (variasFacturas(contexto)) {
    if (salida === 'factura') return textos.opcionCadaUna(montosPorMes(contexto, destinos));
    const total = formatearMonto(sumarMontos(contexto.filas.map((fila) => fila.retencion.monto)));
    return textos.opcionTodas(nombres(contexto, destinos), total);
  }
  return OPCIONES_DEL_MES[familiaDe(contexto)][salida]({
    factura: nombres(contexto, contexto.planes.factura ?? []),
    constancia: nombres(contexto, contexto.planes.constancia),
  });
}

function tituloDeDeclarados(contexto: Contexto): string {
  const declarados = declaradosDe(contexto);
  const lista = nombres(contexto, declarados);
  return declarados.length > 1 ? textos.declarados(lista) : textos.declarado(lista);
}

function tituloDeVariasFacturas(contexto: Contexto): string {
  const { factura, regla } = contexto.planes;
  const sigue = mismoPlan(factura, regla)
    ? textos.cadaUnaEnSuMes(montosPorMes(contexto, factura ?? []))
    : textos.queMesRestan;
  return `${textos.variasFacturas(nombres(contexto, factura ?? []))} ${sigue}`;
}

/** La pregunta (o la afirmación) que encabeza las opciones. */
export function encabezado(contexto: Contexto, hayOpciones: boolean): string {
  if (contexto.estado.declarado) return tituloDeDeclarados(contexto);
  const { factura, constancia } = contexto.planes;
  if (!hayOpciones) return textos.mismoMes(enumerar(sinRepetir(factura ?? constancia).map(mesConAnio)));
  if (variasFacturas(contexto)) return tituloDeVariasFacturas(contexto);
  return textos.mesesDistintos(contexto.filas.length > 1, {
    factura: nombres(contexto, factura ?? []),
    constancia: nombres(contexto, constancia),
  });
}

const mesConAnio = (mes: string): string => nombreDelMes(mes, ['0000-01-01']);
