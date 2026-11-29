import { describe, expect, it } from 'vitest';
import type { FilaDeInmuebleDeReporte } from '../../servicios/tipos-de-reportes';
import type { Formatos } from './tipos-de-vista';
import { valorDe, vistaDeInmueblesYValores } from './vista-de-inmuebles';

const formatos: Formatos = {
  fecha: (valor) => (valor ? `F:${valor}` : '—'),
  monto: (valor) => `Q ${valor}`,
  cantidad: (valor) => String(valor),
  texto: (valor) => (valor === null || valor === undefined || valor === '' ? '—' : String(valor)),
};

const FILA_CON_DESGLOSE: FilaDeInmuebleDeReporte = {
  inmuebleId: 'i',
  nombre: 'Finca',
  situacionRegistral: 'inscrito',
  matricula: 'M-1',
  titularidad: 'propia',
  matriculaFiscal: '123-A',
  codigoCatastral: '0101-02',
  localidadNombre: null,
  categoriaIusi: null,
  valorDeMatriculaFiscal: null,
  valorDeCatastroMunicipal: null,
  pagadoresDelIusi: [],
};

describe('inmuebles y valores', () => {
  it('inmuebles: el valor vigente se desglosa y trae matrícula fiscal y código catastral', () => {
    const valor = {
      vigenteDesde: '2024-01-01',
      origen: 'matricula_fiscal',
      valorTerreno: '800000.00',
      valorConstrucciones: '200000.00',
      valorCultivosPermanentes: null,
      valorTotal: '1000000.00',
      documento: null,
      antiguedadEnMeses: 1,
    };
    expect(valorDe(valor, formatos)).toBe('Q 1000000.00 (terreno Q 800000.00 · construcciones Q 200000.00)');
    expect(valorDe({ ...valor, valorTerreno: null, valorConstrucciones: null }, formatos)).toBe('Q 1000000.00');
    const fila = vistaDeInmueblesYValores(
      { soloLocalidadesAsignadas: false, fecha: '2026-01-01', filas: [FILA_CON_DESGLOSE] },
      formatos,
    ).tabla.filas[0];
    expect(fila?.celdas.matriculaFiscal).toBe('123-A');
    expect(fila?.celdas.codigoCatastral).toBe('0101-02');
    const titulos = vistaDeInmueblesYValores(
      { soloLocalidadesAsignadas: false, fecha: '2026-01-01', filas: [] },
      formatos,
    ).tabla.columnas.map((c) => c.titulo);
    expect(titulos).toContain('Matrícula fiscal');
    expect(titulos).toContain('Código catastral');
  });
});
