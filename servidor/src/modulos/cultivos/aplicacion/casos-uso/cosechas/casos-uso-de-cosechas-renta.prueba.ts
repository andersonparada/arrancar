import { beforeEach, describe, expect, it } from 'vitest';
import { CosechaConRentaDevengada } from '../../../dominio/errores-de-cierres.js';
import {
  TODO,
  armar,
  dependencias,
  operador,
  registrar,
  renta,
} from '../../../pruebas/escenario-de-cosechas.soporte.js';
import { AnularCosecha } from './anular-cosecha.js';

beforeEach(() => armar());

const anular = (cosechaId: string) =>
  new AnularCosecha(dependencias).ejecutar(operador, { cosechaId, motivo: 'Se pesó mal', vista: TODO });

const excesoDe = () => ({
  contratoId: 'contrato-1',
  porcentaje: '10.00',
  tope: '2.0000',
  devengado: '5.0000',
  pasaDelTope: true,
  diferenciaEnDiezmilesimas: -30_000n,
  numeroDeContrato: 1,
  devengos: [
    {
      ...{ asignacionId: 'a-1', mes: '2026-08-01', cantidad: '5.0000', montoCentavos: 10_000 },
      ...{ valorUnitario: '2.000000', articuloId: 'maiz', rubroId: 'rubro' },
    },
  ],
});

describe('AnularCosecha con renta en porcentaje devengada', () => {
  it('con renta a la cosecha, se rechaza si sin esa cosecha lo devengado pasa del tope, y lista los devengos', async () => {
    const cosecha = await registrar();
    renta.excesos = [excesoDe()];

    const intento = anular(cosecha.id);

    await expect(intento).rejects.toBeInstanceOf(CosechaConRentaDevengada);
    await expect(intento).rejects.toThrow(
      'Ya se devengó renta sobre esta cosecha: registre primero la cosecha corregida o anule o baje estos devengos (2026-08: 5.0000)',
    );
  });

  it('si la renta cabe en lo que queda cosechado, se anula', async () => {
    const cosecha = await registrar();

    const anulada = await anular(cosecha.id);

    expect(anulada.estado).toBe('anulada');
  });

  it('con la renta estimada por mes no se revisa al anular: lo corrige el cierre', async () => {
    const cosecha = await registrar();
    renta.excesos = [excesoDe()];
    renta.topeDuro = false;

    const anulada = await anular(cosecha.id);

    expect(anulada.estado).toBe('anulada');
  });
});
