import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CompraPagada, ConsultaDeComprasPagadas, FormaGuardada, SituacionDePago } from '../../servicios/pagos.api';
import { FORMAS, SITUACIONES, VENTANA_DE_COMPRAS_PAGADAS as textos } from '../../textos-de-compras-pagadas';

export interface FiltrosDeComprasPagadas {
  /** «2027-01»; vacío, todos los meses. */
  mes: string;
  forma: FormaGuardada | null;
  usuarioId: string | null;
  situacion: SituacionDePago | null;
  sinBancarizar: boolean;
}

export const filtrosIniciales = (hoy: Date): FiltrosDeComprasPagadas => ({
  mes: `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`,
  forma: null,
  usuarioId: null,
  situacion: null,
  sinBancarizar: false,
});

export function consultaDeComprasPagadas(filtros: FiltrosDeComprasPagadas): ConsultaDeComprasPagadas {
  const { mes, forma, usuarioId, situacion, sinBancarizar } = filtros;
  return {
    ...(mes ? { mes: `${mes}-01` } : {}),
    ...(forma ? { forma } : {}),
    ...(usuarioId ? { usuarioId } : {}),
    ...(situacion ? { situacion } : {}),
    ...(sinBancarizar ? { sinBancarizar: 'true' as const } : {}),
  };
}

type Opciones<T> = { valor: T | null; texto: string }[];

function porNombre<T extends string>(nombres: Record<T, string>, todos: string): Opciones<T> {
  const lista = (Object.entries(nombres) as [T, string][]).map(([valor, texto]) => ({ valor, texto }));
  return [{ valor: null, texto: todos }, ...lista.sort((a, b) => a.texto.localeCompare(b.texto, 'es'))];
}

export const opcionesDeFormaGuardada = (): Opciones<FormaGuardada> => porNombre(FORMAS, textos.todasLasFormas);
export const opcionesDeSituacion = (): Opciones<SituacionDePago> => porNombre(SITUACIONES, textos.todasLasSituaciones);

export const opcionesDeUsuario = (usuarios: readonly { id: string; nombre: string }[]): Opciones<string> =>
  porNombre(Object.fromEntries(usuarios.map(({ id, nombre }) => [id, nombre])), textos.todosLosUsuarios);

export const facturaDeLaCompra = ({ serie, numero }: Pick<CompraPagada, 'serie' | 'numero'>): string =>
  serie ? `${serie}-${numero}` : numero;

/** Los filtros dichos en palabras, para el encabezado del papel. */
export function lineasDeImpresion(filtros: FiltrosDeComprasPagadas, usuario: string | null): string[] {
  const { mes, forma, situacion, sinBancarizar } = filtros;
  const lineas = [mes ? `Mes: ${formatearFecha(`${mes}-01`).slice(3)}` : 'Todos los meses'];
  if (forma) lineas.push(`Forma: ${FORMAS[forma]}`);
  if (usuario) lineas.push(`Anotado por: ${usuario}`);
  if (situacion) lineas.push(`Situación: ${SITUACIONES[situacion]}`);
  if (sinBancarizar) lineas.push(textos.soloSinBancarizar);
  return lineas;
}
