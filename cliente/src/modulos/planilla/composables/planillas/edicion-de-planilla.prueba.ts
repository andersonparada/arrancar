import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  accionesDeLaPlanilla,
  aprobacionCerrada,
  conElNuevoFin,
  conElTipo,
  avisoDeLaPrimera,
  avisoDelInicio,
  avisoDelMesPartido,
  conLaSugerencia,
  datosDeAprobacion,
  datosDePlanillaNueva,
  motivosPedidos,
  planillaNuevaCerrada,
  problemasDeAnulacion,
  problemasDeAprobacion,
  problemasDePlanillaNueva,
} from './edicion-de-planilla';

describe('accionesDeLaPlanilla', () => {
  it('solo una aprobada se paga', () => {
    expect(accionesDeLaPlanilla({ estado: 'aprobada', tipo: 'ordinaria' }).pagar).toBe(true);
    expect(accionesDeLaPlanilla({ estado: 'calculada', tipo: 'ordinaria' }).pagar).toBe(false);
    expect(accionesDeLaPlanilla({ estado: 'pagada', tipo: 'ordinaria' }).pagar).toBe(false);
  });

  it('un borrador se calcula, se descarta y recibe novedades; no se aprueba', () => {
    const acciones = accionesDeLaPlanilla({ estado: 'borrador', tipo: 'ordinaria' });
    expect(acciones).toMatchObject({ calcular: true, descartar: true, capturarNovedades: true, aprobar: false });
  });

  it('una calculada se aprueba, se recalcula, vuelve a borrador y admite ajustes; ya no recibe novedades', () => {
    const acciones = accionesDeLaPlanilla({ estado: 'calculada', tipo: 'ordinaria' });
    expect(acciones).toMatchObject({ aprobar: true, volverABorrador: true, ajustarLineas: true, calcular: true });
    expect(acciones.capturarNovedades).toBe(false);
  });

  it('una aprobada se anula y admite complementaria solo si es ordinaria', () => {
    expect(accionesDeLaPlanilla({ estado: 'aprobada', tipo: 'ordinaria' })).toMatchObject({
      anular: true,
      complementaria: true,
      calcular: false,
    });
    expect(accionesDeLaPlanilla({ estado: 'aprobada', tipo: 'complementaria' }).complementaria).toBe(false);
  });

  it('una pagada admite complementaria pero no se anula desde aquí; una anulada no hace nada', () => {
    expect(accionesDeLaPlanilla({ estado: 'pagada', tipo: 'ordinaria' })).toMatchObject({
      complementaria: true,
      anular: false,
    });
    const anulada = accionesDeLaPlanilla({ estado: 'anulada', tipo: 'ordinaria' });
    expect(Object.values(anulada).some(Boolean)).toBe(false);
  });
});

describe('planilla nueva', () => {
  it('pide grupo y período, y que no termine antes de empezar', () => {
    expect(Object.keys(problemasDePlanillaNueva(planillaNuevaCerrada()))).toEqual(['grupoDePagoId', 'desde', 'hasta']);
    const alReves = { ...planillaNuevaCerrada(), grupoDePagoId: 'g', desde: '2026-12-10', hasta: '2026-12-01' };
    expect(problemasDePlanillaNueva(alReves).hasta).toMatch(/antes de empezar/);
  });

  it('toma las fechas sugeridas y manda vacías como nulas', () => {
    const sugerida = conLaSugerencia(
      { ...planillaNuevaCerrada(), grupoDePagoId: 'g' },
      {
        grupoDePagoId: 'g',
        desde: '2026-12-01',
        hasta: '2026-12-15',
        fechaDePago: '2026-12-15',
        mesDeSeguridadSocial: '2026-12-01',
        inicioDeLaEmpresa: null,
        primeraDelGrupo: true,
        primerDiaAnotado: null,
      },
    );
    expect(datosDePlanillaNueva(sugerida)).toEqual({
      grupoDePagoId: 'g',
      desde: '2026-12-01',
      hasta: '2026-12-15',
      fechaDePago: '2026-12-15',
      mesDeSeguridadSocial: '2026-12-01',
    });
    expect(datosDePlanillaNueva({ ...sugerida, fechaDePago: '' }).fechaDePago).toBeNull();
  });

  const sugerida = {
    ...planillaNuevaCerrada(),
    hasta: '2026-12-06',
    fechaDePago: '2026-12-27',
    mesDeSeguridadSocial: '2026-12-01',
  };

  it('la fecha de pago y el mes del IGSS siguen al período elegido', () => {
    const cambiada = conElNuevoFin({ ...sugerida, hasta: '2026-11-29' }, '2026-12-27');
    expect(cambiada.fechaDePago).toBe('2026-11-29');
    expect(cambiada.mesDeSeguridadSocial).toBe('2026-11-01');
  });

  it('respeta la fecha de pago escrita o vaciada a mano', () => {
    expect(conElNuevoFin({ ...sugerida, fechaDePago: '2026-12-31' }, '2026-12-27').fechaDePago).toBe('2026-12-31');
    expect(conElNuevoFin({ ...sugerida, fechaDePago: '' }, '2026-12-27').fechaDePago).toBe('');
  });
});

