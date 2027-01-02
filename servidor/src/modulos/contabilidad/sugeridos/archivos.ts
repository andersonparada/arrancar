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
  '10. Cada mes, en cero o explicadas: 1.1.08, 1.1.09, 1.1.19, 1.1.24 a 1.1.28 y 3.1.06.',
  '11. Con animales: el precio fijo por clase y cabezas por ese precio contra 1.1.29 y 1.2.11.',
  '12. Renta de tierra cobrada (4.2.08): si es renta de capital o de su giro, y cómo se declara su ISR.',
  '13. Si es sociedad, no importe estos enlaces sin cambiarlos: el aporte de un socio es 2.1.28 (no 3.1.02) y el retiro 1.1.30 (no 3.1.04).',
  '14. Si renombró o borró algún concepto de Bancos de estos enlaces («Aporte de socios», «Retiro de socios», «Préstamo recibido», «Pago de préstamo», «Comisiones bancarias», «Intereses ganados» o «Anticipo a proveedores»), o no usa Bancos, quite su fila antes de importar: si no, falla el archivo entero.',
  '15. Préstamos van a 2.1.20: el contador pasa a 2.2.01 el largo plazo y separa en 5.1.16 los intereses de cada pago.',
  '16. Ventas sin factura en el régimen general de IVA: su IVA queda en 2.1.30 IVA pendiente de documentar; confirme la cuenta. Ese saldo no es un impuesto aplazado: la mercadería se declara en el mes de la entrega y el servicio, en el mes en que se factura o, sin factura, en el que se cobra. El Libro de ventas y los datos del ISR mensual solo traen lo facturado (lo vendido sin factura se suma aparte). Si después se factura, lígela al registrar la factura (conteste que sí es esa venta): la partida se hace sola y no se asienta nada a mano. Si la factura de mercadería es de un mes posterior, deje como mes del impuesto el de la entrega; si ese mes ya se declaró, el contador ve si rectifica. Revise los hechos «Con error»: si el IVA no coincide, o si la venta fue de combo o con tarjeta, lo resuelve el contador. El pequeño contribuyente también liga, contestando «Sí»; no lleva partida. Solo lo que no se pueda ligar (pagadas y fiadas juntas, de varias cajas, con devolución, con una cuenta castigada o anterior a la inscripción) va «Sin cartera» y con asiento a mano; si no, el ingreso sale dos veces. Si se entregó después de la factura, no va «Sin cartera»: anule la venta y use «Venta con factura».',
];

/** Lo que estos archivos no enlazan, porque su concepto lo crea cada empresa (`rol: concepto a cuenta`). */
const ENLACES_A_MANO = [
  'Ingresos por ventas: «Renta de tierra cobrada» a 4.2.08 y «Venta de ganado» a 4.1.02. Sin ese enlace van a 4.1.01.',
  'Gasto por concepto del libro y Gastos pagados con el dinero guardado: «Compra de ganado para engorde» a 1.1.29, «Compra de ganado reproductor» a 1.2.11, y «Alimento de animales» y «Medicina de animales» a 5.4.02.',
  'En los mismos dos roles: «Renta de tierra sin factura» a 5.2.06. Con factura es «Renta de tierra pagada», que va al costo de la siembra, o «Renta de tierra pagada sin sembrar», que va a 5.2.04.',
  'Las cuentas 5.4.01 y 5.4.03 a 5.4.05 no se enlazan: el contador las usa en su partida mensual del ganado.',
];

/** El texto que firma el contador; cambia de versión cuando cambia la propuesta. */
export const HOJA_DE_FIRMA = [
  'Antes de firmar, revise:',
  ...PUNTOS_POR_REVISAR,
  'Enlaces que se hacen a mano, en Enlaces contables (cree antes cada concepto, solo de lo que use):',
  ...ENLACES_A_MANO,
  'Revisé la nomenclatura y los enlaces, hice los cambios anotados y autorizo su importación.',
  'Nombre:',
  'Número de colegiado o registro:',
  'NIT:',
  'Fecha:',
  'Firma:',
  'Versión: Propuesta 10, 2027-01-02',
];

const cuentas = (): string[][] => {
  const titulos = columnasDeCuentas.map(({ titulo }) => titulo);
  return [titulos, ...NOMENCLATURA_SUGERIDA.map((cuenta) => titulos.map((titulo) => cuenta[titulo] ?? ''))];
};

const enlaces = (lista: EnlaceSugerido[]): string[][] => [
  ['Rol', 'Llave', 'Cuenta'],
  ...lista.map(({ rol, llave, cuenta }) => [DEFINICIONES_DE_ROLES[rol].nombre, llave, cuenta]),
];

const { principales, cultivos, otros, produccion } = ENLACES_SUGERIDOS;

export const ARCHIVOS_SUGERIDOS: readonly ArchivoSugerido[] = [
  { nombre: 'contabilidad-nomenclatura-finca.xlsx', hoja: 'Cuentas', filas: cuentas() },
  {
    nombre: 'contabilidad-enlaces-finca.xlsx',
    hoja: 'Enlaces contables',
    filas: enlaces([...principales, ...cultivos]),
  },
  { nombre: 'contabilidad-enlaces-finca-sin-cultivos.xlsx', hoja: 'Enlaces contables', filas: enlaces(principales) },
  { nombre: 'contabilidad-enlaces-finca-otros-modulos.xlsx', hoja: 'Enlaces contables', filas: enlaces(otros) },
  { nombre: 'contabilidad-enlaces-finca-produccion.xlsx', hoja: 'Enlaces contables', filas: enlaces(produccion) },
];
