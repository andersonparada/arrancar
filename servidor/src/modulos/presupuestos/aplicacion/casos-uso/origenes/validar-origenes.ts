import { exigirClaseAdmitida, exigirCuentaDeRubro, OrigenDeRubroInvalido } from '../../../dominio/origenes-de-rubro.js';
import type { MedidaDeRubro } from '../../../dominio/rubro.js';
import type { SolicitudDeOrigenes } from '../../dto/origenes.dto.js';
import type { CatalogoDeOrigenes } from '../../puertos/catalogo-de-origenes.js';
import type { OrigenesLigados } from '../../puertos/repositorio-origenes.js';
import type { OrigenesVisibles } from './dependencias-de-origenes.js';

interface Contexto {
  mide: MedidaDeRubro;
  actuales: OrigenesLigados;
  visibles: OrigenesVisibles;
}

/** La lista que queda: la pedida si el módulo está encendido; si no llegó o está apagado, la que había. */
function listaPedida(pedida: string[] | undefined, actual: string[], visible: boolean): string[] {
  if (pedida && pedida.length > 0 && !visible)
    throw new OrigenDeRubroInvalido('Ese tipo de origen no está disponible en su cuenta.');
  return pedida && visible ? [...new Set(pedida)] : actual;
}

/** Lo ya ligado se conserva aunque después se inactive; lo nuevo debe existir y servir. */
async function exigirCuentasNuevas(catalogo: CatalogoDeOrigenes, ids: string[], mide: MedidaDeRubro): Promise<void> {
  if (ids.length === 0) return;
  exigirClaseAdmitida(mide, 'cuenta');
  const cuentas = await catalogo.cuentasPorId(ids);
  if (cuentas.length !== ids.length) throw new OrigenDeRubroInvalido('Una de las cuentas no existe.');
  cuentas.forEach(exigirCuentaDeRubro);
}

async function exigirConceptosNuevos(catalogo: CatalogoDeOrigenes, ids: string[], mide: MedidaDeRubro): Promise<void> {
  if (ids.length === 0) return;
  exigirClaseAdmitida(mide, 'concepto');
  if ((await catalogo.conceptosPorId(ids)).length !== ids.length)
    throw new OrigenDeRubroInvalido('Uno de los conceptos no existe.');
}

/** @throws OrigenDeRubroInvalido si algo de lo pedido no se puede ligar al rubro. */
export async function origenesValidados(
  catalogo: CatalogoDeOrigenes,
  solicitud: SolicitudDeOrigenes,
  { mide, actuales, visibles }: Contexto,
): Promise<OrigenesLigados> {
  const cuentaIds = listaPedida(solicitud.cuentaIds, actuales.cuentaIds, visibles.cuentas);
  const conceptoIds = listaPedida(solicitud.conceptoIds, actuales.conceptoIds, visibles.conceptos);
  const nuevos = (ids: string[], previos: string[]) => ids.filter((id) => !previos.includes(id));
  await exigirCuentasNuevas(catalogo, nuevos(cuentaIds, actuales.cuentaIds), mide);
  await exigirConceptosNuevos(catalogo, nuevos(conceptoIds, actuales.conceptoIds), mide);
  return { cuentaIds, conceptoIds };
}
