import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import {
  FIN_UNO,
  MOTIVO,
  finiquitoCalculado,
  ordinaria,
  preparar,
  recibosDelFiniquito,
} from './planilla-finiquito-dos-relaciones.soporte.js';
import { CONSTANCIA_DE_PRESTAMO, crearDescuento, embargoDe, recibosDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';

/** PL-8f, octava revisión: lo que nació en la relación nueva no entra al finiquito de la anterior (CT art. 99). */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;

const FUENTE = 'Acuerdo de prueba finiquito con reingreso';

beforeAll(async () => {
  contabilidad = await preparar(entorno, {
    nombre: 'Finiquito reingreso',
    usuario: 'finiquitoreingreso',
    fuente: FUENTE,
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

const descuento = (cambios: Record<string, unknown>) =>
  crearDescuento(contabilidad.cuenta.propietario, {
    trabajadorId: contabilidad.escenario.trabajadorId,
    clase: 'anticipo',
    forma: 'cuota',
    cuota: '10.00',
    montoTotal: '1000.00',
    fechaDeInicio: '2026-03-10',
    autorizacionEscrita: true,
    ...(cambios.clase === 'deuda_con_el_patrono' ? CONSTANCIA_DE_PRESTAMO : {}),
    ...(cambios.clase === 'prestamo_de_tercero'
      ? {
          constanciaTipo: 'autorizacion_del_trabajador',
          constanciaFecha: '2026-03-01',
          beneficiarioTerceroId: contabilidad.escenario.terceroId,
        }
      : {}),
    ...cambios,
  });

describe('finiquito de una relación con la persona ya recontratada', () => {
  it('no toma el anticipo, la deuda ni el préstamo posteriores, sí el embargo, y aprobarlo no se bloquea', async () => {
    const { cuenta, escenario, aprobador } = contabilidad;
    const anticipo = await descuento({});
    const id = await finiquitoCalculado(contabilidad, { desde: FIN_UNO, hasta: FIN_UNO });
    const deuda = await descuento({ clase: 'deuda_con_el_patrono' });
    const prestamo = await descuento({ clase: 'prestamo_de_tercero' });
    const entregadoAntes = await descuento({
      clase: 'deuda_con_el_patrono',
      constanciaFecha: '2026-03-05',
      constanciaNumero: 'P-002',
      fechaDeInicio: '2026-03-16',
    });
    const embargo = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, {
        clase: 'embargo_alimentos',
        enLaLiquidacion: 'hasta_el_limite',
        fechaDeInicio: '2026-03-10',
        fechaDeNotificacion: '2026-03-10',
      }),
    );

    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});

    const [recibo] = await recibosDelFiniquito(contabilidad, id);
    const citados = recibo!.lineas.map((linea) => linea.descuentoProgramadoId);
    expect(citados).toContain(embargo.id);
    expect(citados).toContain(entregadoAntes.id);
    expect(citados).not.toContain(anticipo.id);
    expect(citados).not.toContain(deuda.id);
    expect(citados).not.toContain(prestamo.id);
    await descuento({ montoTotal: '20.00' });
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, MOTIVO);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const semana = await ordinaria(contabilidad, 1);
    const [ordinario] = await recibosDe(cuenta.propietario, semana);
    expect(ordinario!.lineas.find((l) => l.descuentoProgramadoId === anticipo.id)?.monto).toBe('10.00');
  });
});
