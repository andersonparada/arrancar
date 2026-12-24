import type { EntradaBitacora, TipoDeEntradaBitacora } from '../../servicios/plataforma.api';

const ACCIONES: Record<string, string> = {
  entrada_empresa: 'Entró a la empresa',
  escritura: 'Inició una operación',
  escritura_resultado: 'Resultado de la operación',
  escritura_rechazada: 'Operación negada',
};

export const FILTROS_DE_BITACORA: { valor: TipoDeEntradaBitacora | ''; texto: string }[] = [
  { valor: '', texto: 'Todo' },
  { valor: 'entradas', texto: 'Entradas a empresas' },
  { valor: 'escrituras', texto: 'Operaciones' },
  { valor: 'rechazos', texto: 'Operaciones negadas' },
  { valor: 'otras', texto: 'Otras' },
];

/** Lo que dice la bitácora con palabras; una acción nueva sin traducir se muestra con su código. */
export const nombreDeLaAccion = (accion: string) => ACCIONES[accion] ?? accion;

interface DetalleDePeticion {
  metodo?: unknown;
  ruta?: unknown;
  estado?: unknown;
  permisos?: unknown;
  ids?: unknown;
  ensayo?: unknown;
  intento?: unknown;
}

type Entrada = Pick<EntradaBitacora, 'id' | 'accion' | 'detalle'>;

/** Lo que negó el caso de uso queda como resultado 403 del intento; se lee igual que lo que negó el guardia. */
export function nombreDeLaEntrada({ accion, detalle }: Pick<EntradaBitacora, 'accion' | 'detalle'>): string {
  const negada = accion === 'escritura_resultado' && (detalle as DetalleDePeticion | null)?.estado === 403;
  return nombreDeLaAccion(negada ? 'escritura_rechazada' : accion);
}

/** Basta el comienzo del identificador para emparejar un intento con su resultado. */
const numeroDeIntento = (id: string) => id.slice(0, 8);

/** `clave: valor` de cada dato simple: a qué registro, período o variable apuntaba. */
function datosSueltos(datos: unknown): string[] {
  return Object.entries((datos ?? {}) as Record<string, unknown>)
    .filter(([, valor]) => ['string', 'number', 'boolean'].includes(typeof valor))
    .map(([clave, valor]) => `${clave}: ${String(valor)}`);
}

function lineaDeIntento({ id, accion }: Entrada, { intento }: DetalleDePeticion): string[] {
  if (accion === 'escritura') return [`Intento ${numeroDeIntento(id)}`];
  return typeof intento === 'string' ? [`Del intento ${numeroDeIntento(intento)}`] : [];
}

function lineasDePeticion(entrada: Entrada, detalle: DetalleDePeticion): string[] {
  const { metodo, ruta, estado, permisos, ids, ensayo } = detalle;
  const respuesta = typeof estado === 'number' ? ` (${estado})` : '';
  return [
    `${String(metodo)} ${String(ruta)}${respuesta}`,
    ...datosSueltos(ids),
    ...(Array.isArray(permisos) && permisos.length ? [`Permiso: ${permisos.join(', ')}`] : []),
    ...(typeof ensayo === 'boolean' ? [ensayo ? 'Solo ensayo: no guardó' : 'Importación que guarda'] : []),
    ...lineaDeIntento(entrada, detalle),
  ];
}

/** Lo que se sabe de la entrada, una línea por dato: la petición, el registro tocado y su intento. */
export function detalleDeLaEntrada(entrada: Entrada): string[] {
  const detalle = (entrada.detalle ?? {}) as DetalleDePeticion;
  const esPeticion = typeof detalle.metodo === 'string' && typeof detalle.ruta === 'string';
  return esPeticion ? lineasDePeticion(entrada, detalle) : datosSueltos(entrada.detalle);
}
