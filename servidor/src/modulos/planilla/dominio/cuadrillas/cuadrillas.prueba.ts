import { describe, expect, it } from 'vitest';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import {
  avisosDeCuadrilla,
  datosQueFaltanDelPlazo,
  motivosDeIntermediario,
  plazoDelAlta,
} from './avisos-de-cuadrilla.js';
import { Cuadrilla } from './cuadrilla.js';
import type { DatosDeCuadrilla } from './datos-de-cuadrilla.js';
import { CuadrillaCerrada, CuadrillaInvalida, FechaFueraDeLaCuadrilla } from './errores-de-cuadrilla.js';
import {
  JornadaInvalida,
  MotivoDelPrimerDiaRequerido,
  PrimerDiaInvalido,
  RepartoNoCuadra,
} from './errores-de-jornada.js';
import { esJornadaAntigua } from './jornada-antigua.js';
import { JornadaDeCuadrilla } from './jornada-de-cuadrilla.js';
import { montoEsperado } from './monto-esperado.js';
import { formaDePagoDelAsistente } from './pago-del-asistente.js';
import { revisarPrimerDia } from './primer-dia.js';
import { validarCuadrilla } from './reglas-de-cuadrilla.js';
import { exigirQueCuadre, type ParteDelReparto } from './reparto.js';

const OBLIGATORIO = { encargadoObligatorio: true };
const sinPuesto = { naturalezaDelPuesto: null, modalidadTemporal: 'hecho' } as const;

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

  it('la propia sin encargado avisa que falta decir quién la dirige', () => {
    expect(avisosDeCuadrilla(propia({ encargadoTrabajadorId: null }), sinPuesto)).toContain('cuadrilla_sin_encargado');
    expect(avisosDeCuadrilla(propia(), sinPuesto)).not.toContain('cuadrilla_sin_encargado');
    expect(avisosDeCuadrilla(deContratista(), sinPuesto)).not.toContain('cuadrilla_sin_encargado');
  });

  it('reabrir con fecha no deja jornadas fuera', () => {
    const una = cuadrilla();
    una.cerrar('2026-03-31', '2026-03-10');
    expect(() => una.reabrir('2026-03-09', '2026-03-10')).toThrow(FechaFueraDeLaCuadrilla);
    expect(() => una.reabrir('2026-03-10', '2026-03-10')).not.toThrow();
    expect(() => una.reabrir(null, '2026-03-10')).not.toThrow();
  });

  it('avisa por qué un contratista puede ser intermediario', () => {
    const datos = deContratista({ numeroPatronalDelContratista: null, empresaDirigeElTrabajo: true });
    expect(motivosDeIntermediario(datos)).toEqual(['sin_numero_patronal', 'la_empresa_dirige']);
    expect(avisosDeCuadrilla(datos, sinPuesto)).toContain('posible_intermediario');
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

describe('el plazo del contrato de quien se da de alta al repartir', () => {
  const conUnDato = propia({ vigenteHasta: null, descripcionDelHecho: 'La cosecha de este año' });
  const temporal = (modalidadTemporal: 'hecho' | 'fecha') => ({ naturalezaDelPuesto: 'temporal', modalidadTemporal });

  it('el puesto permanente no lleva fecha ni hecho, aunque la cuadrilla los tenga', () => {
    const datos = propia({ descripcionDelHecho: 'La cosecha de este año' });
    expect(plazoDelAlta(datos, 'permanente')).toEqual({ fechaDeFinEstimada: null, descripcionDelHecho: null });
    expect(
      datosQueFaltanDelPlazo(propia({ vigenteHasta: null }), { ...sinPuesto, naturalezaDelPuesto: 'permanente' }),
    ).toEqual([]);
  });

  it('el temporal lleva lo de la cuadrilla y dice qué falta según la modalidad', () => {
    expect(plazoDelAlta(conUnDato, 'temporal').descripcionDelHecho).toBe('La cosecha de este año');
    expect(datosQueFaltanDelPlazo(conUnDato, temporal('hecho'))).toEqual(['vigenteHasta']);
    expect(datosQueFaltanDelPlazo(propia(), temporal('hecho'))).toEqual(['descripcionDelHecho']);
    expect(datosQueFaltanDelPlazo(propia(), temporal('fecha'))).toEqual([]);
    expect(avisosDeCuadrilla(propia(), temporal('hecho'))).toEqual(['cuadrilla_sin_plazo']);
  });
});

describe('el primer día que trabajó quien se da de alta', () => {
  const revisar = (primerDia?: string, motivo: string | null = null) =>
    revisarPrimerDia({
      primerDia,
      motivo,
      fechaDeLaJornada: '2026-03-10',
      cuadrillaVigenteDesde: '2026-03-02',
      posicion: 1,
    });

  it('por omisión es el de la jornada y no puede ser posterior ni anterior a la cuadrilla', () => {
    expect(revisar()).toEqual({ fecha: '2026-03-10', motivo: null });
    expect(() => revisar('2026-03-11', 'Un motivo suficiente')).toThrow(PrimerDiaInvalido);
    expect(() => revisar('2026-03-01', 'Un motivo suficiente')).toThrow(PrimerDiaInvalido);
  });

  it('uno anterior pide motivo', () => {
    expect(() => revisar('2026-03-09')).toThrow(MotivoDelPrimerDiaRequerido);
    expect(revisar('2026-03-09', ' Empezó un día antes ')).toEqual({
      fecha: '2026-03-09',
      motivo: 'Empezó un día antes',
    });
  });
});

describe('la jornada antigua', () => {
  it('avisa pasado el número de días y nunca sin cifra', () => {
    expect(esJornadaAntigua('2026-01-01', '2026-01-17', 15)).toBe(true);
    expect(esJornadaAntigua('2026-01-01', '2026-01-16', 15)).toBe(true);
    expect(esJornadaAntigua('2026-01-01', '2026-01-15', 15)).toBe(false);
    expect(esJornadaAntigua('2020-01-01', '2026-02-01', null)).toBe(false);
  });
});
