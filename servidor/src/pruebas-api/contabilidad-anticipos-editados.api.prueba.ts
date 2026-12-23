/**
 * Editar el monto de un anticipo ya informado a Contabilidad (PL-CT, §34): bajarlo condona la diferencia, que queda como
 * hecho pendiente visible sin mover la cuenta por cobrar; subirlo se rechaza (el dinero nuevo es otro anticipo); y un
 * anticipo descontado por completo deja al trabajador en cero en esa cuenta.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, partidasDelOrigen, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { crearDescuento, planillaConDias } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;
let semana = 0;

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  contabilidad = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Anticipos editados',
    usuario: 'anticiposeditados',
  });
  const { cuenta, enlazar } = contabilidad;
  const caja = await crearCuentaDeDetalle(cuenta.propietario, { codigo: '1.8', nombre: 'Caja de planilla' });
  await enlazar('caja_general_de_planilla', null, caja);
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
  // Con `solo_avisar` la condonación queda pendiente; con el ingreso afecto saldría en la planilla (§37.15, A1).
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.tratamiento_de_condonacion',
    valor: 'solo_avisar',
  });
});

const anticipoDe = (cambios: Record<string, unknown> = {}) => ({
  trabajadorId: contabilidad.escenario.trabajadorId,
  clase: 'anticipo',
  forma: 'cuota',
  cuota: '100.00',
  montoTotal: '300.00',
  fechaDeInicio: '2026-03-02',
  autorizacionEscrita: true,
  ...cambios,
});

const hechoDe = async (descuentoId: string) =>
  (
    await comoPropietario<{ estado: string; codigo: string | null; detalle: string | null }>(
      `select h.estado, h.error_codigo as codigo, h.error_detalle as detalle
         from contabilidad.hechos h join core.registro_de_eventos e on e.id = h.evento_id
        where e.nombre = 'planilla.condonacion_registrada' and e.datos->>'descuentoId' = $1`,
      [descuentoId],
    )
  )[0];

const saldoDelTrabajador = async (): Promise<number> => {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and l.tercero_id = $2 and p.estado = 'contabilizada'`,
    [contabilidad.cuentas.porCobrar, contabilidad.escenario.terceroId],
  );
  return Number(fila!.saldo);
};

/** Va primero: los demás anticipos de este archivo también se descuentan en esas planillas. */
describe('un anticipo descontado por completo', () => {
  it('deja al trabajador en cero en cuentas por cobrar a empleados', async () => {
    const { cuenta, escenario, aprobador } = contabilidad;
    const antes = await saldoDelTrabajador();
    await crearDescuento(cuenta.propietario, anticipoDe({ fechaDeInicio: '2026-05-25' }));
    // El anticipo cargado como saldo no publica salida: su saldo ya está en la apertura (§37.23, punto 1).
    expect(await saldoDelTrabajador()).toBe(antes);

    for (let veces = 0; veces < 3; veces++) {
      const planillaId = await planillaConDias(cuenta, { escenario, semana: 12 + semana++ });
      await cuenta.propietario.post(`/api/planilla/planillas/${planillaId}/calcular`, {});
      const aprobada = await aprobador.post(`/api/planilla/planillas/${planillaId}/aprobar`, {
        motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
      });
      expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    }

    expect(await saldoDelTrabajador()).toBe(antes - 30_000);
  });
});

describe('editar el monto de un anticipo ya informado', () => {
  it('bajarlo deja la condonación de la diferencia como hecho pendiente y la cuenta por cobrar no se mueve', async () => {
    const { cuenta } = contabilidad;
    const { id } = await crearDescuento(cuenta.propietario, anticipoDe());
    const porCobrar = await saldoDeLaCuenta(contabilidad.cuentas.porCobrar);

    const editado = await cuenta.propietario.put(`/api/planilla/descuentos/${id}`, {
      ...anticipoDe({ montoTotal: '200.00', cuota: '50.00' }),
      motivo: 'El trabajador devolvió parte del vale',
    });

    expect(editado.estado, JSON.stringify(editado.cuerpo)).toBe(200);
    const hecho = await hechoDe(id);
    expect(hecho).toMatchObject({ estado: 'con_error', codigo: 'condonacion_de_anticipo_pendiente' });
    expect(hecho?.detalle).toContain('Condonación de anticipo pendiente de tratamiento');
    expect(hecho?.detalle).not.toContain('100.00');
    expect(await saldoDeLaCuenta(contabilidad.cuentas.porCobrar)).toBe(porCobrar);
    expect(await partidasDelOrigen('planilla.anticipos', id)).toBe(0);
  });

  it('subirlo responde 422 anticipo_informado_no_sube y el anticipo queda como estaba', async () => {
    const { cuenta } = contabilidad;
    const { id } = await crearDescuento(cuenta.propietario, anticipoDe());

    const respuesta = await cuenta.propietario.put(
      `/api/planilla/descuentos/${id}`,
      anticipoDe({ montoTotal: '400.00' }),
    );

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('anticipo_informado_no_sube');
    expect((await cuenta.propietario.get(`/api/planilla/descuentos/${id}`)).cuerpo.montoTotal).toBe('300.00');
    expect(await hechoDe(id)).toBeUndefined();
  });

  it('la cuota, el porcentaje y la fecha de inicio siguen editables sin informar nada', async () => {
    const { cuenta } = contabilidad;
    const { id } = await crearDescuento(cuenta.propietario, anticipoDe());

    const respuesta = await cuenta.propietario.put(
      `/api/planilla/descuentos/${id}`,
      anticipoDe({ cuota: '150.00', fechaDeInicio: '2026-03-09' }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await hechoDe(id)).toBeUndefined();
  });
});
