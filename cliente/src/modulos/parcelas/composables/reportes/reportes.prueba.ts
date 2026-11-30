import { describe, expect, it } from 'vitest';
import type {
  FilaDeContratoDeReporte,
  FilaDeInmuebleDeReporte,
  ReporteDeCalendarioDeRentas,
} from '../../servicios/tipos-de-reportes';
import { DEFINICIONES_DE_REPORTES, permisoDeMenuDe } from './definiciones-de-reportes';
import {
  consultaDeFiltros,
  erroresDeFiltros,
  filtrosVacios,
  lineasDeFiltros,
  opcionesDeLista,
  opcionesDeLocalidad,
} from './filtros-de-reportes';
import type { Formatos } from './tipos-de-vista';
import { antiguedadEnTexto, vistaDeInmueblesYValores } from './vista-de-inmuebles';
import { textoDeRenta, vistaDeCalendarioDeRentas, vistaDeContratos } from './vistas-de-contratos';
import { vistaDeParcelasIncompletas, vistaDeSuperficie } from './vistas-de-terreno';

const formatos: Formatos = {
  fecha: (valor) => (valor ? `F:${valor}` : '—'),
  monto: (valor, moneda) => `${moneda ?? 'Q'} ${valor}`,
  cantidad: (valor, decimales) => `N:${valor}/${decimales ?? '-'}`,
  texto: (valor) => (valor === null || valor === undefined || valor === '' ? '—' : String(valor)),
};

describe('filtros de reportes', () => {
  it('solo manda lo elegido', () => {
    const filtros = { ...filtrosVacios(DEFINICIONES_DE_REPORTES.superficie.campos), uso: 'bosque' };
    expect(consultaDeFiltros(filtros)).toEqual({ uso: 'bosque' });
  });

  it('rechaza un intervalo al revés y acepta uno correcto', () => {
    expect(erroresDeFiltros({ desde: '2026-05-01', hasta: '2026-04-01' }).hasta).toMatch(/anterior/);
    expect(erroresDeFiltros({ desde: '2026-04-01', hasta: '2026-05-01' })).toEqual({});
    expect(erroresDeFiltros({ desde: '', hasta: '2026-05-01' })).toEqual({});
  });

  it('ordena las opciones por nombre y pone «Todos» primero', () => {
    const lista = opcionesDeLista({ b: 'Zeta', a: 'Alfa' });
    expect(lista.map((o) => o.texto)).toEqual(['Todos', 'Alfa', 'Zeta']);
    const localidades = opcionesDeLocalidad([
      { id: '2', nombre: 'Sur' },
      { id: '1', nombre: 'Norte' },
    ]);
    expect(localidades.map((o) => o.texto)).toEqual(['Todas', 'Norte', 'Sur']);
  });

  it('describe los filtros elegidos para el encabezado impreso', () => {
    const campos = DEFINICIONES_DE_REPORTES.superficie.campos;
    const lineas = lineasDeFiltros(
      campos,
      { fecha: '2026-01-01', localidadId: '1', uso: 'bosque' },
      { localidades: opcionesDeLocalidad([{ id: '1', nombre: 'Norte' }]), fecha: (valor) => `F:${valor}` },
    );
    expect(lineas).toEqual(['A la fecha: F:2026-01-01', 'Localidad: Norte', 'Uso: Bosque']);
  });
});

describe('permisos de los reportes', () => {
  it('los que muestran contratos, rentas o inmuebles piden también el permiso de su pantalla', () => {
    expect(permisoDeMenuDe(DEFINICIONES_DE_REPORTES.contratos)).toBe('parcelas.contratos.ver');
    expect(permisoDeMenuDe(DEFINICIONES_DE_REPORTES.calendarioDeRentas)).toBe('parcelas.rentas.ver');
    expect(permisoDeMenuDe(DEFINICIONES_DE_REPORTES.inmueblesYValores)).toBe('empresas.inmuebles.ver');
    expect(permisoDeMenuDe(DEFINICIONES_DE_REPORTES.superficie)).toBe('parcelas.reportes.ver');
  });
});

