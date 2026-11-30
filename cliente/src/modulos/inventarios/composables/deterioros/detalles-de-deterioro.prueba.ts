import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Deterioro } from '../../servicios/deterioros.api';
import { avisoDeRegistro, detallesDeLaTarjetaDeDeterioro, tituloDeDeterioro } from './detalles-de-deterioro';

const deterioro: Deterioro = {
  id: 'd1',
  numero: 3,
  fecha: '2026-02-28',
  articuloId: 'a1',
  articuloCodigo: 'HAR-1',
  articuloNombre: 'Harina',
  clase: 'deterioro',
  monto: '120.00',
  cantidadEvaluada: '10.0000',
  valorNetoRealizableUnitario: '2.500000',
  motivo: 'Humedad',
  estado: 'vigente',
  anuladoEn: null,
  motivoDeAnulacion: null,
};

describe('detalles del deterioro', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('titula con la clase, el número y el artículo', () => {
    expect(tituloDeDeterioro(deterioro)).toBe('Deterioro n.º 3: Harina');
    expect(tituloDeDeterioro({ ...deterioro, clase: 'reversion' })).toBe('Reversión n.º 3: Harina');
  });

  it('no muestra dinero ni cantidad que el servidor no mandó', () => {
    const etiquetas = detallesDeLaTarjetaDeDeterioro({
      ...deterioro,
      monto: null,
      valorNetoRealizableUnitario: null,
      cantidadEvaluada: null,
    }).map((detalle) => detalle.etiqueta);
    expect(etiquetas).toEqual(['Fecha', 'Código', 'Motivo']);
  });

  it('muestra el motivo de anulación cuando lo hay', () => {
    const etiquetas = detallesDeLaTarjetaDeDeterioro({ ...deterioro, estado: 'anulado', motivoDeAnulacion: 'Error' });
    expect(etiquetas.at(-1)?.etiqueta).toBe('Motivo de anulación');
  });

  it('avisa lo registrado y la estimación que queda', () => {
    const aviso = avisoDeRegistro({ ...deterioro, estimacionVigente: '120.00' });
    expect(aviso).toContain('Deterioro n.º 3: Harina registrado');
    expect(aviso).toContain('Estimación vigente');
  });
});
