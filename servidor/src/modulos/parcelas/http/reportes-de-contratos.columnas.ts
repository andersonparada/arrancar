import { numeroConAnio } from '../../core/compartido/dominio/numero-con-anio.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { ReporteDeCalendarioDeRentasDto, ReporteDeContratosDto } from '../aplicacion/dto/reportes.dto.js';
import { dinero, entero, fecha, NOTA_DE_ALCANCE, ROTULOS, rotulo, siNo, texto } from './columnas-de-reporte.js';

/** Una fila del Excel de contratos de tenencia. */
export interface FilaExportadaDeContrato {
  numero: string;
  localidad: string | null;
  clase: string | null;
  lado: string | null;
  contraparte: string | null;
  parcelas: string | null;
  superficieM2: string | null;
  formaDeRenta: string | null;
  periodicidad: string | null;
  montoPorPeriodo: string | null;
  moneda: string | null;
  cantidadPorPeriodo: string | null;
  unidadDeEspecie: string | null;
  porcentajeDeCosecha: string | null;
  producto: string | null;
  fechaDeInicio: string | null;
  fechaDeFin: string | null;
  inscrito: boolean | null;
  debeInscribirse: boolean | null;
  vencePronto: boolean | null;
  iusiACargoDe: string | null;
}

const SIN_CONTRATO: FilaExportadaDeContrato = {
  numero: '',
  localidad: null,
  clase: null,
  lado: null,
  contraparte: null,
  parcelas: null,
  superficieM2: null,
  formaDeRenta: null,
  periodicidad: null,
  montoPorPeriodo: null,
  moneda: null,
  cantidadPorPeriodo: null,
  unidadDeEspecie: null,
  porcentajeDeCosecha: null,
  producto: null,
  fechaDeInicio: null,
  fechaDeFin: null,
  inscrito: null,
  debeInscribirse: null,
  vencePronto: null,
  iusiACargoDe: null,
};

const numeroDelContrato = (numero: number, anio: number) => numeroConAnio(numero, anio, '/');

const filaDeContrato = (fila: ReporteDeContratosDto['filas'][number]): FilaExportadaDeContrato => ({
  numero: numeroDelContrato(fila.numero, fila.anio),
  localidad: fila.localidadNombre,
  clase: rotulo(ROTULOS.clases, fila.clase),
  lado: rotulo(ROTULOS.lados, fila.lado),
  contraparte: fila.contraparte,
  parcelas: fila.parcelas,
  superficieM2: fila.superficieM2,
  formaDeRenta: rotulo(ROTULOS.formasDeRenta, fila.formaDeRenta),
  periodicidad: rotulo(ROTULOS.periodicidades, fila.periodicidad),
  montoPorPeriodo: fila.montoPorPeriodo,
  moneda: fila.moneda,
  cantidadPorPeriodo: fila.cantidadPorPeriodo,
  unidadDeEspecie: fila.unidadDeEspecie,
  porcentajeDeCosecha: fila.porcentajeDeCosecha,
  producto: fila.producto,
  fechaDeInicio: fila.fechaDeInicio,
  fechaDeFin: fila.fechaDeFin,
  inscrito: fila.inscrito,
  debeInscribirse: fila.debeInscribirse,
  vencePronto: fila.vencePronto,
  iusiACargoDe: rotulo(ROTULOS.quienPagaElIusi, fila.iusiACargoDe),
});

export function aFilasDeContratos(reporte: ReporteDeContratosDto): FilaExportadaDeContrato[] {
  const filas = reporte.filas.map(filaDeContrato);
  return reporte.soloLocalidadesAsignadas ? [...filas, { ...SIN_CONTRATO, numero: NOTA_DE_ALCANCE }] : filas;
}

export const columnasDeContratos: Columna[] = [
  { clave: 'numero', titulo: 'Contrato', requerido: true, tipo: 'texto' },
  texto('localidad', 'Localidad'),
  texto('clase', 'Clase'),
  texto('lado', 'Lado'),
  texto('contraparte', 'Contraparte'),
  texto('parcelas', 'Parcelas'),
  dinero('superficieM2', 'Superficie (m²)'),
  texto('formaDeRenta', 'Forma de renta'),
  texto('periodicidad', 'Periodicidad'),
  dinero('montoPorPeriodo', 'Monto por período'),
  texto('moneda', 'Moneda'),
  dinero('cantidadPorPeriodo', 'Cantidad por período'),
  texto('unidadDeEspecie', 'Unidad'),
  dinero('porcentajeDeCosecha', 'Porcentaje de la cosecha'),
  texto('producto', 'Producto'),
  fecha('fechaDeInicio', 'Inicio'),
  fecha('fechaDeFin', 'Vencimiento'),
  siNo('inscrito', 'Inscrito'),
  siNo('debeInscribirse', 'Debe inscribirse'),
  siNo('vencePronto', 'Vence en 90 días'),
  texto('iusiACargoDe', 'IUSI a cargo de'),
];

