import { LoteInvalido, type HistoriaDelLote } from './errores-de-lotes.js';
import { CATALOGO_DE_ESPECIES, type Especie } from './especies.js';
import type { FinalidadDeLote } from './finalidades-de-lote.js';
import type { DatosEditablesDeLote } from './lote.js';

const FORMA_DEL_CODIGO = /^[A-Z0-9-]{1,20}$/;

/** El código en mayúsculas y el nombre sin espacios de más; revisa también las metas y las fechas. */
export function datosDeLoteValidos(datos: DatosEditablesDeLote): Pick<DatosEditablesDeLote, 'codigo' | 'nombre'> {
  const codigo = datos.codigo.trim().toUpperCase();
  const nombre = datos.nombre.trim();
  if (!FORMA_DEL_CODIGO.test(codigo)) throw new LoteInvalido('El código lleva de 1 a 20 letras, números o guiones.');
  if (nombre.length === 0 || nombre.length > 120) throw new LoteInvalido('El nombre lleva de 1 a 120 caracteres.');
  exigirMetas(datos);
  return { codigo, nombre };
}

/** El peso cabe en numeric(7,2): menos de 100,000. */
const TOPE_DEL_PESO_KG = 100000;

function exigirMetas(datos: DatosEditablesDeLote): void {
  const { pesoMetaKg, gdpMetaKg, fechaObjetivo, fechaDeInicio } = datos;
  if (pesoMetaKg !== null && !enRango(pesoMetaKg, TOPE_DEL_PESO_KG))
    throw new LoteInvalido('El peso meta debe ser mayor que cero.');
  if (gdpMetaKg !== null && !enRango(gdpMetaKg, 5))
    throw new LoteInvalido('La ganancia diaria meta va entre cero y 5 kg por animal.');
  if (fechaObjetivo !== null && fechaObjetivo <= fechaDeInicio)
    throw new LoteInvalido('La fecha objetivo debe ser posterior al inicio del lote.');
}

/** Mayor que cero y menor que el tope. */
const enRango = (valor: string, tope: number): boolean => Number(valor) > 0 && Number(valor) < tope;

/** El inicio del lote no pasa de su primera entrada ni de su primer traslado. */
export function exigirInicioConLaHistoria(fechaDeInicio: string, historia: HistoriaDelLote): void {
  const { primeraEntrada, primerTraslado } = historia;
  if (primeraEntrada !== null && fechaDeInicio > primeraEntrada)
    throw new LoteInvalido('El inicio del lote no puede ser posterior a la entrada de un animal.');
  if (primerTraslado !== null && fechaDeInicio > primerTraslado)
    throw new LoteInvalido('El inicio del lote no puede ser posterior a un traslado del lote.');
}

/** Solo se forma un lote de ordeño con una especie que se ordeña, y uno de postura con aves. */
export function exigirFinalidadDeLaEspecie(especie: Especie, finalidad: FinalidadDeLote): void {
  const { ordena, nombre } = CATALOGO_DE_ESPECIES[especie];
  if (finalidad === 'ordeno' && !ordena)
    throw new LoteInvalido(`${nombre}: no se ordeñan. Elija otra finalidad para el lote.`);
  if (finalidad === 'postura' && especie !== 'ave')
    throw new LoteInvalido(`${nombre}: la postura es de las aves. Elija otra finalidad para el lote.`);
}
