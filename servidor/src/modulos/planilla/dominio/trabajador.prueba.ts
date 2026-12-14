import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeTrabajador } from './datos-de-trabajador.js';
import {
  CuentaSinDpi,
  EdadMinima,
  MayoriaDeEdadRequerida,
  MotivoSinIgssRequerido,
  TrabajadorInvalido,
} from './errores-de-trabajador.js';
import { exigirMayorDeEdad } from './reglas-de-trabajador.js';
import { avisosDeTrabajador } from './avisos-de-trabajador.js';
import { Trabajador } from './trabajador.js';

const empresaId = Identificador.nuevo<'Empresa'>();
const ahora = new Date('2026-03-02T15:00:00Z');

const datos = (cambios: Partial<DatosDeTrabajador> = {}): DatosDeTrabajador => ({
  terceroId: 'persona-1',
  codigo: 'T00001',
  sexo: 'M',
  fechaDeNacimiento: '1990-05-10',
  nacionalidad: 'GT',
  estadoCivil: null,
  hijos: null,
  esMadre: false,
  vecindadDepartamentoCodigo: '01',
  vecindadMunicipioCodigo: '01',
  afiliadoIgss: false,
  numeroDeAfiliacion: null,
  motivoSinIgss: 'Trabajador de temporada sin afiliación',
  localidadId: 'localidad-1',
  grupoDePagoId: 'grupo-1',
  formaDePago: 'efectivo',
  cuenta: null,
  ...cambios,
});

const crear = (cambios: Partial<DatosDeTrabajador> = {}, extra: { tieneDpi?: boolean; declarada?: boolean } = {}) =>
  Trabajador.crear(empresaId, {
    datos: datos(cambios),
    contexto: { tieneDpi: extra.tieneDpi ?? true },
    declaracion: extra.declarada ? { usuarioId: 'usuario-1', fecha: ahora } : null,
    hoy: '2026-03-02',
    ahora,
    usuarioId: 'usuario-1',
  });

describe('mayoría de edad (§22: 18 años cumplidos al empezar la relación)', () => {
  it('cumple 18 el mismo día que empieza', () => {
    expect(() => exigirMayorDeEdad('2008-03-02', '2026-03-02')).not.toThrow();
  });

  it('un día antes de cumplirlos no se admite', () => {
    expect(() => exigirMayorDeEdad('2008-03-03', '2026-03-02')).toThrow(EdadMinima);
  });

  it('el 29 de febrero cumple el 1 de marzo en un año que no es bisiesto', () => {
    expect(() => exigirMayorDeEdad('2008-02-29', '2026-02-28')).toThrow(EdadMinima);
    expect(() => exigirMayorDeEdad('2008-02-29', '2026-03-01')).not.toThrow();
  });
});

describe('alta de un trabajador', () => {
  it('sin fecha de nacimiento exige la declaración de mayoría de edad y la guarda', () => {
    expect(() => crear({ fechaDeNacimiento: null })).toThrow(MayoriaDeEdadRequerida);

    const declarado = crear({ fechaDeNacimiento: null }, { declarada: true }).instantanea();

    expect(declarado.declaracionDeMayoria).toEqual({ usuarioId: 'usuario-1', fecha: ahora });
  });

  it('con fecha de nacimiento no guarda ninguna declaración', () => {
    expect(crear({}, { declarada: true }).instantanea().declaracionDeMayoria).toBeNull();
  });

  it('sin afiliar al IGSS exige un motivo', () => {
    expect(() => crear({ motivoSinIgss: null })).toThrow(MotivoSinIgssRequerido);
    expect(() => crear({ motivoSinIgss: 'corto' })).toThrow(MotivoSinIgssRequerido);
  });

  it('afiliado puede estar en trámite, sin número', () => {
    const afiliado = crear({ afiliadoIgss: true, motivoSinIgss: null, numeroDeAfiliacion: null });

    expect(afiliado.instantanea().afiliadoIgss).toBe(true);
  });

  it('la cuenta bancaria exige que la persona tenga DPI', () => {
    const cuenta = { banco: 'Banrural', tipoDeCuenta: 'monetaria' as const, numeroDeCuenta: '3012345678' };

    expect(() => crear({ formaDePago: 'transferencia', cuenta }, { tieneDpi: false })).toThrow(CuentaSinDpi);
    expect(crear({ formaDePago: 'transferencia', cuenta }).instantanea().cuentaCambiada).toEqual({
      en: ahora,
      por: 'usuario-1',
    });
  });

  it('sin DPI queda con datos incompletos desde hoy, y al agregarlo en Terceros deja de estarlo', () => {
    const trabajador = crear({}, { tieneDpi: false });

    expect(trabajador.instantanea()).toMatchObject({ datosIncompletos: true, incompletoDesde: '2026-03-02' });
    trabajador.revisarDatosIncompletos({ tieneDpi: true }, '2026-03-09');
    expect(trabajador.instantanea()).toMatchObject({ datosIncompletos: false, incompletoDesde: null });
  });
});