/** Una fila del Excel del calendario de rentas: una cuota, el total de una moneda o especie, o una nota. */
export interface FilaExportadaDeRenta {
  seccion: string;
  contrato: string | null;
  contraparte: string | null;
  lado: string | null;
  localidad: string | null;
  cuota: number | null;
  vencimiento: string | null;
  estado: string | null;
  monto: string | null;
  moneda: string | null;
  cantidad: string | null;
  unidadDeEspecie: string | null;
  producto: string | null;
  porcentajeDeCosecha: string | null;
  referencia: string | null;
  pendiente: string | null;
  documentada: string | null;
  omitida: string | null;
}

const VACIA: FilaExportadaDeRenta = {
  seccion: '',
  contrato: null,
  contraparte: null,
  lado: null,
  localidad: null,
  cuota: null,
  vencimiento: null,
  estado: null,
  monto: null,
  moneda: null,
  cantidad: null,
  unidadDeEspecie: null,
  producto: null,
  porcentajeDeCosecha: null,
  referencia: null,
  pendiente: null,
  documentada: null,
  omitida: null,
};

const filaDeCuota = (fila: ReporteDeCalendarioDeRentasDto['filas'][number]): FilaExportadaDeRenta => ({
  ...VACIA,
  seccion: 'Cuota',
  contrato: numeroDelContrato(fila.contratoNumero, fila.contratoAnio),
  contraparte: fila.contraparte,
  lado: rotulo(ROTULOS.lados, fila.lado),
  localidad: fila.localidadNombre,
  cuota: fila.numero,
  vencimiento: fila.vencimiento,
  estado: rotulo(ROTULOS.estadosDeCuota, fila.estado),
  monto: fila.monto,
  moneda: fila.moneda,
  cantidad: fila.cantidad,
  unidadDeEspecie: fila.unidadDeEspecie,
  producto: fila.producto,
  porcentajeDeCosecha: fila.porcentajeDeCosecha,
  referencia: fila.referencia,
});

const filaDeTotal = ({ tipo: _tipo, etiqueta, lado, ...suma }: ReporteDeCalendarioDeRentasDto['totales'][number]) => ({
  ...VACIA,
  ...suma,
  lado: rotulo(ROTULOS.lados, lado),
  seccion: 'Total',
  contrato: etiqueta,
});

export function aFilasDeCalendarioDeRentas(reporte: ReporteDeCalendarioDeRentasDto): FilaExportadaDeRenta[] {
  const cuotas = reporte.filas.map(filaDeCuota);
  const totales = reporte.totales.map(filaDeTotal);
  const nota = reporte.soloLocalidadesAsignadas ? [{ ...VACIA, seccion: 'Nota', contrato: NOTA_DE_ALCANCE }] : [];
  return [...cuotas, ...totales, ...nota];
}

export const columnasDeCalendarioDeRentas: Columna[] = [
  { clave: 'seccion', titulo: 'Sección', requerido: true, tipo: 'texto' },
  texto('contrato', 'Contrato'),
  texto('contraparte', 'Contraparte'),
  texto('lado', 'Lado'),
  texto('localidad', 'Localidad'),
  entero('cuota', 'Cuota'),
  fecha('vencimiento', 'Vencimiento'),
  texto('estado', 'Estado'),
  dinero('monto', 'Monto'),
  texto('moneda', 'Moneda'),
  dinero('cantidad', 'Cantidad'),
  texto('unidadDeEspecie', 'Unidad'),
  texto('producto', 'Producto'),
  dinero('porcentajeDeCosecha', 'Porcentaje de la cosecha'),
  texto('referencia', 'Referencia'),
  dinero('pendiente', 'Total pendiente'),
  dinero('documentada', 'Total documentado'),
  dinero('omitida', 'Total omitido'),
];
