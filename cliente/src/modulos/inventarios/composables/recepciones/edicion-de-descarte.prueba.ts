import { describe, expect, it } from 'vitest';
import {
  casillaDeSaldoInicial,
  datosDelDescarte,
  edicionDeDescarte,
  faltantesDelDescarte,
  opcionesDeCausa,
  resumenDelDescarte,
} from './edicion-de-descarte';
import { lineaDePrueba as linea } from './linea-de-prueba.soporte';

const conMotivo = (pregunta: Parameters<typeof edicionDeDescarte>[0], propuesta = 'saldos_iniciales') => ({
  ...edicionDeDescarte(pregunta, propuesta),
  motivo: ' Ya contada ',
});

describe('la causa al abrir la ventana', () => {
  it('en una compra anterior viene marcada la de la clave', () => {
    expect(edicionDeDescarte('obligatoria', 'saldos_iniciales').causa).toBe('saldos_iniciales');
    expect(edicionDeDescarte('obligatoria', 'gasto').causa).toBe('gasto');
    expect(edicionDeDescarte('obligatoria', 'ninguna').causa).toBe('');
  });

  it('en una posterior no viene nada marcado, ni la causa ni la casilla', () => {
    for (const pregunta of ['opcional', 'opcional_fuera_de_plazo', 'no_se_ofrece'] as const) {
      const edicion = edicionDeDescarte(pregunta, 'saldos_iniciales');
      expect(edicion).toMatchObject({ causa: '', yaEnSaldos: false, enlaceAbierto: false });
    }
  });
});

describe('qué se manda', () => {
  it('con `ninguna` no deja enviar y dice qué falta', () => {
    expect(faltantesDelDescarte(edicionDeDescarte('obligatoria', 'ninguna'), 'obligatoria')).toEqual({
      motivo: expect.stringContaining('motivo'),
      causa: expect.stringContaining('Elija por qué'),
    });
    expect(faltantesDelDescarte(conMotivo('obligatoria'), 'obligatoria')).toEqual({});
    expect(faltantesDelDescarte(conMotivo('opcional'), 'opcional')).toEqual({});
  });

  it('la casilla marcada manda `saldos_iniciales` y sin marcar no manda causa', () => {
    const edicion = conMotivo('opcional');
    expect(datosDelDescarte(edicion, 'opcional')).toEqual({ motivo: 'Ya contada' });
    expect(datosDelDescarte({ ...edicion, yaEnSaldos: true }, 'opcional')).toEqual({
      motivo: 'Ya contada',
      causa: 'saldos_iniciales',
    });
  });

  it('en una anterior manda la elegida y, si no se ofrece, ninguna', () => {
    expect(datosDelDescarte(conMotivo('obligatoria', 'gasto'), 'obligatoria')).toMatchObject({ causa: 'gasto' });
    const sinOferta = { ...conMotivo('no_se_ofrece'), yaEnSaldos: true };
    expect(datosDelDescarte(sinOferta, 'no_se_ofrece')).not.toHaveProperty('causa');
  });
});

describe('los textos de la ventana', () => {
  it('dicen qué va a pasar según la línea', () => {
    expect(resumenDelDescarte(linea({ anteriorALaFechaDeInicio: true }), false)).toContain('solo si elige');
    expect(resumenDelDescarte(linea(), false)).toContain('volverá a ser gasto');
    expect(resumenDelDescarte(linea(), true)).toContain('no vuelve a ser gasto');
    expect(resumenDelDescarte(linea({ esInventario: false }), false)).toContain('no estaba marcada');
  });

  it('cambian entre una factura y una nota', () => {
    const nota = linea({ tipoDeDocumento: 'nota_de_credito' });
    expect(opcionesDeCausa(nota).map((o) => o.ayuda)).toEqual([
      'El saldo inicial ya la trae rebajada.',
      'La nota no es de mercadería.',
    ]);
    expect(opcionesDeCausa(linea())[0]!.ayuda).toContain('no va al gasto');
    expect(casillaDeSaldoInicial(nota).etiqueta).toContain('rebajada');
    expect(casillaDeSaldoInicial(linea()).etiqueta).toContain('ya estaba contada');
  });
});
