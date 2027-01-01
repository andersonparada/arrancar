/**
 * FEL-C18C: la nota rechazada en un mes ya declarado, y lo que se avisa de las que nadie ha decidido al declarar, al
 * cerrar la conexión y al apagar el módulo. Una cadena con dos rechazos cuenta una vez.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CONEXIONES } from './facturacion-fel.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { declarar, detalleDe } from './soporte/escenario-de-periodos.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import { certificadaDe, rechazarEnLaSat } from './ventas-con-aceptacion.soporte.js';
import { sinSegundaPersonaEnLasRebajas, type EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { notasDe, usarNotasDeVentaCertificada } from './ventas-notas-de-venta.soporte.js';
import { atrasarUnMes, MES_ANTERIOR } from './ventas-rechazada-de-otro-mes.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const certificadas = usarNotasDeVentaCertificada(entorno);
const { dueno, nota, venderANit } = certificadas;

let e: EscenarioConCertificador;
let motor: ReturnType<typeof certificadas.motorNuevo>;

beforeAll(async () => {
  certificadas.motorNuevo();
  e = await certificadas.preparar('notassindecidir');
  await sinSegundaPersonaEnLasRebajas(entorno, e.cuenta.empresaId);
  await darPorEntregadas();
  motor = certificadas.motorNuevo();
});

const rechazadasDe = (ventaId: string) => `${VENTAS}/${ventaId}/notas-rechazadas`;
const primeraDe = async (ventaId: string) => (await dueno().get(rechazadasDe(ventaId))).cuerpo[0];

async function conRebajaCertificada() {
  const venta = await venderANit();
  const pedida = await dueno().post(notasDe(venta.id), await nota(venta.id, { clase: 'rebaja', monto: '112.00' }));
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
  await trabajar(motor);
  return { ventaId: venta.id, notaId: pedida.cuerpo.id as string };
}

const avisoAlApagar = async (): Promise<string> => {
  const { cuerpo } = await entorno.soporte.get(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos`);
  const modulo = (cuerpo as { clave: string; avisoAlDesactivar: string | null }[]).find(
    (uno) => uno.clave === 'facturacion-fel',
  );
  return modulo!.avisoAlDesactivar ?? '';
};

const sinDecidirEnLaConexion = async (): Promise<number> => {
  const { cuerpo } = await dueno().get(CONEXIONES);
  return (cuerpo as { id: string; notasSinDecidir: number }[]).find((una) => una.id === e.conexionId)!.notasSinDecidir;
};

const avisoAlDeclarar = async (periodo: string) => {
  const { revision } = await detalleDe(e.cuenta.propietario, periodo);
  return (revision as { codigo: string; cantidad?: number }[]).filter(
    (aviso) => aviso.codigo === 'notas_rechazadas_sin_decidir',
  );
};

describe('las notas rechazadas que nadie ha decidido', () => {
  let ventaId: string;

  it('sin ninguna no se avisa nada', async () => {
    expect(await avisoAlApagar()).not.toContain('sin decidir');
    expect(await sinDecidirEnLaConexion()).toBe(0);
    expect(await avisoAlDeclarar(HOY)).toEqual([]);
  });

  it('una cadena con dos rechazos cuenta una vez en todos los avisos', async () => {
    const datos = await conRebajaCertificada();
    ventaId = datos.ventaId;
    await rechazarEnLaSat(e, (await certificadaDe(datos.notaId)).id);
    const ruta = `${rechazadasDe(ventaId)}/${(await primeraDe(ventaId)).id}/emitir`;
    expect((await dueno().post(ruta, {})).estado).toBe(204);
    await trabajar(motor);
    await rechazarEnLaSat(e, (await certificadaDe(datos.notaId)).id);

    expect(await avisoAlDeclarar(HOY)).toEqual([expect.objectContaining({ cantidad: 1 })]);
    expect(await sinDecidirEnLaConexion()).toBe(1);
    expect(await avisoAlApagar()).toContain('Hay 1 nota que la SAT rechazó sin decidir');
  });

  it('decidida, deja de avisarse', async () => {
    const pendiente = await primeraDe(ventaId);
    const decision = { decision: 'mantener', motivo: 'Se respeta el descuento' };
    const decidida = await dueno().post(`${rechazadasDe(ventaId)}/${pendiente.id}/decidir`, decision);
    expect(decidida.estado, JSON.stringify(decidida.cuerpo)).toBe(204);

    expect(await sinDecidirEnLaConexion()).toBe(0);
    expect(await avisoAlApagar()).not.toContain('sin decidir');
    expect(await avisoAlDeclarar(HOY)).toEqual([]);
  });
});

/** La venta y su nota, como si fueran del mes pasado. */
async function atrasarConSuNota(ventaId: string, notaId: string) {
  await atrasarUnMes(ventaId);
  const certificacion = `select certificacion_id from cuentas_por_cobrar.notas_de_venta where id = '${notaId}'`;
  await comoPropietario(
    `set session_replication_role = replica;
     update libro_de_ventas.documentos set fecha_emision = '${MES_ANTERIOR}', periodo = '${MES_ANTERIOR}' where id =
       (select documento_de_libro_id from cuentas_por_cobrar.certificaciones_fel where id = (${certificacion}));
     update cuentas_por_cobrar.certificaciones_fel set fecha_de_emision = '${MES_ANTERIOR}',
       emitido_en = '${MES_ANTERIOR}T12:00:00-06:00', certificado_en = '${MES_ANTERIOR}T12:00:00-06:00' where id = (${certificacion});`,
    [],
  );
}

const notaEnElLibro = async (notaId: string) => {
  const [fila] = await comoPropietario<{ estado: string; periodo: string }>(
    `select d.estado, d.periodo::text as periodo from cuentas_por_cobrar.notas_de_venta n
       join cuentas_por_cobrar.certificaciones_fel c on c.id = n.certificacion_id
       join libro_de_ventas.documentos d on d.id = c.documento_de_libro_id
      where n.id = $1`,
    [notaId],
  );
  return fila!;
};

describe('el rechazo de una nota de un mes ya declarado', () => {
  it('no rebaja solo; al decidir se asienta en su mes y quien decide ve lo que debe revisar', async () => {
    const { ventaId, notaId } = await conRebajaCertificada();
    await atrasarConSuNota(ventaId, notaId);
    const declarada = await declarar(e.cuenta.propietario, MES_ANTERIOR, { motivo: 'Lo reviso con el contador' });
    expect(declarada.estado, JSON.stringify(declarada.cuerpo)).toBeLessThan(300);

    await rechazarEnLaSat(e, (await certificadaDe(notaId)).id);

    const pendiente = await primeraDe(ventaId);
    expect(pendiente).toMatchObject({ faltaConfirmarElMes: true, puedeEmitirOtra: false, avisos: [] });
    expect(await notaEnElLibro(notaId)).toEqual({ estado: 'vigente', periodo: MES_ANTERIOR });

    const decision = { decision: 'mantener', motivo: 'Se rectifica con el contador' };
    const decidida = await dueno().post(`${rechazadasDe(ventaId)}/${pendiente.id}/decidir`, decision);

    expect(decidida.estado, JSON.stringify(decidida.cuerpo)).toBe(204);
    expect(await notaEnElLibro(notaId)).toEqual({ estado: 'anulado', periodo: MES_ANTERIOR });
    const despues = await primeraDe(ventaId);
    expect(despues.faltaConfirmarElMes).toBe(false);
    expect(despues.avisos.join(' ')).toContain('ya se declaró');
  });
});