describe('cambio de la ficha', () => {
  it('no mueve la persona, la localidad, el grupo ni la declaración', () => {
    const trabajador = crear({ fechaDeNacimiento: null }, { declarada: true });

    trabajador.cambiarDatos({
      datos: datos({
        fechaDeNacimiento: null,
        terceroId: 'otra',
        localidadId: 'otra',
        grupoDePagoId: 'otro',
        hijos: 2,
      }),
      contexto: { tieneDpi: true },
      hoy: '2026-03-09',
      ahora,
      usuarioId: 'usuario-2',
    });

    expect(trabajador.instantanea()).toMatchObject({
      terceroId: 'persona-1',
      localidadId: 'localidad-1',
      grupoDePagoId: 'grupo-1',
      hijos: 2,
      declaracionDeMayoria: { usuarioId: 'usuario-1' },
    });
  });

  it('solo marca quién cambió la cuenta cuando la cuenta cambia', () => {
    const cuenta = { banco: 'BI', tipoDeCuenta: 'ahorro' as const, numeroDeCuenta: '1234567' };
    const trabajador = crear({ formaDePago: 'transferencia', cuenta });
    const cambio = (usuarioId: string, hijos: number) => ({
      datos: datos({ formaDePago: 'transferencia', cuenta, hijos }),
      contexto: { tieneDpi: true },
      hoy: '2026-03-09',
      ahora: new Date('2026-03-09T10:00:00Z'),
      usuarioId,
    });

    trabajador.cambiarDatos(cambio('usuario-2', 3));
    expect(trabajador.instantanea().cuentaCambiada).toEqual({ en: ahora, por: 'usuario-1' });

    trabajador.cambiarDatos({
      ...cambio('usuario-2', 3),
      datos: datos({ formaDePago: 'transferencia', cuenta: { ...cuenta, numeroDeCuenta: '7654321' } }),
    });
    expect(trabajador.instantanea().cuentaCambiada?.por).toBe('usuario-2');
  });
});

describe('avisos de un trabajador', () => {
  const ficha = { datosIncompletos: false, afiliadoIgss: true, numeroDeAfiliacion: '123' };

  it('una persona al día no tiene avisos', () => {
    expect(avisosDeTrabajador(ficha, [{ fechaDeFin: null, fechaDeFinEstimada: null }], '2026-03-02')).toEqual([]);
  });

  it('avisa de lo incompleto, de la afiliación sin número, de quien no cotiza y del plazo vencido', () => {
    const avisos = avisosDeTrabajador(
      { datosIncompletos: true, afiliadoIgss: true, numeroDeAfiliacion: null },
      [{ fechaDeFin: null, fechaDeFinEstimada: '2026-02-28' }],
      '2026-03-02',
    );

    expect(avisos).toEqual(['datos_incompletos', 'afiliado_sin_numero', 'relacion_vencida']);
    expect(avisosDeTrabajador({ ...ficha, afiliadoIgss: false }, [], '2026-03-02')).toEqual(['sin_igss']);
  });

  it('la relación que ya terminó no se avisa como vencida', () => {
    const terminada = [{ fechaDeFin: '2026-02-27', fechaDeFinEstimada: '2026-02-28' }];

    expect(avisosDeTrabajador(ficha, terminada, '2026-03-02')).toEqual([]);
  });
});

describe('es_madre (§23.3)', () => {
  const alta = (cambios: Partial<DatosDeTrabajador>) => () =>
    Trabajador.crear(empresaId, {
      datos: datos(cambios),
      contexto: { tieneDpi: true },
      declaracion: null,
      hoy: '2026-03-02',
      ahora,
      usuarioId: 'u1',
    });

  it('una trabajadora puede ser madre', () => {
    expect(alta({ sexo: 'F', esMadre: true })().instantanea().esMadre).toBe(true);
  });

  it('un trabajador de sexo M no puede marcarse como madre', () => {
    expect(alta({ sexo: 'M', esMadre: true })).toThrow(TrabajadorInvalido);
  });
});