describe('aprobación', () => {
  const ficha = (bajo: number, sinDocumento: number, exige = true) => ({
    planillaId: 'p',
    desde: null,
    cambios: [],
    recibosBajoElMinimo: bajo,
    recibosSinDocumentoExcedido: sinDocumento,
    recibosConEmbargoFijadoSobreElTope: 0,
    exigeMotivoBajoMinimo: exige,
    exigeMotivoSinDocumento: exige,
  });

  it('pide solo los motivos que la ficha encontró', () => {
    expect(motivosPedidos(ficha(0, 0))).toEqual({ bajoMinimo: false, sinDocumento: false, jornadasSinRepartir: false });
    expect(motivosPedidos(ficha(2, 0))).toEqual({ bajoMinimo: true, sinDocumento: false, jornadasSinRepartir: false });
    expect(motivosPedidos(ficha(2, 3, false))).toEqual({
      bajoMinimo: false,
      sinDocumento: false,
      jornadasSinRepartir: false,
    });
    expect(motivosPedidos(null)).toEqual({ bajoMinimo: false, sinDocumento: false, jornadasSinRepartir: false });
  });

  it('el motivo pedido necesita 10 letras; el no pedido no se revisa ni se manda', () => {
    const edicion = { ...aprobacionCerrada(), motivoBajoMinimo: 'corto', motivoSinDocumento: 'x' };
    const pedidos = { bajoMinimo: true, sinDocumento: false, jornadasSinRepartir: false };
    expect(Object.keys(problemasDeAprobacion(edicion, pedidos))).toEqual(['motivoBajoMinimo']);
    const completa = { ...edicion, motivoBajoMinimo: '  Trabaja medio tiempo  ' };
    expect(problemasDeAprobacion(completa, pedidos)).toEqual({});
    expect(datosDeAprobacion(completa, pedidos)).toEqual({
      motivoBajoMinimo: 'Trabaja medio tiempo',
      motivoJornadasSinRepartir: null,
      motivoSinDocumento: null,
    });
  });

  it('el motivo de más de 300 letras se rechaza', () => {
    const edicion = { ...aprobacionCerrada(), motivoSinDocumento: 'a'.repeat(301) };
    expect(
      problemasDeAprobacion(edicion, { bajoMinimo: false, sinDocumento: true, jornadasSinRepartir: false })
        .motivoSinDocumento,
    ).toMatch(/300/);
  });
});

describe('anulación', () => {
  it('exige el motivo', () => {
    expect(problemasDeAnulacion({ abierta: true, motivo: '  ', fecha: '' }).motivo).toBeDefined();
    expect(problemasDeAnulacion({ abierta: true, motivo: 'Error en el período', fecha: '' })).toEqual({});
  });
});

describe('aviso del día de inicio de la empresa', () => {
  beforeEach(() => setActivePinia(createPinia()));
  const periodo = (desde: string, hasta: string, inicioDeLaEmpresa: string | null) =>
    avisoDelInicio({ ...planillaNuevaCerrada(), desde, hasta, inicioDeLaEmpresa });

  it('avisa del período que cruza el inicio', () => {
    expect(periodo('2026-12-28', '2027-01-03', '2027-01-01')).toContain('ya se pagó fuera del sistema');
  });

  it('calla si empieza ese día o después, o si no hay inicio', () => {
    expect(periodo('2027-01-01', '2027-01-03', '2027-01-01')).toBeNull();
    expect(periodo('2027-01-04', '2027-01-10', '2027-01-01')).toBeNull();
    expect(periodo('2026-12-28', '2027-01-03', null)).toBeNull();
  });
});

