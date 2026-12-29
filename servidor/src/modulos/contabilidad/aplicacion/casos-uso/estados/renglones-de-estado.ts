import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  FilaComparativaDto,
  ParDeImportesDto,
  RenglonDeEstadoDto,
  SeccionComparativaDto,
} from '../../dto/estados.dto.js';

/*
 * El único orden de los estados financieros: la pantalla, el Excel y el libro impreso pintan estos renglones tal como
 * vienen (dictamen del contador, 2026-12-28, «Plantilla del libro impreso»).
 */

const titulo = (clave: string, nombre: string): RenglonDeEstadoDto => ({
  clave,
  nombre,
  tipo: 'titulo',
  actual: null,
  anterior: null,
});

const renglon = (
  tipo: 'rubro' | 'total',
  clave: string,
  { nombre, actual, anterior }: { nombre: string } & ParDeImportesDto,
): RenglonDeEstadoDto => ({ clave, nombre, tipo, actual, anterior });

const rubrosDe = (seccion: SeccionComparativaDto): RenglonDeEstadoDto[] =>
  seccion.filas.map((fila) => renglon('rubro', `${seccion.clave}.${fila.clave}`, fila));

/** El título de la sección, sus rubros y su total. */
const deSeccion = (seccion: SeccionComparativaDto, total?: string): RenglonDeEstadoDto[] => [
  titulo(seccion.clave, seccion.nombre),
  ...rubrosDe(seccion),
  renglon('total', `total.${seccion.clave}`, {
    ...seccion,
    nombre: total ?? `Total ${seccion.nombre.toLowerCase()}`,
  }),
];

const sumar = (a: ParDeImportesDto, b: ParDeImportesDto): ParDeImportesDto => ({
  actual: deCentavos(aCentavos(a.actual) + aCentavos(b.actual)),
  anterior: deCentavos(aCentavos(a.anterior) + aCentavos(b.anterior)),
});

interface PartesDelBalance {
  secciones: readonly SeccionComparativaDto[];
  totalActivo: ParDeImportesDto;
  totalPasivo: ParDeImportesDto;
  totalPatrimonio: ParDeImportesDto;
}

/** Activo y pasivo, con sus partes corriente y no corriente; el patrimonio, con su total una sola vez. */
export function renglonesDelBalance(balance: PartesDelBalance): RenglonDeEstadoDto[] {
  const { secciones, totalActivo, totalPasivo, totalPatrimonio } = balance;
  const partesDe = (grupo: string) => secciones.filter(({ clave }) => clave.startsWith(`${grupo}_`));
  const grupo = (clave: string, nombre: string, total: ParDeImportesDto) => [
    titulo(clave, nombre),
    ...partesDe(clave).flatMap((seccion) => deSeccion(seccion)),
    renglon('total', `total.${clave}`, { ...total, nombre: `TOTAL ${nombre}` }),
  ];
  const patrimonio = secciones.filter(({ clave }) => clave === 'patrimonio');
  return [
    ...grupo('activo', 'ACTIVO', totalActivo),
    ...grupo('pasivo', 'PASIVO', totalPasivo),
    titulo('patrimonio', 'PATRIMONIO'),
    ...patrimonio.flatMap(rubrosDe),
    renglon('total', 'total.patrimonio', { ...totalPatrimonio, nombre: 'TOTAL PATRIMONIO' }),
    renglon('total', 'total.pasivo_y_patrimonio', {
      ...sumar(totalPasivo, totalPatrimonio),
      nombre: 'TOTAL PASIVO Y PATRIMONIO',
    }),
  ];
}

/** Cada utilidad va después de la sección que la forma; si es negativa se llama pérdida. */
const UTILIDAD_TRAS: Record<string, { clave: string; sufijo: string }> = {
  costos: { clave: 'utilidad_bruta', sufijo: 'BRUTA' },
  gastos_de_operacion: { clave: 'utilidad_de_operacion', sufijo: 'DE OPERACIÓN' },
  otros: { clave: 'utilidad_antes_del_isr', sufijo: 'ANTES DEL ISR' },
  impuesto: { clave: 'utilidad_neta', sufijo: 'NETA DEL PERÍODO' },
};

/** Manda el período; si está en cero, el comparado. */
const esPerdida = ({ actual, anterior }: ParDeImportesDto): boolean => (aCentavos(actual) || aCentavos(anterior)) < 0;

function utilidadTras(seccion: string, utilidades: readonly FilaComparativaDto[]): RenglonDeEstadoDto[] {
  const definicion = UTILIDAD_TRAS[seccion];
  const utilidad = utilidades.find(({ clave }) => clave === definicion?.clave);
  if (!definicion || !utilidad) return [];
  const nombre = `${esPerdida(utilidad) ? 'PÉRDIDA' : 'UTILIDAD'} ${definicion.sufijo}`;
  return [renglon('total', utilidad.clave, { ...utilidad, nombre })];
}

/** El impuesto sobre la renta es un solo renglón, sin título ni total. */
const lineasDe = (seccion: SeccionComparativaDto): RenglonDeEstadoDto[] =>
  seccion.clave === 'impuesto' ? [renglon('rubro', 'impuesto', seccion)] : deSeccion(seccion);

export function renglonesDeResultados(
  secciones: readonly SeccionComparativaDto[],
  utilidades: readonly FilaComparativaDto[],
): RenglonDeEstadoDto[] {
  return secciones.flatMap((seccion) => [...lineasDe(seccion), ...utilidadTras(seccion.clave, utilidades)]);
}

interface PartesDelFlujo {
  operacion: SeccionComparativaDto;
  inversion: SeccionComparativaDto;
  financiamiento: SeccionComparativaDto;
  sinClasificar: ParDeImportesDto;
  variacionDelEfectivo: ParDeImportesDto;
  efectivoAlInicio: ParDeImportesDto;
  efectivoAlFinal: ParDeImportesDto;
}

/** Las tres actividades, las cuentas sin clase de flujo si las hay, la variación y el efectivo. */
export function renglonesDelFlujo(flujo: PartesDelFlujo): RenglonDeEstadoDto[] {
  const { sinClasificar } = flujo;
  const hayPendientes = aCentavos(sinClasificar.actual) !== 0 || aCentavos(sinClasificar.anterior) !== 0;
  const total = (clave: string, nombre: string, par: ParDeImportesDto) => renglon('total', clave, { ...par, nombre });
  return [
    ...[flujo.operacion, flujo.inversion, flujo.financiamiento].flatMap((seccion) => deSeccion(seccion)),
    ...(hayPendientes ? [total('sin_clasificar', 'Cuentas sin clase de flujo', sinClasificar)] : []),
    total('variacion', 'Variación del efectivo', flujo.variacionDelEfectivo),
    total('inicio', 'Efectivo al inicio del período', flujo.efectivoAlInicio),
    total('final', 'Efectivo al final del período', flujo.efectivoAlFinal),
  ];
}
