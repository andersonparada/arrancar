/**
 * Saldos iniciales de planilla (PL-13): al mover la fecha de inicio de la empresa no queda ningún saldo de una relación
 * que, al corte nuevo, aún no había empezado o ya había terminado (las dos cosas que CrearSaldoInicial rechaza).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { altaDeTrabajador, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let trabajadorId: string;
let relacionId: string;

const cambiarFecha = (fechaDeInicio: string) =>
  cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, { fechaDeInicio });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Saldos fecha',
    usuario: 'propietariosaldosfecha',
    modulos: ['terceros', 'planilla'],
  });
  const escenario = await prepararEscenario(cuenta);
  const terceroId = await nuevaPersona(cuenta);
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId }, { relacion: { fechaDeInicio: '2025-06-02' } }),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  trabajadorId = alta.cuerpo.trabajador.id;
  await cambiarFecha('2026-03-01');
  const saldo = await cuenta.propietario.post('/api/planilla/saldos-iniciales', {
    trabajadorId,
    ordinarioDesdeDic: '1000.00',
    aguinaldoPendienteEnCeroConfirmado: true,
    bono14PendienteEnCeroConfirmado: true,
  });
  expect(saldo.estado, JSON.stringify(saldo.cuerpo)).toBe(201);
  const [relacion] = await comoPropietario<{ id: string }>(
    'select id from planilla.relaciones_laborales where trabajador_id = $1',
    [trabajadorId],
  );
  relacionId = relacion!.id;
});

describe('cambiar la fecha de inicio con saldos de relaciones terminadas', () => {
  it('rechaza una fecha cuyo corte es posterior al fin de la relación, y la acepta si la relación sigue en el corte', async () => {
    await comoPropietario(
      "update planilla.relaciones_laborales set fecha_de_fin = '2026-04-10', causa_de_fin = 'renuncia' where id = $1",
      [relacionId],
    );

    const rechazada = await cambiarFecha('2026-06-01');
    const aceptada = await cambiarFecha('2026-04-10');

    expect(rechazada.estado, JSON.stringify(rechazada.cuerpo)).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('saldo_inicial_con_relacion_posterior');
    expect(aceptada.estado, JSON.stringify(aceptada.cuerpo)).toBe(200);
  });
});
