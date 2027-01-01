import { describe, expect, it } from 'vitest';
import type { AperturaDeModulo, InicioContable, VistaPreviaDeAperturas } from '../servicios/inicio.api';
import {
  avisosDeLaVistaPrevia,
  cifraConLado,
  esCero,
  esFechaValida,
  naturalezaDelSaldo,
  nombreDeRol,
  aperturasEsperanLaCarga,
  puedeArmarAperturas,
  resumenParaConfirmar,
  sinSaldos,
  tieneSaldos,
  faltaPasarACapital,
} from './aperturas-del-inicio';

const linea = { rol: 'banco', llave: 'x', etiqueta: 'Banco', debe: '10.00', haber: '0.00' };
const modulo = (cambios: Partial<AperturaDeModulo> = {}): AperturaDeModulo => ({
  modulo: 'bancos',
  nombreDelModulo: 'Bancos',
  saldoNeto: '0.00',
  lineas: [],
  pendientes: [],
  desglose: null,
  ...cambios,
});
const vacia = (): VistaPreviaDeAperturas => ({
  fechaDeInicio: '2026-02-01',
  fechaDeCorte: '2026-01-31',
  avisoDeResultados: null,
  modulos: [modulo()],
  puente: {
    ...{ deLosModulos: '0.00', efectivoContado: '0.00', delContador: '0.00', diferencia: '0.00' },
    hayPartidaDelContador: false,
  },
  sinEnlace: [],
});
const conSaldos = (pendientes: string[] = []): VistaPreviaDeAperturas => ({
  ...vacia(),
  modulos: [modulo({ saldoNeto: '10.00', lineas: [linea], pendientes })],
});

describe('aperturas del inicio', () => {
  it('valida fechas reales', () => {
    expect(esFechaValida('2026-02-28')).toBe(true);
    expect(esFechaValida('2026-02-30')).toBe(false);
    expect(esFechaValida('2026-2-3')).toBe(false);
    expect(esFechaValida('')).toBe(false);
  });

  it('reconoce ceros, naturaleza y nombres de rol', () => {
    expect(esCero('0.00')).toBe(true);
    expect(esCero('-0.01')).toBe(false);
    expect(naturalezaDelSaldo('5.00')).toBe('deudor');
    expect(naturalezaDelSaldo('-5.00')).toBe('acreedor');
    expect(naturalezaDelSaldo('0.00')).toBe('en cero');
    expect(nombreDeRol('retenciones_de_apertura', { retenciones_de_apertura: 'Retenciones' })).toBe('Retenciones');
    expect(nombreDeRol('puente_de_apertura', {})).toBe('Puente de apertura');
  });

  it('sin saldos no hay aperturas ni aviso del contador', () => {
    expect(sinSaldos(vacia())).toBe(true);
    expect(avisosDeLaVistaPrevia(vacia(), {})).toEqual([]);
  });

  it('avisa de enlaces faltantes, pendientes, diferencia y partida del contador', () => {
    const v = { ...conSaldos(['Falta un dato']), sinEnlace: ['banco'] };
    const textos = avisosDeLaVistaPrevia(v, { banco: 'Cuenta de banco' }).map((a) => a.texto);
    expect(textos[0]).toContain('Cuenta de banco');
    expect(textos[1]).toBe('Bancos: Falta un dato');
    expect(textos[2]).toContain('contador todavía no');
    v.puente = { ...v.puente, diferencia: '10.00', hayPartidaDelContador: true };
    expect(avisosDeLaVistaPrevia(v, {}).at(-1)?.texto).toContain('no quedaría en cero');
  });

  it('muestra lo que el servidor avisa de las ventas y gastos', () => {
    const vista = { ...vacia(), avisoDeResultados: 'La apertura no trae ventas' };
    expect(avisosDeLaVistaPrevia(vista, {})).toEqual([{ tono: 'alerta', texto: 'La apertura no trae ventas' }]);
  });

  it('solo ofrece armar con inicio guardado, sin armar y con permiso', () => {
    const inicio = { iniciadaEn: null } as InicioContable;
    expect(puedeArmarAperturas(inicio, true)).toBe(true);
    expect(puedeArmarAperturas(inicio, false)).toBe(false);
    expect(puedeArmarAperturas(null, true)).toBe(false);
    expect(puedeArmarAperturas({ iniciadaEn: '2026-02-01T00:00:00Z' } as InicioContable, true)).toBe(false);
  });

  it('no ofrece armar con la carga inicial abierta y lo explica', () => {
    const inicio = { iniciadaEn: null } as InicioContable;
    expect(puedeArmarAperturas(inicio, true, false)).toBe(false);
    expect(puedeArmarAperturas(inicio, true, true)).toBe(true);
    expect(puedeArmarAperturas(inicio, true, null)).toBe(true);
    expect(aperturasEsperanLaCarga(inicio, false)).toBe(true);
    expect(aperturasEsperanLaCarga(inicio, true)).toBe(false);
    expect(aperturasEsperanLaCarga({ iniciadaEn: '2026-02-01T00:00:00Z' } as InicioContable, false)).toBe(false);
  });

  it('escribe cada cifra del desglose con su lado y el cero sin él', () => {
    const formatear = (monto: string) => `Q ${monto}`;
    expect(cifraConLado('125.50', formatear)).toBe('Debe Q 125.50');
    expect(cifraConLado('-125.50', formatear)).toBe('Haber Q 125.50');
    expect(cifraConLado('0.00', formatear)).toBe('Q 0.00');
  });

  it('un módulo con desglose que suma cero cuenta como con saldos; sin él, no', () => {
    const cuenta = {
      rol: 'construcciones_en_curso',
      llave: 'x',
      etiqueta: 'Obras',
      cargaInicial: '50.00',
      movimientosPosteriores: '-50.00',
      total: '0.00',
    };
    const conDesglose = modulo({ desglose: [cuenta] });
    expect(tieneSaldos(conDesglose)).toBe(true);
    expect(sinSaldos({ ...vacia(), modulos: [conDesglose] })).toBe(false);
    expect(tieneSaldos(modulo())).toBe(false);
    expect(resumenParaConfirmar({ ...vacia(), modulos: [conDesglose] }, '2026-02-01')).toContain('Ningún módulo');
  });

  it('resume lo que se armará', () => {
    expect(resumenParaConfirmar(conSaldos(), '2026-02-01')).toContain('saldos de: Bancos');
    expect(resumenParaConfirmar(vacia(), '2026-02-01')).toContain('Ningún módulo');
    expect(resumenParaConfirmar(null, '2026-02-01')).toContain('Ningún módulo');
  });
});

describe('faltaPasarACapital', () => {
  it('dice cuánto falta, sin signo, y quién lo hace', () => {
    const texto = faltaPasarACapital('-24240.00', (monto) => `Q${monto}`);

    expect(texto).toBe('Falta pasar Q24240.00 a capital. Lo hace su contador.');
  });
});
