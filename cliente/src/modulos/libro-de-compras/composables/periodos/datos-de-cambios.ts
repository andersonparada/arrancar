import type {
  CambioDeCifra,
  DeclaracionDelPeriodo,
  DocumentoCambiado,
  FormularioDeDeclaracion,
} from '../../servicios/periodos.api';
import { TIPOS_SAT } from '../documentos/tipos-de-documento-sat';
import { MOTIVOS_CORTOS } from '../../textos-del-libro';
import type { MotivoSinCredito } from '../../servicios/documentos.api';

const COLUMNAS: Record<string, string> = {
  bienes: 'Bienes',
  servicios: 'Servicios',
  combustibles: 'Combustibles',
  pequenoContribuyente: 'Pequeño contribuyente',
  primarioPecuario: 'Primario o pecuario',
  exentoYNoAfecto: 'Exento y no afecto',
  idp: 'IDP',
  ivaConCredito: 'IVA con crédito',
  ivaSinCredito: 'IVA sin crédito',
  ivaInformativo: 'IVA (informativo)',
  total: 'Total',
};

const DE_COMBUSTIBLES: Record<string, string> = {
  base: 'Base',
  idp: 'IDP',
  iva: 'IVA',
  exentoPorDecreto: 'Exento por decreto',
};

const nombreDelTipo = (codigo: string): string => TIPOS_SAT.find((tipo) => tipo.codigo === codigo)?.nombre ?? codigo;
const motivoCorto = (motivo: string): string => MOTIVOS_CORTOS[motivo as MotivoSinCredito] ?? motivo;

/** Las cifras del remanente: lo del SAT-2046 son constancias de retención, lo del SAT-2237 son retenciones. */
const REMANENTES: Record<string, (constancias: boolean) => string> = {
  retencionesDelPeriodo: (c) => (c ? 'Constancias del período' : 'Retenciones del período'),
  remanenteAnterior: (c) => (c ? 'Saldo de constancias anterior' : 'Remanente de retenciones anterior'),
  remanenteAlSiguiente: (c) =>
    c ? 'Saldo de constancias al siguiente mes' : 'Remanente de retenciones al siguiente mes',
  creditoAnterior: () => 'Remanente de crédito fiscal anterior',
  creditoAlSiguiente: () => 'Remanente de crédito fiscal al siguiente mes',
  impuestoDelMes: (c) =>
    c
      ? 'Impuesto del mes (5 % de ingresos, antes de constancias)'
      : 'Impuesto del mes (débito menos crédito, antes de retenciones)',
  impuestoAPagar: () => 'Impuesto por pagar',
};

/** Las cifras de ventas que la foto de la declaración guarda, sea cual sea el módulo que las responde. */
const DE_VENTAS: Record<string, string> = {
  debito: 'Débito fiscal del mes',
  ventas_gravadas_bienes: 'Ventas gravadas de bienes',
  ventas_gravadas_servicios: 'Ventas gravadas de servicios',
  ventas_exentas: 'Ventas exentas y no afectas',
  exportaciones: 'Exportaciones',
  ventas_locales: 'Ventas locales (sin exportaciones)',
  ingresos: 'Ingresos del mes (sin IVA)',
  cantidad_de_operaciones: 'Cantidad de operaciones',
  monto_de_operaciones: 'Monto de las operaciones',
  retenciones_de_iva: 'Retenciones de IVA con constancia',
};

/** Cómo se llama cada forma de clave de la foto del libro; la primera que coincide gana. */
const REGLAS: Array<[RegExp, (coincidencia: string[], constancias: boolean) => string | undefined]> = [
  [/^remanentes\.(\w+)$/, ([, dato], constancias) => REMANENTES[dato!]?.(constancias)],
  [/^documentos$/, () => 'Documentos en el libro'],
  [/^ventas\[[^\]]+\]\.(\w+)$/, ([, dato]) => (DE_VENTAS[dato!] ? `Ventas: ${DE_VENTAS[dato!]}` : undefined)],
  [/^resumen\.creditoFiscalDelPeriodo$/, () => 'Crédito fiscal del período'],
  [/^resumen\.totales\.(\w+)$/, ([, columna]) => (COLUMNAS[columna!] ? `Libro: ${COLUMNAS[columna!]}` : undefined)],
  [/^resumen\.porTipoDte\[(.+)\]\.(\w+)$/, ([, tipo, dato]) => `${nombreDelTipo(tipo!)}: ${dato}`],
  [
    /^resumen\.ivaSinCreditoPorMotivo\[(.+)\]\.ivaSinCredito$/,
    ([, motivo]) => `IVA sin crédito: ${motivoCorto(motivo!)}`,
  ],
  [
    /^resumen\.combustibles\.(\w+)$/,
    ([, dato]) => (DE_COMBUSTIBLES[dato!] ? `Combustibles: ${DE_COMBUSTIBLES[dato!]}` : undefined),
  ],
];

/**
 * Cada cifra de la foto del libro con su nombre; la clave que no se conoce se muestra tal cual. Con el formulario
 * `SAT-2046` los remanentes se nombran como constancias.
 */
export function etiquetaDeCifra(clave: string, formulario?: FormularioDeDeclaracion | null): string {
  for (const [patron, texto] of REGLAS) {
    const coincidencia = patron.exec(clave);
    const etiqueta = coincidencia ? texto(coincidencia, formulario === 'SAT-2046') : undefined;
    if (etiqueta) return etiqueta;
  }
  return clave;
}

/** Un monto viaja con dos decimales; un conteo, entero. */
export const esDinero = (valor: string): boolean => /\.\d{2}$/.test(valor);

/** El cambio con su signo, para marcarlo de otro color: sube, baja o no cambia. */
export function sentidoDelCambio(cambio: string): 'sube' | 'baja' | 'igual' {
  const numero = Number(cambio);
  if (numero > 0) return 'sube';
  return numero < 0 ? 'baja' : 'igual';
}

/** Las cifras que cambiaron, las del total primero para que lo más importante se vea arriba. */
export function ordenarCambios(cambios: CambioDeCifra[]): CambioDeCifra[] {
  const prioridad = (cambio: CambioDeCifra) =>
    cambio.clave === 'documentos' || cambio.clave.includes('.total') ? 0 : 1;
  return [...cambios].sort(
    (a, b) => prioridad(a) - prioridad(b) || etiquetaDeCifra(a.clave).localeCompare(etiquetaDeCifra(b.clave), 'es'),
  );
}

/** «FACT A-123» o «123» si no tiene tipo ni serie. */
export function nombreDelDocumentoCambiado(documento: DocumentoCambiado): string {
  const partes = [documento.tipoDte, documento.serie, documento.numero].filter(Boolean);
  return partes.join(' ');
}

export const textoDelCambioDeDocumento = (documento: DocumentoCambiado): string =>
  documento.cambio === 'registrado' ? 'Registrado' : 'Anulado';

/** El formulario de la última declaración o rectificación (las reaperturas no lo cambian). */
export function formularioDeLaUltimaDeclaracion(historial: DeclaracionDelPeriodo[]): FormularioDeDeclaracion | null {
  return historial.filter((declaracion) => declaracion.evento !== 'reapertura').at(-1)?.formulario ?? null;
}
