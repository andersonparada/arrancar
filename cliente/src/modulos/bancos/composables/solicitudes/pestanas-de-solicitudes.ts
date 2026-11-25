import type { FiltroDeSolicitudes, Solicitud } from '../../servicios/solicitudes.api';

export type ClaveDePestana = 'pendientes' | 'mias' | 'sin-referencia' | 'todas';

/** Las pestañas de la bandeja, en el orden en que se muestran. */
export const PESTANAS_DE_SOLICITUDES: readonly { clave: ClaveDePestana; texto: string }[] = [
  { clave: 'pendientes', texto: 'Pendientes' },
  { clave: 'mias', texto: 'Mías' },
  { clave: 'sin-referencia', texto: 'Aprobadas sin referencia' },
  { clave: 'todas', texto: 'Todas' },
];

/** Lo que pide cada pestaña al servidor. */
export function filtroDePestana(clave: ClaveDePestana, pagina: number): FiltroDeSolicitudes {
  const porPestana: Record<ClaveDePestana, FiltroDeSolicitudes> = {
    pendientes: { estado: 'solicitada' },
    mias: { soloMias: true },
    'sin-referencia': { estado: 'aprobada', sinReferencia: true },
    todas: {},
  };
  return { ...porPestana[clave], pagina };
}

/** Lo que dice la pestaña cuando no hay nada, para que el usuario sepa qué significa y qué hacer. */
export const VACIO_POR_PESTANA: Record<ClaveDePestana, { titulo: string; descripcion: string }> = {
  pendientes: {
    titulo: 'No hay solicitudes pendientes',
    descripcion:
      'Cuando alguien pida aprobación para un cheque, una nota de débito o una transferencia, aparecerá aquí.',
  },
  mias: {
    titulo: 'Usted no ha pedido ninguna solicitud',
    descripcion: 'Si un pago necesita aprobación, la ventana de registrarlo le ofrece enviarlo como solicitud.',
  },
  'sin-referencia': {
    titulo: 'No falta ninguna referencia del banco',
    descripcion: 'Las notas y transferencias aprobadas ya tienen la referencia que dio el banco.',
  },
  todas: {
    titulo: 'Todavía no hay solicitudes',
    descripcion: 'Aquí quedará la historia de lo que se pidió, aprobó, rechazó o canceló.',
  },
};

/** Las que quien mira puede aprobar, primero; el resto conserva su orden (las más recientes primero). */
export function conLasAprobablesPrimero(solicitudes: readonly Solicitud[]): Solicitud[] {
  const aprobables = solicitudes.filter((solicitud) => solicitud.puedeAprobar);
  return [...aprobables, ...solicitudes.filter((solicitud) => !solicitud.puedeAprobar)];
}

/** Cuántas páginas hay, con al menos una. */
export const totalDePaginas = (total: number, porPagina: number): number => Math.max(1, Math.ceil(total / porPagina));

/** A qué pestaña pasa el teclado: flechas a los lados (con vuelta), Inicio y Fin; `null` si la tecla no navega. */
export function pestanaTrasLaTecla(actual: ClaveDePestana, tecla: string): ClaveDePestana | null {
  const claves = PESTANAS_DE_SOLICITUDES.map(({ clave }) => clave);
  const indice = claves.indexOf(actual);
  const ultimo = claves.length - 1;
  const destinos: Record<string, number> = {
    ArrowRight: indice === ultimo ? 0 : indice + 1,
    ArrowLeft: indice === 0 ? ultimo : indice - 1,
    Home: 0,
    End: ultimo,
  };
  const destino = destinos[tecla];
  return destino === undefined ? null : (claves[destino] ?? null);
}
