import type { ClaseDeDocumento, ConsultaDeDocumentos, EstadoDeDocumento } from '../servicios/tipos';

export const DOCUMENTOS_POR_PAGINA = 50;

export type EstadoBuscado = EstadoDeDocumento | 'todos';

/** Lo que el usuario escoge en la lista; el texto vacío significa «todos». */
export interface FiltrosDeDocumentos {
  clase: ClaseDeDocumento | '';
  estado: EstadoBuscado;
  soloVencidos: boolean;
  conSaldo: boolean;
  sinContrasena: boolean;
}

export interface OpcionDeFiltro<T extends string> {
  valor: T;
  texto: string;
}

/** Al abrir: lo vigente que todavía tiene saldo, que es lo que se cobra. */
export const filtrosIniciales = (): FiltrosDeDocumentos => ({
  clase: '',
  estado: 'vigente',
  soloVencidos: false,
  conSaldo: true,
  sinContrasena: false,
});

/** Lo que se manda al servidor: nada de lo que quedó en «todos» o apagado. */
export function consultaDeDocumentos(
  filtros: FiltrosDeDocumentos,
  { clienteId, pagina, limite = DOCUMENTOS_POR_PAGINA }: { clienteId?: string; pagina: number; limite?: number },
): ConsultaDeDocumentos {
  return {
    clienteId,
    clase: filtros.clase || undefined,
    estado: filtros.estado,
    soloVencidos: filtros.soloVencidos || undefined,
    conSaldo: filtros.conSaldo || undefined,
    sinContrasena: filtros.sinContrasena || undefined,
    pagina,
    limite,
  };
}

/** Cuántos filtros distintos de la forma de abrir hay. */
export function cantidadDeFiltros(filtros: FiltrosDeDocumentos): number {
  const inicial = filtrosIniciales();
  return (Object.keys(inicial) as (keyof FiltrosDeDocumentos)[]).filter((campo) => filtros[campo] !== inicial[campo])
    .length;
}

export const OPCIONES_DE_CLASE: OpcionDeFiltro<ClaseDeDocumento | ''>[] = [
  { valor: '', texto: 'Cargos y notas a favor' },
  { valor: 'cargo', texto: 'Solo cargos (facturas y notas de débito)' },
  { valor: 'abono', texto: 'Solo notas a favor del cliente' },
];

export const OPCIONES_DE_ESTADO: OpcionDeFiltro<EstadoBuscado>[] = [
  { valor: 'vigente', texto: 'Vigentes' },
  { valor: 'anulado', texto: 'Anulados' },
  { valor: 'sustituido', texto: 'Sustituidos' },
  { valor: 'todos', texto: 'Todos' },
];

export const paginasEnTotal = (total: number, limite: number): number => Math.max(1, Math.ceil(total / limite));

/** «1 a 50 de 120» para el pie de la lista. */
export function rangoMostrado(pagina: number, limite: number, total: number): string {
  if (total === 0) return '0 de 0';
  const desde = (pagina - 1) * limite + 1;
  return `${desde} a ${Math.min(pagina * limite, total)} de ${total}`;
}
