import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  consultar,
  documentoDePrueba,
  HOY,
  instalarDestinoFalso,
  prepararEscenario,
  RUTA_DOCUMENTOS,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeDocumentos;
let operador: Operador;
let anulador: ClienteApi;
let disputador: ClienteApi;

const propietario = () => escenario.cuenta.propietario;
const registrar = async (cambios: Record<string, unknown> = {}) => {
  const respuesta = await propietario().post(RUTA_DOCUMENTOS, documentoDePrueba(escenario, cambios));
  expect(respuesta.estado).toBe(201);
  return respuesta.cuerpo.documento.id as string;
};
const anularPorElEmisor = async (id: string) => {
  const anulada = await propietario().post(`${RUTA_DOCUMENTOS}/${id}/anular`, {
    causa: 'fel_anulada_por_el_emisor',
    motivo: 'El emisor anuló la FEL',
  });
  expect(anulada.estado).toBe(200);
};
const apertura = { motivo: 'Sí la pagamos', pruebaDePago: 'Cheque 1234 del Banco X' };
const disputas = (id: string) =>
  consultar<{ situacion: string; periodo_limite: string; origen: string; documento_nuevo_id: string | null }>(
    `select situacion, to_char(periodo_limite, 'YYYY-MM-DD') as periodo_limite, origen, documento_nuevo_id
     from libro_de_compras.disputas_de_anulacion where documento_id = $1 order by creado_en`,
    [id],
  );
const auditoria = (id: string) =>
  consultar<{ motivo: string }>(
    "select motivo from core.auditoria where recurso = 'libro-de-compras.documentos' and accion = 'corregir' and registro_id = $1 order by creado_en",
    [id],
  );

beforeAll(async () => {
  instalarDestinoFalso();
  escenario = await prepararEscenario(entorno, 'disputasdeanulacion');
  const [usuario] = await consultar<{ id: string }>('select id from core.usuarios where usuario = $1', [
    escenario.cuenta.usuario,
  ]);
  const { cuentaId, empresaId } = escenario.cuenta;
  operador = { usuarioId: usuario!.id, cuentaId, empresaId, esSuperacceso: false };
  const con = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, escenario.cuenta, { nombres, apellidos: 'Disputas', permisos });
  anulador = await con('Anulador', ['libro-de-compras.documentos.anular']);
  disputador = await con('Disputador', ['libro-de-compras.documentos.disputar']);
});

afterAll(() => vi.restoreAllMocks());

