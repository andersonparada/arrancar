import type { RouteLocationRaw } from 'vue-router';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  CampoComparado,
  DiferenciaDeConciliacion,
  ClaveDeResultado,
  ConciliacionDelPeriodo,
  ItemDeConciliacion,
} from '../../servicios/conciliacion.api';
import { TARJETAS_DE_CONCILIACION, type AccionDeConciliacion } from '../../textos-de-la-conciliacion';

const CAMPOS_DE_DINERO: readonly CampoComparado[] = ['total', 'iva', 'idp', 'otrosImpuestos'];
const CAMPOS_DE_FECHA: readonly CampoComparado[] = ['fechaEmision'];

/** Cómo se escribe el valor de un campo comparado: dinero con moneda, fecha con formato y lo demás tal cual. */
export type TipoDeValor = 'dinero' | 'fecha' | 'texto';

export function tipoDeValorDelCampo(campo: CampoComparado): TipoDeValor {
  if (CAMPOS_DE_DINERO.includes(campo)) return 'dinero';
  return CAMPOS_DE_FECHA.includes(campo) ? 'fecha' : 'texto';
}

/**
 * El valor de un lado de una diferencia, listo para mostrar. El dinero va en la moneda de ese lado (la de la diferencia
 * si las monedas no coinciden; si no, la del total o la del IVA de la línea); vacío se muestra como raya.
 */
export function textoDeLaDiferencia(
  diferencia: DiferenciaDeConciliacion,
  lado: 'arrancar' | 'sat',
  item: Pick<ItemDeConciliacion, 'moneda' | 'monedaDelIva'>,
): string {
  const valor = diferencia[lado];
  if (valor === null || valor === '') return '—';
  const tipo = tipoDeValorDelCampo(diferencia.campo);
  if (tipo === 'fecha') return formatearFecha(valor);
  if (tipo === 'texto') return valor;
  const propia = lado === 'arrancar' ? diferencia.monedaArrancar : diferencia.monedaSat;
  return formatearMonto(valor, propia ?? (diferencia.campo === 'total' ? item.moneda : item.monedaDelIva));
}

/** Cuántas líneas hay que revisar: lo que no cuadra o falta de algún lado. */
export function cantidadPorRevisar(conciliacion: Pick<ConciliacionDelPeriodo, 'resumen'>): number {
  return TARJETAS_DE_CONCILIACION.filter(({ porRevisar }) => porRevisar).reduce(
    (suma, { clave }) => suma + conciliacion.resumen[clave],
    0,
  );
}

/** El grupo informativo de lo emitido antes de la fecha de inicio: va aparte, plegado, y no cuenta como conciliado. */
export const GRUPO_DE_ANTERIORES = 'anterioresALaFechaDeInicio' satisfies ClaveDeResultado;

/** Cuántas líneas hay en total, de cualquier resultado menos el grupo de anteriores. */
export const cantidadConciliada = (conciliacion: Pick<ConciliacionDelPeriodo, 'resumen'>): number =>
  Object.entries(conciliacion.resumen)
    .filter(([clave]) => clave !== GRUPO_DE_ANTERIORES)
    .reduce((suma, [, cantidad]) => suma + cantidad, 0);

/** La clave del grupo que se abre al llegar: el primero que pide revisión; si no hay, el que cuadra. */
export function grupoInicial(conciliacion: Pick<ConciliacionDelPeriodo, 'resumen'>): ClaveDeResultado {
  const porRevisar = TARJETAS_DE_CONCILIACION.find(
    ({ clave, porRevisar: revisar }) => revisar && conciliacion.resumen[clave] > 0,
  );
  return porRevisar?.clave ?? 'cuadra';
}

type AccionesPorGrupo = (item: ItemDeConciliacion) => AccionDeConciliacion[];

const abrirSiHayDocumento: AccionesPorGrupo = (item) => (item.documentoId ? ['abrirDocumento'] : []);

/** De la fila de la SAT sin registrar: registrarla en la bandeja o descartarla, según su estado. */
const accionesDeLaSatSinRegistrar: AccionesPorGrupo = ({ estadoEnLaBandeja }) => {
  if (estadoEnLaBandeja === 'pendiente') return ['verEnLaBandeja', 'descartar'];
  return estadoEnLaBandeja === 'bloqueado' ? ['descartar'] : [];
};

const restaurarSiHayFila: AccionesPorGrupo = ({ dteId }) => (dteId ? ['restaurar'] : []);

/** De una fila anterior a la fecha de inicio: registrarla aquí (con el aviso de fecha anterior), descartarla o restaurarla. */
const accionesDeLasAnteriores: AccionesPorGrupo = ({ estadoEnLaBandeja, dteId }) => {
  if (!dteId) return [];
  if (estadoEnLaBandeja === 'pendiente') return ['registrarAqui', 'descartar'];
  return estadoEnLaBandeja === 'descartado' ? ['restaurar'] : [];
};

const ACCIONES: Record<ClaveDeResultado, AccionesPorGrupo> = {
  cuadra: abrirSiHayDocumento,
  conDiferencias: abrirSiHayDocumento,
  enLaSatYNoEnArrancar: accionesDeLaSatSinRegistrar,
  enArrancarYNoEnLaSat: abrirSiHayDocumento,
  sinDatosDeLaSat: abrirSiHayDocumento,
  registradoEnOtroPeriodo: abrirSiHayDocumento,
  noVaEnElLibro: abrirSiHayDocumento,
  anuladoEnLaSatYVigenteAqui: abrirSiHayDocumento,
  descartado: restaurarSiHayFila,
  facturaEspecialDeVentaRegistradaComoCompra: abrirSiHayDocumento,
  anterioresALaFechaDeInicio: accionesDeLasAnteriores,
};

const ACCIONES_QUE_REGISTRAN: readonly AccionDeConciliacion[] = ['verEnLaBandeja', 'registrarAqui'];

/**
 * Lo que el usuario puede hacer con una línea de ese grupo; el servidor sigue validando cada acción.
 * Sin a dónde registrar (`seRegistra`) no se ofrece registrar.
 */
export const accionesDelItem = (
  clave: ClaveDeResultado,
  item: ItemDeConciliacion,
  seRegistra = true,
): AccionDeConciliacion[] =>
  ACCIONES[clave](item).filter((accion) => seRegistra || !ACCIONES_QUE_REGISTRAN.includes(accion));

/** El texto «A-123» o «123» del documento de una línea. */
export const numeroDelItem = ({ serie, numero }: Pick<ItemDeConciliacion, 'serie' | 'numero'>): string =>
  serie ? `${serie}-${numero}` : numero;

/** El título de una línea: «FACT A-123». */
export const tituloDelItem = (item: ItemDeConciliacion): string =>
  [item.tipoDte, numeroDelItem(item)].filter(Boolean).join(' ');

/** A dónde lleva una acción que cambia de pantalla; `null` si la acción se resuelve en la misma. */
export function rutaDeLaAccion(accion: AccionDeConciliacion, item: ItemDeConciliacion): RouteLocationRaw | null {
  if (accion === 'abrirDocumento' && item.documentoId) {
    return { name: 'libro-de-compras.documentos.ficha', params: { documentoId: item.documentoId } };
  }
  if (accion === 'registrarAqui' && item.dteId) {
    return { name: 'libro-de-compras.documentos.nuevo', query: { desdeDte: item.dteId } };
  }
  return null;
}
