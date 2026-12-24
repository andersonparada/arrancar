import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Arqueo, MedioDePago, Turno } from '../servicios/tipos-de-caja';
import { resumenDeCierre, textoDeLaDiferencia, type ResumenDeCierre } from './resumen-del-cierre';

const turno = {
  cajaId: 'c1',
  cajaNombre: 'Mostrador',
  numero: 1,
  anioDeNumero: 0,
  cerradoEn: '2026-12-24T23:00:00Z',
} as Turno;

const arqueo = {
  efectivoContado: '150.00',
  chequesContados: '0.00',
  arqueadoPorNombre: 'Ana Pérez',
  diferencia: null,
  otrosMedios: [
    { medioId: 'tarjeta', declarado: '40.00', esperado: null },
    { medioId: 'transferencia', declarado: '0.00', esperado: null },
  ],
} as Arqueo;

const medios = [
  { id: 'tarjeta', nombre: 'Tarjeta' },
  { id: 'transferencia', nombre: 'Transferencia' },
] as MedioDePago[];

describe('resumen del cierre', () => {
  let resumen: ResumenDeCierre;
  let etiquetas: string[];
  beforeAll(() => {
    setActivePinia(createPinia());
    resumen = resumenDeCierre(turno, arqueo, medios);
    etiquetas = resumen.detalles.map((detalle) => detalle.etiqueta);
  });

  it('dice el turno, la caja, la hora, lo contado y quién contó', () => {
    expect(etiquetas).toEqual(['Turno', 'Caja', 'Cerrado', 'Efectivo contado', 'Tarjeta', 'Contó']);
    expect(resumen.detalles[0]?.valor).toBe('Turno 1');
    expect(resumen.detalles.at(-1)?.valor).toBe('Ana Pérez');
  });

  it('no lista los medios que no se contaron, que delatarían que se esperaba algo', () => {
    expect(etiquetas).not.toContain('Transferencia');
  });

  it('a quien cuenta a ciegas solo le dice quién revisa el resultado', () => {
    expect(resumen.diferencia).toBeNull();
    expect(textoDeLaDiferencia(null)).toBe('La revisa el encargado');
    expect(textoDeLaDiferencia('-1.00')).toContain('Faltante');
    expect(textoDeLaDiferencia('0.00')).toBe('Cuadra');
  });
});
