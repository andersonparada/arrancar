/** PL-8g: sin Bancos, el efectivo de un anticipo se entrega al pagarlo, con firma o huella (§37.20). */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Entregas sin banco',
    usuario: 'propietarioentregas',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
});

const registrar = (cambios: Record<string, unknown>) =>
  cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto: '300.00',
    forma: 'efectivo_sin_banco',
    pagador: 'Caja de la finca',
    ...cambios,
  });

describe('la constancia de entrega sin Bancos', () => {
  it('sin firma ni huella no se paga ni se registra nada', async () => {
    const respuesta = await registrar({});

    expect(respuesta.cuerpo.error.codigo).toBe('anticipo_invalido');
  });

  it('el pago deja la entrega marcada por quien pagó', async () => {
    const respuesta = await registrar({ constancia: 'huella' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const [entrega] = await comoPropietario<{ forma: string; monto: string; constancia: string; marcada: boolean }>(
      `select forma, monto, constancia, entregado_en is not null as marcada
         from planilla.entregas_de_anticipos where descuento_id = $1`,
      [respuesta.cuerpo.descuento.id],
    );
    expect(entrega).toEqual({ forma: 'efectivo_sin_banco', monto: '300.00', constancia: 'huella', marcada: true });
  });

  it('la base no acepta un anticipo pagado en efectivo sin su entrega', async () => {
    const { cuerpo } = await registrar({ constancia: 'firma' });

    const sinEntrega = comoPropietario(
      `insert into planilla.descuentos_programados (empresa_id, cuenta_id, trabajador_id, localidad_id,
         grupo_de_pago_id, concepto_id, clase, forma, cuota, monto_total, fecha_de_inicio, autorizacion_escrita,
         forma_de_pago, pagador, fecha_de_pago, periodos_minimos_del_plan)
       select empresa_id, cuenta_id, trabajador_id, localidad_id, grupo_de_pago_id, concepto_id, clase, forma, cuota,
         monto_total, fecha_de_inicio, autorizacion_escrita, forma_de_pago, pagador, fecha_de_pago,
         periodos_minimos_del_plan
         from planilla.descuentos_programados where id = $1`,
      [cuerpo.descuento.id],
    );

    await expect(sinEntrega).rejects.toThrow('anticipo_sin_entrega');
  });
});
