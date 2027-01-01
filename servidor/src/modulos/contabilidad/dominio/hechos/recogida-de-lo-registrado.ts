import { moduloQueInforma } from './auxiliares-de-la-apertura.js';
import { nombreDeModulo } from './modulos-que-informan.js';
import type { CandidataDeContraria } from './partida-contraria.js';
import type { LineaPlanificada, PartidaPlanificada } from './plan-de-hecho.js';

/** Lo que hace falta saber además de las partidas que el documento habría tenido. */
export interface SituacionDeLoRegistrado {
  /** El módulo dueño de lo que está por asignar (Caja chica o Cuentas por liquidar). */
  destino: string;
  /** Se desligó un cheque de apertura: el cheque sigue en el banco. */
  desligado: boolean;
}

const DESLIGADO = 'Pago desligado de un cheque de apertura que sigue en el banco. Se salda al clasificar el cheque';

const MOVIMIENTO =
  'Movimiento bancario que la apertura ya incluía. Se salda contra el gasto o contra ajustes de ejercicios anteriores';

const DESCRIPCIONES: Partial<Record<LineaPlanificada['rol'], string>> = {
  puente_de_apertura: 'Pago que la apertura ya incluía. Se salda contra Puente de apertura',
  cuenta_bancaria: MOVIMIENTO,
  concepto_bancario: MOVIMIENTO,
  pagos_por_aplicar: MOVIMIENTO,
  isr_sobre_intereses: MOVIMIENTO,
};

const CONTRA_EL_GASTO = 'Se salda contra el gasto o, si es de otro ejercicio, contra ajustes de ejercicios anteriores';

const DINERO_DE_LA_COMPRA = 'Se salda contra la cuenta donde el contador dejó el dinero de ese pago';

/** Contra qué salda el contador lo que no fue un gasto (CT-ORI-r). */
const SE_SALDA_CONTRA: Partial<Record<LineaPlanificada['rol'], string>> = {
  efectivo_de_compras_pagadas: DINERO_DE_LA_COMPRA,
  banco_de_compras_pagadas: DINERO_DE_LA_COMPRA,
  compras_pagadas_por_aclarar: DINERO_DE_LA_COMPRA,
  retiros_del_propietario:
    'Se salda contra Retiros del propietario o, si es de otro ejercicio, contra la cuenta de capital donde se cerró',
  cuentas_por_cobrar_a_empleados: 'Se salda contra Cuentas por cobrar a empleados, donde el contador dejó ese saldo',
  otros_ingresos:
    'Se salda contra Otros ingresos o la cuenta que lo recibió; si es de otro ejercicio, contra ajustes de ejercicios anteriores',
  entradas_sin_compra:
    'Se salda contra la cuenta que recibió esa entrada; si era de resultados y es de otro ejercicio, contra ajustes de ejercicios anteriores',
};

function descripcionDe(rol: LineaPlanificada['rol'], glosa: string): string {
  return DESCRIPCIONES[rol] ?? `${glosa}, que la apertura ya incluía. ${SE_SALDA_CONTRA[rol] ?? CONTRA_EL_GASTO}`;
}

/** Lo que dice una línea cuyo saldo nadie puso en la apertura porque su módulo no informó. */
function sinInformar(rol: LineaPlanificada['rol'], { destino }: SituacionDeLoRegistrado, glosa: string) {
  const modulo = moduloQueInforma(rol, destino);
  if (modulo === null) return undefined;
  return (
    `${glosa}: ${nombreDeModulo(modulo)} no informó este saldo en la apertura. ` +
    'Se salda contra la cuenta donde el contador dejó ese saldo'
  );
}

const porRegularizar = (
  linea: LineaPlanificada,
  { glosa, situacion }: { glosa: string; situacion: SituacionDeLoRegistrado },
) => ({
  concepto: `${linea.rol}:${linea.llave ?? ''}`,
  descripcion: descripcionDe(linea.rol, glosa),
  sinInformar: sinInformar(linea.rol, situacion, glosa),
});

