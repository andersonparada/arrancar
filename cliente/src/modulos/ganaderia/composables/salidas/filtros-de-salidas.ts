import type { EstadoDeRegistro } from '../../servicios/compras.api';

/** Lo que se filtra en las listas de compras, ventas y bajas. */
export interface FiltroDeSalidas {
  localidadId: string | null;
  estado: EstadoDeRegistro | null;
  desde: string;
  hasta: string;
}

/** Al abrir, las vigentes: lo anulado solo estorba al trabajar. */
export const filtroInicialDeSalidas = (): FiltroDeSalidas => ({
  localidadId: null,
  estado: 'vigente',
  desde: '',
  hasta: '',
});

export const OPCIONES_DE_ESTADO: { valor: EstadoDeRegistro | null; texto: string }[] = [
  { valor: null, texto: 'Todas' },
  { valor: 'anulado', texto: 'Anuladas' },
  { valor: 'vigente', texto: 'Vigentes' },
];

/** Lo que se manda al servidor: solo lo que se eligió. */
export function consultaDeSalidas(filtro: FiltroDeSalidas) {
  return {
    localidadId: filtro.localidadId ?? undefined,
    estado: filtro.estado ?? undefined,
    desde: filtro.desde || undefined,
    hasta: filtro.hasta || undefined,
  };
}

/** Si el rango de fechas está al revés, para avisarlo en vez de mostrar una lista vacía sin explicación. */
export const rangoAlReves = (filtro: Pick<FiltroDeSalidas, 'desde' | 'hasta'>): boolean =>
  filtro.desde !== '' && filtro.hasta !== '' && filtro.desde > filtro.hasta;
