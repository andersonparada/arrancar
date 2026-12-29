import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { BloqueImpreso, DocumentoImpreso, FilaImpresa } from '../../../dominio/impresion/documento-impreso.js';
import type {
  BalanceGeneralDto,
  CambiosEnElPatrimonioDto,
  EstadoDeResultadosDto,
  FlujoDeEfectivoDto,
  RenglonDeEstadoDto,
} from '../../dto/estados.dto.js';
import { bloqueDeFirmas } from './bloque-de-firmas.js';
import { columna, descripcionDelRango, fechaCorta, fila, monto } from './formato-de-impresion.js';

/** Los estados que forman el Libro de Estados Financieros de un rango de meses (C. Com. art. 377). */
export interface EstadosParaImprimir {
  balance: BalanceGeneralDto;
  resultados: EstadoDeResultadosDto;
  flujo: FlujoDeEfectivoDto;
  patrimonio: CambiosEnElPatrimonioDto;
  /** La preferencia de la empresa (`contabilidad.impresion.omitir_rubros_en_cero`). */
  omitirRubrosEnCero: boolean;
}

const COLUMNAS_COMPARATIVAS = (actual: string, anterior: string) => [
  columna('Concepto', 62),
  columna(actual, 19, 'right'),
  columna(anterior, 19, 'right'),
];

/** Un rubro en cero en los dos períodos. El resultado neto del flujo es la base del método, no un rubro. */
const esRubroEnCero = ({ tipo, clave, actual, anterior }: RenglonDeEstadoDto): boolean =>
  tipo === 'rubro' && clave !== 'operacion.resultado_neto' && sonCeros(actual!, anterior!);

const sonCeros = (...importes: string[]): boolean => importes.every((importe) => aCentavos(importe) === 0);

/** El cierre del flujo (variación, efectivo inicial y final) no se parte entre hojas. */
const VAN_CON_LA_SIGUIENTE = new Set(['variacion', 'inicio']);

function filaDeRenglon({ clave, nombre, tipo, actual, anterior }: RenglonDeEstadoDto): FilaImpresa {
  if (tipo === 'titulo') return { ...fila([nombre, '', ''], 'subtotal'), conLaSiguiente: true };
  const celdas = [tipo === 'rubro' ? `   ${nombre}` : nombre, monto(actual!), monto(anterior!)];
  const impresa = fila(celdas, tipo === 'total' ? 'total' : 'normal');
  return VAN_CON_LA_SIGUIENTE.has(clave) ? { ...impresa, conLaSiguiente: true } : impresa;
}

const filasDe = (renglones: readonly RenglonDeEstadoDto[], omitirCeros: boolean): FilaImpresa[] =>
  renglones.filter((renglon) => !omitirCeros || !esRubroEnCero(renglon)).map(filaDeRenglon);

function bloqueDelBalance(balance: BalanceGeneralDto, omitirCeros: boolean): BloqueImpreso {
  return {
    titulo: 'Balance general (estado de situación financiera)',
    columnas: COLUMNAS_COMPARATIVAS(fechaCorta(balance.corte), fechaCorta(balance.corteAnterior)),
    filas: filasDe(balance.renglones, omitirCeros),
  };
}

/** El estado de resultados y el flujo: los dos son de un rango de fechas. */
function bloqueDelRango(
  titulo: string,
  estado: EstadoDeResultadosDto | FlujoDeEfectivoDto,
  omitirCeros: boolean,
): BloqueImpreso {
  const columnas = COLUMNAS_COMPARATIVAS(
    `${fechaCorta(estado.desde)} a ${fechaCorta(estado.hasta)}`,
    `${fechaCorta(estado.desdeAnterior)} a ${fechaCorta(estado.hastaAnterior)}`,
  );
  return { titulo, columnas, filas: filasDe(estado.renglones, omitirCeros) };
}

function bloqueDelPatrimonio(patrimonio: CambiosEnElPatrimonioDto, omitirCeros: boolean): BloqueImpreso {
  const columnas = [
    columna('Rubro del patrimonio', 46),
    columna('Inicial', 18, 'right'),
    columna('Variación', 18, 'right'),
    columna('Final', 18, 'right'),
  ];
  const lineas = patrimonio.filas
    .filter((f) => !omitirCeros || !sonCeros(f.inicial, f.variacion, f.final))
    .map((f) => fila([f.nombre, monto(f.inicial), monto(f.variacion), monto(f.final)]));
  const { inicial, variacion, final } = patrimonio.total;
  const total = fila(['Total', monto(inicial), monto(variacion), monto(final)], 'total');
  return { titulo: 'Estado de cambios en el patrimonio', columnas, filas: [...lineas, total] };
}

/** Las notas de los estados, cada una con el estado del que habla; sin notas no hay tabla. */
function bloquesDeNotas({ balance, resultados, patrimonio, flujo }: EstadosParaImprimir): BloqueImpreso[] {
  const filas = [
    ...balance.notas.map((nota) => fila([`Balance general: ${nota}`])),
    ...resultados.notas.map((nota) => fila([`Estado de resultados: ${nota}`])),
    ...patrimonio.notas.map((nota) => fila([`Cambios en el patrimonio: ${nota}`])),
    ...flujo.notas.map((nota) => fila([`Flujo de efectivo: ${nota}`])),
  ];
  return filas.length > 0 ? [{ titulo: 'Notas', columnas: [columna('Nota', 100)], filas }] : [];
}

/**
 * Balance general, estado de resultados, cambios en el patrimonio, flujo de efectivo, notas y firmas, con el rótulo del
 * marco.
 */
export function documentoDeEstados(datos: {
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
  estados: EstadosParaImprimir;
}): DocumentoImpreso {
  const { estados } = datos;
  const { omitirRubrosEnCero: omitir } = estados;
  return {
    subtitulos: [descripcionDelRango(datos), estados.balance.rotulo],
    bloques: [
      bloqueDelBalance(estados.balance, omitir),
      bloqueDelRango('Estado de resultados', estados.resultados, omitir),
      bloqueDelPatrimonio(estados.patrimonio, omitir),
      bloqueDelRango('Flujo de efectivo (método indirecto)', estados.flujo, omitir),
      ...bloquesDeNotas(estados),
      bloqueDeFirmas(estados.balance.firmantes),
    ],
  };
}
