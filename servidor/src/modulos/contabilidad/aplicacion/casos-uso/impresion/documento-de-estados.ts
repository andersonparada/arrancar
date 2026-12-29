import type { BloqueImpreso, DocumentoImpreso, FilaImpresa } from '../../../dominio/impresion/documento-impreso.js';
import type {
  BalanceGeneralDto,
  CambiosEnElPatrimonioDto,
  EstadoDeResultadosDto,
  FlujoDeEfectivoDto,
  ParDeImportesDto,
  SeccionComparativaDto,
} from '../../dto/estados.dto.js';
import { bloqueDeFirmas } from './bloque-de-firmas.js';
import { columna, descripcionDelRango, fechaCorta, fila, monto } from './formato-de-impresion.js';

/** Los estados que forman el Libro de Estados Financieros de un rango de meses (C. Com. art. 377). */
export interface EstadosParaImprimir {
  balance: BalanceGeneralDto;
  resultados: EstadoDeResultadosDto;
  flujo: FlujoDeEfectivoDto;
  patrimonio: CambiosEnElPatrimonioDto;
}

const COLUMNAS_COMPARATIVAS = (actual: string, anterior: string) => [
  columna('Concepto', 62),
  columna(actual, 19, 'right'),
  columna(anterior, 19, 'right'),
];

const filaDeSeccion = (seccion: SeccionComparativaDto): FilaImpresa[] => [
  fila([seccion.nombre, '', ''], 'subtotal'),
  ...seccion.filas.map((f) => fila([`   ${f.nombre}`, monto(f.actual), monto(f.anterior)])),
  fila([`Total ${seccion.nombre.toLowerCase()}`, monto(seccion.actual), monto(seccion.anterior)], 'total'),
];

const filaDePar = (nombre: string, par: ParDeImportesDto, estilo: FilaImpresa['estilo'] = 'total'): FilaImpresa =>
  fila([nombre, monto(par.actual), monto(par.anterior)], estilo);

function bloqueDelBalance(balance: BalanceGeneralDto): BloqueImpreso {
  return {
    titulo: 'Balance general (estado de situación financiera)',
    columnas: COLUMNAS_COMPARATIVAS(fechaCorta(balance.corte), fechaCorta(balance.corteAnterior)),
    filas: [
      ...balance.secciones.flatMap(filaDeSeccion),
      filaDePar('Total activo', balance.totalActivo),
      filaDePar('Total pasivo', balance.totalPasivo),
      filaDePar('Total patrimonio', balance.totalPatrimonio),
    ],
  };
}

function bloqueDeResultados(estado: EstadoDeResultadosDto): BloqueImpreso {
  const filas = [...estado.secciones.flatMap(filaDeSeccion), ...estado.utilidades.map((u) => filaDePar(u.nombre, u))];
  const columnas = COLUMNAS_COMPARATIVAS(
    `${fechaCorta(estado.desde)} a ${fechaCorta(estado.hasta)}`,
    `${fechaCorta(estado.desdeAnterior)} a ${fechaCorta(estado.hastaAnterior)}`,
  );
  return { titulo: 'Estado de resultados', columnas, filas };
}

function bloqueDelFlujo(flujo: FlujoDeEfectivoDto): BloqueImpreso {
  const secciones = [flujo.operacion, flujo.inversion, flujo.financiamiento];
  const filas = [
    ...secciones.flatMap(filaDeSeccion),
    filaDePar('Variación del efectivo', flujo.variacionDelEfectivo),
    filaDePar('Efectivo al inicio', flujo.efectivoAlInicio, 'normal'),
    filaDePar('Efectivo al final', flujo.efectivoAlFinal),
  ];
  const columnas = COLUMNAS_COMPARATIVAS(
    `${fechaCorta(flujo.desde)} a ${fechaCorta(flujo.hasta)}`,
    `${fechaCorta(flujo.desdeAnterior)} a ${fechaCorta(flujo.hastaAnterior)}`,
  );
  return { titulo: 'Flujo de efectivo (método indirecto)', columnas, filas };
}

function bloqueDelPatrimonio(patrimonio: CambiosEnElPatrimonioDto): BloqueImpreso {
  const columnas = [
    columna('Rubro del patrimonio', 46),
    columna('Inicial', 18, 'right'),
    columna('Variación', 18, 'right'),
    columna('Final', 18, 'right'),
  ];
  const lineas = patrimonio.filas.map((f) => fila([f.nombre, monto(f.inicial), monto(f.variacion), monto(f.final)]));
  const { inicial, variacion, final } = patrimonio.total;
  const total = fila(['Total', monto(inicial), monto(variacion), monto(final)], 'total');
  return { titulo: 'Estado de cambios en el patrimonio', columnas, filas: [...lineas, total] };
}

/** Las notas de los estados, cada una con el estado del que habla; sin notas no hay tabla. */
function bloquesDeNotas({ resultados, patrimonio, flujo }: EstadosParaImprimir): BloqueImpreso[] {
  const filas = [
    ...resultados.notas.map((nota) => fila([`Estado de resultados: ${nota}`])),
    ...patrimonio.notas.map((nota) => fila([`Cambios en el patrimonio: ${nota}`])),
    ...flujo.notas.map((nota) => fila([`Flujo de efectivo: ${nota}`])),
  ];
  return filas.length > 0 ? [{ titulo: 'Notas', columnas: [columna('Nota', 100)], filas }] : [];
}

/** Balance general, estado de resultados, flujo de efectivo y cambios en el patrimonio, con el rótulo del marco y las firmas. */
export function documentoDeEstados(datos: {
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
  estados: EstadosParaImprimir;
}): DocumentoImpreso {
  const { estados } = datos;
  return {
    subtitulos: [descripcionDelRango(datos), estados.balance.rotulo],
    bloques: [
      bloqueDelBalance(estados.balance),
      bloqueDeResultados(estados.resultados),
      bloqueDelFlujo(estados.flujo),
      bloqueDelPatrimonio(estados.patrimonio),
      ...bloquesDeNotas(estados),
      bloqueDeFirmas(estados.balance.firmantes),
    ],
  };
}
