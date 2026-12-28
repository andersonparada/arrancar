import { PesajeDeLoteInvalido } from '../../../dominio/errores-de-pesajes.js';
import type { PropiedadesDeLote } from '../../../dominio/lote.js';
import { cabezasQueHubo } from '../../../dominio/saldo-diario.js';
import type { PesajeDeLoteDto, SolicitudDePesajeDeLote } from '../../dto/pesaje.dto.js';
import { vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import type { DependenciasDePesajesDeLote } from './dependencias-de-pesajes.js';

/** Las cabezas que el lote tenía ese día, contando las que entraron y las que salieron en él. */
async function cabezasDelDia(
  { movimientos, pertenencias }: DependenciasDePesajesDeLote,
  lote: PropiedadesDeLote,
  fecha: string,
): Promise<{ cabezas: number; completas: boolean }> {
  if (lote.manejo === 'por_animal') return pertenencias.cabezasElDia(lote.id.valor, fecha);
  const libro = vigentes(await movimientos.delLote(lote.id.valor));
  return { cabezas: cabezasQueHubo(libro, fecha), completas: true };
}

/**
 * No se pesan más cabezas que las que el lote tenía el día del pesaje.
 * @returns el aviso, si las pasa pero no se sabe con certeza cuántas había; si no, `null`.
 * @throws PesajeDeLoteInvalido si las pasa y la cifra es segura; señala el campo de las cabezas.
 */
export async function revisarCabezasPesadas(
  dependencias: DependenciasDePesajesDeLote,
  lote: PropiedadesDeLote,
  { fecha, cabezasPesadas }: SolicitudDePesajeDeLote,
): Promise<string | null> {
  const { cabezas, completas } = await cabezasDelDia(dependencias, lote, fecha);
  if (cabezasPesadas <= cabezas) return null;
  const habia = `${cabezas} ${cabezas === 1 ? 'cabeza' : 'cabezas'}`;
  if (!completas)
    return `En lo que usted ve, el lote tenía ${habia} el ${fecha} y se anotaron ${cabezasPesadas} pesadas: revise la cifra (puede haber animales que ya están en una finca que usted no ve).`;
  throw new PesajeDeLoteInvalido(
    `El ${fecha} el lote tenía ${habia}: no se pueden pesar ${cabezasPesadas}. Revise las cabezas o la fecha.`,
    { campo: 'cabezasPesadas' },
  );
}

export const conAviso = (pesaje: PesajeDeLoteDto, aviso: string | null): PesajeDeLoteDto =>
  aviso === null ? pesaje : { ...pesaje, aviso };
