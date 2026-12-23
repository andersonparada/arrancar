import { esFechaIso } from '../fecha-iso.js';
import type { DatosDeCuadrilla } from './datos-de-cuadrilla.js';
import { CuadrillaInvalida } from './errores-de-cuadrilla.js';

const TARIFA_DIARIA = /^\d{1,12}(\.\d{1,2})?$/;
const TARIFA_POR_UNIDAD = /^\d{1,10}(\.\d{1,4})?$/;
const NUMERO_PATRONAL = /^\d{1,12}$/;

const recortado = (texto: string | null): string | null => texto?.trim() || null;

/** Los textos sin espacios a los lados; vacío es nulo. */
function limpiar(datos: DatosDeCuadrilla): DatosDeCuadrilla {
  return {
    ...datos,
    nombre: datos.nombre.trim(),
    unidad: recortado(datos.unidad),
    descripcionDelHecho: recortado(datos.descripcionDelHecho),
    numeroPatronalDelContratista: recortado(datos.numeroPatronalDelContratista),
    tarifaDiaria: recortado(datos.tarifaDiaria),
    tarifaPorUnidad: recortado(datos.tarifaPorUnidad),
    observaciones: recortado(datos.observaciones),
  };
}

function exigir(condicion: boolean, mensaje: string, campo: string): void {
  if (!condicion) throw new CuadrillaInvalida(mensaje, campo);
}

const largoEntre = (texto: string | null, minimo: number, maximo: number) =>
  texto === null || (texto.length >= minimo && texto.length <= maximo);

function revisarTextos(datos: DatosDeCuadrilla): void {
  exigir(datos.nombre.length >= 1 && datos.nombre.length <= 80, 'El nombre lleva de 1 a 80 letras.', 'nombre');
  exigir(largoEntre(datos.unidad, 1, 30), 'La unidad lleva de 1 a 30 letras.', 'unidad');
  exigir(largoEntre(datos.observaciones, 1, 300), 'Las observaciones llevan hasta 300 letras.', 'observaciones');
  exigir(
    largoEntre(datos.descripcionDelHecho, 10, 300),
    'El hecho que da fin al trabajo lleva de 10 a 300 letras.',
    'descripcionDelHecho',
  );
}

function revisarVigencia({ vigenteDesde, vigenteHasta }: DatosDeCuadrilla): void {
  exigir(esFechaIso(vigenteDesde), 'Escriba desde cuándo trabaja la cuadrilla.', 'vigenteDesde');
  exigir(
    vigenteHasta === null || (esFechaIso(vigenteHasta) && vigenteHasta >= vigenteDesde),
    'La fecha final no puede ser anterior a la inicial.',
    'vigenteHasta',
  );
}

function revisarPropia(datos: DatosDeCuadrilla, encargadoObligatorio: boolean): void {
  exigir(datos.grupoDePagoId !== null, 'Elija el grupo de pago de la cuadrilla.', 'grupoDePagoId');
  exigir(datos.puestoId !== null, 'Elija el puesto de la cuadrilla.', 'puestoId');
  exigir(
    !encargadoObligatorio || datos.encargadoTrabajadorId !== null,
    'Diga quién dirige la cuadrilla.',
    'encargadoTrabajadorId',
  );
  exigir(
    datos.conceptoDeUnidadesId === null || datos.unidad !== null,
    'Diga cómo se llama la unidad (caja, quintal, viaje, metro).',
    'unidad',
  );
}

const PREGUNTAS = [
  ['contratoEscrito', 'Conteste si hay contrato escrito.'],
  ['mediosPropios', 'Conteste si el contratista trabaja con sus propios medios.'],
  ['empresaDirigeElTrabajo', 'Conteste si la empresa dirige el trabajo.'],
  ['documentoDeCobro', 'Diga con qué documento cobra el contratista.'],
] as const;

function revisarContratista(datos: DatosDeCuadrilla): void {
  exigir(datos.contratistaTerceroId !== null, 'Elija al contratista.', 'contratistaTerceroId');
  for (const [campo, mensaje] of PREGUNTAS) exigir(datos[campo] !== null, mensaje, campo);
  const numero = datos.numeroPatronalDelContratista;
  exigir(
    numero === null || NUMERO_PATRONAL.test(numero),
    'El número patronal lleva de 1 a 12 dígitos.',
    'numeroPatronalDelContratista',
  );
  revisarTarifas(datos);
}

const positiva = (texto: string | null, forma: RegExp) => texto === null || (forma.test(texto) && Number(texto) > 0);

function revisarTarifas({ tarifaDiaria, tarifaPorUnidad, unidad }: DatosDeCuadrilla): void {
  exigir(positiva(tarifaDiaria, TARIFA_DIARIA), 'La tarifa por día es un número mayor que cero.', 'tarifaDiaria');
  exigir(
    positiva(tarifaPorUnidad, TARIFA_POR_UNIDAD),
    'La tarifa por unidad es un número mayor que cero.',
    'tarifaPorUnidad',
  );
  exigir(tarifaPorUnidad === null || unidad !== null, 'Con tarifa por unidad, diga cuál es la unidad.', 'unidad');
}

/** Lo que solo lleva una clase queda en nulo en la otra: así cambiar de formulario no deja datos sueltos. */
function soloLoDeSuClase(datos: DatosDeCuadrilla): DatosDeCuadrilla {
  if (datos.clase === 'propia') {
    return {
      ...datos,
      contratistaTerceroId: null,
      numeroPatronalDelContratista: null,
      contratoEscrito: null,
      mediosPropios: null,
      empresaDirigeElTrabajo: null,
      documentoDeCobro: null,
      tarifaDiaria: null,
      tarifaPorUnidad: null,
    };
  }
  return {
    ...datos,
    grupoDePagoId: null,
    puestoId: null,
    encargadoTrabajadorId: null,
    conceptoDeUnidadesId: null,
    descripcionDelHecho: null,
  };
}

/** Revisa y normaliza lo escrito de una cuadrilla. @throws CuadrillaInvalida */
export function validarCuadrilla(
  escrito: DatosDeCuadrilla,
  { encargadoObligatorio }: { encargadoObligatorio: boolean },
): DatosDeCuadrilla {
  const datos = soloLoDeSuClase(limpiar(escrito));
  revisarTextos(datos);
  revisarVigencia(datos);
  if (datos.clase === 'propia') revisarPropia(datos, encargadoObligatorio);
  else revisarContratista(datos);
  return datos;
}
