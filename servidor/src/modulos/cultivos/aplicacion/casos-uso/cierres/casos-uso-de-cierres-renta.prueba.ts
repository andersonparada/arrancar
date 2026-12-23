import { beforeEach, describe, expect, it } from 'vitest';
import { RentaPorAjustarAlCerrar } from '../../../dominio/errores-de-ajuste-de-renta.js';
import { RentaPasaDeLaCosechaAlCerrar } from '../../../dominio/errores-de-cierres.js';
import {
  MAIZ,
  TODO,
  armarCierres,
  conCosecha,
  contratoEnPorcentaje,
  operadorDeCierres as operador,
} from '../../../pruebas/armar-cierres.soporte.js';
import type { SolicitudDeCierre } from '../../dto/cierre.dto.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ProponerCierre } from './proponer-cierre.js';
import { ReabrirCiclo } from './reabrir-ciclo.js';

let a: ReturnType<typeof armarCierres>;

beforeEach(() => {
  a = armarCierres();
});

const cerrar = (solicitud: SolicitudDeCierre = {}) =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: TODO });
const proponer = (solicitud: SolicitudDeCierre = {}) =>
  new ProponerCierre(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: TODO });
const reabrir = () =>
  new ReabrirCiclo(a.dependencias).ejecutar(operador, {
    cicloId: a.ciclo.id.valor,
    motivo: 'Faltaba un costo',
    vista: TODO,
  });
const filas = () => a.auxiliar.filas.map((f) => [f.origen, f.montoCentavos, f.esReversa]);