describe('abrir la disputa', () => {
  it('exige el permiso `disputar`: quien solo anula recibe 403', async () => {
    const id = await registrar();
    await anularPorElEmisor(id);

    const respuesta = await anulador.post(`${RUTA_DOCUMENTOS}/${id}/disputa`, apertura);

    expect(respuesta.estado).toBe(403);
    expect(await disputas(id)).toEqual([]);
  });

  it('marca el documento anulado con su último período con crédito, lo audita y no lo vuelve vigente', async () => {
    const id = await registrar();
    await anularPorElEmisor(id);

    const respuesta = await disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa`, apertura);

    const limite = `${new Date(`${HOY}T00:00:00Z`).getUTCFullYear()}`;
    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.periodoLimite).toMatch(new RegExp(`^${limite}|^${Number(limite) + 1}`));
    expect(await disputas(id)).toMatchObject([{ situacion: 'abierta', origen: 'libro-de-compras' }]);
    expect((await propietario().get(`${RUTA_DOCUMENTOS}/${id}`)).cuerpo.estado).toBe('anulado');
    expect((await auditoria(id)).map((fila) => fila.motivo)).toEqual([expect.stringContaining('Disputa abierta')]);
  });

  it('no se abre dos veces, ni sobre un vigente, ni sobre una anulación que no es del emisor', async () => {
    const vigente = await registrar();
    const porError = await registrar();
    await propietario().post(`${RUTA_DOCUMENTOS}/${porError}/anular`, { causa: 'error_de_captura', motivo: 'Prueba' });
    const disputada = await registrar();
    await anularPorElEmisor(disputada);
    await disputador.post(`${RUTA_DOCUMENTOS}/${disputada}/disputa`, apertura);

    const doble = await disputador.post(`${RUTA_DOCUMENTOS}/${disputada}/disputa`, apertura);
    const enVigente = await disputador.post(`${RUTA_DOCUMENTOS}/${vigente}/disputa`, apertura);
    const enError = await disputador.post(`${RUTA_DOCUMENTOS}/${porError}/disputa`, apertura);

    expect(doble.cuerpo.error.codigo).toBe('disputa_ya_abierta');
    expect(enVigente.cuerpo.error.codigo).toBe('documento_no_disputable');
    expect(enError.cuerpo.error.codigo).toBe('documento_no_disputable');
  });

  it('pide el motivo y la prueba de pago, de hasta 300 caracteres', async () => {
    const id = await registrar();
    await anularPorElEmisor(id);

    const sinPrueba = await disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa`, { motivo: 'x', pruebaDePago: ' ' });
    const larga = await disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa`, { ...apertura, motivo: 'x'.repeat(301) });

    expect(sinPrueba.estado).toBe(400);
    expect(larga.cuerpo.error.codigo).toBe('texto_de_disputa_invalido');
  });
});

describe('cerrar la disputa', () => {
  it('se retira con motivo, queda en la historia y se puede abrir otra', async () => {
    const id = await registrar();
    await anularPorElEmisor(id);
    await disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa`, apertura);

    const retirada = await disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa/retirar`, { motivo: 'No prosperó' });
    const otraVez = await disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa`, apertura);

    expect(retirada.estado).toBe(200);
    expect(otraVez.estado).toBe(200);
    expect((await disputas(id)).map((fila) => fila.situacion)).toEqual(['retirada', 'abierta']);
    const sinDisputa = await registrar();
    await anularPorElEmisor(sinDisputa);
    const noAbierta = await disputador.post(`${RUTA_DOCUMENTOS}/${sinDisputa}/disputa/retirar`, { motivo: 'x' });
    expect(noAbierta.cuerpo.error.codigo).toBe('disputa_no_abierta');
  });

  it('se aclara con la FEL nueva vigente del mismo proveedor, y esa FEL no aclara otra disputa', async () => {
    const id = await registrar();
    await anularPorElEmisor(id);
    await disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa`, apertura);
    const nuevo = await registrar();

    const aclarada = await disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa/aclarar`, {
      motivo: 'El emisor dio otra FEL',
      documentoNuevoId: nuevo,
    });

    expect(aclarada.estado).toBe(200);
    expect(await disputas(id)).toMatchObject([{ situacion: 'aclarada', documento_nuevo_id: nuevo }]);
    const otro = await registrar();
    await anularPorElEmisor(otro);
    await disputador.post(`${RUTA_DOCUMENTOS}/${otro}/disputa`, apertura);
    const repetida = await disputador.post(`${RUTA_DOCUMENTOS}/${otro}/disputa/aclarar`, {
      motivo: 'x',
      documentoNuevoId: nuevo,
    });
    expect(repetida.cuerpo.error.codigo).toBe('documento_nuevo_no_aclara');
  });

  it('un documento anulado, una nota o uno que no existe no aclaran', async () => {
    const id = await registrar();
    await anularPorElEmisor(id);
    await disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa`, apertura);
    const anulado = await registrar();
    await anularPorElEmisor(anulado);
    const aclarar = (documentoNuevoId: string) =>
      disputador.post(`${RUTA_DOCUMENTOS}/${id}/disputa/aclarar`, { motivo: 'x', documentoNuevoId });

    expect((await aclarar(anulado)).cuerpo.error.codigo).toBe('documento_nuevo_no_aclara');
    expect((await aclarar(crypto.randomUUID())).estado).toBe(404);
    expect((await disputas(id))[0]!.situacion).toBe('abierta');
  });
});

describe('órdenes que manda el destino', () => {
  it('abrir y retirar por orden guardan el origen y devuelven el período límite', async () => {
    const id = await registrar();
    await anularPorElEmisor(id);

    const abierta = await mediador.enviar(operador, 'libro-de-compras.abrir_disputa', {
      documentoId: id,
      ...apertura,
      origen: 'caja-chica',
    });
    await mediador.enviar(operador, 'libro-de-compras.cerrar_disputa', {
      documentoId: id,
      resultado: 'retirada',
      motivo: 'Se resolvió',
      origen: 'caja-chica',
    });

    expect(abierta.periodoLimite).toMatch(/^\d{4}-\d{2}-01$/);
    expect(await disputas(id)).toMatchObject([{ situacion: 'retirada', origen: 'caja-chica' }]);
  });

  it('la llave de la base impide disputar lo que el emisor no anuló', async () => {
    const id = await registrar();

    await expect(
      consultar(
        `insert into libro_de_compras.disputas_de_anulacion (empresa_id, documento_id, motivo, prueba_de_pago, periodo_limite)
         values ($1, $2, 'x', 'y', date_trunc('month', now())::date)`,
        [escenario.cuenta.empresaId, id],
      ),
    ).rejects.toThrow();
  });
});
