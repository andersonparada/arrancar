import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Chequera } from './chequera.js';
import { ChequeraDeAperturaSinFormato, NombreDeFormatoInvalido } from './errores-de-impresion.js';
import { FormatoGuardado } from './formato-guardado.js';

const cuentaId = Identificador.desde<'Cuenta'>('00000000-0000-4000-8000-0000000000cc');
const empresaId = Identificador.desde<'Empresa'>('00000000-0000-4000-8000-0000000000aa');

const formato = () => FormatoGuardado.crear(cuentaId, { nombre: ' Banrural ', base: 'cheque_suelto', ajustes: {} }, 1);
const prueba = (huella: string) => ({ huella, por: 'un-usuario', cuando: new Date('2026-11-18T10:00:00Z') });
const HUELLA = `v1:${'a'.repeat(64)}`;

describe('FormatoGuardado', () => {
  it('nace activo, sin probar y en la versión de la base que se le fijó, con el nombre recortado', () => {
    expect(formato().instantanea()).toMatchObject({
      nombre: 'Banrural',
      activo: true,
      versionDeBase: 1,
      huellaProbada: null,
      probadoPor: null,
      probadoEn: null,
    });
  });

  it('exige un nombre de 1 a 80 caracteres', () => {
    const datos = { base: 'cheque_suelto', ajustes: {} };
    expect(() => FormatoGuardado.crear(cuentaId, { ...datos, nombre: '   ' }, 1)).toThrow(NombreDeFormatoInvalido);
    expect(() => FormatoGuardado.crear(cuentaId, { ...datos, nombre: 'x'.repeat(81) }, 1)).toThrow(
      NombreDeFormatoInvalido,
    );
  });

  it('confirmar la prueba guarda la huella, quién y cuándo; cambiar ajustes no la borra (se compara por huella)', () => {
    const probado = formato();
    probado.marcarProbado(prueba(HUELLA));

    probado.cambiarDatos({ nombre: 'Otro nombre', base: 'cheque_suelto', ajustes: { desplazamiento: { xMm: 1 } } }, 1);

    expect(probado.instantanea()).toMatchObject({ huellaProbada: HUELLA, probadoPor: 'un-usuario' });
    expect(probado.instantanea().probadoEn).not.toBeNull();
  });

  it('adoptar una versión cambia solo la versión de la base', () => {
    const uno = formato();

    uno.adoptarVersion(3);

    expect(uno.instantanea()).toMatchObject({ versionDeBase: 3, base: 'cheque_suelto' });
  });

  it('cambiar de base toma la versión que se le indica', () => {
    const uno = formato();

    uno.cambiarDatos({ nombre: 'Banrural', base: 'cheque_suelto_casillas', ajustes: {} }, 2);

    expect(uno.instantanea()).toMatchObject({ base: 'cheque_suelto_casillas', versionDeBase: 2 });
  });

  it('se inactiva y se reactiva', () => {
    const uno = formato();
    uno.inactivar();
    expect(uno.estaActivo).toBe(false);
    uno.reactivar();
    expect(uno.estaActivo).toBe(true);
  });
});

describe('el formato de una chequera', () => {
  const datos = { cuentaBancariaId: 'una-cuenta', serie: null, desde: 1, hasta: 10 };

  it('nace sin formato y se le asigna un formato o una plantilla', () => {
    const chequera = Chequera.crear(empresaId, datos, 5000);
    expect(chequera.formato).toEqual({ formatoDeChequeId: null, plantillaDeCheque: null });

    chequera.asignarFormato({ formatoDeChequeId: 'un-formato', plantillaDeCheque: null });
    expect(chequera.formato.formatoDeChequeId).toBe('un-formato');

    chequera.asignarFormato({ formatoDeChequeId: null, plantillaDeCheque: 'cheque_suelto' }, 2);
    expect(chequera.formato).toEqual({ formatoDeChequeId: null, plantillaDeCheque: 'cheque_suelto' });
    expect(chequera.instantanea().versionDePlantilla).toBe(2);
  });

  it('una plantilla sin versión no se asigna, y con formato guardado la versión queda en nulo', () => {
    const chequera = Chequera.crear(empresaId, datos, 5000);

    expect(() => chequera.asignarFormato({ formatoDeChequeId: null, plantillaDeCheque: 'cheque_suelto' })).toThrow(
      /versión/,
    );
    chequera.asignarFormato({ formatoDeChequeId: 'un-formato', plantillaDeCheque: null }, 4);
    expect(chequera.instantanea().versionDePlantilla).toBeNull();
  });

  it('el ajuste fino se guarda, se vacía junto con su prueba y la prueba se confirma por huella', () => {
    const chequera = Chequera.crear(empresaId, datos, 5000);
    chequera.asignarFormato({ formatoDeChequeId: 'un-formato', plantillaDeCheque: null });

    expect(chequera.tieneAjusteFino).toBe(false);
    chequera.ajustarFormato({ desplazamiento: { xMm: 2 } });
    chequera.marcarProbada(prueba(HUELLA));
    expect(chequera.tieneAjusteFino).toBe(true);
    expect(chequera.instantanea()).toMatchObject({ huellaProbada: HUELLA, probadoPor: 'un-usuario' });

    chequera.vaciarAjusteFino();

    expect(chequera.tieneAjusteFino).toBe(false);
    expect(chequera.instantanea()).toMatchObject({ huellaProbada: null, probadoPor: null, probadoEn: null });
  });

  it('adoptar versión solo sirve con una plantilla directa', () => {
    const conFormato = Chequera.crear(empresaId, datos, 5000);
    conFormato.asignarFormato({ formatoDeChequeId: 'un-formato', plantillaDeCheque: null });
    const directa = Chequera.crear(empresaId, datos, 5000);
    directa.asignarFormato({ formatoDeChequeId: null, plantillaDeCheque: 'cheque_suelto' }, 1);

    expect(() => conFormato.adoptarVersionDePlantilla(2)).toThrow(/plantilla/);
    directa.adoptarVersionDePlantilla(2);
    expect(directa.instantanea().versionDePlantilla).toBe(2);
  });

  it('no admite un formato y una plantilla a la vez', () => {
    const chequera = Chequera.crear(empresaId, datos, 5000);

    expect(() =>
      chequera.asignarFormato({ formatoDeChequeId: 'un-formato', plantillaDeCheque: 'cheque_suelto' }),
    ).toThrow(/no los dos/);
  });

  it('la de la carga inicial nunca se imprime', () => {
    const deApertura = Chequera.deApertura(empresaId, { cuentaBancariaId: 'una-cuenta', serie: null, numero: 5 });

    expect(() => deApertura.asignarFormato({ formatoDeChequeId: null, plantillaDeCheque: 'cheque_suelto' }, 1)).toThrow(
      ChequeraDeAperturaSinFormato,
    );
    expect(() => deApertura.ajustarFormato({})).toThrow(ChequeraDeAperturaSinFormato);
    expect(() => deApertura.marcarProbada(prueba(HUELLA))).toThrow(ChequeraDeAperturaSinFormato);
  });
});
