/** El soporte que llega después de aprobado el faltante (§CT-INV-b.9). */
import { describe, expect, it } from 'vitest';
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

  it('de un ejercicio anterior no hace partida y deja el aviso', () => {
    expect(completado('2026-12-31')).toMatchObject({ tipo: 'sin_partida', aviso: 'soporte_de_ejercicio_anterior' });
  });
});

describe('soporte de un faltante retirado', () => {
  it('vuelve de «con soporte» a «sin soporte»: no busca la marca del origen, que es la de su Debe', () => {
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
    expect(partida).toMatchObject({ soloConPartidaVigente: true, soloSiCambiaDeCuenta: true });
    expect(partida).not.toHaveProperty('haberDelOrigen');
  });
});