function candidata(
  original: LineaPlanificada,
  datos: { glosa: string; situacion: SituacionDeLoRegistrado },
): CandidataDeContraria {
  const linea = { ...original, debe: original.haber, haber: original.debe, descripcion: null };
  const delCheque = datos.situacion.desligado && linea.rol === 'cuenta_bancaria';
  const transitoria = porRegularizar(linea, datos);
  return {
    linea,
    fueraDeSuCuenta: delCheque,
    porRegularizar: delCheque ? { ...transitoria, descripcion: DESLIGADO } : transitoria,
  };
}

/** Las líneas que quitan lo que la apertura trajo: las de las partidas que habría tenido el documento, al revés. */
export function candidatasDeLoRegistrado(
  partidas: readonly PartidaPlanificada[],
  situacion: SituacionDeLoRegistrado,
): CandidataDeContraria[] {
  return partidas.flatMap(({ glosa, lineas }) => lineas.map((linea) => candidata(linea, { glosa, situacion })));
}

const CONTRA_LA_PUENTE = 'Se salda contra Puente de apertura';

/** La misma cantidad, al otro lado y a la transitoria: la apertura puso su otra parte en la puente. */
export function opuestaContraLaPuente(candidata: CandidataDeContraria): CandidataDeContraria {
  const { linea } = candidata;
  return contraLaPuente({ ...candidata, linea: { ...linea, debe: linea.haber, haber: linea.debe } });
}

/** La línea, en su mismo lado, a la transitoria: se salda contra Puente de apertura. */
export function contraLaPuente({ linea: original }: CandidataDeContraria): CandidataDeContraria {
  const linea: LineaPlanificada = { rol: 'apertura_por_regularizar', debe: original.debe, haber: original.haber };
  const porRegularizar = {
    concepto: `${CONTRA_LA_PUENTE}:${original.rol}:${original.llave ?? ''}`,
    descripcion: CONTRA_LA_PUENTE,
  };
  return { linea, porRegularizar };
}

/**
 * Reabierta una liquidación antes de armar (o al rearmar), la apertura ya trae el anticipo por liquidar y nada de lo no
 * liquidado: de lo recogido solo sobra el depósito o el reembolso, que Bancos cuenta hasta su inverso (CT-ORI-r2b).
 */
export function candidatasDelBancoAlReabrir(
  partidas: readonly PartidaPlanificada[],
  situacion: SituacionDeLoRegistrado,
): CandidataDeContraria[] {
  return candidatasDeLoRegistrado(partidas, situacion)
    .filter(({ linea }) => linea.rol === 'cuenta_bancaria')
    .flatMap((banco) => [banco, opuestaContraLaPuente(banco)]);
}

const DIFERENCIA =
  'Diferencia de una nota bancaria que la apertura ya incluía. ' +
  'Se salda contra el gasto o contra ajustes de ejercicios anteriores';

/**
 * Para medir una corrección contra lo que trae la apertura (CT-ORI-h): lo recogido al revés y la nota como quedó, al
 * derecho. Juntas y netas por cuenta son solo la diferencia.
 */
export function candidatasDeLaCorreccion(
  { recogidas, nueva }: { recogidas: readonly PartidaPlanificada[]; nueva: PartidaPlanificada },
  situacion: SituacionDeLoRegistrado,
): CandidataDeContraria[] {
  const quedan = nueva.lineas.map((linea) => ({
    linea: { ...linea, descripcion: null },
    porRegularizar: porRegularizar(linea, { glosa: nueva.glosa, situacion }),
  }));
  return [...candidatasDeLoRegistrado(recogidas, situacion), ...quedan].map((una) => ({
    ...una,
    porRegularizar: { ...una.porRegularizar, descripcion: DIFERENCIA },
  }));
}
