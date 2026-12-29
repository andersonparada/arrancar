import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RevisionDelAnio } from '../servicios/ejercicios.api';
import type { Periodo } from '../servicios/periodos.api';
import { enlacesDeHallazgo, mesesEnTexto, vistaDeFaltante } from './arreglos-del-anio';
import {
  adondeFue,
  comoReabrir,
  fraseDelDestino,
  pasosParaReabrir,
  recordatorioDeLibros,
  textoDeConfirmacionDelAnio,
} from './logica-del-anio';

const revision = (datos: Partial<RevisionDelAnio>): RevisionDelAnio => ({
  ejercicio: 2027,
  faltantes: [],
  hallazgos: [],
  cifras: [{ clave: 'resultado', etiqueta: 'Ganancia del año', valor: '141000.00' }],
  partidas: [],
  destino: 'resultados_acumulados',
  tipoDePersona: 'juridica',
  enCapital: null,
  huella: 'h',
  exigeMotivo: false,
  puedeCerrar: true,
  ...datos,
});

const empresa = { id: 'e1', registraDatosFiscales: true };
const enlaces = (codigo: string, datos = empresa) => enlacesDeHallazgo(codigo, 2027, datos);

const periodo = (ejercicio: number, mes: number, estado: Periodo['estado']) => ({ ejercicio, mes, estado }) as Periodo;

beforeEach(() => setActivePinia(createPinia()));

describe('lo que falta, en palabras', () => {
  it('nombra los meses sin el año del cierre', () => {
    expect(mesesEnTexto(['2027-11', '2027-12'], 2027)).toBe('noviembre y diciembre');
    expect(mesesEnTexto(['2027-10', '2027-11', '2027-12'], 2027)).toBe('octubre, noviembre y diciembre');
  });

  it('cada faltante dice dónde se arregla', () => {
    const vista = vistaDeFaltante(
      { codigo: 'meses_sin_cerrar', mensaje: 'x', detalles: { periodos: ['2027-12'] } },
      2027,
    );
    expect(vista.texto).toBe('Faltan meses por cerrar: diciembre.');
    expect(vista.enlace?.ruta.name).toBe('contabilidad.cierre');

    const anterior = vistaDeFaltante(
      {
        codigo: 'ejercicio_anterior_sin_cerrar',
        mensaje: 'Cierre primero el año 2026.',
        detalles: { ejercicio: 2026 },
      },
      2027,
    );
    expect(anterior.enlace?.ruta.params).toEqual({ ejercicio: '2026' });
    expect(vistaDeFaltante({ codigo: 'otro', mensaje: 'Tal cual' }, 2027)).toMatchObject({ texto: 'Tal cual' });
  });

  it('el impuesto sin registrar lleva a la partida de ajuste del 31 de diciembre', () => {
    const [registrar] = enlaces('utilidad_sin_isr');
    expect(registrar?.ruta.query).toEqual({ tipo: 'ajuste', fecha: '2027-12-31' });
    expect(enlaces('corte_de_proveedores')).toEqual([]);
  });

  it('sin datos fiscales lleva a la empresa, solo si ahí se pueden registrar', () => {
    expect(enlaces('sin_datos_fiscales')).toMatchObject([
      { ruta: { name: 'empresas.ficha', params: { empresaId: 'e1' } }, permiso: 'empresas.editar' },
    ]);
    expect(enlaces('sin_datos_fiscales', { id: 'e1', registraDatosFiscales: false })).toEqual([]);
  });

  it('el impuesto de diciembre lleva a las partidas de diciembre y a registrarlo', () => {
    const [ver, registrar] = enlaces('impuesto_de_diciembre');
    expect(ver?.ruta.query).toEqual({ desde: '2027-12-01', hasta: '2027-12-31' });
    expect(registrar?.ruta.query).toEqual({ tipo: 'ajuste', fecha: '2027-12-31' });
  });
});

