import { describe, expect, it } from 'vitest';
import type { PrecioDeLabor, PrecioQueNoAlcanza } from '../../servicios/labores.tipos';
import { datosDeForma, edicionDeFormaNueva } from './edicion-de-forma';
import { datosDeLabor, edicionDeLaborNueva } from './edicion-de-labor';
import { datosDePrecio, edicionDePrecio, opcionesDeFinca, resumenDelPrecio } from './edicion-de-precio';
import { filasDelHistorial } from './historial-de-precios';
import { preciosCortos } from './precios-cortos';

const formatos = { precio: (v: string) => `Q${v}`, fecha: (v: string) => v };
const porCaja = { id: 'f', forma: 'destajo' as const, unidad: 'caja', variante: null };

describe('lo que viaja al servidor', () => {
  it('recorta el nombre de la labor y no manda el id', () => {
    const datos = datosDeLabor({ ...edicionDeLaborNueva(), nombre: ' Corte ' });
    expect(datos.nombre).toBe('Corte');
    expect(datos).not.toHaveProperty('id');
  });

  it('a destajo lleva unidad y nunca el jornal; lo de otras formas se descarta', () => {
    const datos = datosDeForma({ ...edicionDeFormaNueva(), forma: 'destajo', unidad: ' caja ', medida: 'cuerda' });
    expect(datos).toMatchObject({ unidad: 'caja', medida: null, usaJornalDeLaPersona: false });
  });

  it('por hora no lleva unidad ni las opciones del destajo', () => {
    const datos = datosDeForma({
      ...edicionDeFormaNueva(),
      forma: 'hora',
      unidad: 'caja',
      seSumaAlDia: true,
      cantidadPropuesta: 'total_del_grupo',
    });
    expect(datos).toMatchObject({ unidad: null, seSumaAlDia: false, cantidadPropuesta: 'por_persona' });
    expect(datos.usaJornalDeLaPersona).toBe(true);
  });

  it('la coma de miles sobra; una mal puesta viaja tal cual y el servidor la rechaza', () => {
    const mal = {
      ...edicionDePrecio({ labor: 'Chapeo', forma: porCaja, localidadId: null, hoy: '2026-12-23' }),
      precio: '12,50',
    };
    expect(datosDePrecio(mal, false).precio).toBe('12,50');
    expect(resumenDelPrecio(mal, null, formatos)).toBeNull();
    const base = edicionDePrecio({ labor: 'Chapeo', forma: porCaja, localidadId: null, hoy: '2026-12-23' });
    const casos = [
      ['1,200', '1200'],
      ['1,200.50', '1200.50'],
      ['12.50', '12.50'],
      ['0.125', '0.125'],
    ];
    for (const [escrito, leido] of casos) {
      const edicion = { ...base, precio: escrito! };
      expect(datosDePrecio(edicion, false).precio).toBe(leido);
      expect(resumenDelPrecio(edicion, null, formatos)).toContain(`Q${leido} por caja`);
    }
  });

  it('el motivo solo viaja cuando el servidor lo pidió', () => {
    const edicion = {
      ...edicionDePrecio({ labor: 'Corte', forma: porCaja, localidadId: null, hoy: '2026-12-23' }),
      precio: '12.50',
      motivo: 'acuerdo con la cuadrilla',
    };
    expect(datosDePrecio(edicion, false)).toMatchObject({ precio: '12.50', motivo: null });
    expect(datosDePrecio(edicion, true).motivo).toBe('acuerdo con la cuadrilla');
  });
});

describe('la ventana de precio', () => {
  const edicion = edicionDePrecio({ labor: 'Corte', forma: porCaja, localidadId: 's', hoy: '2026-12-23' });

  it('resume lo que va a pasar cuando ya hay precio', () => {
    expect(edicion.labor).toBe('Corte · por caja');
    expect(resumenDelPrecio(edicion, 'Sur', formatos)).toBeNull();
    expect(resumenDelPrecio({ ...edicion, precio: '12' }, 'Sur', formatos)).toBe(
      'Sur: Q12 por caja desde el 2026-12-23.',
    );
  });

  it('ofrece las localidades activas por nombre, después de todas', () => {
    const fincas = [
      { id: 's', nombre: 'Sur', activo: true },
      { id: 'x', nombre: 'Baja', activo: false },
      { id: 'n', nombre: 'Norte', activo: true },
    ];
    expect(opcionesDeFinca(fincas).map((o) => o.texto)).toEqual(['Todas las localidades', 'Norte', 'Sur']);
  });
});

describe('precios que ya no alcanzan e historial', () => {
  const corto = (cambios: Partial<PrecioQueNoAlcanza>): PrecioQueNoAlcanza => ({
    formaDeLaborId: 'f',
    laborId: 'l',
    labor: 'Corte',
    variante: null,
    forma: 'dia',
    localidadId: null,
    localidadNombre: null,
    precio: '100',
    minimoDiario: '126.36',
    porHora: null,
    desde: '2026-12-23',
    ...cambios,
  });

  it('primero los de hoy, con el mínimo y desde cuándo', () => {
    const filas = preciosCortos(
      [corto({ labor: 'Abono', desde: '2027-01-01' }), corto({ formaDeLaborId: 'g' })],
      '2026-12-23',
      formatos,
    );
    expect(filas.map((f) => f.titulo)).toEqual(['Corte · por día', 'Abono · por día']);
    expect(filas[0]!.explicacion).toBe('Todas las localidades: Q100 por día. El mínimo del día hoy es Q126.36.');
    expect(filas[1]!.explicacion).toContain('desde el 2027-01-01');
  });

  it('por hora dice la cuenta de las horas y el precio que hace falta', () => {
    const porHora = { horas: 8, enElDia: '120.00', haceFalta: '15.80' };
    const [fila] = preciosCortos([corto({ forma: 'hora', precio: '15.00', porHora })], '2026-12-23', formatos);
    expect(fila!.explicacion).toBe(
      'Todas las localidades: Q15.00 por hora son Q120.00 en 8 horas; el mínimo del día hoy es Q126.36: hacen falta Q15.80 por hora.',
    );
  });

  it('el historial va del más reciente al más viejo, con sus notas', () => {
    const precio = (id: string, vigenteDesde: string): PrecioDeLabor => ({
      id,
      formaDeLaborId: 'f',
      localidadId: null,
      localidadNombre: null,
      precio: '10',
      vigenteDesde,
      motivo: null,
      acuerdoFirmadoEn: null,
      estado: id === 'viejo' ? 'anulado' : 'vigente',
      motivoDeAnulacion: id === 'viejo' ? 'mal escrito' : null,
    });
    const filas = filasDelHistorial([precio('viejo', '2026-01-01'), precio('nuevo', '2026-06-01')], formatos);
    expect(filas.map((f) => f.id)).toEqual(['nuevo', 'viejo']);
    expect(filas[1]).toMatchObject({ anulado: true, notas: ['Anulado: mal escrito'] });
  });
});
