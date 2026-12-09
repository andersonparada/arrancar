import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { Animal } from '../../../dominio/animal.js';
import { seAbreLactancia } from '../../../dominio/lactancia.js';
import type { TipoDeParto } from '../../../dominio/parto.js';
import { cuentaComoParto } from '../../../dominio/reglas-del-parto.js';
import type { RepositorioLactancias } from '../../puertos/repositorio-de-reproduccion.js';

/**
 * El parto abre la lactancia de la madre (un aborto no) si su especie tiene lactancia que se ordeña y es de leche o doble propósito.
 * Si tenía una abierta sin secar, la cierra el día anterior (motivo `otro`). Si el parto no es el más reciente de su
 * lactancia (se captura un parto atrasado), no abre nada: no puede traslaparse con otra. Devuelve si la abrió.
 */
export async function abrirLactanciaDelParto(
  lactancias: RepositorioLactancias,
  { madre, partoId, fecha, tipo }: { madre: Animal; partoId: string; fecha: string; tipo: TipoDeParto },
): Promise<boolean> {
  if (!cuentaComoParto(tipo)) return false;
  const { id, especie, proposito } = madre.instantanea();
  if (!seAbreLactancia(especie, proposito)) return false;
  const ultima = await lactancias.ultimaDe(id.valor);
  if (ultima !== null) {
    if (ultima.desde >= fecha || (ultima.hasta !== null && ultima.hasta >= fecha)) return false;
    if (ultima.hasta === null) await lactancias.cerrar(ultima.id, { hasta: sumarDias(fecha, -1), motivo: 'otro' });
  }
  await lactancias.abrir({ hembraId: id.valor, partoId, desde: fecha });
  return true;
}
