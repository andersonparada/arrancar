import { describe, expect, it } from 'vitest';
import type { FechaConUnidadesSinSeparar, PersonaConUnidades } from '../../servicios/revision.api';
import {
  arregloDeHoras,
  arregloDeReparto,
  arregloSinTarde,
  avisoSinTarde,
  edicionDeHoras,
  edicionDeReparto,
  MOTIVO_DE_LA_TARDE,
  MOTIVO_DEL_REPARTO,
  problemaDeLasHoras,
  problemaDeLaTarde,
  propuestaDeLaTarde,
  resumenDelReparto,
  textoSinTarde,
} from './destajo';

const persona = (trabajadorId: string, cambios: Partial<PersonaConUnidades> = {}): PersonaConUnidades => ({
  trabajadorId,
  nombre: trabajadorId,
  unidades: '40.00',
  unidad: 'caja',
  jornada: '8.00',
  seCorrigeEn: null,
  ...cambios,
});

const fecha: FechaConUnidadesSinSeparar = {
  fecha: '2026-12-24',
  personas: [persona('ana'), persona('beto', { seCorrigeEn: 'jornada' })],
};

describe('reparto de las unidades de un medio asueto', () => {
  it('propone la mitad con 4 de 8 horas y redondea lo que no se parte a favor de la tarde', () => {
    expect(propuestaDeLaTarde('40.00', '4', '8.00')).toBe('20');
    expect(propuestaDeLaTarde('41.00', '4', '8.00')).toBe('21');
    expect(propuestaDeLaTarde('40.00', '2', '8.00')).toBe('14');
    expect(propuestaDeLaTarde('10.25', '4', '8.00')).toBe('5.13');
    expect(propuestaDeLaTarde('40.00', '', '8.00')).toBe('0');
  });

  it('con propuesta vienen la cantidad y el motivo; sin ella, se escribe', () => {
    expect(edicionDeReparto(fecha, true)).toMatchObject({
      motivo: MOTIVO_DEL_REPARTO,
      personas: { ana: { elegida: true, horas: '4', cantidad: '20' } },
    });
    expect(edicionDeReparto(fecha, false).personas.ana!.cantidad).toBe('');
  });

  it('reparte solo lo anotado a mano y lo marca como estimado mientras no se cambie', () => {
    const edicion = edicionDeReparto(fecha, true);

    const arreglo = arregloDeReparto({ fecha, edicion, proponer: true });

    expect(arreglo).toMatchObject({
      accion: 'repartir_la_tarde',
      estimado: true,
      personas: [{ trabajadorId: 'ana', horas: '4', cantidad: '20' }],
    });
    edicion.personas.ana!.cantidad = '15';
    expect(arregloDeReparto({ fecha, edicion, proponer: true }).estimado).toBe(false);
  });

  it('«No trabajó en la tarde» vale también para lo de una jornada', () => {
    expect(arregloSinTarde(fecha, edicionDeReparto(fecha, true)).personas).toEqual([
      { trabajadorId: 'ana', horas: null, cantidad: '0' },
      { trabajadorId: 'beto', horas: null, cantidad: '0' },
    ]);
  });

  it('dice qué falta y resume lo que se va a anotar', () => {
    const ana = fecha.personas[0]!;
    expect(problemaDeLaTarde(ana, { elegida: true, horas: '4', cantidad: '41' })).toBe('No pueden pasar de 40.00.');
    expect(problemaDeLaTarde(ana, { elegida: true, horas: '', cantidad: '5' })).toContain('horas');
    expect(problemaDeLaTarde(ana, { elegida: true, horas: '', cantidad: '0' })).toBeNull();
    expect(resumenDelReparto(fecha, edicionDeReparto(fecha, true))).toBe(
      'ana: 20 en la tarde (4 h) con 50 % más y 20 en la mañana.',
    );
  });
});

describe('unidades de un día que ya tiene horas con recargo', () => {
  const ana = persona('ana', { yaConRecargo: { horas: '4.00', producido: '20 cajas', contadas: '20.00' } });
  const conRecargo: FechaConUnidadesSinSeparar = { fecha: '2026-12-24', personas: [ana] };

  it('no propone nada, no pide horas y resume que se quitan de las unidades', () => {
    const edicion = edicionDeReparto(conRecargo, true);
    expect(edicion).toMatchObject({ motivo: MOTIVO_DE_LA_TARDE, personas: { ana: { cantidad: '' } } });
    expect(problemaDeLaTarde(ana, edicion.personas.ana!)).toContain('0 si todas son de la mañana');
    edicion.personas.ana!.cantidad = '20';
    expect(problemaDeLaTarde(ana, edicion.personas.ana!)).toBeNull();
    expect(arregloDeReparto({ fecha: conRecargo, edicion, proponer: true })).toMatchObject({
      estimado: false,
      personas: [{ trabajadorId: 'ana', horas: null, cantidad: '20' }],
    });
    expect(resumenDelReparto(conRecargo, edicion)).toContain('se quitan 20');
    expect(textoSinTarde(conRecargo)).toBe('Todas fueron de la mañana');
  });

  it('no deja quitar más de las que dicen las horas, y quitar menos se avisa y se confirma', () => {
    const edicion = edicionDeReparto(conRecargo, true);
    expect(problemaDeLaTarde(ana, { elegida: true, horas: '', cantidad: '21' })).toContain('no puede quitar más');

    edicion.personas.ana!.cantidad = '5';

    expect(resumenDelReparto(conRecargo, edicion)).toContain('pagarse dos veces');
    expect(arregloDeReparto({ fecha: conRecargo, edicion, proponer: true }).personas[0]!.confirmaDeMenos).toBe(true);
    expect(avisoSinTarde(conRecargo, edicion)).toContain('dicen 20');
    expect(arregloSinTarde(conRecargo, edicion).personas[0]!.confirmaDeMenos).toBe(true);
  });
});

describe('horas con recargo sin lo producido', () => {
  const conHoras = { fecha: '2026-12-25', personas: [{ trabajadorId: 'ana', nombre: 'ana', horas: '4.00' }] };

  it('pide el concepto y lo producido de cada persona marcada', () => {
    const edicion = edicionDeHoras(conHoras, 'cajas');
    expect(problemaDeLasHoras(edicion)).toContain('lo que produjo');
    edicion.cantidades.ana = '20';
    expect(problemaDeLasHoras(edicion)).toBeNull();
    expect(arregloDeHoras(conHoras, edicion)).toMatchObject({
      accion: 'anotar_lo_producido',
      conceptoId: 'cajas',
      personas: [{ trabajadorId: 'ana', cantidad: '20' }],
    });
  });

  it('otra labor pide la tarifa y el motivo', () => {
    const edicion = { ...edicionDeHoras(conHoras), modo: 'otra' as const, tarifas: { ana: '128' } };
    expect(problemaDeLasHoras(edicion)).toContain('auditoría');
    edicion.motivo = 'Cuidó el secadero.';
    expect(arregloDeHoras(conHoras, edicion)).toMatchObject({
      accion: 'otra_labor',
      personas: [{ trabajadorId: 'ana', tarifa: '128', por: 'dia' }],
    });
  });
});
