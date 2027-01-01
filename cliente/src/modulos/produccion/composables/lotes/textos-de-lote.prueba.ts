import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Lote } from '../../servicios/lotes.api';
import { avisoDePendiente, detallesDeCostos } from './detalles-de-lote';
import {
  diferenciaDe,
  fraseDeLoQueSalio,
  textoDeLoPerdido,
  textoDeUso,
  usosDe,
  QUE_HACER_CON_LOTE_YA_USADO,
} from './textos-de-lote';

const costos = {
  ...{ manoDeObra: '0.00', gastosIndirectos: '0.00', costoDeInsumos: '1340.00', costoTotal: '1340.00' },
  ...{ costoEsperado: '1300.00', costoPorUnidad: '13.67' },
} as NonNullable<Lote['costos']>;

const etiquetas = (extra: Partial<NonNullable<Lote['costos']>>) =>
  detallesDeCostos({ ...costos, ...extra }).map((detalle) => detalle.etiqueta);

describe('la ficha del lote', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('con un cambio puesto al día distingue lo de al guardar de lo de ahora', () => {
    expect(etiquetas({ cambiosPuestosAlDia: '0.00' })).toContain('Total');
    expect(etiquetas({ cambiosPuestosAlDia: '40.00', costoActual: '1380.00' })).toEqual(
      expect.arrayContaining(['Total al guardar', 'Cambios de costo puestos al día', 'Costo actual']),
    );
  });

  it('avisa lo que falta poner al día', () => {
    expect(avisoDePendiente({ ...costos, porPonerAlDia: '0.00' })).toBeNull();
    expect(avisoDePendiente({ ...costos, porPonerAlDia: '40.00' })).toContain('Costos por poner al día');
  });

  it('dice que falta aprobar la pérdida y, si no puede quien la anotó, quién puede', () => {
    const con = (estado: string) => textoDeLoPerdido({ perdidas: [{ estado }] } as Lote);

    expect(con('por_aprobar')).toContain('Falta aprobar esta pérdida');
    expect(con('por_aprobar')).toContain('otra persona con permiso de aprobar, o el dueño');
    expect(con('aprobado')).toBe('Lo perdido quedó anotado.');
    const propia = textoDeLoPerdido({ perdidas: [{ estado: 'por_aprobar' }] } as Lote, true);
    expect(propia).toContain('Falta aprobar esta pérdida');
    expect(propia).not.toContain('otra persona');
  });
});

describe('la materia prima derramada', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const leche = {
    ...{ renglonId: 'base', articuloId: 'leche', articuloNombre: 'Leche', unidadNombre: 'Litro', esBase: true },
    ...{ cantidadEsperada: '80', cantidadUsada: '80', cantidadPerdida: '20', loteCodigo: null, nota: null },
  };

  it('no dice «usó de más» en la tanda exacta', () => {
    const [uso] = usosDe([leche]);

    expect(diferenciaDe(uso!)).toBeNull();
    expect(textoDeUso(uso!)).toBe('80.00 litros y 20.00 litros perdidos');
  });

  it('sin nada que haya salido no habla de vender', () => {
    const lote = { perdidas: [{ estado: 'por_aprobar' }] } as Lote;

    expect(textoDeLoPerdido(lote, true, false)).toBe('Falta aprobar esta pérdida.');
  });
});

describe('lo que salió del lote', () => {
  const lote = { cantidadProducida: '0', cantidadDanada: '0', unidadNombre: 'Unidad' };

  it('si se perdió todo no dice «salieron 0»', () => {
    expect(fraseDeLoQueSalio(lote)).toBe('no salió nada');
    expect(fraseDeLoQueSalio({ ...lote, cantidadProducida: '8' })).toContain('salieron 8.00 unidades');
  });
});

describe('un lote mal anotado del que ya se usó algo', () => {
  it('dice qué no hacer si anotó de más y de menos, sin mandar a un ajuste', () => {
    const { deMas, deMenos, siguiente } = QUE_HACER_CON_LOTE_YA_USADO;

    expect(deMas).toMatch(/de más.*no lo apunte como pérdida, robo ni accidente/);
    expect(deMenos).toMatch(/de menos.*no anote otro lote/);
    expect(siguiente).toContain('contador');
    expect(`${deMas} ${deMenos} ${siguiente}`).not.toMatch(/ajuste/i);
  });
});
