/** Las categorías de cría de los bovinos y búfalos: el animal que aún no se desteta. */
const CATEGORIAS_DE_CRIA: readonly string[] = ['ternero', 'ternera'];

/** Si la categoría es la de una cría sin destetar (el servidor decide si el destete se puede hacer). */
export const esCria = (categoria: string): boolean => CATEGORIAS_DE_CRIA.includes(categoria);

/** Las categorías que se piden al servidor para encontrar a las crías del hato. */
export const CATEGORIAS_DE_CRIA_A_BUSCAR: readonly string[] = CATEGORIAS_DE_CRIA;
