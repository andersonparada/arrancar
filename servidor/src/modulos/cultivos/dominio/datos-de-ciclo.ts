import { CicloInvalido } from './errores-de-ciclos.js';
import { hayParcelasRepetidas, type ParcelaDeCiclo } from './parcelas-de-siembra.js';
import type { ClaseDeCiclo } from './reglas-de-clase.js';

/** Lo que el usuario escribe de un ciclo; el resto (estado, siembra real, cierre) lo cambian las acciones. */
export interface DatosDeCiclo {
  codigo: string;
  nombre: string;
  localidadId: string;
  clase: ClaseDeCiclo;
  cultivoId: string;
  variedadId: string | null;
  destinoId: string | null;
  plantacionId: string | null;
  asociadoACicloId: string | null;
  divididoDeCicloId: string | null;
  fechaDeSiembraPlaneada: string;
  fechaDeCosechaEsperada: string | null;
  /** En la unidad base del producto principal, con hasta cuatro decimales. */
  produccionEsperada: string | null;
  observaciones: string | null;
  parcelas: ParcelaDeCiclo[];
}

const FORMA_DEL_CODIGO = /^[A-Z0-9-]{1,20}$/;
const FORMA_DE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMA_DE_CANTIDAD = /^\d{1,10}(\.\d{1,4})?$/;

/** Si el texto es una fecha `AAAA-MM-DD` que existe en el calendario. */
export function esFechaValida(texto: string): boolean {
  if (!FORMA_DE_FECHA.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto);
}

/** @throws CicloInvalido si el texto no es una fecha válida. */
export function exigirFecha(texto: string, campo: string): void {
  if (!esFechaValida(texto)) throw new CicloInvalido(`"${campo}" debe ser una fecha válida.`);
}

/** Recorta el texto y exige que quede entre 1 y `maximo` caracteres. */
function textoDe(texto: string, campo: string, maximo: number): string {
  const limpio = texto.trim();
  if (!limpio || limpio.length > maximo) throw new CicloInvalido(`"${campo}" lleva de 1 a ${maximo} caracteres.`);
  return limpio;
}

function exigirFechas(datos: DatosDeCiclo): void {
  exigirFecha(datos.fechaDeSiembraPlaneada, 'Siembra planeada');
  if (datos.fechaDeCosechaEsperada === null) return;
  exigirFecha(datos.fechaDeCosechaEsperada, 'Cosecha esperada');
  if (datos.fechaDeCosechaEsperada < datos.fechaDeSiembraPlaneada)
    throw new CicloInvalido('La cosecha esperada no puede ser anterior a la siembra planeada.');
}

/** La siembra real no puede caer después de la cosecha esperada: el ciclo dejaría de ocupar la parcela. */
export function exigirSiembraAntesDeCosecha(siembra: string | null, cosechaEsperada: string | null): void {
  if (siembra !== null && cosechaEsperada !== null && siembra > cosechaEsperada)
    throw new CicloInvalido('La siembra no puede ser posterior a la cosecha esperada: mueva la cosecha esperada.');
}

function exigirProduccion(datos: DatosDeCiclo): void {
  const { produccionEsperada } = datos;
  if (produccionEsperada === null) return;
  if (!FORMA_DE_CANTIDAD.test(produccionEsperada) || Number(produccionEsperada) <= 0)
    throw new CicloInvalido('La producción esperada debe ser mayor que cero, con hasta cuatro decimales.');
}

function exigirPlantacionDeLaClase(datos: DatosDeCiclo): void {
  const llevaPlantacion = datos.clase === 'formacion' || datos.clase === 'campana';
  if (llevaPlantacion && datos.plantacionId === null)
    throw new CicloInvalido('Un ciclo de formación o de campaña pertenece a una plantación.');
  if (!llevaPlantacion && datos.plantacionId !== null)
    throw new CicloInvalido('Un ciclo anual o productivo no pertenece a una plantación.');
}

function exigirParcela(parcela: ParcelaDeCiclo): void {
  if (!Number.isInteger(parcela.areaSembradaCentesimas) || parcela.areaSembradaCentesimas <= 0)
    throw new CicloInvalido('El área sembrada de cada parcela debe ser mayor que cero.');
  const factor = Number(parcela.factorDeOcupacion);
  if (!/^(0|1)(\.\d{1,2})?$/.test(parcela.factorDeOcupacion) || factor < 0 || factor > 1)
    throw new CicloInvalido('El factor de ocupación va de 0 a 1.');
}

function exigirParcelas(datos: DatosDeCiclo): void {
  if (datos.parcelas.length === 0) throw new CicloInvalido('El ciclo necesita al menos una parcela.');
  if (hayParcelasRepetidas(datos.parcelas)) throw new CicloInvalido('Una parcela no puede repetirse en el ciclo.');
  datos.parcelas.forEach(exigirParcela);
}

function exigirVinculos(datos: DatosDeCiclo): void {
  if (!FORMA_DEL_CODIGO.test(datos.codigo))
    throw new CicloInvalido('El código lleva de 1 a 20 letras mayúsculas, números o guiones.');
  exigirPlantacionDeLaClase(datos);
}

/** @throws CicloInvalido si algún dato no cumple las reglas; devuelve los textos recortados. */
export function datosValidosDeCiclo(datos: DatosDeCiclo): DatosDeCiclo {
  exigirVinculos(datos);
  exigirFechas(datos);
  exigirProduccion(datos);
  exigirParcelas(datos);
  return {
    ...datos,
    nombre: textoDe(datos.nombre, 'Nombre', 120),
    observaciones: datos.observaciones === null ? null : textoDe(datos.observaciones, 'Observaciones', 500),
  };
}