describe('a dónde va el resultado', () => {
  it('a capital dice lo retirado y cuánto cambia el capital', () => {
    const frase = fraseDelDestino(
      revision({ destino: 'capital', enCapital: { retiros: '80000.00', cambio: '61000.00' } }),
    );
    expect(frase).toMatch(/^Usted retiró .*80,000.*Su capital sube .*61,000/);
    expect(fraseDelDestino(revision({ enCapital: { retiros: '0.00', cambio: '-5.00' } }))).toMatch(/^Su capital baja/);
  });

  it('al individual sin enlace de capital le dice cómo elegirlo; a la sociedad no', () => {
    expect(fraseDelDestino(revision({ tipoDePersona: 'individual' }))).toMatch(/elija la cuenta/);
    expect(fraseDelDestino(revision({}))).toBe('La ganancia irá a Resultados acumulados.');
  });

  it('sin ganancia ni pérdida no anuncia un traslado', () => {
    const enCero = { clave: 'resultado', etiqueta: 'Ganancia del año', valor: '0.00' };
    expect(fraseDelDestino(revision({ cifras: [enCero], tipoDePersona: 'individual' }))).toBe(
      'No hay ganancia ni pérdida que trasladar.',
    );
    const anteriores = { clave: 'resultado_de_anios_anteriores', etiqueta: 'x', valor: '15000.00' };
    expect(fraseDelDestino(revision({ cifras: [enCero, anteriores] }))).toMatch(/años anteriores irá a Resultados/);
  });

  it('la confirmación resume el resultado y cómo se reabre', () => {
    const texto = textoDeConfirmacionDelAnio(revision({}));
    expect(texto).toMatch(/Ganancia del año: .*141,000/);
    expect(texto).toMatch(/meses de 2028.*uno por uno/);
  });
});

describe('reabrir mes a mes', () => {
  const periodos = [periodo(2027, 13, 'cerrado'), periodo(2028, 1, 'cerrado'), periodo(2028, 2, 'cerrado')];

  it('dice qué abrir antes, del más reciente al más antiguo', () => {
    const texto = comoReabrir(pasosParaReabrir(periodos, 2027), 2027, true);
    expect(texto).toMatch(/febrero 2028 y enero 2028/);
    expect(comoReabrir(pasosParaReabrir([periodos[0]!], 2027), 2027, true)).toBe('');
  });

  it('con un mes ya impreso no se puede', () => {
    const impreso = [...periodos, periodo(2028, 3, 'definitivo')];
    expect(comoReabrir(pasosParaReabrir(impreso, 2027), 2027, true)).toMatch(/No se puede reabrir 2027: marzo 2028/);
  });

  it('con el propio año ya impreso no manda a reabrir meses', () => {
    const impreso = [periodo(2027, 13, 'definitivo'), ...periodos.slice(1)];
    const pasos = pasosParaReabrir(impreso, 2027);
    expect(pasos.antes).toEqual([]);
    const texto = comoReabrir(pasos, 2027, true);
    expect(texto).toMatch(/^2027 ya se imprimió en definitivo y no se reabre.*Ajustes de ejercicios anteriores/);
    expect(texto).not.toMatch(/2028/);
  });

  it('el plazo de los libros se recuerda desde febrero', () => {
    expect(recordatorioDeLibros(2027, '2028-01-31')).toBe('');
    expect(recordatorioDeLibros(2027, '2028-02-01')).toMatch(/antes del 31 de marzo/);
    expect(recordatorioDeLibros(2027, '2028-04-01')).toMatch(/atrasados/);
  });
});

describe('un año ya cerrado', () => {
  it('a quien no puede reabrirlo no se le explica cómo, pero sí que ya es definitivo', () => {
    const cerrados = [periodo(2027, 13, 'cerrado'), periodo(2028, 1, 'cerrado')];
    expect(comoReabrir(pasosParaReabrir(cerrados, 2027), 2027, false)).toBe('');
    const impreso = [periodo(2027, 13, 'definitivo')];
    expect(comoReabrir(pasosParaReabrir(impreso, 2027), 2027, false)).toContain('no se reabre');
  });

  it('dice a dónde fue la ganancia o la pérdida', () => {
    expect(adondeFue({ destino: 'capital', resultado: '100.00' })).toBe('La ganancia pasó a su capital.');
    expect(adondeFue({ destino: 'capital', resultado: '-100.00' })).toBe('La pérdida se descontó de su capital.');
    expect(adondeFue({ destino: 'resultados_acumulados', resultado: null })).toBe(
      'El resultado pasó a Resultados acumulados.',
    );
    expect(adondeFue({ destino: 'capital', resultado: '0.00' })).toBe('');
    expect(adondeFue({ destino: null, resultado: null })).toBe('');
  });
});
