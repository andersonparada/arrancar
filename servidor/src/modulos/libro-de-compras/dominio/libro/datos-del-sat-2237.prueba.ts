import { describe, expect, it } from 'vitest';
import type { DocumentoDelLibro } from './documento-del-libro.js';
import { datosDelSat2237 } from './datos-del-sat-2237.js';
import { categoria, documento } from './documentos-de-prueba-del-sat-2237.js';
import { formularioDelRegimen } from './formulario-del-regimen.js';
import { operacionesDelSat2237 } from './operaciones-del-sat-2237.js';
import { proveedoresDelSat2237 } from './proveedores-del-sat-2237.js';
import { rubrosDelSat2237 } from './rubros-del-sat-2237.js';

const rubro = (documentos: DocumentoDelLibro[], clave: string) =>
  rubrosDelSat2237(documentos).find((r) => r.clave === clave)!;

describe('rubros del SAT-2237', () => {
  it('siempre trae los diez rubros en orden, y las importaciones en cero con su nota', () => {
    const rubros = rubrosDelSat2237([]);

    expect(rubros.map((r) => r.clave)).toHaveLength(10);
    expect(rubros.find((r) => r.clave === 'importaciones')).toMatchObject({
      neto: { base: 0, iva: 0 },
      nota: 'No incluye importaciones con DUCA; agréguelas usted.',
    });
  });

  it('reparte bienes, servicios, combustible y activo fijo, con el crédito sin lo no acreditable', () => {
    const doc = documento({
      categorias: [
        categoria({ base: 100000, iva: 12000 }),
        categoria({ categoria: 'servicio', base: 50000, iva: 6000, ivaNoAcreditable: 1000 }),
        categoria({ categoria: 'combustible', base: 20000, iva: 2400 }),
        categoria({ categoria: 'activo_fijo', base: 30000, iva: 3600 }),
      ],
    });

    expect(rubro([doc], 'otras_compras').facturas).toEqual({ base: 100000, iva: 12000 });
    expect(rubro([doc], 'servicios').facturas).toEqual({ base: 50000, iva: 5000 });
    expect(rubro([doc], 'combustibles').neto).toEqual({ base: 20000, iva: 2400 });
    expect(rubro([doc], 'activos_fijos').neto).toEqual({ base: 30000, iva: 3600 });
  });

  it('separa facturas, notas de débito y notas de crédito (en negativo) y da el neto', () => {
    const documentos = [
      documento(),
      documento({ tipo: 'nota_de_debito', categorias: [categoria({ base: 10000, iva: 1200 })] }),
      documento({ tipo: 'nota_de_credito', categorias: [categoria({ base: 50000, iva: 6000 })] }),
    ];

    expect(rubro(documentos, 'otras_compras')).toMatchObject({
      facturas: { base: 100000, iva: 12000 },
      notasDeDebito: { base: 10000, iva: 1200 },
      notasDeCredito: { base: -50000, iva: -6000 },
      neto: { base: 60000, iva: 7200 },
    });
  });

  it('un documento sin crédito no entra a los rubros del crédito', () => {
    const fueraDePlazo = documento({ motivoSinCredito: 'fuera_de_plazo', ivaNoAcreditable: 12000 });

    expect(rubro([fueraDePlazo], 'otras_compras').neto).toEqual({ base: 0, iva: 0 });
  });

  it('lo que pierde el crédito va a «Compras sin derecho a crédito» con su base y el IVA que fue al costo', () => {
    const documentos = [
      documento({ motivoSinCredito: 'fuera_de_plazo', ivaNoAcreditable: 12000 }),
      documento({ motivoSinCredito: 'no_vinculado', ivaNoAcreditable: 12000 }),
      documento({ motivoSinCredito: 'empresa_sin_credito', ivaNoAcreditable: 12000 }),
      documento({ tipo: 'nota_de_debito', motivoSinCredito: 'nota_de_debito_tardia', base: 10000, iva: 1200 }),
      documento({ tipo: 'nota_de_credito', motivoSinCredito: 'fuera_de_plazo', base: 20000, iva: 2400 }),
    ];

    expect(rubro(documentos, 'compras_sin_credito')).toMatchObject({
      facturas: { base: 300000, iva: 36000 },
      notasDeDebito: { base: 10000, iva: 1200 },
      notasDeCredito: { base: -20000, iva: -2400 },
      neto: { base: 290000, iva: 34800 },
    });
    expect(rubro(documentos, 'otras_compras').neto).toEqual({ base: 0, iva: 0 });
  });

  it('el motivo «otra causa» suma a «Compras sin derecho a crédito» con su IVA al costo', () => {
    const otra = documento({ motivoSinCredito: 'otra_causa_sin_credito', ivaNoAcreditable: 12000 });

    expect(rubro([otra], 'compras_sin_credito').neto).toEqual({ base: 100000, iva: 12000 });
    expect(rubro([otra], 'otras_compras').neto).toEqual({ base: 0, iva: 0 });
  });

  it('el motivo «exento» no suma a «Compras sin derecho a crédito»', () => {
    const exento = documento({ motivoSinCredito: 'exento', base: 0, iva: 0, exento: 5000 });

    expect(rubro([exento], 'compras_sin_credito').neto).toEqual({ base: 0, iva: 0 });
  });

  it('pequeño contribuyente y regímenes sin IVA llevan su base y nada de crédito', () => {
    const pequeno = documento({
      tipo: 'factura_pequeno_contribuyente',
      motivoSinCredito: 'pequeno_contribuyente',
      base: 70000,
    });
    const agro = documento({ tipo: 'factura_primario_pecuario', motivoSinCredito: 'primario_pecuario', base: 30000 });

    expect(rubro([pequeno, agro], 'pequeno_contribuyente').neto).toEqual({ base: 70000, iva: 0 });
    expect(rubro([pequeno, agro], 'regimenes_sin_iva').neto).toEqual({ base: 30000, iva: 0 });
  });

  it('el exento entra a «exento y no afecto» y el del decreto también aparte', () => {
    const exento = documento({
      motivoSinCredito: 'exento',
      base: 0,
      iva: 0,
      exento: 50000,
      otrosImpuestos: 5000,
      categorias: [
        categoria({ categoria: 'combustible', base: 0, iva: 0, exentoYNoAfecto: 55000, combustibleExento: true }),
      ],
    });

    expect(rubro([exento], 'exento_y_no_afecto').neto.base).toBe(55000);
    expect(rubro([exento], 'combustibles_exentos').neto.base).toBe(55000);
    expect(rubro([exento], 'combustibles').neto.base).toBe(0);
  });
});

