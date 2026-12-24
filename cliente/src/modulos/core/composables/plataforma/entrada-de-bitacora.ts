import type { TipoDeEntradaBitacora } from '../../servicios/plataforma.api';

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
];

/** Lo que dice la bitácora con palabras; una acción nueva sin traducir se muestra con su código. */
export const nombreDeLaAccion = (accion: string) => ACCIONES[accion] ?? accion;

interface DetalleDePeticion {
  metodo?: unknown;
  ruta?: unknown;
  estado?: unknown;
}

/** Método, ruta y código de respuesta de una petición de soporte; vacío en las demás entradas. */
export function detalleDeLaEntrada(detalle: unknown): string {
  const { metodo, ruta, estado } = (detalle ?? {}) as DetalleDePeticion;
  if (typeof metodo !== 'string' || typeof ruta !== 'string') return '';
  return [metodo, ruta, ...(typeof estado === 'number' ? [`(${estado})`] : [])].join(' ');
}
