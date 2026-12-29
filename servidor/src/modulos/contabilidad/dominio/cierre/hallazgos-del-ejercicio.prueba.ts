import { describe, expect, it } from 'vitest';
import { problemasDeLosEnlaces, type CuentaEnlazada } from './enlaces-del-cierre.js';
import { fotoFiscalDelEjercicio, type EscalonFiscal } from './foto-fiscal-del-ejercicio.js';
import {
  hallazgosDelMesParaElAnio,
  hallazgosDelEjercicio,
  type DatosDeHallazgosDelEjercicio,
} from './hallazgos-del-ejercicio.js';

const escalon = (cambios: Partial<EscalonFiscal> = {}): EscalonFiscal => ({
  vigenteDesde: null,
  tipoDePersona: 'individual',
  regimenIva: 'general',
  regimenIsr: 'utilidades',
  ...cambios,
});

const datos = (cambios: Partial<DatosDeHallazgosDelEjercicio> = {}): DatosDeHallazgosDelEjercicio => ({
  foto: fotoFiscalDelEjercicio([escalon()], 2026),
  resultadoCentavos: 100_00,
  isrCentavos: 25_00,
  capitalId: 'capital',
  retiros: null,
  registradosDespues: { cantidad: 0, totalCentavos: 0 },
  ...cambios,
});

const codigos = (entrada: DatosDeHallazgosDelEjercicio) => hallazgosDelEjercicio(entrada).map(({ codigo }) => codigo);
const retiros = (cambios = {}) => ({
  cuentaId: 'retiros',
  rubro: 'capital' as const,
  naturaleza: 'deudora' as const,
  saldo: 50_00,
  ...cambios,
});

describe('la foto fiscal del año', () => {
  it('toma lo vigente en diciembre y recuerda que hubo utilidades en el año', () => {
    const escalones = [escalon(), escalon({ vigenteDesde: '2026-07-01', regimenIsr: 'opcional_simplificado' })];

    expect(fotoFiscalDelEjercicio(escalones, 2026)).toMatchObject({
      regimenIsr: 'opcional_simplificado',
      huboUtilidades: true,
    });
    expect(fotoFiscalDelEjercicio([], 2026)).toMatchObject({ tipoDePersona: null, huboUtilidades: false });
  });
});

describe('los hallazgos del cierre del año', () => {
  it('pide motivo por una ganancia sin impuesto y solo avisa de una pérdida', () => {
    expect(hallazgosDelEjercicio(datos({ isrCentavos: 0 }))[0]).toMatchObject({
      codigo: 'utilidad_sin_isr',
      nivel: 'pide_motivo',
    });
    expect(codigos(datos({ isrCentavos: 0, resultadoCentavos: -1 }))).toEqual(['perdida_sin_isr']);
    expect(codigos(datos())).toEqual([]);
  });

  it('sin datos fiscales pide motivo, y un pequeño contribuyente revisa el impuesto de diciembre', () => {
    expect(codigos(datos({ foto: fotoFiscalDelEjercicio([], 2026) }))).toEqual(['sin_datos_fiscales']);
    const pequeno = escalon({ regimenIva: 'pequeno_contribuyente', regimenIsr: null });
    expect(codigos(datos({ foto: fotoFiscalDelEjercicio([pequeno], 2026) }))).toEqual(['impuesto_de_diciembre']);
  });

  it('habla de los retiros según el tipo de persona', () => {
    const sociedad = fotoFiscalDelEjercicio([escalon({ tipoDePersona: 'juridica' })], 2026);

    expect(codigos(datos({ retiros: retiros(), foto: sociedad }))).toEqual(['retiros_en_sociedad']);
    expect(codigos(datos({ retiros: retiros({ saldo: -1 }) }))).toEqual(['retiros_con_saldo_acreedor']);
    expect(codigos(datos({ retiros: retiros({ rubro: 'cuentas_por_cobrar' }) }))).toEqual(['retiros_no_se_trasladan']);
    expect(codigos(datos({ retiros: retiros() }))).toEqual([]);
  });

  it('avisa de lo registrado en el año siguiente', () => {
    expect(codigos(datos({ registradosDespues: { cantidad: 2, totalCentavos: 10_00 } }))).toEqual([
      'registrado_en_el_anio_siguiente',
    ]);
  });

  it('en el cierre del año una apertura incompleta pide motivo', () => {
    const aviso = { codigo: 'apertura_sin_resultados', nivel: 'aviso' as const, mensaje: 'x' };

    expect(hallazgosDelMesParaElAnio([aviso], false)[0]?.nivel).toBe('pide_motivo');
  });

  it('la apertura sin armar no se repite como aviso si ya sale como faltante', () => {
    const aviso = { codigo: 'apertura_sin_armar', nivel: 'aviso' as const, mensaje: 'x' };

    expect(hallazgosDelMesParaElAnio([aviso], true)).toEqual([]);
    expect(hallazgosDelMesParaElAnio([aviso], false)).toEqual([aviso]);
  });
});

describe('los enlaces que pide el cierre', () => {
  const cuenta = (id: string, rubro: CuentaEnlazada['rubro']): CuentaEnlazada => ({
    id,
    rubro,
    naturaleza: 'acreedora',
  });
  const completos = {
    resultadoDelEjercicio: cuenta('1', 'resultado_del_ejercicio'),
    resultadosAcumulados: cuenta('2', 'resultados_acumulados'),
    ajustes: cuenta('2', 'resultados_acumulados'),
    capital: null,
    retiros: null,
  };

  it('acepta los tres obligatorios sin capital del propietario', () => {
    expect(problemasDeLosEnlaces(completos)).toEqual([]);
  });

  it('dice el que falta, el de otro rubro y capital igual a retiros', () => {
    const problemas = problemasDeLosEnlaces({
      ...completos,
      resultadoDelEjercicio: null,
      ajustes: cuenta('3', 'capital'),
      capital: cuenta('4', 'capital'),
      retiros: cuenta('4', 'capital'),
    });

    expect(problemas).toHaveLength(3);
  });
});
