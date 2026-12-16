import { describe, expect, it } from 'vitest';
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
