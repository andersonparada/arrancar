import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PropuestaDeCargos, RenglonDePropuesta } from '../../servicios/cargos-de-depreciacion.api';
import {
  cargosNuevos,
  cuantosNoSePueden,
  datosDeCargos,
  decisionesDeLaPropuesta,
  faltaParaCargar,
  totalACargar,
} from './edicion-de-cargos';

const renglon = (cambios: Partial<RenglonDePropuesta>): RenglonDePropuesta => ({
  activoFijoId: 'a1',
  activoCodigo: 'TRC-1',
  activoDescripcion: 'Tractor',
  depreciacionDelMes: '500.00',
  cargado: '0.00',
  pendiente: '500.00',
  destino: 'bolsa',
  cicloId: null,
  cicloCodigo: null,
  rubroId: 'r1',
  rubroNombre: 'Preparación de tierra',
  motivoDeNoCarga: null,
  ...cambios,
});

const propuesta: PropuestaDeCargos = {
  localidadId: 'loc',
  mes: '2026-11-01',
  fecha: '2026-11-30',
  avisos: [],
  renglones: [
    renglon({}),
    renglon({ activoFijoId: 'a2', activoCodigo: 'PL-1', destino: 'campana', cicloId: 'c1', cicloCodigo: 'PAP-1' }),
    renglon({ activoFijoId: 'a3', motivoDeNoCarga: 'mes_sin_cerrar', pendiente: '0.00' }),
  ],
};

function edicionCon(montos: Record<string, string> = {}) {
  const edicion = { ...cargosNuevos('loc'), mes: '2026-11' };
  edicion.decisiones = decisionesDeLaPropuesta(propuesta);
  for (const [id, monto] of Object.entries(montos)) edicion.decisiones[id]!.monto = monto;
  return edicion;
}

beforeEach(() => setActivePinia(createPinia()));

describe('edición de cargos por depreciación', () => {
  it('marca de entrada solo lo que se puede cargar, por todo lo pendiente', () => {
    const decisiones = decisionesDeLaPropuesta(propuesta);
    expect(decisiones.a1).toMatchObject({ incluir: true, monto: '500.00', rubroId: 'r1' });
    expect(decisiones.a3!.incluir).toBe(false);
    expect(cuantosNoSePueden(propuesta)).toBe(1);
  });

  it('manda sin monto lo que se carga completo y sin ciclo a la plantación', () => {
    const datos = datosDeCargos(edicionCon(), propuesta);
    expect(datos.mes).toBe('2026-11-01');
    expect(datos.cargos).toEqual([
      { activoFijoId: 'a1', cicloId: null, rubroId: 'r1', monto: null },
      { activoFijoId: 'a2', cicloId: null, rubroId: 'r1', monto: null },
    ]);
  });

  it('manda el monto cuando el usuario carga solo una parte y al ciclo elegido', () => {
    const edicion = edicionCon({ a1: '200' });
    edicion.decisiones.a1!.cicloId = 'ciclo-x';
    expect(datosDeCargos(edicion, propuesta).cargos[0]).toMatchObject({ cicloId: 'ciclo-x', monto: '200' });
    expect(totalACargar(edicion, propuesta)).toBe(70000);
  });

  it('dice qué falta en lugar de dejar cargar', () => {
    expect(faltaParaCargar(edicionCon(), propuesta)).toBeNull();
    expect(faltaParaCargar({ ...edicionCon(), localidadId: null }, propuesta)).toMatch(/localidad/);
    expect(faltaParaCargar(edicionCon(), null)).toMatch(/Calculando/);
    expect(faltaParaCargar(edicionCon({ a1: 'abc' }), propuesta)).toMatch(/monto/);
    expect(faltaParaCargar(edicionCon({ a1: '600' }), propuesta)).toMatch(/pasa de lo pendiente/);
    const sinRubro = edicionCon();
    sinRubro.decisiones.a1!.rubroId = null;
    expect(faltaParaCargar(sinRubro, propuesta)).toMatch(/rubro/);
    const ninguno = edicionCon();
    for (const decision of Object.values(ninguno.decisiones)) decision.incluir = false;
    expect(faltaParaCargar(ninguno, propuesta)).toMatch(/Marque/);
  });
});
