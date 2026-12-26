import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ReasignacionPorPagar, Retencion } from '../../servicios/retenciones.tipos';
import { datosDelPago, erroresDelPago, pagoVacio, totalDelPago } from './edicion-de-pago-de-retencion';
import { agrupar } from './grupos-de-retencion';
import { explicacionesDeLaLinea, sePuedePedirLiberacion } from './textos-de-retenciones';
import { avisoDeTraslado, trasladoElegido, trasladosDe } from './traslado-de-lo-retenido';

const traslado = (cambios: Partial<ReasignacionPorPagar> = {}): ReasignacionPorPagar => ({
  autorizacionId: 't1',
  lineaId: 'l1',
  periodoDesde: '2026-03-02',
  periodoHasta: '2026-03-08',
  descuentoId: 'b',
  clase: 'embargo_comun',
  trabajador: { id: 'p', nombre: 'Ana' },
  beneficiario: { id: 'x', nombre: 'Banco' },
  referencia: 'EMB-B',
  referenciaDeOrigen: 'EMB-A',
  porPagar: '400.00',
  puedePagar: true,
  propia: false,
  yaNoSirve: false,
  ...cambios,
});

const linea = (cambios: Partial<Retencion>): Retencion =>
  ({
    frenado: '0.00',
    porPagar: '300.00',
    reasignado: '0.00',
    reasignadoA: [],
    puedePasarse: false,
    frenos: [],
    avisos: [],
    situacion: null,
    impedimento: null,
    liberacionFrenada: null,
    sinDisputa: { monto: '0.00', puedePagar: false, conExcepcion: false, porQueNo: [] },
    liberada: { monto: '0.00', puedePagar: false, porQueNo: [] },
    ...cambios,
  }) as Retencion;

describe('lo que pasó de otra orden', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('sale en el grupo de la orden que lo recibió aunque no tenga líneas propias', () => {
    const [grupo] = agrupar([], [traslado()]);

    expect(grupo).toMatchObject({ clave: 'orden:b', titulo: 'Banco', esEmbargo: true, lineas: [] });
    expect(grupo!.traslados).toHaveLength(1);
  });

  it('se paga aparte: el pago lleva solo los traslados marcados y su suma', () => {
    const edicion = pagoVacio([], [traslado(), traslado({ autorizacionId: 't2', puedePagar: false })]);

    expect(totalDelPago(edicion)).toBe('400.00');
    expect(datosDelPago(edicion, true)).toMatchObject({ lineaIds: [], lineaIdsLiberadas: [], reasignaciones: ['t1'] });
    expect(erroresDelPago(edicion, { conBancos: false, hoy: '2026-03-10' })).not.toHaveProperty('elegidas');
    expect(erroresDelPago({ ...edicion, elegidas: [] }, { conBancos: false, hoy: '2026-03-10' })).toHaveProperty(
      'elegidas',
    );
  });

  it('la línea de origen dice cuánto pasó y a qué orden', () => {
    const origen = linea({ reasignado: '400.00', reasignadoA: ['EMB-B'] });

    expect(explicacionesDeLaLinea(origen).join(' ')).toMatch(/400\.00 pasaron a la orden EMB-B\./);
  });

  it('se puede pedir también sin nada frenado, si una resolución favorece a otra orden', () => {
    expect(sePuedePedirLiberacion(linea({}))).toBe(false);
    expect(sePuedePedirLiberacion(linea({ puedePasarse: true }))).toBe(true);
    expect(sePuedePedirLiberacion(linea({ puedePasarse: true, porPagar: '0.00' }))).toBe(false);
  });

  it('la ventana toma la orden elegida de las que favorece la resolución', () => {
    const posibles = [
      { resolucionId: 'r', ordenDestinoId: 'b', expediente: '88', maximo: '400.00' },
      { resolucionId: 'r', ordenDestinoId: 'c', expediente: '99', maximo: null },
    ];

    expect(trasladoElegido(trasladosDe(posibles, 'r'), 'c')!.expediente).toBe('99');
    expect(trasladoElegido(trasladosDe(posibles, 'r'), null)!.ordenDestinoId).toBe('b');
    expect(trasladosDe(posibles, 'otra')).toEqual([]);
    expect(avisoDeTraslado(posibles[0]!)).toContain('Este dinero pasará a la orden 88.');
  });
});
