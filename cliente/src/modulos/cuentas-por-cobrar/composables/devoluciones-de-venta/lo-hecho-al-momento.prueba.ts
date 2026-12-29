import { describe, expect, it } from 'vitest';
import type { DatosParaDevolver, LineaParaDevolver } from '../../servicios/devoluciones-de-venta.api';
import {
  erroresDeLoHecho,
  loHechoSinContestar,
  perdidaPedida,
  resumenDeLoHecho,
  hayPerdida,
} from './lo-hecho-al-momento';

const linea = (lineaId: string, resto: Partial<LineaParaDevolver> = {}): LineaParaDevolver => ({
  lineaId,
  lineaDeComboId: null,
  descripcion: lineaId,
  tipo: 'platillo',
  vendida: '2.0000',
  devuelta: '0.0000',
  porDevolver: '2.0000',
  total: '30.00',
  devuelto: '0.00',
  porDescargar: false,
  salidas: [],
  ...resto,
});

const licuado = linea('licuado', {
  seHaceAlVender: true,
  ingredientes: [
    { articuloId: 'b', nombre: 'Banano' },
    { articuloId: 'l', nombre: 'Leche' },
  ],
});
const datos = { lineas: [licuado, linea('pan')] } as DatosParaDevolver;
const edicion = (cantidades: Record<string, string>) => ({ cantidades, lotes: {}, ...loHechoSinContestar() });

describe('lo que se hace al momento y se devuelve', () => {
  it('pregunta solo de lo que vuelve, sin respuesta marcada', () => {
    expect(erroresDeLoHecho(datos, edicion({ pan: '1' }))).toEqual({});
    expect(Object.keys(erroresDeLoHecho(datos, edicion({ licuado: '1' })))).toEqual(['destino:licuado']);
    expect(perdidaPedida(datos, edicion({ licuado: '1' }), null)).toEqual({});
  });

  it('lo perdido lleva su causa y las de los ingredientes que no son la general', () => {
    const escrita = edicion({ licuado: '1' });
    escrita.destinos = { licuado: 'perdido' };
    escrita.perdida.porIngrediente = { l: 'perecedero_o_vencimiento', otro: 'robo_o_hurto' };

    expect(hayPerdida(datos, escrita)).toBe(true);
    expect(resumenDeLoHecho(datos, escrita)).toEqual(['licuado: se preparó y se perdió.']);
    expect(perdidaPedida(datos, escrita, null).perdida).toEqual({
      causa: 'sin_causa_exceptuada',
      causasPorArticulo: [{ articuloId: 'l', causa: 'perecedero_o_vencimiento' }],
      soporteNumero: null,
      soporteArchivoId: null,
    });
  });

  it('en un combo pregunta por cada componente que se hace al momento', () => {
    const combo = linea('combo', { tipo: 'combo' });
    const dentro = linea('split', { lineaDeComboId: 'combo', seHaceAlVender: true });
    const conCombo = { lineas: [combo, dentro] } as DatosParaDevolver;

    expect(Object.keys(erroresDeLoHecho(conCombo, edicion({ combo: '1' })))).toEqual(['destino:split']);
  });
});
