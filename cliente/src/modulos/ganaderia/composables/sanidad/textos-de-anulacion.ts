/** Lo que se avisa al quitar la aplicación de un lote del que ya pasaron cabezas a otro. */
export const RETIRO_DE_LAS_CABEZAS_PASADAS =
  'Si ya pasaron cabezas a otro lote, allá conservan el retiro: anule ese paso y vuelva a anotarlo.';

/** Qué pasa con el retiro al anular; las cabezas pasadas a otro lote solo existen si se aplicó a un lote. */
export const retiroAlAnular = ({ animalId }: { animalId: string | null }): string =>
  animalId === null ? `Su retiro deja de contar. ${RETIRO_DE_LAS_CABEZAS_PASADAS}` : 'Su retiro deja de contar.';
