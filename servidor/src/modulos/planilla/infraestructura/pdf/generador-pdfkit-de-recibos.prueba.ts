import { describe, expect, it, vi } from 'vitest';
import { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import type { DatosDelPdfDeRecibos } from '../../aplicacion/dto/impresion.dto.js';
import { POLITICA_POR_OMISION, lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import { ColaDeRecibosLlena } from '../../dominio/errores-de-impresion.js';
import { GeneradorPdfkitDeRecibos } from './generador-pdfkit-de-recibos.js';

const textoDelPdf = (pdf: Buffer) => pdf.toString('latin1');
const paginasDe = (pdf: Buffer) => (textoDelPdf(pdf).match(/\/Type \/Page\b(?!s)/g) ?? []).length;
const generador = new GeneradorPdfkitDeRecibos();

const datos = (cambios: Partial<DatosDelPdfDeRecibos> = {}): DatosDelPdfDeRecibos => ({
  empresa: { nombre: 'Finca La Esperanza', nit: '1234567-8' },
  planilla: {
    numero: 3,
    anio: 2026,
    desde: '2026-03-02',
    hasta: '2026-03-08',
    fechaDePago: '2026-03-08',
    estado: 'aprobada',
    tipo: 'ordinaria',
    grupo: 'Semanal',
  },
  recibos: [reciboDePrueba(), reciboDePrueba({ id: 'recibo-2', numero: 2 })],
  politica: POLITICA_POR_OMISION,
  ...cambios,
});

describe('PDF de los recibos con pdfkit', () => {
  it('sale un PDF con una página por recibo', async () => {
    const pdf = await generador.generar(datos());

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(paginasDe(pdf)).toBe(2);
  });

  it('con copia lleva dos hojas por recibo', async () => {
    const pdf = await generador.generar(datos({ politica: { ...POLITICA_POR_OMISION, copias: 2 } }));

    expect(paginasDe(pdf)).toBe(4);
  });

  it('un recibo con muchas líneas sigue en otra página en vez de salirse de la hoja', async () => {
    const lineas = Array.from({ length: 80 }, (_, i) => lineaDePrueba({ id: `l${i}`, conceptoId: `c${i}` }));

    const pdf = await generador.generar(datos({ recibos: [reciboDePrueba({ lineas })] }));

    expect(paginasDe(pdf)).toBeGreaterThan(1);
  });

  it('no lleva enlaces, scripts ni archivos incrustados, aunque los textos los intenten', async () => {
    const hostil = 'javascript:alert(1) http://127.0.0.1/x <script>/JS /URI';
    const pdf = textoDelPdf(
      await generador.generar(
        datos({ recibos: [reciboDePrueba({ nombreDelTrabajador: hostil, nombreDelPuesto: hostil })] }),
      ),
    );

    for (const peligro of ['/JS', '/JavaScript', '/URI', '/Launch', '/OpenAction', '/EmbeddedFile', '/Encrypt']) {
      expect(pdf).not.toContain(peligro);
    }
  });

  it('textos de 20,000 caracteres con controles y marcas de dirección no tumban ni demoran', async () => {
    const hostil = `\u0000${'W'.repeat(20000)}‮😀日本`;
    const inicio = performance.now();

    const pdf = await generador.generar(datos({ recibos: [reciboDePrueba({ nombreDelTrabajador: hostil })] }));

    expect(paginasDe(pdf)).toBe(1);
    expect(performance.now() - inicio).toBeLessThan(5000);
  });
});

/** Los textos que el PDF escribió, uno por llamada al pincel (el contenido del PDF va comprimido). */
async function textosEscritos(pedido: DatosDelPdfDeRecibos): Promise<string[]> {
  const escritos: string[] = [];
  const original = PincelDelPdf.prototype.texto;
  const espia = vi.spyOn(PincelDelPdf.prototype, 'texto').mockImplementation(function (
    this: PincelDelPdf,
    texto,
    ...resto
  ) {
    escritos.push(texto);
    return original.call(this, texto, ...resto);
  });
  try {
    await generador.generar(pedido);
  } finally {
    espia.mockRestore();
  }
  return escritos;
}

const MARCA = 'PROYECTO – no válido como constancia de pago, no firmar';

describe('marca de proyecto', () => {
  it.each(['borrador', 'calculada'] as const)(
    'un recibo de una planilla %s lleva la marca fija en cada hoja',
    async (estado) => {
      const base = datos();
      const escritos = await textosEscritos({ ...base, planilla: { ...base.planilla, estado } });

      expect(escritos.filter((texto) => texto === MARCA).length).toBe(4);
      expect(escritos).toContain('PROYECTO');
    },
  );

  it.each(['aprobada', 'pagada'] as const)('una planilla %s no lleva la marca', async (estado) => {
    const base = datos();
    const escritos = await textosEscritos({ ...base, planilla: { ...base.planilla, estado } });

    expect(escritos.some((texto) => texto.includes('PROYECTO'))).toBe(false);
  });

  it('la constancia de un finiquito en proyecto también la lleva', async () => {
    const base = datos();
    const escritos = await textosEscritos({
      ...base,
      planilla: { ...base.planilla, estado: 'calculada', tipo: 'finiquito' },
      constancia: { computos: [], pagaron: {}, emisiones: {} },
    });

    expect(escritos).toContain(MARCA);
    expect(escritos).toContain('CONSTANCIA DE LIQUIDACIÓN');
  });
});

describe('fechas y NIT del encabezado', () => {
  const base = datos();
  const pedido = { ...base, empresa: { nombre: 'Finca', nit: '12345679' }, recibos: [reciboDePrueba()] };

  it('el recibo de pago las escribe dd/mm/aaaa y el NIT con guion', async () => {
    const textos = await textosEscritos(pedido);

    expect(textos).toEqual(expect.arrayContaining(['NIT: 1234567-9', '02/03/2026 al 08/03/2026 · Grupo Semanal']));
  });

  const constancia = (emisiones: NonNullable<DatosDelPdfDeRecibos['constancia']>['emisiones']) => ({
    ...pedido,
    constancia: { computos: [], pagaron: {}, emisiones },
  });

  it('la constancia vigente las escribe como el recibo', async () => {
    const textos = await textosEscritos(constancia({}));

    expect(textos).toEqual(expect.arrayContaining(['NIT: 1234567-9', '02/03/2026 al 08/03/2026 · Grupo Semanal']));
  });

  it('la constancia emitida antes se reimprime con su encabezado', async () => {
    const emitida = { version: 3, reimpresionDe: null, ordinaria: null, planillas: [] };
    const textos = await textosEscritos(constancia({ 'recibo-1': emitida }));

    expect(textos).toEqual(expect.arrayContaining(['NIT: 12345679', '2026-03-02 al 2026-03-08 · Grupo Semanal']));
  });
});

describe('reimpresión de la constancia', () => {
  const finiquito = (emisiones: NonNullable<DatosDelPdfDeRecibos['constancia']>['emisiones']) => {
    const base = datos();
    return {
      ...base,
      recibos: [reciboDePrueba()],
      planilla: { ...base.planilla, tipo: 'finiquito' as const },
      constancia: { computos: [], pagaron: {}, emisiones },
    };
  };

  it('el original lleva «Original» y la reimpresión dice que es copia de la emisión de la primera vez', async () => {
    const original = await textosEscritos(finiquito({}));
    const copia = await textosEscritos(
      finiquito({ 'recibo-1': { version: 1, reimpresionDe: '2026-12-10', ordinaria: null, planillas: [] } }),
    );

    expect(original).toContain('Original');
    expect(copia.join(' ')).toContain('Reimpresión, copia de la constancia emitida el 10-12-2026');
    expect(copia).not.toContain('Original');
    expect(copia.some((texto) => texto.includes('No. 1'))).toBe(true);
  });

  it('una versión del texto que no existe no se dibuja', async () => {
    await expect(
      textosEscritos(finiquito({ 'recibo-1': { version: 99, reimpresionDe: null, ordinaria: null, planillas: [] } })),
    ).rejects.toThrow(/versión 99/);
  });
});

describe('fila de espera del PDF', () => {
  it('rechaza con ColaDeRecibosLlena lo que pasa del tope de la fila y deja pedir de nuevo después', async () => {
    const acotado = new GeneradorPdfkitDeRecibos(1);

    const resultados = await Promise.allSettled([1, 2, 3, 4].map(() => acotado.generar(datos())));
    const rechazadas = resultados.filter((r) => r.status === 'rejected');

    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
    expect(rechazadas).toHaveLength(2);
    expect((rechazadas[0] as PromiseRejectedResult).reason).toBeInstanceOf(ColaDeRecibosLlena);
    await expect(acotado.generar(datos())).resolves.toBeInstanceOf(Buffer);
  });
});

describe('detalle de lo trabajado en el PDF', () => {
  const lineas = [lineaDePrueba({ novedadId: 'n1', nombreDelConcepto: 'Destajo', cantidad: '12.00', valor: '2.0000' })];
  const detalle = [
    {
      novedadId: 'n1',
      fecha: '2026-03-02',
      clase: 'unidades' as const,
      labores: ['Corte · por caja'],
      unidad: 'caja',
      causa: 'lluvia' as const,
      parte: '0.5000',
      pagadaAparte: false,
    },
  ];

  it('dibuja las columnas, la fecha, la labor y el día cortado', async () => {
    const textos = await textosEscritos(datos({ recibos: [reciboDePrueba({ lineas })], detalle }));

    expect(textos).toEqual(
      expect.arrayContaining([
        'Detalle de lo trabajado',
        'Se paga por',
        '02/03/2026',
        'Corte',
        'caja',
        '02/03/2026: Medio día pagado completo por lluvia.',
      ]),
    );
  });

  it('sin detalle no hay sección', async () => {
    const textos = await textosEscritos(datos({ recibos: [reciboDePrueba({ lineas })] }));

    expect(textos).not.toContain('Detalle de lo trabajado');
  });
});
