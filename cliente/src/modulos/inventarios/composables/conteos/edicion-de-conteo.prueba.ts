import { describe, expect, it } from 'vitest';
import {
  aDatosDeCierre,
  aDatosDeConteo,
  cierreVacio,
  conteoVacio,
  faltaConfirmarPendientes,
  faltaLaBodega,
} from './edicion-de-conteo';

describe('abrir el conteo', () => {
  it('pide la bodega', () => {
    expect(faltaLaBodega(conteoVacio()).bodegaId).toContain('Elija');
    expect(faltaLaBodega({ ...conteoVacio(), bodegaId: 'b1' })).toEqual({});
  });
  it('los textos vacíos viajan como nulos', () => {
    const datos = aDatosDeConteo({ ...conteoVacio(), bodegaId: 'b1', participantes: ' Ana y Luis ' });
    expect(datos).toEqual({
      bodegaId: 'b1',
      categoriaId: null,
      fecha: null,
      participantes: 'Ana y Luis',
      observaciones: null,
    });
  });
});

describe('cerrar el conteo', () => {
  const resumen = { esperados: 5, contados: 3, pendientes: 2, conDiferencia: 1 };
  it('con pendientes exige confirmar que valen cero', () => {
    expect(faltaConfirmarPendientes(cierreVacio(), resumen).confirmarNoContados).toContain('2 artículos');
    expect(faltaConfirmarPendientes({ ...cierreVacio(), confirmarNoContados: true }, resumen)).toEqual({});
  });
  it('sin pendientes no pide nada', () => {
    expect(faltaConfirmarPendientes(cierreVacio(), { ...resumen, pendientes: 0 })).toEqual({});
  });
  it('arma los datos con los participantes que ya tenía el conteo', () => {
    expect(aDatosDeCierre(cierreVacio('Ana'))).toEqual({ confirmarNoContados: false, participantes: 'Ana' });
    expect(aDatosDeCierre(cierreVacio())).toEqual({ confirmarNoContados: false, participantes: null });
  });
});
