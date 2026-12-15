import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PropuestaDeReparto, Reparto } from '../../servicios/repartos.api';
import {
  nombreDelMes,
  resumenAntesDeRepartir,
  resumenDeAnulacionDeReparto,
  resumenDeReparto,
  tituloDeReparto,
} from './detalles-de-reparto';
import { repartoNuevo } from './edicion-de-reparto';

beforeEach(() => setActivePinia(createPinia()));

const reparto: Reparto = {
  id: 'r1',
  localidadId: 'loc',
  mes: '2026-11-01',
  fecha: '2026-11-30',
  base: 'superficie_util_por_dias',
  deCierre: false,
  rubroId: 'rub',
  rubroNombre: 'Costos comunes',
  monto: '1000.00',
  superficieUtilM2: null,
  montoNoAbsorbido: '250.00',
  estado: 'vigente',
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  lineas: [{ cicloId: 'a', cicloCodigo: 'MAIZ-1', baseCalculada: '1', monto: '750.00' }],
  avisos: [],
};

const propuesta: PropuestaDeReparto = {
  localidadId: 'loc',
  mes: '2026-11-01',
  fecha: '2026-11-30',
  base: 'superficie_util_por_dias',
  deCierre: false,
  saldoDeLaBolsa: '1000.00',
  monto: '1000.00',
  superficieUtilM2: null,
  montoNoAbsorbido: '250.00',
  lineas: [{ cicloId: 'a', cicloCodigo: 'MAIZ-1', baseCalculada: '1', monto: '750.00' }],
  avisos: [],
};

describe('textos del reparto', () => {
  it('el mes con palabras y el título', () => {
    expect(nombreDelMes('2026-11')).toMatch(/noviembre/i);
    expect(nombreDelMes('2026-11-01')).toMatch(/2026/);
    expect(tituloDeReparto(reparto)).toMatch(/^Reparto de noviembre/i);
    expect(tituloDeReparto({ ...reparto, deCierre: true })).toMatch(/^Reparto de cierre/);
  });

  it('la tarjeta lista los ciclos y, si está anulado, el motivo', () => {
    const detalles = resumenDeReparto(
      { ...reparto, estado: 'anulado', motivoDeAnulacion: 'Mes equivocado' },
      'Finca Norte',
    );
    const etiquetas = detalles.map(({ etiqueta }) => etiqueta);
    expect(etiquetas).toContain('Ciclos');
    expect(detalles.find(({ etiqueta }) => etiqueta === 'Localidad')?.valor).toBe('Finca Norte');
    expect(detalles.find(({ etiqueta }) => etiqueta === 'Motivo de la anulación')?.valor).toBe('Mes equivocado');
  });

  it('el resumen de anular dice que vuelve a la bolsa y que no se borra', () => {
    const texto = resumenDeAnulacionDeReparto(reparto);
    expect(texto).toMatch(/vuelven a la bolsa común/);
    expect(texto).toMatch(/No se borra/);
  });
});

describe('resumen antes de repartir', () => {
  const edicion = { ...repartoNuevo('loc', 'rub'), mes: '2026-11', montos: { a: '750.00' } };

  it('dice cuánto, a cuántos ciclos y cuánto va a gasto', () => {
    const texto = resumenAntesDeRepartir(edicion, propuesta);
    expect(texto).toMatch(/entre 1 ciclo/);
    expect(texto).toMatch(/van a gasto/);
    expect(texto).not.toMatch(/correcciones/);
  });

  it('avisa si hay correcciones y, en el cierre, que todo va a gasto', () => {
    expect(resumenAntesDeRepartir({ ...edicion, montos: { a: '700' } }, propuesta)).toMatch(/correcciones/);
    expect(resumenAntesDeRepartir({ ...edicion, deCierre: true }, { ...propuesta, lineas: [] })).toMatch(
      /todo va a gasto/,
    );
  });
});
