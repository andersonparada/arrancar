import type { Especie } from '../composables/especies';
import type { Propiedad, Proposito } from './animales.api';
import type { ClaseDeDiferencia, FaltanteDelConteo, FichaDeConteo } from './conteos.api';
import type { Potrero } from './potreros.api';

/** Lo que traen todos los reportes de Ganadería que recorren fincas (§13). */
export interface ConAlcance {
  /** El operador no ve todas las fincas: el reporte lo dice («Solo las fincas asignadas»). */
  soloFincasAsignadas: boolean;
}

interface Conteos {
  inicial: number;
  nacimientos: number;
  compras: number;
  otrasAltas: number;
  reclasificaciones: number;
  traslados: number;
  cambiosDePropiedad: number;
  ventas: number;
  muertes: number;
  robosYExtravios: number;
  consumo: number;
  donaciones: number;
  devoluciones: number;
  final: number;
  cuadra: boolean;
}

export interface FilaDeMovimiento extends Conteos {
  especie: Especie;
  categoria: string;
}

export interface GrupoDeMovimiento {
  propiedad: Propiedad;
  filas: FilaDeMovimiento[];
  total: Conteos;
}

export interface MovimientoDelHato extends ConAlcance {
  desde: string;
  hasta: string;
  grupos: GrupoDeMovimiento[];
}

export interface FilaDeExistencias {
  localidadId: string;
  localidadNombre: string;
  especie: Especie;
  categoria: string;
  proposito: Proposito;
  propiedad: Propiedad;
  porcentajePropio: string | null;
  cabezas: number;
}

export interface ExistenciasDelHato extends ConAlcance {
  fecha: string;
  propias: FilaDeExistencias[];
  enSociedad: FilaDeExistencias[];
  /** Las propias que están en finca ajena: ya están dentro de `propias`, aquí solo se señalan. */
  enFincaAjena: FilaDeExistencias[];
  ajenoEnLaFinca: FilaDeExistencias[];
  totales: { propias: number; enSociedad: number; enFincaAjena: number; ajenoEnLaFinca: number };
  aviso: string;
}

export interface FilaDeMortalidad {
  especie: Especie;
  categoria: string;
  causa: string | null;
  muertes: number;
  cabezasQueEstuvieron: number;
  porcentaje: number | null;
}

export interface Mortalidad extends ConAlcance {
  desde: string;
  hasta: string;
  grupos: Array<{ propiedad: Propiedad; filas: FilaDeMortalidad[]; totalDeMuertes: number }>;
}

export interface CorteDelConteo {
  /** Nulos en un conteo por finca; «Sin potrero» tiene nombre y no tiene parcela. */
  parcelaId: string | null;
  potrero: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  cabezasContadas: number;
  cabezasEnSistema: number;
  diferencia: number;
  clase: ClaseDeDiferencia;
}

export interface ConteoContraElSistema {
  conteo: FichaDeConteo;
  cortes: CorteDelConteo[];
  faltantes: FaltanteDelConteo[];
}

export interface PotreroConCarga extends Omit<Potrero, 'dePastoreo'> {
  especies: Especie[];
}

export interface CargaDeUnaFinca {
  localidadId: string;
  localidadNombre: string;
  potreros: PotreroConCarga[];
  especies: Especie[];
  cabezas: number;
  unidadesAnimal: number;
  superficieUtilM2: number;
  cargaUaPorHa: number | null;
}

export interface CargaAnimal extends ConAlcance {
  fecha: string;
  fincas: CargaDeUnaFinca[];
}
