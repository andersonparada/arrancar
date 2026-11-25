import type { ClaseDeContrato, EstadoDeContrato, LadoDeContrato } from '../../servicios/contratos.api';
import { DIAS_PARA_AVISAR_EL_VENCIMIENTO, fechaDentroDe } from './detalles-de-contrato';

/** Lo que el operador pone para acotar la lista. */
export interface FiltrosDeLaListaDeContratos {
  localidadId: string | null;
  lado: LadoDeContrato | null;
  clase: ClaseDeContrato | null;
  estado: EstadoDeContrato | null;
  texto: string;
  porVencer: boolean;
}

/** Al abrir la lista se ven los vigentes: es lo que se consulta a diario. */
export const filtrosIniciales = (): FiltrosDeLaListaDeContratos => ({
  localidadId: null,
  lado: null,
  clase: null,
  estado: 'vigente',
  texto: '',
  porVencer: false,
});

/** Si hay algo puesto además del estado de partida (para ofrecer «Quitar filtros» y explicar una lista vacía). */
export function hayFiltrosPuestos(filtros: FiltrosDeLaListaDeContratos): boolean {
  const { texto, porVencer, ...resto } = filtros;
  const inicial = filtrosIniciales();
  const cambiados = Object.entries(resto).some(([clave, valor]) => valor !== inicial[clave as keyof typeof inicial]);
  return cambiados || porVencer || Boolean(texto.trim());
}

/** Los filtros como los entiende el servidor: «por vencer» es una fecha tope. */
export function consultaDeLaLista(filtros: FiltrosDeLaListaDeContratos, hoy: string) {
  const { porVencer, ...resto } = filtros;
  return { ...resto, venceAntesDe: porVencer ? fechaDentroDe(DIAS_PARA_AVISAR_EL_VENCIMIENTO, hoy) : null };
}
