import { describe, expect, it } from 'vitest';
import type { PropuestaDeLote } from '../../servicios/lotes.api';
import { conArticulo, conCantidad, conPropuesta, datosDeLote, loteNuevo, type EdicionDeLote } from './edicion-de-lote';
import { faltaParaGuardar } from './falta-para-guardar';

const opcion = (articuloId: string, cantidad: string, principal = true) => ({
  ...{ articuloId, articuloNombre: articuloId, cantidad, principal },
  ...{ unidadId: 'libra', unidadNombre: 'Libra' },
});

const PROPUESTA: PropuestaDeLote = {
  ...{ recetaId: 'r', fecha: '2026-12-28', preparada: '100.0000', rendimiento: '100.0000', unidadNombre: 'Unidad' },
  preparacion: null,
  ingredientes: [
    { renglonId: 'f', nombre: 'Fresa', opciones: [opcion('fresa', '75.0000'), opcion('mora', '60.0000', false)] },
    { renglonId: 'a', nombre: 'Azúcar', opciones: [opcion('azucar', '40.0000')] },
  ],
  gastos: { manoDeObra: '150.00', gastosIndirectos: '60.00' },
  ...{ pideCodigoDeLote: false, llevaVencimiento: true, venceEl: '2027-06-26' },
};

function lleno(cambios: Partial<EdicionDeLote> = {}): EdicionDeLote {
  const base = { ...loteNuevo('clave', '2026-12-28'), recetaId: 'r', producida: '98' };
  const conBodegas = { ...base, bodegaDeInsumosId: 'b', bodegaDeProductoId: 'b' };
  return { ...conPropuesta(conBodegas, PROPUESTA, null), ...cambios };
}

describe('«Hice un lote»', () => {
  it('viene lleno y solo falta escribir cuántos salieron', () => {
    const edicion = lleno();

    expect(edicion.preparada).toBe('100');
    expect(edicion.filas.map((f) => f.cantidad)).toEqual(['75', '40']);
    expect(faltaParaGuardar(edicion, PROPUESTA)).toBeNull();
    expect(faltaParaGuardar({ ...edicion, producida: '' }, PROPUESTA)?.campo).toBe('producida');
  });

  it('manda 98 de 100 con lo propuesto, sin escribir sueldos ni gas', () => {
    expect(datosDeLote(lleno(), PROPUESTA)).toMatchObject({
      cantidadPreparada: '100',
      cantidadProducida: '98',
      cantidadDanada: '0',
      manoDeObra: null,
      gastosIndirectos: null,
      venceEl: '2027-06-26',
      consumos: [
        { renglonId: 'f', articuloId: 'fresa', usada: '75', perdida: '0', causa: null, unidadId: 'libra' },
        { renglonId: 'a', usada: '40' },
      ],
    });
  });

  it('de lo sacado, lo echado a perder no va al producto y pide su causa', () => {
    const edicion = lleno();
    edicion.filas[0] = { ...conCantidad(edicion.filas[0]!, '80'), perdida: '5' };

    expect(faltaParaGuardar(edicion, PROPUESTA)?.mensaje).toContain('por qué se perdió');
    edicion.filas[0] = { ...edicion.filas[0]!, causa: 'perecedero_o_vencimiento' };
    expect(faltaParaGuardar(edicion, PROPUESTA)).toBeNull();
    expect(datosDeLote(edicion, PROPUESTA).consumos[0]).toMatchObject({ usada: '75', perdida: '5' });
  });

  it('con «Se perdió todo» nada se usa ni entra', () => {
    const edicion = lleno({ sePerdioTodo: true, producida: '' });
    edicion.filas = edicion.filas.map((f) => ({ ...f, causa: 'caso_fortuito' as const }));

    expect(faltaParaGuardar(edicion, PROPUESTA)).toBeNull();
    expect(datosDeLote(edicion, PROPUESTA)).toMatchObject({
      cantidadProducida: '0',
      consumos: [
        { usada: '0', perdida: '75' },
        { usada: '0', perdida: '40' },
      ],
    });
  });

  it('al cambiar para cuántos preparó se conserva lo que la persona había escrito', () => {
    const edicion = lleno({ preparada: '50' });
    edicion.filas[0] = conCantidad(edicion.filas[0]!, '45');
    const mitad: PropuestaDeLote = {
      ...PROPUESTA,
      preparada: '50',
      ingredientes: [
        { renglonId: 'f', nombre: 'Fresa', opciones: [opcion('fresa', '37.5000')] },
        { renglonId: 'a', nombre: 'Azúcar', opciones: [opcion('azucar', '20.0000')] },
      ],
    };

    expect(conPropuesta(edicion, mitad, PROPUESTA).filas.map((f) => f.cantidad)).toEqual(['45', '20']);
  });

  it('al elegir un sustituto toma su cantidad', () => {
    expect(conArticulo(lleno().filas[0]!, 'mora')).toMatchObject({ articuloId: 'mora', cantidad: '60' });
  });
});

describe('al cambiar de receta', () => {
  it('no conserva lo contestado sobre el rendimiento de la otra', () => {
    const contestada = lleno({ respuestaDelRendimiento: 'normal' });
    const otra = { ...PROPUESTA, recetaId: 'otra' };

    expect(conPropuesta(contestada, otra, PROPUESTA).respuestaDelRendimiento).toBeNull();
    expect(conPropuesta(contestada, PROPUESTA, PROPUESTA).respuestaDelRendimiento).toBe('normal');
  });

  it('lo que ya cuadra no se manda como diferencia confirmada', () => {
    const cuadra = lleno({ producida: '70', danada: '30', respuestaDelRendimiento: 'perdio' });

    expect(datosDeLote(cuadra, PROPUESTA).diferenciaConfirmada).toBe(false);
  });
});
