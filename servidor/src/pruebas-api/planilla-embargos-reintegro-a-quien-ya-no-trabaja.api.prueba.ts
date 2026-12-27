/**
 * PL-EMB-2c (§43.19): a quien ya no trabaja se le paga lo retenido de su embargo por Bancos o en efectivo; solo va con el
 * finiquito mientras tenga uno pendiente.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import {
  aprobar,
  aprobarSemana,
  autorizarDevolver,
  calcular,
  codigoDe,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const FIN = '2026-03-13';
let base: EmbargoRetenido;

const vaConElFiniquito = async (): Promise<unknown> =>
  (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}`)).cuerpo.seDevuelveConElFiniquito;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Pagar al que se fue');
  await aprobarSemana(base, 1);
  const terminado = await base.cuenta.propietario.post(
    `/api/planilla/trabajadores/${base.escenario.trabajadorId}/terminar`,
    {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: FIN,
      causaDeFin: 'fin_de_plazo_u_obra',
    },
  );
  expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
  await autorizarDevolver(base, '40.00');
});

const porBanco = () =>
  reintegrarEmbargo(base, { forma: 'transferencia', cuentaBancariaId: base.cuentaBancariaId, referencia: 'T-1' });
const enEfectivo = () => reintegrarEmbargo(base, { forma: 'efectivo', recibidoPor: 'Juan Pérez' });

const anular = (reintegroId: string) =>
  base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/reintegros/${reintegroId}/anular`, {
    motivo: 'Se paga de otra forma',
  });

describe('lo de un embargo a quien ya no trabaja', () => {
  it('con el finiquito pendiente va con él; en efectivo no', async () => {
    expect(await vaConElFiniquito()).toBe(true);
    expect(codigoDe(await enEfectivo())).toBe('reintegro_sin_medio');
  });

  it('si la empresa no liquida aquí, sale por Bancos aunque la política sea con la planilla', async () => {
    await base.configurar('planilla.finiquito.habilitado', false);
    expect(await vaConElFiniquito()).toBe(false);

    const pagado = await porBanco();

    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
    expect(pagado.cuerpo.forma).toBe('transferencia');
    const anulado = await anular(pagado.cuerpo.id as string);
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    await base.configurar('planilla.finiquito.habilitado', true);
  });

  it('con el finiquito ya aprobado y sin Bancos, sale en efectivo', async () => {
    const rango = { grupoDePagoId: base.escenario.grupoDePagoId, desde: FIN, hasta: FIN };
    const { cuerpo: finiquito } = await base.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, rango);
    await calcular(base, finiquito.id as string);
    const aprobado = await aprobar(base, finiquito.id as string);
    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    expect(await vaConElFiniquito()).toBe(false);
    await comoPropietario(`delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'bancos'`, [
      base.cuenta.cuentaId,
    ]);

    const pagado = await enEfectivo();

    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
    expect(pagado.cuerpo.forma).toBe('efectivo');
  });
});
