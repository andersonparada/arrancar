import { numeroONulo, textoDeEdicion, textoONulo, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { DatosDeParcelaDeCiclo, ParcelaDeCiclo } from '../../servicios/ciclos.api';
import type { DatosDeSuperficie, ParcelaDePlantacion } from '../../servicios/plantaciones.api';
import type { ParcelaParaSembrar } from '../../servicios/referencias-de-siembra.api';
import {
  aCentesimasDeM2,
  centesimasATexto,
  SuperficieNoConvertible,
  type FactoresDeSuperficie,
  type UnidadDeSuperficie,
} from '../superficie/edicion-de-superficie';
import { vistaPreviaDeSuperficie, type AjustesDeSuperficie } from '../superficie/unidades-de-superficie';

/** Una parcela que se siembra, tal como se escribe: la cifra en la unidad que el operador elija. */
export interface RenglonDeParcela {
  /** Identifica el renglón en la pantalla (no viaja al servidor). */
  clave: number;
  parcelaId: string | null;
  cifra: string | number;
  unidad: UnidadDeSuperficie;
  varasPorLadoDeCuerda: string | number | null;
  /** Solo en un ciclo asociado (0 a 1): la parte del área que cuenta para el reparto. */
  factorDeOcupacion: string | number;
}

let contador = 0;

/** Un renglón vacío, en la unidad que la empresa usa para ver sus superficies. */
export function renglonNuevo(ajustes: AjustesDeSuperficie): RenglonDeParcela {
  contador += 1;
  return {
    clave: contador,
    parcelaId: null,
    cifra: '',
    unidad: ajustes.unidadParaMostrar,
    varasPorLadoDeCuerda: ajustes.unidadParaMostrar === 'cuerda' ? ajustes.varasPorLadoDeCuerda : null,
    factorDeOcupacion: '',
  };
}

/** Lo que guardó el servidor, otra vez como se escribió (o en m² si el área vino sin su cifra original). */
export function renglonDeParcela(
  parcela: Pick<
    ParcelaDeCiclo,
    'parcelaId' | 'areaSembradaM2' | 'cantidadOriginal' | 'unidadOriginal' | 'varasPorLadoDeCuerda'
  > & { factorDeOcupacion?: string },
  ajustes: AjustesDeSuperficie,
): RenglonDeParcela {
  const base = renglonNuevo(ajustes);
  const original = parcela.cantidadOriginal !== null && parcela.unidadOriginal !== null;
  return {
    ...base,
    parcelaId: parcela.parcelaId,
    cifra: original ? textoDeEdicion(parcela.cantidadOriginal) : parcela.areaSembradaM2,
    unidad: original ? (parcela.unidadOriginal ?? 'm2') : 'm2',
    varasPorLadoDeCuerda: parcela.varasPorLadoDeCuerda,
    factorDeOcupacion: textoDeEdicion(parcela.factorDeOcupacion),
  };
}

/** Los renglones de una plantación guardada (solo traen los m²). */
export const renglonesDePlantacion = (
  parcelas: ParcelaDePlantacion[],
  ajustes: AjustesDeSuperficie,
): RenglonDeParcela[] =>
  parcelas.map(({ parcelaId, superficieM2 }) =>
    renglonDeParcela(
      {
        parcelaId,
        areaSembradaM2: superficieM2,
        cantidadOriginal: null,
        unidadOriginal: null,
        varasPorLadoDeCuerda: null,
      },
      ajustes,
    ),
  );

/** Un renglón sin parcela ni cifra no cuenta: es el que se dejó abierto sin querer. */
const estaVacio = (renglon: RenglonDeParcela): boolean => renglon.parcelaId === null && !textoONulo(renglon.cifra);

const aSuperficie = (renglon: RenglonDeParcela): DatosDeSuperficie => ({
  parcelaId: renglon.parcelaId ?? '',
  cantidad: textoDeEdicion(renglon.cifra).trim(),
  unidad: renglon.unidad,
  varasPorLadoDeCuerda: renglon.unidad === 'cuerda' ? numeroONulo(renglon.varasPorLadoDeCuerda) : null,
});

/** Las parcelas de una plantación como las pide el servidor. */
export const superficiesDeRenglones = (renglones: RenglonDeParcela[]): DatosDeSuperficie[] =>
  renglones.filter((renglon) => !estaVacio(renglon)).map(aSuperficie);

/** Las parcelas de un ciclo como las pide el servidor; el factor solo viaja en un ciclo asociado. */
export const parcelasDeRenglones = (renglones: RenglonDeParcela[], asociado: boolean): DatosDeParcelaDeCiclo[] =>
  renglones
    .filter((renglon) => !estaVacio(renglon))
    .map((renglon) => ({
      ...aSuperficie(renglon),
      factorDeOcupacion: asociado ? textoONulo(renglon.factorDeOcupacion) : null,
    }));

/** Los m² de cada renglón que ya se puede convertir, en centésimas; los que no, se cuentan aparte. */
export function sumaDeRenglones(
  renglones: RenglonDeParcela[],
  factores: FactoresDeSuperficie,
): { centesimas: number; pendientes: number } {
  let centesimas = 0;
  let pendientes = 0;
  for (const renglon of renglones.filter((r) => !estaVacio(r))) {
    try {
      const origen = { unidad: renglon.unidad, varasPorLadoDeCuerda: numeroONulo(renglon.varasPorLadoDeCuerda) };
      centesimas += aCentesimasDeM2(textoDeEdicion(renglon.cifra), origen, factores);
    } catch (error) {
      if (!(error instanceof SuperficieNoConvertible)) throw error;
      pendientes += 1;
    }
  }
  return { centesimas, pendientes };
}

/** Lo que se muestra de la suma: m², hectáreas y manzanas, o nada si todavía no hay nada que sumar. */
export function vistaDeLaSuma(renglones: RenglonDeParcela[], ajustes: AjustesDeSuperficie) {
  const { centesimas, pendientes } = sumaDeRenglones(renglones, ajustes.factores);
  const vista = vistaPreviaDeSuperficie(
    { cifra: centesimasATexto(centesimas), unidad: 'm2', varasPorLadoDeCuerda: null },
    ajustes.factores,
  );
  return { vista: centesimas > 0 ? vista : null, pendientes };
}

/** Las parcelas que se pueden elegir en un renglón: las que no están en otro, por código; la ya elegida siempre se ve. */
export function opcionesDeParcelas(
  parcelas: ParcelaParaSembrar[],
  renglones: RenglonDeParcela[],
  actual: string | null,
): OpcionDeRegistro[] {
  const usadas = new Set(renglones.map(({ parcelaId }) => parcelaId));
  const libres = parcelas.filter(({ id }) => id === actual || !usadas.has(id));
  const ordenadas = [...libres].sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
  const conocida = actual === null || parcelas.some(({ id }) => id === actual);
  return [
    { valor: null, texto: 'Elija una parcela' },
    ...(conocida ? [] : [{ valor: actual, texto: 'La parcela ya registrada (hoy inactiva)' }]),
    ...ordenadas.map(({ id, codigo, nombre }) => ({ valor: id, texto: `${codigo} · ${nombre}` })),
  ];
}

/** Si ya no quedan parcelas por agregar, el botón de agregar sobra. */
export const quedanParcelasPorAgregar = (parcelas: ParcelaParaSembrar[], renglones: RenglonDeParcela[]): boolean =>
  parcelas.some(({ id }) => !renglones.some(({ parcelaId }) => parcelaId === id));
