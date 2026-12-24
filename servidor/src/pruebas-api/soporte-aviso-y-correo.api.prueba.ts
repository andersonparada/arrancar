/**
 * SOP-1c: «Entendido» no hace desaparecer el aviso dentro de su plazo, y el correo nunca impide cambiar una contraseña.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { sembrarCorreo } from './soporte/correos-de-prueba.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { NUEVA, darDeAlta, entrar, estrenar, ponerPorSoporte, TEMPORAL, type Alta } from './soporte/fin-del-alta.js';

const entorno = usarEntornoApi();
const CORREO = 'duena@avisos.test';

async function recuperarYEntrar(alta: Alta, usuario: string): Promise<ClienteApi> {
  const recuperada = await ponerPorSoporte(entorno, alta, alta.propietarioId);
  expect(recuperada.estado, JSON.stringify(recuperada.cuerpo)).toBe(204);
  const cliente = await entrar(entorno, usuario, TEMPORAL);
  const cambio = await cliente.put('/api/sesion/contrasena', { contrasena: NUEVA, contrasenaActual: TEMPORAL });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
  return entrar(entorno, usuario, NUEVA);
}

const avisosDe = async (cliente: ClienteApi) => (await cliente.get('/api/sesion/avisos')).cuerpo.avisos;

/** Lleva 31 días atrás la columna en los avisos que la tienen; el disparador se aparta para poder escribirla. */
async function envejecer({ cuentaId }: Alta, columna: 'ocurrido_en' | 'entendido_en'): Promise<void> {
  const disparador = 'trigger proteger_aviso_de_la_cuenta';
  await comoPropietario(`alter table core.avisos_de_la_cuenta disable ${disparador}`, []);
  await comoPropietario(
    `update core.avisos_de_la_cuenta set ${columna} = now() - interval '31 days'
      where cuenta_id = $1 and ${columna} is not null`,
    [cuentaId],
  );
  await comoPropietario(`alter table core.avisos_de_la_cuenta enable ${disparador}`, []);
}

describe('quien entra como el recuperado y marca «Entendido»', () => {
  let alta: Alta;
  let comoRecuperado: ClienteApi;

  beforeAll(async () => {
    alta = await darDeAlta(entorno, 'Solitaria', 'duenasolitaria');
    await estrenar(entorno, 'duenasolitaria');
    comoRecuperado = await recuperarYEntrar(alta, 'duenasolitaria');
  });

  it('no hace desaparecer el aviso: queda dicho cuándo se marcó', async () => {
    const [aviso] = await avisosDe(comoRecuperado);
    expect(aviso).toMatchObject({ suceso: 'recuperacion', entendidoEn: null });

    expect((await comoRecuperado.post(`/api/sesion/avisos/${aviso.id}/entendido`)).estado).toBe(204);

    const despues = await avisosDe(await entrar(entorno, 'duenasolitaria', NUEVA));
    expect(despues.find((uno: { id: string }) => uno.id === aviso.id).entendidoEn).not.toBeNull();
  });

  it('el plazo cuenta desde que se marcó: un suceso de hace 31 días marcado hoy sigue a la vista', async () => {
    await envejecer(alta, 'ocurrido_en');

    const quedan = await avisosDe(comoRecuperado);

    expect(quedan.filter((uno: { entendidoEn: unknown }) => uno.entendidoEn)).toHaveLength(1);
  });

  it('marcado hace 31 días ya no se muestra, y el que nadie marcó sigue', async () => {
    const [marcado] = (await avisosDe(comoRecuperado)).filter((uno: { entendidoEn: unknown }) => uno.entendidoEn);
    await envejecer(alta, 'entendido_en');

    const quedan = await avisosDe(comoRecuperado);

    expect(quedan.map((uno: { id: string }) => uno.id)).not.toContain(marcado.id);
    expect(quedan.map((uno: { suceso: string }) => uno.suceso)).toContain('fin_del_alta');
  });
});

describe('con el cupo de correos agotado', () => {
  it('soporte recupera igual, el propietario cambia la temporal y la auditoría dice que no se avisó', async () => {
    const alta = await darDeAlta(entorno, 'Sincupo', 'duenasincupo');
    const propietario = await estrenar(entorno, 'duenasincupo');
    expect((await propietario.patch(`/api/usuarios/${alta.propietarioId}`, { correo: CORREO })).estado).toBeLessThan(
      300,
    );
    const { cuentaId, empresaId } = alta;
    for (let i = 0; i < 20; i++) await sembrarCorreo({ cuentaId, empresaId, direccion: CORREO, estado: 'enviado' });

    await recuperarYEntrar(alta, 'duenasincupo');

    const [entrada] = await comoPropietario<{ anterior: { avisadoPorCorreo: boolean } }>(
      `select anterior from core.auditoria
        where empresa_id = $1 and registro_id = $2 and anterior->>'recuperacion' = 'true'`,
      [empresaId, alta.propietarioId],
    );
    expect(entrada!.anterior.avisadoPorCorreo).toBe(false);
  });
});
