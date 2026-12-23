import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  avisoDeIvaDeSalidaEspecial,
  datosDeFel,
  datosDeSalidaEspecial,
  erroresDeFel,
  erroresDeSalidaEspecial,
  resumenDeSalidaEspecial,
  salidaEspecialNueva,
} from './edicion-de-salida-especial';

const completa = () => ({
  ...salidaEspecialNueva('2026-11-24'),
  bodegaId: 'b1',
  causa: 'donacion' as const,
  soporte: 'Carta 3',
});

beforeEach(() => setActivePinia(createPinia()));

describe('edición de una salida especial', () => {
  it('pide fecha, bodega, causa y soporte con mensajes que dicen qué hacer', () => {
    const errores = erroresDeSalidaEspecial({ ...salidaEspecialNueva(''), soporte: ' ' });
    expect(Object.keys(errores).sort()).toEqual(['bodegaId', 'causa', 'fecha', 'soporte']);
    expect(erroresDeSalidaEspecial(completa())).toEqual({});
  });

  it('el número y la autorización de la factura van juntos o ninguno', () => {
    expect(erroresDeFel({ serieFel: '', numeroFel: '', autorizacionFel: '' })).toEqual({});
    expect(erroresDeFel({ serieFel: '', numeroFel: '88', autorizacionFel: '' }).autorizacionFel).toBeDefined();
    expect(erroresDeFel({ serieFel: '', numeroFel: '', autorizacionFel: 'abc' }).numeroFel).toBeDefined();
    expect(erroresDeFel({ serieFel: 'A', numeroFel: '88', autorizacionFel: 'abc' })).toEqual({});
  });

  it('lo vacío de la factura viaja como nulo y el soporte se recorta', () => {
    expect(datosDeFel({ serieFel: ' ', numeroFel: '88', autorizacionFel: '' })).toEqual({
      serieFel: null,
      numeroFel: '88',
      autorizacionFel: null,
    });
    const datos = datosDeSalidaEspecial({ ...completa(), soporte: ' Carta 3 ' });
    expect(datos).toMatchObject({ causa: 'donacion', soporte: 'Carta 3', entregadoA: null, numeroFel: null });
  });

  it('el aviso del IVA depende de la causa y nombra la consulta al contador solo en la donación', () => {
    expect(avisoDeIvaDeSalidaEspecial(null)).toBeNull();
    expect(avisoDeIvaDeSalidaEspecial('retiro_del_dueno')).toContain('El retiro');
    expect(avisoDeIvaDeSalidaEspecial('retiro_del_dueno')).not.toContain('exentas');
    expect(avisoDeIvaDeSalidaEspecial('donacion')).toContain('pueden estar exentas del IVA');
    expect(avisoDeIvaDeSalidaEspecial('donacion')).not.toContain('Decreto');
    expect(avisoDeIvaDeSalidaEspecial('muestra')).toContain('se entrega gratis');
    expect(avisoDeIvaDeSalidaEspecial('muestra')).not.toContain('Ley del');
  });

  it('el resumen dice si la factura ya está anotada', () => {
    const sin = resumenDeSalidaEspecial(completa(), 'Principal', 'Donación entregada');
    expect(sin).toContain('sin factura FEL todavía');
    const con = resumenDeSalidaEspecial({ ...completa(), numeroFel: '88' }, 'Principal', 'Donación entregada');
    expect(con).toContain('con su factura FEL anotada');
    expect(con).toContain('Principal');
  });
});
