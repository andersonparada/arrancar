/**
 * Saldos iniciales de planilla (PL-13): la persona, la localidad y el grupo del saldo son copia de los de su relación, y
 * la base no deja desviarlos (llaves compuestas, §5.22 [S4]); al mover la relación, la copia se corrige sola.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let otroLugar: EscenarioDeTrabajadores;
let trabajador: { id: string };
let otraPersona: { id: string };
let relacionId: string;
let saldoId: string;

async function altaConSaldo(): Promise<{ id: string }> {
  const persona = await nuevaPersona(cuenta);
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId: persona }, { relacion: { fechaDeInicio: '2025-06-02' } }),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  return alta.cuerpo.trabajador;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Llaves saldos PL',
    usuario: 'propietariollavessaldos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  otroLugar = await prepararEscenario(cuenta);
  trabajador = await altaConSaldo();
  otraPersona = await altaConSaldo();
  await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, { fechaDeInicio: '2026-03-01' });
  const saldo = await cuenta.propietario.post('/api/planilla/saldos-iniciales', {
    trabajadorId: trabajador.id,
    provisionAguinaldo: '100.00',
    aguinaldoPendienteEnCeroConfirmado: true,
    bono14PendienteEnCeroConfirmado: true,
  });
  expect(saldo.estado, JSON.stringify(saldo.cuerpo)).toBe(201);
  saldoId = saldo.cuerpo.id;
  const [relacion] = await comoPropietario<{ relacion_id: string }>(
    'select relacion_id from planilla.saldos_iniciales where id = $1',
    [saldoId],
  );
  relacionId = relacion!.relacion_id;
});

const cambiarSaldo = (columna: string, valor: string) =>
  comoPropietario(`update planilla.saldos_iniciales set ${columna} = $1 where id = $2`, [valor, saldoId]);

describe('la copia de ubicación del saldo', () => {
  it('copia la localidad y el grupo de la relación al cargarlo', async () => {
    const [saldo] = await comoPropietario<{ localidad_id: string; grupo_de_pago_id: string }>(
      'select localidad_id, grupo_de_pago_id from planilla.saldos_iniciales where id = $1',
      [saldoId],
    );

    expect(saldo).toEqual({ localidad_id: escenario.localidadId, grupo_de_pago_id: escenario.grupoDePagoId });
  });

  it('la base rechaza otra localidad, otro grupo u otra persona que no sea la de la relación', async () => {
    await expect(cambiarSaldo('localidad_id', otroLugar.localidadId)).rejects.toThrow(/saldos_iniciales_relacion_fk/);
    await expect(cambiarSaldo('grupo_de_pago_id', otroLugar.grupoDePagoId)).rejects.toThrow(
      /saldos_iniciales_relacion_grupo_fk/,
    );
    await expect(cambiarSaldo('trabajador_id', otraPersona.id)).rejects.toThrow(/saldos_iniciales_relacion_fk/);
  });

  it('al mover la relación de localidad y de grupo, la copia del saldo la sigue', async () => {
    await comoPropietario(
      'update planilla.relaciones_laborales set localidad_id = $1, grupo_de_pago_id = $2 where id = $3',
      [otroLugar.localidadId, otroLugar.grupoDePagoId, relacionId],
    );

    const [saldo] = await comoPropietario<{ localidad_id: string; grupo_de_pago_id: string }>(
      'select localidad_id, grupo_de_pago_id from planilla.saldos_iniciales where id = $1',
      [saldoId],
    );
    expect(saldo).toEqual({ localidad_id: otroLugar.localidadId, grupo_de_pago_id: otroLugar.grupoDePagoId });
  });
});
