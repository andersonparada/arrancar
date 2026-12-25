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

/** Lo que el contador revisa antes de firmar: recibe solo el Excel, sin la guía. */
const PUNTOS_POR_REVISAR = [
  '1. RTU: régimen de IVA y de ISR, y que sea persona individual (si es sociedad cambian el patrimonio y los socios).',
  '2. Qué libros le tocan y con qué autorización (C. Com. art. 9).',
  '3. Marco contable (NIIF para pymes o base fiscal) y si los cultivos van al costo, como supone la propuesta.',
  '4. Plantaciones de varios años (papaya): plazo, y si van en 1.2.08 o en 1.1.07.',
  '5. Lo deducible y lo no deducible, en especial 5.1.04, 5.1.09, 5.1.11, 5.1.13, 5.1.20 y 5.2.01.',
  '6. La reserva para indemnizaciones (2.1.08) está apagada; si la enciende, confirma el tope y la parte de largo plazo.',
  '7. Las cuentas unidas (1.1.17, 1.1.19 y 5.1.02); si quiere detalle, se separan antes de importar.',
  '8. La categoría de cada artículo y el concepto de ingreso de cada producto.',
  '9. La apertura: la puente a Capital, y los sueldos y cuotas por pagar.',
  '10. Cada mes, en cero o explicadas: 1.1.08, 1.1.09, 1.1.24 a 1.1.28 y 3.1.06.',
];

/** El texto que firma el contador; cambia de versión cuando cambia la propuesta. */
export const HOJA_DE_FIRMA = [
  'Antes de firmar, revise:',
  ...PUNTOS_POR_REVISAR,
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
