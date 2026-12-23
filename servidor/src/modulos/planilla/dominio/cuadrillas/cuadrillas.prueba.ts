import { describe, expect, it } from 'vitest';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { avisosDeCuadrilla, motivosDeIntermediario } from './avisos-de-cuadrilla.js';
import { Cuadrilla } from './cuadrilla.js';
import type { DatosDeCuadrilla } from './datos-de-cuadrilla.js';
import { CuadrillaCerrada, CuadrillaInvalida, FechaFueraDeLaCuadrilla } from './errores-de-cuadrilla.js';
import { JornadaInvalida, RepartoNoCuadra } from './errores-de-jornada.js';
import { JornadaDeCuadrilla } from './jornada-de-cuadrilla.js';
import { montoEsperado } from './monto-esperado.js';
import { formaDePagoDelAsistente } from './pago-del-asistente.js';
import { validarCuadrilla } from './reglas-de-cuadrilla.js';
import { exigirQueCuadre, type ParteDelReparto } from './reparto.js';

const OBLIGATORIO = { encargadoObligatorio: true };

const propia = (cambios: Partial<DatosDeCuadrilla> = {}): DatosDeCuadrilla => ({
  nombre: 'Carga norte',
  clase: 'propia',
  localidadId: 'localidad',
  grupoDePagoId: 'grupo',
  puestoId: 'puesto',
  encargadoTrabajadorId: 'encargado',
  conceptoDeUnidadesId: 'destajo',
  unidad: 'caja',
  descripcionDelHecho: null,
  contratistaTerceroId: null,
  numeroPatronalDelContratista: null,
  contratoEscrito: null,
  mediosPropios: null,
  empresaDirigeElTrabajo: null,
  documentoDeCobro: null,
  tarifaDiaria: null,
  tarifaPorUnidad: null,
  vigenteDesde: '2026-03-02',
  vigenteHasta: '2026-06-30',
  observaciones: null,
  ...cambios,
});

const deContratista = (cambios: Partial<DatosDeCuadrilla> = {}) =>
  propia({
    clase: 'contratista',
    contratistaTerceroId: 'tercero',
    contratoEscrito: true,
    mediosPropios: true,
    empresaDirigeElTrabajo: false,
    numeroPatronalDelContratista: '12345',
    documentoDeCobro: 'factura',
    tarifaDiaria: '100',
    tarifaPorUnidad: '1.2525',
    ...cambios,
  });

const cuadrilla = (datos = propia()) => Cuadrilla.crear(Identificador.nuevo<'Empresa'>(), datos, OBLIGATORIO);

const anotada = (datos = propia(), cambios: { personas?: number; jornales?: string | null; unidades?: string } = {}) =>
  JornadaDeCuadrilla.anotar(cuadrilla(datos).instantanea(), {
    localidadId: 'localidad',
    fecha: '2026-03-03',
    personas: 2,
    jornales: null,
    unidades: null,
    observaciones: null,
    ...cambios,
  });

describe('las reglas de una cuadrilla', () => {
  it('cada clase deja en nulo lo que no es suyo', () => {
    expect(validarCuadrilla(propia({ tarifaDiaria: '50' }), OBLIGATORIO).tarifaDiaria).toBeNull();
    expect(validarCuadrilla(deContratista(), OBLIGATORIO)).toMatchObject({ grupoDePagoId: null, puestoId: null });
  });

  it('la propia pide grupo, puesto y, si la empresa lo exige, encargado', () => {
    expect(() => cuadrilla(propia({ grupoDePagoId: null }))).toThrow(CuadrillaInvalida);
    expect(() => cuadrilla(propia({ encargadoTrabajadorId: null }))).toThrow(CuadrillaInvalida);
    expect(() =>
      validarCuadrilla(propia({ encargadoTrabajadorId: null }), { encargadoObligatorio: false }),
    ).not.toThrow();
  });

  it('cerrada no admite jornadas ni fechas fuera de su vigencia', () => {
    const una = cuadrilla();
    expect(() => una.exigirQueAdmitaLaFecha('2026-07-01')).toThrow(FechaFueraDeLaCuadrilla);
    expect(() => una.cerrar('2026-03-05', '2026-03-10')).toThrow(FechaFueraDeLaCuadrilla);
    una.cerrar('2026-03-10', '2026-03-10');
    expect(() => una.exigirQueAdmitaLaFecha('2026-03-05')).toThrow(CuadrillaCerrada);
  });

  it('avisa por qué un contratista puede ser intermediario', () => {
    const datos = deContratista({ numeroPatronalDelContratista: null, empresaDirigeElTrabajo: true });
    expect(motivosDeIntermediario(datos)).toEqual(['sin_numero_patronal', 'la_empresa_dirige']);
    expect(avisosDeCuadrilla(datos, null)).toContain('posible_intermediario');
    expect(motivosDeIntermediario(deContratista())).toEqual([]);
  });
});

describe('una jornada y su reparto', () => {
  it('sin jornales escritos es uno por persona y admite medios', () => {
    expect(anotada().instantanea().jornales).toBe('2.00');
    expect(anotada(propia(), { jornales: '1.5' }).instantanea().jornales).toBe('1.50');
    expect(() => anotada(propia(), { jornales: '2.5' })).toThrow(JornadaInvalida);
    expect(() => anotada(propia(), { personas: 201 })).toThrow(JornadaInvalida);
  });

  it('el monto esperado del contratista sale de sus tarifas, sin decimales flotantes', () => {
    const jornada = anotada(deContratista(), { unidades: '10' });
    expect(montoEsperado(jornada.instantanea())).toBe('212.53');
    expect(montoEsperado(anotada().instantanea())).toBeNull();
  });

  it('el reparto lleva las mismas personas, jornales y unidades, sin repetir', () => {
    const jornada = anotada(propia(), { jornales: '1.5', unidades: '10' });
    const parte = (trabajadorId: string, jornales: '0.5' | '1', unidades: string): ParteDelReparto => ({
      trabajadorId,
      jornales,
      unidades,
    });
    expect(() => exigirQueCuadre(jornada, [parte('a', '1', '6'), parte('b', '0.5', '4')])).not.toThrow();
    expect(() => exigirQueCuadre(jornada, [parte('a', '1', '6'), parte('b', '1', '4')])).toThrow(RepartoNoCuadra);
    expect(() => exigirQueCuadre(jornada, [parte('a', '1', '6'), parte('a', '0.5', '4')])).toThrow(RepartoNoCuadra);
  });

  it('cómo se le paga a cada quien según cómo cobra', () => {
    const forma = (tipoDePago: 'jornal' | 'destajo' | 'mixto' | 'sueldo', conUnidades: boolean, cobra = true) =>
      formaDePagoDelAsistente({
        tipoDePago,
        conUnidades,
        cobraElConcepto: cobra,
        elegida: null,
        mixtoPorOmision: 'tarea',
      });
    expect(forma('destajo', false)).toBeNull();
    expect(forma('destajo', true)).toBe('tarea');
    expect(forma('mixto', true)).toBe('tarea');
    expect(forma('mixto', false)).toBe('dia');
    expect(forma('jornal', true)).toBe('dia_y_tarea');
    expect(forma('jornal', true, false)).toBe('dia');
    expect(forma('sueldo', false)).toBe('sueldo');
  });
});
