/** PL-EMB-1, paso 4 (§43.5): cada solicitud de fechas se autoriza sola, así que otra no quita la duda de clase. */
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { planillaConDias } from './planilla-descuentos.soporte.js';
import { calcular } from './planilla-embargos-reintegro.soporte.js';
import { alimentosDe } from './planilla-embargos-oficio.soporte.js';
import { empresaParaEmbargos, type EmpresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';

const entorno = usarEntornoApi();

/** Un común y unos alimentos de cuota mínima, que hacen competir en su clase a los alimentos que se miden. */
async function conOtrasDosOrdenes(nombre: string): Promise<EmpresaParaEmbargos> {
  const empresa = await empresaParaEmbargos(entorno, nombre);
  await empresa.registrar({ cuota: '5000.00' });
  await empresa.registrar(alimentosDe({ cuota: '1.00', expediente: '01234-2026-00003' }));
  return empresa;
}

async function disputaDe(empresa: EmpresaParaEmbargos, planillaId: string, ordenId: string): Promise<number> {
  const respuesta = await calcular(empresa, planillaId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const [linea] = await comoPropietario<{ monto_en_disputa: string }>(
    `select l.monto_en_disputa from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.descuento_programado_id = $2`,
    [planillaId, ordenId],
  );
  return Number(linea!.monto_en_disputa);
}

const tiposPendientes = async (empresa: EmpresaParaEmbargos, ordenId: string) =>
  (await empresa.pendientes(ordenId)).map(({ tipo }) => tipo).sort();

describe('la duda de clase con varias solicitudes', () => {
  it('pedir también otros atrasos no suelta lo que frena la recepción por corregir', async () => {
    const empresa = await conOtrasDosOrdenes('Dos solicitudes');
    const datos = alimentosDe({ cuota: '5000.00', alimentosAtrasadosDesde: '2025-09-01', montoDeAtrasos: '500' });
    const { id } = await empresa.registrar(datos);
    const planillaId = await planillaConDias(empresa.cuenta, { escenario: empresa.escenario, semana: 0 });

    await empresa.corregir(id, { ...datos, fechaDeNotificacion: '2026-04-01' });
    const conLaRecepcion = await disputaDe(empresa, planillaId, id);
    await empresa.corregir(id, { ...datos, alimentosAtrasadosDesde: '2026-01-01' });

    expect(await tiposPendientes(empresa, id)).toEqual(['corregir_alimentos_atrasados', 'corregir_recepcion']);
    expect(conLaRecepcion).toBeGreaterThan(0);
    expect(await disputaDe(empresa, planillaId, id)).toBe(conLaRecepcion);
  });

  it('en un alta sin confirmar, mover la recepción no deja de mirar el día en que se registró', async () => {
    const empresa = await conOtrasDosOrdenes('Alta sin confirmar');
    const datos = alimentosDe({
      cuota: '5000.00',
      fechaDeNotificacion: '2026-02-05',
      alimentosAtrasadosDesde: '2025-09-01',
      montoDeAtrasos: '500',
    });
    const { id } = await empresa.registrar(datos);
    const planillaId = await planillaConDias(empresa.cuenta, { escenario: empresa.escenario, semana: 0 });
    const sinConfirmar = await disputaDe(empresa, planillaId, id);

    await empresa.corregir(id, { ...datos, fechaDeNotificacion: '2026-02-06' });

    expect(await tiposPendientes(empresa, id)).toEqual(['alta_anterior', 'corregir_recepcion']);
    expect(sinConfirmar).toBeGreaterThan(0);
    expect(await disputaDe(empresa, planillaId, id)).toBe(sinConfirmar);
  });
});
