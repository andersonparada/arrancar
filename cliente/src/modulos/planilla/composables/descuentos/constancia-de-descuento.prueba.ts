import { describe, expect, it } from 'vitest';
import {
  conTipoParaElSubtipo,
  constanciaVacia,
  datosDeConstancia,
  AYUDA_DE_SUBTIPO,
  erroresDeConstancia,
  etiquetaDelNumero,
  tiposDeConstanciaDe,
  type EdicionDeConstancia,
} from './constancia-de-descuento';

const con = (cambios: Partial<EdicionDeConstancia>): EdicionDeConstancia => ({ ...constanciaVacia(), ...cambios });

describe('constancia de la deuda con el patrono', () => {
  it('cada subtipo ofrece solo los documentos que sirven', () => {
    expect(tiposDeConstanciaDe('prestamo')).toEqual(['documento_firmado']);
    expect(tiposDeConstanciaDe('tienda_o_comisariato')).toEqual(['documento_de_venta']);
    expect(tiposDeConstanciaDe('danos')).toEqual(['aceptacion_escrita', 'sentencia']);
    expect(tiposDeConstanciaDe(null)).toEqual([]);
  });

  it('al cambiar el subtipo, el tipo pasa a uno que sirva y conserva el que ya servía', () => {
    expect(conTipoParaElSubtipo(con({ subtipoDeDeuda: 'prestamo' })).constanciaTipo).toBe('documento_firmado');
    const daños = con({ subtipoDeDeuda: 'danos', constanciaTipo: 'documento_firmado' });
    expect(conTipoParaElSubtipo(daños).constanciaTipo).toBe('aceptacion_escrita');
    const sentencia = con({ subtipoDeDeuda: 'danos', constanciaTipo: 'sentencia' });
    expect(conTipoParaElSubtipo(sentencia).constanciaTipo).toBe('sentencia');
    expect(conTipoParaElSubtipo(con({ subtipoDeDeuda: null, constanciaTipo: 'sentencia' })).constanciaTipo).toBeNull();
  });

  it('pide el subtipo, y después el documento con su número o su fecha', () => {
    expect(erroresDeConstancia('deuda_con_el_patrono', con({})).subtipoDeDeuda).toBeDefined();
    const sinDatos = con({ subtipoDeDeuda: 'prestamo', constanciaTipo: 'documento_firmado' });
    expect(erroresDeConstancia('deuda_con_el_patrono', sinDatos).constanciaNumero).toBeDefined();
    expect(erroresDeConstancia('deuda_con_el_patrono', { ...sinDatos, constanciaFecha: '2026-12-01' })).toEqual({});
    expect(erroresDeConstancia('deuda_con_el_patrono', { ...sinDatos, constanciaNumero: 'P-12' })).toEqual({});
  });

  it('la tienda y la sentencia exigen el número aunque haya fecha', () => {
    const tienda = con({
      subtipoDeDeuda: 'tienda_o_comisariato',
      constanciaTipo: 'documento_de_venta',
      constanciaFecha: '2026-12-01',
    });
    expect(erroresDeConstancia('deuda_con_el_patrono', tienda).constanciaNumero).toContain('documento de venta');
    const sentencia = con({ subtipoDeDeuda: 'danos', constanciaTipo: 'sentencia', constanciaFecha: '2026-12-01' });
    expect(erroresDeConstancia('deuda_con_el_patrono', sentencia).constanciaNumero).toContain('expediente');
    const aceptacion = con({
      subtipoDeDeuda: 'danos',
      constanciaTipo: 'aceptacion_escrita',
      constanciaFecha: '2026-12-01',
    });
    expect(erroresDeConstancia('deuda_con_el_patrono', aceptacion)).toEqual({});
  });

  it('las demás clases no revisan nada', () => {
    expect(erroresDeConstancia('anticipo', con({}))).toEqual({});
  });

  it('manda subtipo y constancia solo de la deuda; el anticipo conserva la suya; el resto, nada', () => {
    const lleno = con({
      subtipoDeDeuda: 'prestamo',
      constanciaTipo: 'documento_firmado',
      constanciaNumero: ' P-1 ',
      constanciaFecha: '2026-12-01',
    });
    expect(datosDeConstancia('deuda_con_el_patrono', lleno)).toEqual({
      subtipoDeDeuda: 'prestamo',
      constanciaTipo: 'documento_firmado',
      constanciaNumero: 'P-1',
      constanciaFecha: '2026-12-01',
    });
    const original = { ...lleno, id: 'd-1' };
    expect(datosDeConstancia('anticipo', original).subtipoDeDeuda).toBeNull();
    expect(datosDeConstancia('anticipo', original).constanciaNumero).toBe('P-1');
    expect(datosDeConstancia('cuota_sindical', lleno)).toEqual({
      subtipoDeDeuda: null,
      constanciaTipo: null,
      constanciaNumero: null,
      constanciaFecha: null,
    });
  });

  it('un anticipo nuevo no manda la constancia que quedó escrita antes de cambiar de clase', () => {
    const escrita = con({
      subtipoDeDeuda: 'danos',
      constanciaTipo: 'aceptacion_escrita',
      constanciaNumero: 'A-1',
      constanciaFecha: '2026-12-01',
    });
    const vacia = { subtipoDeDeuda: null, constanciaTipo: null, constanciaNumero: null, constanciaFecha: null };
    expect(datosDeConstancia('anticipo', { ...escrita, id: null })).toEqual(vacia);
    expect(datosDeConstancia('anticipo', escrita)).toEqual(vacia);
    const prestamo = { ...escrita, subtipoDeDeuda: 'prestamo' as const, constanciaTipo: 'documento_firmado' as const };
    expect(datosDeConstancia('anticipo', { ...prestamo, id: null })).toEqual(vacia);
  });

  it('el texto de la tienda sirve con o sin FEL y pide el vale firmado', () => {
    expect(etiquetaDelNumero('documento_de_venta')).toBe('Número del documento de venta (DTE FEL o interno)');
    const venta = con({ subtipoDeDeuda: 'tienda_o_comisariato', constanciaTipo: 'documento_de_venta' });
    expect(erroresDeConstancia('deuda_con_el_patrono', venta).constanciaNumero).toBe(
      'Escriba el número del documento de venta (DTE FEL o interno).',
    );
    const ayuda = AYUDA_DE_SUBTIPO.tienda_o_comisariato;
    expect(ayuda).toContain('DTE FEL');
    expect(ayuda).toContain('documento firmado por el trabajador');
    expect(ayuda).toContain('voluntaria');
    expect(ayuda).toContain('la parte del salario que la ley permite embargar');
    expect(ayuda).not.toMatch(/art\.|cinco/);
  });

  it('la ayuda de los daños dice el plazo y que aceptar el daño no es pedir pagar en menos', () => {
    expect(AYUDA_DE_SUBTIPO.danos).toContain('cinco planillas o más, según el mínimo de su empresa');
    expect(AYUDA_DE_SUBTIPO.danos).toContain('aceptar el daño no es pedirlo');
  });
});
