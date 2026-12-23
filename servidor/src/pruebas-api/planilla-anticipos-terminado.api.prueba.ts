/**
 * Un descuento terminado es un estado de cierre (`docs/modulos/diseno-planilla.md` §31.1.1): no se anula, ni deja una
 * auditoría ni un evento nuevos. Y toda condonación sale por `planilla.condonacion_registrada`, con su tratamiento y su monto.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = { motivo: 'Se registró para la prueba' };
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Terminado no se anula',
    usuario: 'propietarioterminado',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
});

const entradasDe = async (id: string) =>
  (await comoPropietario<{ accion: string }>(`select accion from core.auditoria where registro_id = $1`, [id])).length;
const eventosDe = (id: string, nombre: string) =>
  comoPropietario<{ datos: Record<string, unknown> }>(
    `select datos from core.registro_de_eventos where nombre = $1 and datos->>'descuentoId' = $2`,
    [nombre, id],
  );

describe('un descuento terminado no se anula', () => {
  it('responde descuento_ya_terminado y no deja auditoría nueva', async () => {
    const deuda = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00' }),
    );
    const terminado = await cuenta.propietario.post(`/api/planilla/descuentos/${deuda.id}/terminar`, MOTIVO);
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
    const antes = await entradasDe(deuda.id);

    const intento = await cuenta.propietario.post(`/api/planilla/descuentos/${deuda.id}/anular`, MOTIVO);

    expect(intento.estado).toBe(422);
    expect(intento.cuerpo.error.codigo).toBe('descuento_ya_terminado');
    expect(await entradasDe(deuda.id)).toBe(antes);
    const actual = await cuenta.propietario.get(`/api/planilla/descuentos/${deuda.id}`);
    expect(actual.cuerpo.estado).toBe('terminado');
  });

  it('un anticipo en efectivo condonado al terminarlo publica la condonación una vez y no otra al intentar anularlo', async () => {
    const registrado = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '300.00',
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    });
    const id = registrado.cuerpo.descuento.id;
    await cuenta.propietario.post(`/api/planilla/descuentos/${id}/terminar`, MOTIVO);
    const alTerminar = await eventosDe(id, 'planilla.condonacion_registrada');

    const intento = await cuenta.propietario.post(`/api/planilla/descuentos/${id}/anular`, MOTIVO);

    expect(intento.cuerpo.error.codigo).toBe('descuento_ya_terminado');
    expect(alTerminar).toHaveLength(1);
    expect(alTerminar[0]?.datos).toMatchObject({ tratamiento: 'ingreso_afecto_en_planilla', montoCentavos: 30_000 });
    expect(await eventosDe(id, 'planilla.condonacion_registrada')).toEqual(alTerminar);
  });
});

describe('toda condonación sale por condonacion_registrada', () => {
  it('un anticipo en efectivo sin banco es una condonación y lleva lo condonado', async () => {
    const registrado = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '300.00',
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    });
    const id = registrado.cuerpo.descuento.id;

    const anulado = await cuenta.propietario.post(`/api/planilla/descuentos/${id}/anular`, MOTIVO);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    const [evento] = await eventosDe(id, 'planilla.condonacion_registrada');
    expect(evento?.datos).toMatchObject({ tratamiento: 'ingreso_afecto_en_planilla', montoCentavos: 30_000 });
  });
});