describe('la renta en porcentaje al cerrar', () => {
  beforeEach(() => {
    conCosecha(a);
    a.cosechado.cosechado = '50.0000';
    a.contratos.contratos = [contratoEnPorcentaje()];
    a.rentas.arrendamiento = 'rubro-arrendamiento';
    a.rentas.principal(MAIZ, '2.000000');
    a.politica.politicaActual = { ...a.politica.politicaActual, porcentaje: 'estimado_mensual_con_ajuste' };
  });

  const devengar = (cantidad: string, montoCentavos: number) =>
    a.rentas.devengos.set('c1', [
      {
        ...{ asignacionId: 'a-1', mes: '2026-08-01', cantidad, montoCentavos },
        ...{ valorUnitario: '2.000000', articuloId: MAIZ, rubroId: 'rubro-renta' },
      },
    ]);

  it('lo devengado de más se revierte antes de liquidar y el costo final ya no lo incluye', async () => {
    devengar('8.0000', 1_600);

    const { cierre } = await cerrar();

    expect(cierre.ajustesDeRenta).toEqual([
      expect.objectContaining({ sentido: 'revertir', cantidad: '-3.0000', monto: '-6.00' }),
    ]);
    expect(cierre.costoReal).toBe('294.00');
    expect(filas()[0]).toEqual(['ajuste_de_renta', -600, false]);
  });

  it('lo que falta se propone completo, se puede bajar con motivo y queda la propuesta', async () => {
    devengar('3.0000', 600);

    const completo = await proponer();
    const bajado = await cerrar({ ajustesDeRenta: [{ contratoId: 'c1', cantidad: '1.0000', motivo: 'Aceptó menos' }] });

    expect(completo.ajustesDeRenta[0]).toMatchObject({ sentido: 'devengar', cantidad: '2.0000', monto: '4.00' });
    expect(bajado.cierre.ajustesDeRenta[0]).toMatchObject({
      ...{ cantidad: '1.0000', cantidadPropuesta: '2.0000', motivo: 'Aceptó menos' },
    });
  });

  it('un contrato sin devengos entra: se anota al precio que se propone, el de la cosecha', async () => {
    const propuesta = await proponer();
    const { cierre } = await cerrar();

    expect(propuesta.ajustesDeRenta[0]?.precioPropuesto).toEqual({ valor: '10.000000', origen: 'cosecha_reciente' });
    expect(cierre.ajustesDeRenta).toEqual([expect.objectContaining({ cantidad: '5.0000', monto: '50.00' })]);
    expect(filas()[0]).toEqual(['ajuste_de_renta', 5_000, false]);
  });

  it('sin devengos ni cosecha con precio, se anota al del catálogo', async () => {
    a.costos.renglonesFijos = a.costos.renglonesFijos.map((uno) => ({ ...uno, valorDeReferenciaCentavos: null }));

    const { cierre } = await cerrar();

    expect(cierre.ajustesDeRenta).toEqual([expect.objectContaining({ cantidad: '5.0000', monto: '10.00' })]);
  });

  it('con cosecha cero (pérdida total) el tope es cero y la renta devengada se revierte entera', async () => {
    devengar('4.0000', 800);
    a.cosechado.cosechado = null;
    a.costos.renglonesFijos = [];
    a.costos.perdidasFijas = { ultimaFecha: '2026-09-01', hayPerdidaTotal: true };
    a.costos.totalesFijos = {
      ...{ costoRealCentavos: 30_000, costoProvisionalCentavos: 0, perdidasCentavos: 29_000 },
      ...{ saldoCentavos: 1_000, trasladoAActivoCentavos: 0 },
    };

    const { cierre } = await cerrar();

    expect(cierre.ajustesDeRenta[0]).toMatchObject({ cantidad: '-4.0000', monto: '-8.00' });
    expect(cierre.costoReal).toBe('292.00');
  });

  it('con exigir_manual rechaza el cierre mientras haya diferencia y lista los contratos', async () => {
    devengar('8.0000', 1_600);
    a.politica.politicaActual = { ...a.politica.politicaActual, ajusteAlCerrar: 'exigir_manual' };

    await expect(cerrar()).rejects.toBeInstanceOf(RentaPorAjustarAlCerrar);
    expect(a.cierres.cierres).toEqual([]);
  });

  it('con renta a la cosecha, lo devengado de más rechaza el cierre y lo que falta solo avisa', async () => {
    a.politica.politicaActual = { ...a.politica.politicaActual, porcentaje: 'a_la_cosecha' };
    devengar('8.0000', 1_600);
    await expect(cerrar()).rejects.toBeInstanceOf(RentaPasaDeLaCosechaAlCerrar);

    devengar('3.0000', 600);
    const { avisos, cierre } = await cerrar();

    expect(avisos.map((aviso) => aviso.codigo)).toContain('renta_por_debajo_de_la_cosecha');
    expect(cierre.ajustesDeRenta).toEqual([]);
  });

  it('reabrir devuelve al auxiliar el ajuste de la renta, el deterioro y la liquidación', async () => {
    devengar('8.0000', 1_600);
    await cerrar();
    await reabrir();

    expect(a.inventario.anulados.map((anulado) => anulado.clase)).toEqual(['costo_adicional']);
    expect(filas()).toEqual([
      ['ajuste_de_renta', -600, false],
      ['liquidacion', -9_400, false],
      ['liquidacion', 9_400, true],
      ['ajuste_de_renta', 600, true],
    ]);
    expect(a.ciclo.instantanea().estado).toBe('en_curso');
    expect(a.cierres.cierres[0]?.estado).toBe('revertido');
  });

  it('lo que falta lleva el contrato, el producto, la unidad y el mes del último devengo', async () => {
    devengar('3.0000', 600);

    const { ajustesDeRenta } = await proponer();

    expect(ajustesDeRenta[0]).toMatchObject({
      ...{ numeroDeContrato: 1, articuloNombre: 'Maíz', unidad: 'quintal' },
      mesDelUltimoDevengo: '2026-08-01',
    });
  });

  it('con un devengo reciente propone el precio del último devengo', async () => {
    devengar('3.0000', 600);

    const { ajustesDeRenta } = await proponer();

    expect(ajustesDeRenta[0]?.precioPropuesto).toEqual({ valor: '2.000000', origen: 'ultimo_devengo' });
  });

  it('con un devengo antiguo propone el precio en finca de la cosecha más reciente de un mes posterior', async () => {
    devengar('3.0000', 600);
    a.politica.politicaActual = { ...a.politica.politicaActual, diasParaDevengoAntiguo: 1 };

    const { ajustesDeRenta } = await proponer();

    expect(ajustesDeRenta[0]?.precioPropuesto).toEqual({ valor: '10.000000', origen: 'cosecha_reciente' });
  });

  it('la propuesta lleva los días del devengo antiguo y el arrendante de cada contrato', async () => {
    devengar('3.0000', 600);

    const propuesta = await proponer();

    expect(propuesta.diasParaDevengoAntiguo).toBe(90);
    expect(propuesta.ajustesDeRenta[0]).toMatchObject({ arrendante: 'Juan Pérez', numeroDeContrato: 1 });
  });

  it('el cierre guarda el porcentaje del contrato al cerrar', async () => {
    devengar('3.0000', 600);

    const { cierre } = await cerrar();

    expect(a.cierres.cierres[0]?.ajustesDeRenta[0]?.porcentaje).toBe('10');
    expect(cierre.ajustesDeRenta[0]?.porcentaje).toBe('10');
  });

  it('sin costos.ver no hay precio propuesto', async () => {
    devengar('3.0000', 600);

    const { ajustesDeRenta } = await new ProponerCierre(a.dependencias).ejecutar(operador, {
      ...{ cicloId: a.ciclo.id.valor, solicitud: {}, vista: { verCostos: false } },
    });

    expect(ajustesDeRenta[0]?.precioPropuesto).toBeNull();
  });
});
