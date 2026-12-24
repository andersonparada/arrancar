import { describe, expect, it } from 'vitest';
import type { Puesto } from '../../servicios/puestos.api';
import {
  ajustesDeCondicion,
  condicionAlElegirPuesto,
  copiarDelPuesto,
  datosDeCondicion,
  diferenciasConElPuesto,
  mismoNumero,
  condicionVacia,
} from './edicion-de-condicion';

const puesto = {
  id: 'P1',
  departamentoId: 'D1',
  nombre: 'Jornalero',
  periodicidad: 'quincenal',
  actividad: 'agricola',
  jornada: 'diurna',
  horasSemanales: null,
  tipoDePago: 'sueldo',
  claseDeTrabajo: 'agricola',
  salarioBase: '3000.00',
  unidadDelSalario: 'mes',
  destinoDelCosto: 'produccion',
  conceptos: [],
} as unknown as Puesto;

const delPuesto = () => ({ ...copiarDelPuesto(condicionVacia(), puesto), grupoDePagoId: 'G1', localidadId: 'L1' });

describe('edición de la condición', () => {
  it('compara números sin importar los ceros ni las comas de miles', () => {
    expect(mismoNumero('3,000', '3000')).toBe(true);
    expect(mismoNumero('3,5', '3.5')).toBe(false);
    expect(mismoNumero('3000.00', '3000')).toBe(true);
    expect(mismoNumero('3000.50', '3000.5')).toBe(true);
    expect(mismoNumero('3000', '3100')).toBe(false);
    expect(mismoNumero('', null)).toBe(true);
  });

  it('sin tocar nada no hay ajustes y solo viaja el puesto, el grupo y la localidad', () => {
    expect(ajustesDeCondicion(delPuesto(), puesto, true)).toEqual({});
    expect(datosDeCondicion(delPuesto(), puesto, true)).toEqual({
      puestoId: 'P1',
      grupoDePagoId: 'G1',
      localidadId: 'L1',
    });
  });

  it('conserva el departamento de la condición aunque el puesto cambie', () => {
    const guardada = { ...delPuesto(), departamentoId: 'D0' };
    expect(diferenciasConElPuesto(guardada, puesto, true)).toEqual(['Departamento']);
    expect(datosDeCondicion(guardada, puesto, true)).toMatchObject({ departamentoId: 'D0' });
    expect(datosDeCondicion(delPuesto(), puesto, true)).not.toHaveProperty('departamentoId');
  });

  it('manda como ajuste solo lo que la persona cambia', () => {
    const edicion = { ...delPuesto(), salarioBase: '3500' };
    expect(ajustesDeCondicion(edicion, puesto, true)).toMatchObject({ salarioBase: '3500' });
    expect(diferenciasConElPuesto(edicion, puesto, true)).toEqual(['Salario']);
  });

  it('sin ver montos no se manda ningún ajuste de dinero', () => {
    const edicion = { ...delPuesto(), salarioBase: '3500', tipoDePago: 'jornal' as const };
    const ajustes = ajustesDeCondicion(edicion, puesto, false);
    expect(ajustes).not.toHaveProperty('salarioBase');
    expect(ajustes).not.toHaveProperty('tipoDePago');
  });

  it('al pasar a destajo no hay salario ni unidad', () => {
    const edicion = { ...delPuesto(), tipoDePago: 'destajo' as const };
    expect(ajustesDeCondicion(edicion, puesto, true)).toMatchObject({
      tipoDePago: 'destajo',
      salarioBase: null,
      unidadDelSalario: null,
    });
  });

  it('el cambio de jornada manda también las horas semanales', () => {
    const edicion = { ...delPuesto(), jornada: 'parcial' as const, horasSemanales: '20' };
    expect(ajustesDeCondicion(edicion, puesto, true)).toMatchObject({ jornada: 'parcial', horasSemanales: '20' });
  });

  it('al quitar el puesto se vacía la condición pero se conserva dónde y desde cuándo', () => {
    const edicion = { ...delPuesto(), vigenteDesde: '2026-12-14' };
    expect(condicionAlElegirPuesto(edicion, undefined, [])).toMatchObject({
      puestoId: null,
      grupoDePagoId: 'G1',
      localidadId: 'L1',
      vigenteDesde: '2026-12-14',
    });
  });

  it('al elegir el puesto propone el único grupo que encaja si no hay uno elegido', () => {
    const grupos = [{ id: 'G9', activo: true, periodicidad: 'quincenal', localidadId: null }];
    const vacio = { ...condicionVacia(), localidadId: 'L1' };
    expect(condicionAlElegirPuesto(vacio, puesto, grupos).grupoDePagoId).toBe('G9');
  });

  it('la especie con su fecha de consentimiento viaja con la condición; sin fecha sale vacía', () => {
    const comida = { conceptoId: 'C1', codigo: 'COM', nombre: 'Comida', valor: '300', cantidad: '' };
    const con = { ...delPuesto(), conceptos: [{ ...comida, consentimientoEn: '2026-12-01' }] };
    expect(datosDeCondicion(con, puesto, true).conceptos).toEqual([
      { conceptoId: 'C1', valor: '300', cantidad: null, consentimientoEn: '2026-12-01' },
    ]);
    const sin = { ...delPuesto(), conceptos: [{ ...comida, consentimientoEn: '' }] };
    expect(datosDeCondicion(sin, puesto, true).conceptos?.[0]?.consentimientoEn).toBeNull();
  });

  it('cambiar solo la fecha del consentimiento también cuenta como ajuste de conceptos', () => {
    const base = { conceptoId: 'C1', codigo: 'COM', nombre: 'Comida', valor: '300', cantidad: '' };
    const delPuestoConComida = {
      ...puesto,
      conceptos: [{ ...base, valor: '300.00', cantidad: null }],
    } as unknown as Puesto;
    const edicion = {
      ...copiarDelPuesto(condicionVacia(), delPuestoConComida),
      grupoDePagoId: 'G1',
      localidadId: 'L1',
    };
    edicion.conceptos = [{ ...edicion.conceptos[0]!, consentimientoEn: '2026-12-01' }];
    expect(diferenciasConElPuesto(edicion, delPuestoConComida, true)).toEqual(['Conceptos']);
  });
});
