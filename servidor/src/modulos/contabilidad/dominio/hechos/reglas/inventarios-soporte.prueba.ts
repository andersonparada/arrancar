/** El soporte que llega después de aprobado el faltante (§CT-INV-b.9). */
import { describe, expect, it } from 'vitest';
import { MARCAS_DE_LINEA } from '../haber-del-origen.js';
import { lineas, partidasDe, planDe } from './pruebas-de-costos.soporte.js';

const completado = (fechaDelFaltante: string) =>
  planDe(
    'soporte_de_faltante_completado',
    { fecha: '2027-01-10', fechaDelFaltante, costoCentavos: 750, tipoDeInventario: 'suministros' },
    1,
  );

describe('soporte de un faltante completado', () => {
  it('en el mismo ejercicio pasa el costo de «sin soporte» a «con soporte»', () => {
    const [partida] = partidasDe(completado('2027-01-02'));

    expect(lineas(partida!)).toEqual([
      'faltantes_de_inventario:con_soporte 750/0',
      'faltantes_de_inventario:sin_soporte 0/750',
    ]);
    expect(partida).toMatchObject({
      accesoria: true,
      soloConPartidaVigente: true,
      haberDelOrigen: { marca: 'Faltante sin soporte' },
      origen: { modulo: 'inventarios.documentos', documentoId: 'd' },
    });
    expect(partida!.lineas[1]).toMatchObject({ soloLlavePropia: true, alternativa: { rol: 'perdidas_no_deducibles' } });
  });

  it('de un faltante de otro año también planea la partida: el año lo dice la partida del origen (H1)', () => {
    expect(partidasDe(completado('2026-12-31'))[0]).toMatchObject({
      haberDelOrigen: { avisoDeEjercicioAnterior: 'soporte_de_ejercicio_anterior', fechaDelOrigen: '2026-12-31' },
    });
  });
});

describe('las marcas de línea', () => {
  it('conservan su texto: con él se reconoce lo ya escrito', () => {
    expect(MARCAS_DE_LINEA).toEqual({
      faltanteSinSoporte: 'Faltante sin soporte',
      faltanteConSoporte: 'Faltante con soporte',
      perdidaSinActa: 'Pérdida sin acta',
    });
  });
});

describe('soporte de un faltante retirado', () => {
  it('vuelve de «con soporte» a «sin soporte» desde la cuenta que lleva su marca (H4)', () => {
    const [partida] = partidasDe(
      planDe(
        'soporte_de_faltante_retirado',
        { fecha: '2027-01-10', fechaDelFaltante: '2027-01-02', costoCentavos: 750, tipoDeInventario: 'suministros' },
        1,
      ),
    );

    expect(lineas(partida!)).toEqual([
      'faltantes_de_inventario:sin_soporte 750/0',
      'faltantes_de_inventario:con_soporte 0/750',
    ]);
    expect(partida).toMatchObject({ soloConPartidaVigente: true, haberDelOrigen: { marca: 'Faltante con soporte' } });
  });
});
