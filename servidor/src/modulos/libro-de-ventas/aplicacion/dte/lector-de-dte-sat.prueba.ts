import { describe, expect, it } from 'vitest';
import { crearLectorDeFilas } from '../../../core/intercambio/contexto.js';
import { xlsDePrueba } from '../../../core/intercambio/infraestructura/lectura/xls/xls-de-prueba.js';
import { ArchivoDeLaSatNoReconocido } from '../../dominio/bandeja/errores-de-bandeja.js';
import { leerTipoDte } from './convertidor-de-fila-sat.js';
import { leerDteDeLaSat, type OpcionesDeLectura } from './lector-de-dte-sat.js';
import { construirMapa } from './mapa-de-encabezados-sat.js';

/** Los encabezados de la consulta de la SAT vista desde el emisor (revisar con el primer cliente: VC-P3). */
const ENCABEZADOS = [
  'Fecha de emisión',
  'Número de Autorización',
  'Tipo de DTE (nombre)',
  'Serie',
  'Número del DTE',
  'NIT del emisor',
  'ID del receptor',
  'Nombre completo del receptor',
  'Código de establecimiento',
  'Estado',
  'Moneda',
  'Gran Total (Moneda Original)',
  'IVA (monto de este impuesto)',
  'Marca de anulado',
  'Fecha de anulación',
  'Petróleo (monto de este impuesto)',
  'Columna nueva',
];

const UUID = (n: number) => `${String(n).padStart(8, '0')}-aaaa-4bbb-8ccc-dddddddddddd`;

const base = (cambios: Record<string, string> = {}): string[] => {
  const valores: Record<string, string> = {
    'Fecha de emisión': '2026-10-05T10:15:30.123-06:00',
    'Número de Autorización': UUID(1),
    'Tipo de DTE (nombre)': 'FACT',
    Serie: 'AB12CD34',
    'Número del DTE': '1001',
    'NIT del emisor': '7654321',
    'ID del receptor': '1234567',
    'Nombre completo del receptor': 'Cliente Ñandú, S.A.',
    'Código de establecimiento': '1',
    Estado: 'Vigente',
    Moneda: 'GTQ',
    'Gran Total (Moneda Original)': '112.000000',
    'IVA (monto de este impuesto)': '12.00000000',
    'Marca de anulado': 'No',
    'Fecha de anulación': '',
    'Petróleo (monto de este impuesto)': '0',
    ...cambios,
  };
  return ENCABEZADOS.map((titulo) => valores[titulo] ?? '');
};

const opciones: OpcionesDeLectura = {
  nitDeLaEmpresa: '7654321',
  zonaHoraria: 'America/Guatemala',
  decimales: 2,
  hoy: '2026-11-01',
  mapa: construirMapa(),
};

/** Lee un `.xls` armado con el ayudante de pruebas y lo convierte, igual que la importación. */
async function leer(filas: string[][], encabezados = ENCABEZADOS) {
  const contenido = xlsDePrueba([['Consulta de DTE emitidos'], encabezados, ...filas]);
  const archivo = await crearLectorDeFilas().leerFilas(contenido, opciones.mapa.esperados);
  return { archivo, resultado: leerDteDeLaSat(archivo, opciones) };
}