describe('vistas', () => {
  it('superficie: el total de la localidad va en negrita y se cuentan las localidades', () => {
    const base = { localidadId: 'L', localidadNombre: 'Norte', parcelas: 2, totalM2: '10', utilM2: '8' };
    const extra = { totalHa: '0', utilHa: '0', totalMz: '0', utilMz: '0' };
    const vista = vistaDeSuperficie(
      {
        soloLocalidadesAsignadas: false,
        fecha: '2026-01-01',
        filas: [
          { ...base, ...extra, uso: 'bosque', esTotal: false },
          { ...base, ...extra, uso: null, esTotal: true },
        ],
      },
      formatos,
    );
    expect(vista.tabla.filas.map((f) => f.enfasis)).toEqual([false, true]);
    expect(vista.tabla.filas[0]?.celdas.uso).toBe('Bosque');
    // cada cifra pasa por el formato de la empresa, con los decimales de su unidad
    expect(vista.tabla.filas[0]?.celdas.totalM2).toBe('N:10/2');
    expect(vista.tabla.filas[0]?.celdas.totalHa).toBe('N:0/4');
    expect(vista.tabla.filas[0]?.celdas.utilMz).toBe('N:0/4');
    expect(vista.tabla.filas[1]?.celdas.uso).toBe('Total de la localidad');
    expect(vista.cifras[1]?.valor).toBe('1');
  });

  it('parcelas incompletas: dice qué falta', () => {
    const fila = { parcelaId: 'p', codigo: 'P-1', nombre: 'Potrero', localidadNombre: 'Norte' };
    const vista = vistaDeParcelasIncompletas({
      soloLocalidadesAsignadas: true,
      filas: [
        { ...fila, sinInmueble: true, sinMedicion: true },
        { ...fila, parcelaId: 'q', sinInmueble: false, sinMedicion: true },
      ],
    });
    expect(vista.tabla.filas.map((f) => f.celdas.falta)).toEqual(['Sin inmueble y Sin medición', 'Sin medición']);
    expect(vista.cifras.map((c) => c.valor)).toEqual(['2', '1', '2']);
  });

  it('la renta se dice en dinero, en especie, en porcentaje o sin renta', () => {
    const vacia = {
      monto: null,
      moneda: null,
      cantidad: null,
      unidadDeEspecie: null,
      producto: null,
      porcentajeDeCosecha: null,
    };
    expect(textoDeRenta({ ...vacia, monto: '100.00', moneda: 'GTQ' }, formatos)).toBe('GTQ 100.00');
    expect(textoDeRenta({ ...vacia, cantidad: '5', unidadDeEspecie: 'qq', producto: 'maíz' }, formatos)).toBe(
      'N:5/- qq de maíz',
    );
    expect(textoDeRenta({ ...vacia, porcentajeDeCosecha: '10', producto: 'café' }, formatos)).toBe(
      '10 % de la cosecha de café',
    );
    expect(textoDeRenta(vacia, formatos)).toBe('Sin renta');
  });

  it('contratos: avisos y cifras', () => {
    const fila: FilaDeContratoDeReporte = {
      contratoId: 'c',
      numero: 3,
      anio: 2026,
      localidadNombre: 'Norte',
      clase: 'arrendamiento',
      lado: 'recibido',
      contraparte: 'Ana',
      parcelas: 'P-1',
      superficieM2: '100',
      formaDeRenta: 'dinero',
      periodicidad: 'mensual',
      montoPorPeriodo: '500.00',
      moneda: 'GTQ',
      cantidadPorPeriodo: null,
      unidadDeEspecie: null,
      porcentajeDeCosecha: null,
      producto: null,
      fechaDeInicio: '2026-01-01',
      fechaDeFin: null,
      inscrito: false,
      debeInscribirse: true,
      vencePronto: true,
      iusiACargoDe: 'arrendador',
    };
    const vista = vistaDeContratos({ soloLocalidadesAsignadas: false, fecha: '2026-02-01', filas: [fila] }, formatos);
    const celdas = vista.tabla.filas[0]?.celdas;
    expect(celdas?.contrato).toBe('3/2026');
    expect(celdas?.superficie).toBe('N:100/2');
    expect(celdas?.renta).toBe('GTQ 500.00 por mes');
    expect(celdas?.vence).toBe('Indefinido');
    expect(celdas?.avisos).toBe('Debe inscribirse · Vence pronto');
    expect(vista.cifras.map((c) => c.valor)).toEqual(['1', '1', '1']);
  });

  it('calendario: los totales en dinero llevan su moneda y los de especie no', () => {
    const reporte: ReporteDeCalendarioDeRentas = {
      soloLocalidadesAsignadas: false,
      desde: null,
      hasta: null,
      filas: [],
      totales: [
        { tipo: 'moneda', etiqueta: 'GTQ', pendiente: '10.00', documentada: '0.00', omitida: '0.00' },
        { tipo: 'especie', etiqueta: 'maíz (quintales)', pendiente: '5', documentada: '0', omitida: '0' },
      ],
    };
    const filas = vistaDeCalendarioDeRentas(reporte, formatos).totales?.filas;
    expect(filas?.[0]?.celdas.pendiente).toBe('GTQ 10.00');
    expect(filas?.[1]?.celdas.pendiente).toBe('N:5/-');
  });

  it('inmuebles: antigüedad del avalúo y quién paga el IUSI', () => {
    expect(antiguedadEnTexto(0)).toBe('de este mes');
    expect(antiguedadEnTexto(1)).toBe('hace 1 mes');
    expect(antiguedadEnTexto(18)).toBe('hace 18 meses');
    const fila: FilaDeInmuebleDeReporte = {
      inmuebleId: 'i',
      nombre: 'Finca',
      situacionRegistral: 'posesorio',
      matricula: '',
      titularidad: 'propia',
      matriculaFiscal: null,
      codigoCatastral: null,
      localidadNombre: null,
      categoriaIusi: null,
      valorDeMatriculaFiscal: {
        vigenteDesde: '2024-01-01',
        origen: 'matricula_fiscal',
        valorTerreno: null,
        valorConstrucciones: null,
        valorCultivosPermanentes: null,
        valorTotal: '1000.00',
        documento: null,
        antiguedadEnMeses: 12,
      },
      valorDeCatastroMunicipal: null,
      pagadoresDelIusi: [
        {
          contratoNumero: 1,
          contratoAnio: 2026,
          clase: 'arrendamiento',
          lado: 'recibido',
          contraparte: 'Ana',
          iusiACargoDe: 'arrendatario',
        },
      ],
    };
    const vista = vistaDeInmueblesYValores(
      { soloLocalidadesAsignadas: false, fecha: '2026-01-01', filas: [fila] },
      formatos,
    );
    const celdas = vista.tabla.filas[0]?.celdas;
    expect(celdas?.matricula).toBe('Posesorio, sin inscribir');
    expect(celdas?.valorFiscal).toBe('Q 1000.00');
    expect(celdas?.avaluoFiscal).toBe('F:2024-01-01 (hace 12 meses)');
    expect(celdas?.valorCatastro).toBe('Sin valor');
    expect(celdas?.iusi).toBe('Arrendatario (Arrendamiento 1/2026)');
    expect(vista.cifras[2]?.valor).toBe('0');
  });
});
