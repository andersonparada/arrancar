import { beforeEach, describe, expect, it } from 'vitest';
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
import { ReabrirCiclo } from './reabrir-ciclo.js';

let a: ReturnType<typeof armarCierres>;

/** Renta del 10 % sobre 50 quintales cosechados: corresponden 5, a Q2.00. */
beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
  a.cosechado.cosechado = '50.0000';
  a.contratos.contratos = [contratoEnPorcentaje()];
  a.rentas.arrendamiento = 'rubro-arrendamiento';
  a.rentas.principal = { articuloId: MAIZ, precioDeReferencia: '2.000000' };
  a.politica.politicaActual = { ...a.politica.politicaActual, porcentaje: 'estimado_mensual_con_ajuste' };
});

const devengar = (cantidad: string, montoCentavos: number) =>
  a.rentas.devengos.set('c1', [
    {
      ...{ asignacionId: 'a-1', mes: '2026-08-01', cantidad, montoCentavos },
      ...{ valorUnitario: '2.000000', articuloId: MAIZ, rubroId: 'rubro-renta' },
    },
  ]);

const cerrar = async (solicitud: SolicitudDeCierre = {}) => {
  const cicloId = a.ciclo.id.valor;
  await new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId, solicitud, vista: TODO });
};
const reabrir = () =>
  new ReabrirCiclo(a.dependencias).ejecutar(operador, {
    ...{ cicloId: a.ciclo.id.valor, motivo: 'Corregir', vista: TODO },
  });

const datosDe = (nombre: string) =>
  a.publicador.publicados.filter((evento) => evento.nombre === nombre).map((evento) => evento.datos);

const filasDeRenta = () => a.auxiliar.filas.filter((fila) => fila.origen === 'ajuste_de_renta');

describe('los eventos del ajuste de la renta', () => {
  it.each([
    { caso: 'lo que falta por devengar', cantidad: '3.0000', monto: 600, ajuste: 400 },
    { caso: 'lo devengado de más', cantidad: '8.0000', monto: 1_600, ajuste: -600 },
  ])('$caso sale antes del cierre, con su signo, el arrendador y el id de la fila', async (datos) => {
    const { cantidad, monto, ajuste } = datos;
    devengar(cantidad, monto);

    await cerrar();

    expect(a.publicador.nombres()).toEqual(['cultivos.renta_ajustada_al_cerrar', 'cultivos.ciclo_cerrado']);
    const [evento] = datosDe('cultivos.renta_ajustada_al_cerrar');
    expect(evento).toMatchObject({
      montoCentavos: ajuste,
      arrendadorTerceroId: contratoEnPorcentaje().contraparteTerceroId,
      ajusteId: filasDeRenta()[0]?.origenId,
    });
  });

  it('al reabrir se anula con el mismo id, antes de la reapertura', async () => {
    devengar('3.0000', 600);
    await cerrar();
    const [alta] = datosDe('cultivos.renta_ajustada_al_cerrar') as Array<{ ajusteId: string }>;

    await reabrir();

    expect(a.publicador.nombres().slice(-2)).toEqual(['cultivos.ajuste_de_renta_anulado', 'cultivos.ciclo_reabierto']);
    expect(datosDe('cultivos.ajuste_de_renta_anulado')).toMatchObject([{ ajusteId: alta!.ajusteId }]);
  });

  it('la baja a cero no anuncia nada, ni al cerrar ni al reabrir', async () => {
    await cerrar({ ajustesDeRenta: [{ contratoId: 'c1', cantidad: '0', motivo: 'Perdonó la renta' }] });
    await reabrir();

    expect(a.publicador.nombres()).toEqual(['cultivos.ciclo_cerrado', 'cultivos.ciclo_reabierto']);
  });
});