describe('aviso de la primera planilla del grupo', () => {
  beforeEach(() => setActivePinia(createPinia()));
  const aviso = (desde: string, primerDiaAnotado: string | null, primeraDelGrupo = true) =>
    avisoDeLaPrimera({
      ...planillaNuevaCerrada(),
      desde,
      inicioDeLaEmpresa: '2027-01-01',
      primeraDelGrupo,
      primerDiaAnotado,
    });

  it('avisa de los días anotados que quedan antes de «Del»', () => {
    expect(aviso('2027-01-04', '2027-01-02')).toContain('Hay días anotados desde el');
  });

  it('sin días atrás, recuerda desde cuándo empezó la empresa', () => {
    expect(aviso('2027-01-04', null)).toContain('Es la primera planilla de este grupo');
    expect(aviso('2027-01-04', '2027-01-05')).toContain('Es la primera planilla de este grupo');
  });

  it('calla si empieza en el inicio o si el grupo ya tiene planillas', () => {
    expect(aviso('2027-01-01', null)).toBeNull();
    expect(aviso('2027-01-04', null, false)).toBeNull();
  });
});

describe('la planilla de vacaciones', () => {
  const nueva = { ...planillaNuevaCerrada(), tipo: 'vacaciones' as const, grupoDePagoId: 'g' };

  it('sus primeros días van en un mismo mes y manda el tipo', () => {
    const alCruzar = { ...nueva, desde: '2027-03-30', hasta: '2027-04-02' };
    expect(problemasDePlanillaNueva(alCruzar).hasta).toContain('mismo mes');
    expect(datosDePlanillaNueva({ ...nueva, desde: '2027-03-01', hasta: '2027-03-31' })).toMatchObject({
      tipo: 'vacaciones',
    });
  });

  it('cambiar de tipo borra las fechas y conserva el grupo', () => {
    const cambiada = conElTipo({ ...nueva, desde: '2027-03-01', abierta: true }, 'ordinaria');
    expect(cambiada).toMatchObject({ tipo: 'ordinaria', desde: '', grupoDePagoId: 'g', abierta: true });
  });

  it('no captura novedades', () => {
    expect(accionesDeLaPlanilla({ estado: 'borrador', tipo: 'vacaciones' }).capturarNovedades).toBe(false);
  });
});

describe('el motivo de las comisiones sin historia (DET-5B)', () => {
  const revision = { comisionesProvisionales: ['Juana'] } as unknown as Parameters<typeof motivosPedidos>[2];

  it('se pide solo si la revisión nombra a alguien, y viaja con la aprobación', () => {
    const pedidos = motivosPedidos(null, null, revision);
    const edicion = { ...aprobacionCerrada(), motivoComision: '  Entró hace poco al sistema  ' };

    expect(motivosPedidos(null).comision).toBeUndefined();
    expect(problemasDeAprobacion(aprobacionCerrada(), pedidos)).toHaveProperty('motivoComision');
    expect(datosDeAprobacion(edicion, pedidos).motivoComision).toBe('Entró hace poco al sistema');
  });
});

describe('aviso del inicio a mitad de mes', () => {
  const aviso = (hasta: string, inicioDeLaEmpresa: string | null, primeraDelGrupo = true) =>
    avisoDelMesPartido({ ...planillaNuevaCerrada(), hasta, inicioDeLaEmpresa, primeraDelGrupo });

  it('en la primera planilla de ese mes dice que la declaración se completa fuera', () => {
    expect(aviso('2027-01-17', '2027-01-11')).toContain('se completan con lo pagado fuera de Arrancar');
  });

  it('calla con el inicio el día 1, en otro mes, sin inicio o con planillas anteriores', () => {
    expect(aviso('2027-01-03', '2027-01-01')).toBeNull();
    expect(aviso('2027-02-07', '2027-01-11')).toBeNull();
    expect(aviso('2027-01-17', null)).toBeNull();
    expect(aviso('2027-01-17', '2027-01-11', false)).toBeNull();
  });
});
