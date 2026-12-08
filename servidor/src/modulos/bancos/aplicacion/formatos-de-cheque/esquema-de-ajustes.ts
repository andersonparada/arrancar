import { z } from 'zod';

/** Medidas de los ajustes (el decimal se exige solo al guardar: `exigirUnDecimal`). Los mismos límites que el formato completo. */
const medida = (minimo: number, maximo: number) => z.number().min(minimo).max(maximo);
const posicion = medida(0, 400);
const ancho = medida(1, 300);
const letra = medida(6, 16);

const posiciones = { xMm: posicion, yMm: posicion, anchoMm: ancho, tamanoPt: letra };
const alineacion = z.enum(['izquierda', 'centro', 'derecha']);

/** Un renglón con todo opcional y `.strict()`: una llave que no existe no se acepta. */
const parcial = (extra: z.ZodRawShape = {}) => z.strictObject({ ...posiciones, ...extra }).partial();

const campo = (extra: z.ZodRawShape = {}) => parcial({ visible: z.boolean(), ...extra });
const segundaLinea = z.strictObject({ xMm: posicion, yMm: posicion, anchoMm: ancho }).partial();
const desplazamiento = z.strictObject({ xMm: medida(-20, 20), yMm: medida(-20, 20) }).partial();

const fechaDeLaCuenta = z
  .strictObject({
    modo: z.enum(['texto', 'casillas']),
    lugarYFecha: campo({ alineacion }),
    lugar: campo().nullable(),
    dia: campo(),
    mes: campo(),
    anio: campo(),
  })
  .partial();

/** Lo que puede ajustar la cuenta: la misma forma del formato, todo opcional (`docs/modulos/…` §13.2). */
export const esquemaDeAjustesDeCuenta = z
  .strictObject({
    papel: z.strictObject({ anchoMm: medida(50, 300), altoMm: medida(50, 400) }).partial(),
    desplazamiento,
    letra: z.strictObject({ familia: z.literal('monoespaciada'), tamanoPt: letra }).partial(),
    fecha: fechaDeLaCuenta,
    beneficiario: campo(),
    montoEnNumeros: campo(),
    montoEnLetras: campo({ segundaLinea: segundaLinea.nullable() }),
    noNegociable: campo({ preimpreso: z.boolean() }),
    paraAbonoEnCuenta: campo({ preimpreso: z.boolean() }),
    talonFecha: campo({ alineacion }).nullable(),
    talonBeneficiario: campo({ alineacion }).nullable(),
    talonMonto: campo({ alineacion }).nullable(),
    talonConcepto: campo({ alineacion }).nullable(),
    comprobante: z
      .strictObject({ yMm: posicion, altoMm: medida(10, 400) })
      .partial()
      .nullable(),
  })
  .partial();

/** Solo posiciones: nada de `visible`, `preimpreso`, `alineacion`, papel, letra.familia, modo de fecha ni `null`. */
const soloPosiciones = () => parcial();
const fechaDeLaChequera = z
  .strictObject({
    lugarYFecha: soloPosiciones(),
    lugar: soloPosiciones(),
    dia: soloPosiciones(),
    mes: soloPosiciones(),
    anio: soloPosiciones(),
  })
  .partial();

/** Lo que puede ajustar una chequera (§13.5): mover, cambiar el ancho y la letra de lo que la cuenta ya tiene. */
export const esquemaDeAjusteDeChequera = z
  .strictObject({
    desplazamiento,
    fecha: fechaDeLaChequera,
    beneficiario: soloPosiciones(),
    montoEnNumeros: soloPosiciones(),
    montoEnLetras: parcial({ segundaLinea }),
    noNegociable: soloPosiciones(),
    paraAbonoEnCuenta: soloPosiciones(),
    talonFecha: soloPosiciones(),
    talonBeneficiario: soloPosiciones(),
    talonMonto: soloPosiciones(),
    talonConcepto: soloPosiciones(),
  })
  .partial();