describe('segmento 9', () => {
  it('cuenta y suma la base de cada clase de documento, incluso los que no dan crédito', () => {
    const operaciones = operacionesDelSat2237([
      documento(),
      documento({ motivoSinCredito: 'fuera_de_plazo' }),
      documento({ tipo: 'nota_de_credito', base: 20000 }),
      documento({ tipo: 'nota_de_debito', base: 10000 }),
      documento({ tipo: 'factura_especial' }),
    ]);

    const por = (clave: string) => operaciones.find((o) => o.clave === clave);
    expect(por('facturas')).toMatchObject({ cantidad: 2, base: 200000 });
    expect(por('notas_de_credito')).toMatchObject({ cantidad: 1, base: 20000 });
    expect(por('notas_de_debito')).toMatchObject({ cantidad: 1, base: 10000 });
    expect(por('facturas_especiales')).toMatchObject({ cantidad: 1, tiposDte: ['FESP'] });
    expect(por('pequeno_contribuyente')?.cantidad).toBe(0);
  });
});

describe('detalle de proveedores', () => {
  it('agrupa por NIT, netea las notas en su proveedor y ordena por crédito', () => {
    const { proveedores } = proveedoresDelSat2237([
      documento(),
      documento(),
      documento({ tipo: 'nota_de_credito', categorias: [categoria()], base: 40000, iva: 4800 }),
      documento({ nitDelProveedor: '1234567', nombreDelProveedor: 'Otro', base: 10000, iva: 1200 }),
    ]);

    expect(proveedores.filas.map((p) => p.nit)).toEqual(['5769370', '1234567']);
    expect(proveedores.filas[0]).toMatchObject({
      cantidadDeFacturas: 2,
      cantidadDeNotasDeCredito: 1,
      base: 160000,
      credito: 19200,
      aviso: null,
    });
    expect(proveedores.total).toEqual({ cantidadDeFacturas: 3, base: 170000, credito: 20400 });
  });

  it('no incluye lo que no da crédito y avisa del proveedor que queda en negativo', () => {
    const { proveedores } = proveedoresDelSat2237([
      documento({ motivoSinCredito: 'fuera_de_plazo', nitDelProveedor: '999' }),
      documento({ tipo: 'nota_de_credito' }),
    ]);

    expect(proveedores.filas).toHaveLength(1);
    expect(proveedores.filas[0]).toMatchObject({ base: -100000, credito: -12000 });
    expect(proveedores.filas[0]?.aviso).toContain('cero o negativo');
  });

  it('la factura especial va aparte, por el NIT o CUI del vendedor', () => {
    const { proveedores, facturasEspeciales } = proveedoresDelSat2237([
      documento(),
      documento({ tipo: 'factura_especial', nitDelProveedor: '1234567890101', nombreDelProveedor: 'Marta Quiñonez' }),
    ]);

    expect(proveedores.filas).toHaveLength(1);
    expect(facturasEspeciales.filas).toEqual([
      expect.objectContaining({
        nit: '1234567890101',
        nombre: 'Marta Quiñonez',
        cantidadDeFacturas: 1,
        credito: 12000,
      }),
    ]);
  });
});

