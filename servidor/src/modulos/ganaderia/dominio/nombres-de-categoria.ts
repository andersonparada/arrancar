/** Los nombres que no salen de la clave tal cual (con tildes, eñes o varias palabras). */
const NOMBRES_PROPIOS: Readonly<Record<string, string>> = {
  capon: 'Capón',
  macho_cabrio: 'Macho cabrío',
  cria_de_burro: 'Cría de burro',
  garanon: 'Garañón',
  lechon: 'Lechón',
};

/** El nombre de una categoría para leer: `destete_hembra` → `Destete hembra`. */
export function nombreDeCategoria(clave: string): string {
  const propio = NOMBRES_PROPIOS[clave];
  if (propio) return propio;
  const texto = clave.replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
