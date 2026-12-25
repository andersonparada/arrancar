import { DEFINICIONES_DE_ROLES } from '../dominio/roles-de-enlace.js';
import { columnasDeCuentas } from '../http/cuentas.columnas.js';
import { ENLACES_SUGERIDOS, type EnlaceSugerido } from './enlaces.js';
import { NOMENCLATURA_SUGERIDA } from './nomenclatura.js';

/** Un Excel de los que se entregan: su nombre en `docs/plantillas/` y las filas de su primera hoja. */
export interface ArchivoSugerido {
  nombre: string;
  hoja: string;
  filas: string[][];
}

/** El texto que firma el contador; cambia de versión cuando cambia la propuesta. */
export const HOJA_DE_FIRMA = [
  'Revisé la nomenclatura y los enlaces, hice los cambios anotados y autorizo su importación.',
  'Nombre:',
  'Número de colegiado o registro:',
  'NIT:',
  'Fecha:',
  'Firma:',
  'Versión: Propuesta 1, 2026-12-25',
];

const cuentas = (): string[][] => {
  const titulos = columnasDeCuentas.map(({ titulo }) => titulo);
  return [titulos, ...NOMENCLATURA_SUGERIDA.map((cuenta) => titulos.map((titulo) => cuenta[titulo] ?? ''))];
};

const enlaces = (lista: EnlaceSugerido[]): string[][] => [
  ['Rol', 'Llave', 'Cuenta'],
  ...lista.map(({ rol, llave, cuenta }) => [DEFINICIONES_DE_ROLES[rol].nombre, llave, cuenta]),
];

const { principales, cultivos, otros } = ENLACES_SUGERIDOS;

export const ARCHIVOS_SUGERIDOS: readonly ArchivoSugerido[] = [
  { nombre: 'contabilidad-nomenclatura-finca.xlsx', hoja: 'Cuentas', filas: cuentas() },
  {
    nombre: 'contabilidad-enlaces-finca.xlsx',
    hoja: 'Enlaces contables',
    filas: enlaces([...principales, ...cultivos]),
  },
  { nombre: 'contabilidad-enlaces-finca-sin-cultivos.xlsx', hoja: 'Enlaces contables', filas: enlaces(principales) },
  { nombre: 'contabilidad-enlaces-finca-otros-modulos.xlsx', hoja: 'Enlaces contables', filas: enlaces(otros) },
];
