import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';
import { UNIDADES_DE_SUPERFICIE } from '../dominio/superficie.js';

type Opciones = () => Promise<OpcionDeReferencia[]>;

/** Las referencias que se eligen por nombre (o código) en el Excel de ciclos. */
export interface OpcionesDeCiclos {
  rubros: Opciones;
  localidades: Opciones;
  cultivos: Opciones;
  destinos: Opciones;
  plantaciones: Opciones;
  parcelas: Opciones;
}

const referencia = (
  clave: string,
  titulo: string,
  { requerido, campoDeNombre, opciones }: { requerido: boolean; campoDeNombre: string; opciones: Opciones },
): Columna => ({ clave, titulo, requerido, tipo: 'referencia', campoDeNombre, tambienPorCodigo: true, opciones });

/** Las unidades de superficie con su nombre en pantalla. */
export const UNIDADES_EN_EXCEL: Readonly<Record<string, string>> = Object.fromEntries(
  UNIDADES_DE_SUPERFICIE.map((unidad) => [unidad, unidad.replace('_', ' ')]),
);

const clase = {
  anual: 'Anual',
  formacion: 'Formación',
  campana: 'Campaña',
  productivo: 'Productivo',
};

/**
 * Las columnas del Excel de ciclos: una fila por parcela del ciclo. Las filas de un mismo código van juntas: la primera
 * crea el ciclo y las siguientes le suman su parcela. Para la carga inicial, cada fila puede traer un rubro con su costo
 * acumulado al corte; una fila de un ciclo ya creado con una parcela que el ciclo ya tiene solo suma ese costo.
 */
export const columnasDeCiclos = (opciones: OpcionesDeCiclos): Columna[] => [
  ...columnasDelCiclo(opciones),
  ...columnasDeLaParcela(opciones),
  ...columnasDeLaCargaInicial(opciones),
];

const columnasDelCiclo = (opciones: OpcionesDeCiclos): Columna[] => [
  { clave: 'codigo', titulo: 'Código', requerido: true, tipo: 'texto' },
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  referencia('localidadId', 'Localidad', {
    requerido: true,
    campoDeNombre: 'localidadNombre',
    opciones: opciones.localidades,
  }),
  { clave: 'clase', titulo: 'Clase', requerido: true, tipo: 'lista', opciones: clase },
  referencia('cultivoId', 'Cultivo', { requerido: true, campoDeNombre: 'cultivoNombre', opciones: opciones.cultivos }),
  referencia('plantacionId', 'Plantación', {
    requerido: false,
    campoDeNombre: 'plantacionCodigo',
    opciones: opciones.plantaciones,
  }),
  referencia('destinoId', 'Destino', { requerido: false, campoDeNombre: 'destinoNombre', opciones: opciones.destinos }),
  { clave: 'fechaDeSiembraPlaneada', titulo: 'Siembra planeada', requerido: true, tipo: 'fecha' },
  { clave: 'fechaDeCosechaEsperada', titulo: 'Cosecha esperada', requerido: false, tipo: 'fecha' },
  { clave: 'produccionEsperada', titulo: 'Producción esperada', requerido: false, tipo: 'decimal' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
];

const columnasDeLaParcela = (opciones: OpcionesDeCiclos): Columna[] => [
  referencia('parcelaId', 'Parcela', { requerido: true, campoDeNombre: 'parcelaCodigo', opciones: opciones.parcelas }),
  { clave: 'cantidad', titulo: 'Área sembrada', requerido: true, tipo: 'decimal' },
  { clave: 'unidad', titulo: 'Unidad del área', requerido: true, tipo: 'lista', opciones: UNIDADES_EN_EXCEL },
  { clave: 'varasPorLadoDeCuerda', titulo: 'Varas por lado de la cuerda', requerido: false, tipo: 'entero' },
  { clave: 'factorDeOcupacion', titulo: 'Factor de ocupación', requerido: false, tipo: 'decimal' },
];

const columnasDeLaCargaInicial = (opciones: OpcionesDeCiclos): Columna[] => [
  { clave: 'fechaDeSiembra', titulo: 'Siembra real (carga inicial)', requerido: false, tipo: 'fecha' },
  { clave: 'fechaDeCorte', titulo: 'Fecha de corte del costo', requerido: false, tipo: 'fecha' },
  referencia('rubroDelSaldoId', 'Rubro del costo acumulado', {
    requerido: false,
    campoDeNombre: 'rubroDelSaldoNombre',
    opciones: opciones.rubros,
  }),
  { clave: 'costoAcumulado', titulo: 'Costo acumulado al corte', requerido: false, tipo: 'decimal' },
];
