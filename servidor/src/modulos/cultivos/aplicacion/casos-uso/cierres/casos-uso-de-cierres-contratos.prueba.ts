import { beforeEach, describe, expect, it } from 'vitest';
import { RentaPorAjustarAlCerrar } from '../../../dominio/errores-de-ajuste-de-renta.js';
import {
  MAIZ,
  TODO,
  armarCierres,
  conCosecha,
  contratoEnPorcentaje,
  operadorDeCierres as operador,
} from '../../../pruebas/armar-cierres.soporte.js';
import { PARCELA_1, PARCELA_2 } from '../../../pruebas/armar-divisiones.soporte.js';
import type { SolicitudDeCierre } from '../../dto/cierre.dto.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ReabrirCiclo } from './reabrir-ciclo.js';

let a: ReturnType<typeof armarCierres>;

const cerrar = (solicitud: SolicitudDeCierre = {}) =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: TODO });
const filas = () => a.auxiliar.filas.map((f) => [f.origen, f.montoCentavos, f.esReversa]);

/** El contrato viejo vence el 31 de octubre y el nuevo (para la temporada siguiente) empieza el 1 de noviembre. */
const viejo = () => ({ ...contratoEnPorcentaje(), fechaDeFin: '2026-10-31' });
const nuevo = () => ({
  ...{ ...contratoEnPorcentaje(), contratoId: 'c2', numero: 2 },
  ...{ fechaDeInicio: '2026-11-01', fechaDeFin: '2027-10-31' },
  cubiertas: tramos([PARCELA_1, PARCELA_2], '2026-11-01'),
});
/** Los dos contratos de las mismas parcelas: con el nuevo, el viejo manda solo hasta el 31 de octubre. */
const seguidos = () => [{ ...viejo(), cubiertas: tramos([PARCELA_1, PARCELA_2], '2026-01-01', '2026-10-31') }, nuevo()];
const tramos = (parcelaIds: string[], desde: string, hasta: string | null = null) =>
  parcelaIds.map((parcelaId) => ({ parcelaId, desde, hasta }));

beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
  a.cosechado.cosechado = '50.0000';
  a.rentas.arrendamiento = 'rubro-arrendamiento';
  a.rentas.principal(MAIZ, '2.000000');
  a.politica.politicaActual = { ...a.politica.politicaActual, porcentaje: 'estimado_mensual_con_ajuste' };
});