describe('casillas, avisos y formulario', () => {
  it('los avisos fijos siempre van y el del decreto solo si hay combustible exento', () => {
    expect(datosDelSat2237([]).avisos.some((a) => a.includes('Medicamentos y vehículos'))).toBe(true);
    expect(datosDelSat2237([]).avisos.some((a) => a.includes('Decreto 22-2026'))).toBe(false);
    const exento = documento({
      motivoSinCredito: 'exento',
      exento: 500,
      categorias: [categoria({ categoria: 'combustible', exentoYNoAfecto: 500, combustibleExento: true })],
    });
    expect(datosDelSat2237([exento]).avisos.some((a) => a.includes('Decreto 22-2026'))).toBe(true);
  });

  it('avisa si las notas de crédito dejan negativo el neto de una casilla con crédito, y no si queda positivo', () => {
    const aviso = (documentos: DocumentoDelLibro[]) =>
      datosDelSat2237(documentos).avisos.some((a) => a.startsWith('El neto de una casilla del crédito fiscal'));

    expect(aviso([documento({ tipo: 'nota_de_credito' })])).toBe(true);
    expect(aviso([documento(), documento({ tipo: 'nota_de_credito' })])).toBe(false);
    expect(
      aviso([
        documento({ motivoSinCredito: 'fuera_de_plazo' }),
        documento({ tipo: 'nota_de_credito', motivoSinCredito: 'fuera_de_plazo' }),
      ]),
    ).toBe(false);
  });

  it('el formulario sale del régimen', () => {
    expect(formularioDelRegimen('general')).toMatchObject({ formulario: 'SAT-2237', declaraCompras: true });
    expect(formularioDelRegimen('pequeno_contribuyente')).toMatchObject({
      formulario: 'SAT-2046',
      declaraCompras: false,
    });
    expect(formularioDelRegimen('no_afiliado')).toMatchObject({ formulario: null, declaraCompras: false });
  });

  it('no muestra al usuario notas de trabajo interno, y sí lo que no calcula', () => {
    const { avisos, rubros } = datosDelSat2237([]);
    const textos = [...avisos, ...rubros.map((rubro) => rubro.nota ?? '')].join(' ');

    expect(textos).not.toMatch(/pendiente|DUCA en Arrancar|captura/i);
    expect(avisos).toContain('No incluye prorrata ni importaciones con DUCA; agréguelas usted.');
  });
});