describe('lectura de DTE emitidos de la SAT', () => {
  it('convierte una fila del .xls: receptor, establecimiento, montos y fecha en la zona de la empresa', async () => {
    const { archivo, resultado } = await leer([base({ 'Columna nueva': 'x' })]);

    expect(archivo.formato).toBe('xls');
    expect(resultado.rechazos).toEqual([]);
    expect(resultado.filas[0]?.datos).toMatchObject({
      autorizacionFel: UUID(1),
      tipoDte: 'FACT',
      serie: 'AB12CD34',
      numero: '1001',
      fechaEmision: '2026-10-05',
      nitEmisor: '7654321',
      tipoDeIdentificacion: 'nit',
      nitReceptor: '1234567',
      nombreReceptor: 'Cliente Ñandú, S.A.',
      codigoDeEstablecimiento: 1,
      total: '112.00',
      iva: '12.00',
      otrosImpuestos: '0.00',
      moneda: 'GTQ',
      estadoSat: 'vigente',
      anuladoEnLaSatEl: null,
    });
    expect(resultado.filas[0]?.datos.filaOriginal['Columna nueva']).toBe('x');
  });

  it('identifica al consumidor final, al CUI y al extranjero', async () => {
    const { resultado } = await leer([
      base({ 'ID del receptor': 'CF', 'Nombre completo del receptor': '' }),
      base({ 'Número de Autorización': UUID(2), 'ID del receptor': '2597850910101' }),
      base({ 'Número de Autorización': UUID(3), 'ID del receptor': 'AB1234567' }),
    ]);

    expect(resultado.filas.map(({ datos }) => [datos.tipoDeIdentificacion, datos.nitReceptor])).toEqual([
      ['cf', 'CF'],
      ['cui', '2597850910101'],
      ['extranjero', 'AB1234567'],
    ]);
    expect(resultado.filas[0]?.datos.nombreReceptor).toBe('Consumidor final');
  });

  it('suma el petróleo a los otros impuestos y detecta el anulado por la marca o la fecha', async () => {
    const { resultado } = await leer([
      base({ 'Petróleo (monto de este impuesto)': '5.00' }),
      base({ 'Número de Autorización': UUID(2), 'Marca de anulado': 'Sí' }),
      base({ 'Número de Autorización': UUID(3), 'Fecha de anulación': '2026-10-07T08:00:00-06:00' }),
    ]);

    expect(resultado.filas[0]?.datos).toMatchObject({
      otrosImpuestos: '5.00',
      otrosImpuestosDetalle: { 'PETROLEO (IDP)': '5.00' },
    });
    expect(resultado.filas[1]?.datos).toMatchObject({ estadoSat: 'anulado', anuladoEnLaSatEl: '2026-11-01' });
    expect(resultado.filas[2]?.datos).toMatchObject({ estadoSat: 'anulado', anuladoEnLaSatEl: '2026-10-07' });
  });

  it('acepta el tipo por su nombre y el de la factura especial y la nota de abono', async () => {
    expect(leerTipoDte('Factura')).toBe('FACT');
    expect(leerTipoDte('Nota de abono')).toBe('NABN');
    expect(leerTipoDte('FESP')).toBe('FESP');
    expect(leerTipoDte('Cosa rara')).toBeNull();
  });

  it('rechaza con su motivo lo que no es de la empresa, lo ilegible y lo repetido con datos distintos', async () => {
    const { resultado } = await leer([
      base({ 'NIT del emisor': '999999K' }),
      base({ 'Número de Autorización': 'no-es-uuid' }),
      base({ 'Número de Autorización': UUID(4), 'Gran Total (Moneda Original)': '0' }),
      base({ 'Número de Autorización': UUID(5), Moneda: 'USD' }),
      base({ 'Número de Autorización': UUID(6), 'Tipo de DTE (nombre)': 'Cosa' }),
      base({ 'Número de Autorización': UUID(7), 'IVA (monto de este impuesto)': '500' }),
      base({ 'Número de Autorización': UUID(8) }),
      base({ 'Número de Autorización': UUID(8), 'Gran Total (Moneda Original)': '200' }),
    ]);

    expect(resultado.rechazos.map((rechazo) => rechazo.motivo)).toEqual([
      'nit_emisor_distinto',
      'dato_ilegible',
      'total_en_cero',
      'moneda_no_admitida',
      'tipo_sin_familia',
      'impuestos_exceden_total',
      'autorizacion_repetida',
    ]);
    expect(resultado.filas).toHaveLength(1);
  });

  it('una fila idéntica a otra del archivo no cuenta dos veces', async () => {
    const { resultado } = await leer([base(), base()]);

    expect(resultado.filas).toHaveLength(1);
    expect(resultado.repetidasIguales).toBe(1);
  });

  it('avisa lo que supuso: sin moneda, sin nombre del receptor y montos en columnas desconocidas', async () => {
    const sinMoneda = ENCABEZADOS.filter((titulo) => titulo !== 'Moneda' && titulo !== 'Nombre completo del receptor');
    const fila = base({ 'Columna nueva': '9.99' }).filter(
      (_celda, i) => ENCABEZADOS[i] !== 'Moneda' && ENCABEZADOS[i] !== 'Nombre completo del receptor',
    );
    const { resultado } = await leer([fila], sinMoneda);

    expect(resultado.avisos).toEqual(
      expect.arrayContaining([
        expect.stringContaining('no trae la moneda'),
        expect.stringContaining('no trae el nombre del receptor'),
        expect.stringContaining('Columna nueva'),
      ]),
    );
  });

  it('un archivo sin las columnas obligatorias no es una consulta de DTE emitidos', async () => {
    const encabezados = ['Fecha de emisión', 'Número de Autorización', 'Serie'];
    const contenido = xlsDePrueba([['Consulta'], encabezados, ['2026-10-05', UUID(1), 'A']]);
    const archivo = await crearLectorDeFilas().leerFilas(contenido, opciones.mapa.esperados);

    expect(() => leerDteDeLaSat(archivo, opciones)).toThrow(ArchivoDeLaSatNoReconocido);
  });
});
