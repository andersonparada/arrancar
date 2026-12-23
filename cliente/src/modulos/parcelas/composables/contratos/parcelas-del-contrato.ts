import type { OpcionDeCatalogo } from '../../servicios/catalogos.api';
import type { ParcelaDeCatalogo, ParcelaDeContrato } from '../../servicios/contratos.api';
import type { ParcelaElegida } from './edicion-de-contrato';

/** Una parcela que se puede marcar en el formulario del contrato. */
export interface ParcelaParaElegir {
  id: string;
  codigo: string;
  nombre: string;
  /** Ya no está activa: se conserva porque el contrato la tiene, pero no se ofrece para contratos nuevos. */
  inactiva: boolean;
}

const porCodigo = (a: ParcelaParaElegir, b: ParcelaParaElegir): number =>
  a.codigo.localeCompare(b.codigo, 'es', { numeric: true, sensitivity: 'base' });

/** De las parcelas activas del catálogo, las de la localidad elegida; sin localidad, ninguna. */
export const parcelasDeLaLocalidad = (
  parcelas: ParcelaDeCatalogo[],
  localidadId: string | null,
): ParcelaDeCatalogo[] => (localidadId ? parcelas.filter((parcela) => parcela.localidadId === localidadId) : []);

/** Las parcelas activas de la localidad y las que el contrato ya cubre (aunque estén inactivas), sin repetir, por código. */
export function parcelasParaElegir(activas: ParcelaDeCatalogo[], cubiertas: ParcelaDeContrato[]): ParcelaParaElegir[] {
  const porId = new Map<string, ParcelaParaElegir>(
    activas.map(({ id, codigo, nombre }) => [id, { id, codigo, nombre, inactiva: false }]),
  );
  for (const { parcelaId, codigo, nombre } of cubiertas) {
    if (!porId.has(parcelaId)) porId.set(parcelaId, { id: parcelaId, codigo, nombre, inactiva: true });
  }
  return [...porId.values()].sort(porCodigo);
}

/** Las parcelas cuyo código o nombre contiene el texto buscado; sin texto, todas. */
export function filtrarParcelas(parcelas: ParcelaParaElegir[], texto: string): ParcelaParaElegir[] {
  const buscado = texto.trim().toLocaleLowerCase('es');
  if (!buscado) return parcelas;
  return parcelas.filter(({ codigo, nombre }) => `${codigo} ${nombre}`.toLocaleLowerCase('es').includes(buscado));
}

/** Marca o desmarca una parcela, conservando los m² de las que siguen elegidas. */
export function alternarParcela(elegidas: ParcelaElegida[], parcelaId: string): ParcelaElegida[] {
  return elegidas.some((elegida) => elegida.parcelaId === parcelaId)
    ? elegidas.filter((elegida) => elegida.parcelaId !== parcelaId)
    : [...elegidas, { parcelaId, superficieM2: '' }];
}

/** Los terceros activos y, al editar, la contraparte que el contrato ya tiene aunque se haya inactivado, por nombre. */
export function contrapartesParaElegir(
  activas: OpcionDeCatalogo[],
  actual: OpcionDeCatalogo | null,
): OpcionDeCatalogo[] {
  const todas = actual && !activas.some(({ id }) => id === actual.id) ? [...activas, actual] : activas;
  return [...todas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
}

/** Si alguna de las parcelas de la localidad es división de otra: solo entonces se explica qué entra con un terreno. */
export const hayDivisiones = (parcelas: ParcelaDeCatalogo[]): boolean =>
  parcelas.some(({ parcelaMadreId }) => parcelaMadreId !== null);

export const AYUDA_DE_DIVISIONES =
  'Si marca el terreno completo, entran también sus lotes. Para dejar alguno afuera, marque solo los que sí entran.';
