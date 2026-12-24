import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Arqueo, MedioDePago, Turno } from '../servicios/tipos-de-caja';
import { cierreALaVista, resultadoDelArqueo, resumenDeCierre, type ResumenDeCierre } from './resumen-del-cierre';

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
    expect(resumen.resultado).toBeNull();
    expect(resultadoDelArqueo(arqueo, medios)).toBeNull();
  });
});

describe('el resultado de quien sí lo puede ver', () => {
  beforeAll(() => setActivePinia(createPinia()));

  const visto = (diferencia: string, cambios: Partial<Arqueo> = {}): Arqueo => ({
    ...arqueo,
    diferencia,
    diferenciaDeCheques: '0.00',
    otrosMedios: [{ medioId: 'tarjeta', declarado: '40.00', esperado: '40.00' }],
    ...cambios,
  });

  it('dice «Cuadra» solo si cuadran todos los medios', () => {
    expect(resultadoDelArqueo(visto('0.00'), medios)).toBe('Cuadra');
    expect(resultadoDelArqueo(visto('-1.00'), medios)).toContain('Faltante');

    const sinTarjeta = visto('0.00', { otrosMedios: [{ medioId: 'tarjeta', declarado: '0.00', esperado: '40.00' }] });
    const conCheques = visto('0.00', { diferenciaDeCheques: '5.00' });

    expect(resultadoDelArqueo(sinTarjeta, medios)).toMatch(/^Tarjeta: faltante de .*40\.00$/);
    expect(resultadoDelArqueo(conCheques, medios)).toMatch(/^Cheques: sobrante de .*5\.00$/);
  });
});

describe('el resumen queda a la vista', () => {
  const cierre: ResumenDeCierre = { cajaId: 'c1', detalles: [], resultado: null };

  it('mientras la caja del turno cerrado siga elegida y sin otro turno', () => {
    expect(cierreALaVista(cierre, { cajaId: 'c1', turno: null })).toBe(cierre);
    expect(cierreALaVista(cierre, { cajaId: 'c2', turno: null })).toBeNull();
    expect(cierreALaVista(cierre, { cajaId: 'c1', turno })).toBeNull();
    expect(cierreALaVista(null, { cajaId: 'c1', turno: null })).toBeNull();
  });
});