describe('los contratos de renta en porcentaje al cerrar', () => {
  it('un contrato nuevo que empieza después de la cosecha no la cobra; el vencido sin devengos sí genera faltante', async () => {
    a.contratos.contratos = seguidos();

    const { cierre } = await cerrar();

    expect(cierre.ajustesDeRenta).toEqual([
      expect.objectContaining({ contratoId: 'c1', sentido: 'devengar', cantidad: '5.0000', monto: '50.00' }),
    ]);
    expect(filas()[0]).toEqual(['ajuste_de_renta', 5_000, false]);
  });

  it('el contrato nuevo solo cuenta las cosechas que caen dentro de su vigencia', async () => {
    a.contratos.contratos = seguidos();
    a.cosechado.dias = [
      { parcelaId: null, fecha: '2026-09-15', cantidad: '50.0000' },
      { parcelaId: null, fecha: '2026-11-10', cantidad: '30.0000' },
    ];
    a.dependencias.reloj = { hoy: async () => '2026-12-01' };
    a.costos.renglonesFijos[0]!.fecha = '2026-11-10';

    const { cierre } = await cerrar();

    expect(cierre.ajustesDeRenta).toEqual([
      expect.objectContaining({ contratoId: 'c1', cantidad: '5.0000' }),
      expect.objectContaining({ contratoId: 'c2', cantidad: '3.0000' }),
    ]);
  });

  it('una cosecha fuera de todo contrato se carga al último vencido y avisa', async () => {
    a.contratos.contratos = [{ ...viejo(), fechaDeFin: '2026-08-31' }];

    const { cierre, avisos } = await cerrar();

    expect(cierre.ajustesDeRenta[0]).toMatchObject({ contratoId: 'c1', cantidad: '5.0000' });
    expect(avisos.map((aviso) => aviso.codigo)).toContain('cosecha_fuera_de_contrato');
    expect(avisos.find((aviso) => aviso.codigo === 'cosecha_fuera_de_contrato')?.mensaje).toMatch(
      /^La cosecha del 15\/09\/2026 cae fuera del contrato 1 \(parcela .+\); revise si se prorrogó\.$/,
    );
  });

  it('con dos parcelas, la de contrato vencido recibe su parte y su aviso aunque la otra siga vigente', async () => {
    const deLa = (parcelaId: string) => ({ parcelaIds: [parcelaId], cubiertas: tramos([parcelaId], '2026-01-01') });
    const vigente = { ...viejo(), contratoId: 'c1', ...deLa(PARCELA_1), fechaDeFin: '2027-12-31' };
    const vencido = { ...viejo(), contratoId: 'c2', numero: 2, ...deLa(PARCELA_2), fechaDeFin: '2026-10-31' };
    a.contratos.contratos = [vigente, vencido];
    a.cosechado.dias = [{ parcelaId: null, fecha: '2026-11-15', cantidad: '50.0000' }];
    a.dependencias.reloj = { hoy: async () => '2026-12-01' };
    a.costos.renglonesFijos[0]!.fecha = '2026-11-15';

    const { cierre, avisos } = await cerrar();

    expect(cierre.ajustesDeRenta).toEqual([
      expect.objectContaining({ contratoId: 'c1', cantidad: '2.5000' }),
      expect.objectContaining({ contratoId: 'c2', cantidad: '2.5000' }),
    ]);
    const fuera = avisos.filter((aviso) => aviso.codigo === 'cosecha_fuera_de_contrato');
    expect(fuera).toHaveLength(1);
    expect(fuera[0]!.mensaje).toContain('cae fuera del contrato 2');
  });

  describe('bajar la renta a cero', () => {
    const bajar = { ajustesDeRenta: [{ contratoId: 'c1', cantidad: '0', motivo: 'El dueño retiró el maíz' }] };

    beforeEach(() => {
      a.contratos.contratos = [viejo()];
    });

    it('se acepta con motivo: queda anotada con monto cero, avisa y no mueve el auxiliar', async () => {
      const { cierre, avisos } = await cerrar(bajar);

      expect(cierre.ajustesDeRenta).toEqual([
        expect.objectContaining({
          cantidad: '0.0000',
          cantidadPropuesta: '5.0000',
          monto: '0.00',
          motivo: 'El dueño retiró el maíz',
        }),
      ]);
      expect(avisos.map((aviso) => aviso.codigo)).toContain('renta_no_devengada');
      expect(avisos.find((aviso) => aviso.codigo === 'renta_no_devengada')?.mensaje).toContain(
        'no se anota renta por decisión de quien cierra',
      );
      expect(filas().map((fila) => fila[0])).not.toContain('ajuste_de_renta');
    });

    it('sin motivo se rechaza', async () => {
      await expect(cerrar({ ajustesDeRenta: [{ contratoId: 'c1', cantidad: '0' }] })).rejects.toMatchObject({
        codigo: 'ajuste_de_renta_invalido',
      });
    });

    it('reabrir no mueve nada del ajuste en cero', async () => {
      await cerrar(bajar);
      await new ReabrirCiclo(a.dependencias).ejecutar(operador, {
        ...{ cicloId: a.ciclo.id.valor, motivo: 'Faltaba un costo' },
        vista: TODO,
      });

      expect(filas().map((fila) => fila[0])).not.toContain('ajuste_de_renta');
    });

    it('con exigir_manual la baja expresa cuenta como resuelta; sin ella se rechaza', async () => {
      a.politica.politicaActual = { ...a.politica.politicaActual, ajusteAlCerrar: 'exigir_manual' };

      await expect(cerrar()).rejects.toBeInstanceOf(RentaPorAjustarAlCerrar);
      const { cierre } = await cerrar(bajar);

      expect(cierre.ajustesDeRenta[0]).toMatchObject({ cantidad: '0.0000' });
    });
  });
});
