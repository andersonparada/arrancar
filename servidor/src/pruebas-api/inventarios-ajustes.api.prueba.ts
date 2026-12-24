/**
 * Ajustes de faltantes y sobrantes (INV-9): registrar, aprobar por otra persona, rechazar y anular, el IVA según el
 * régimen, la aprobación apagada y los sobrantes. Los permisos, las bodegas y la concurrencia, en el archivo de permisos.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularAjuste,
  aprobarAjuste,
  fijarRegimenDeIva,
  fijarVariable,
  rechazarAjuste,
  prepararAjustes,
  registrarAjuste,
} from './soporte/escenario-de-ajustes.js';
import type { EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { existenciasPorBodega } from './soporte/escenario-de-traslados.js';

const entorno = usarEntornoApi();
const aprobados: Array<Record<string, any>> = [];
let e: EscenarioDeKardex;
let aprobador: ClienteApi;
let soloRegistra: ClienteApi;

const propietario = () => e.cuenta.propietario;
const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const existencia = async (bodegaId = e.bodegaId) => (await existenciasPorBodega(propietario(), e.articuloId))[bodegaId];

const ajusteDe = (cantidad: string, cambios: Record<string, unknown> = {}) =>
  registrarAjuste(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    lineas: [{ articuloId: e.articuloId, cantidad, ...cambios }],
  });

const auditoria = (accion: string, registroId: string) =>
  comoPropietario<{ anterior: { estado: string }; motivo: string | null }>(
    "select anterior, motivo from core.auditoria where recurso = 'inventarios.ajustes' and accion = $1 and registro_id = $2",
    [accion, registroId],
  );

beforeAll(async () => {
  busEventos.suscribir('inventarios.ajuste_aprobado', (datos) => {
    aprobados.push(datos);
  });
  ({ e, aprobador, soloRegistra } = await prepararAjustes(entorno, 'ajustes'));
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('registrar y aprobar un faltante', () => {
  let ajusteId: string;

  it('nace por aprobar, numerado, y no mueve el inventario ni publica nada', async () => {
    const registrado = await ajusteDe('-10');

    expect(registrado.estado).toBe(201);
    expect(registrado.cuerpo).toMatchObject({ numero: 1, estado: 'por_aprobar', documentoId: null });
    expect(registrado.cuerpo.lineas[0]).toMatchObject({ cantidad: '-10.0000', causa: 'sin_causa_exceptuada' });
    expect(await existencia()).toBe('100.0000');
    expect(aprobados).toEqual([]);
    ajusteId = registrado.cuerpo.id;
  });

  it('quien lo registró no lo aprueba (segregación de funciones)', async () => {
    const respuesta = await aprobarAjuste(propietario(), ajusteId);

    expect(respuesta.estado).toBe(422);
    expect(codigo(respuesta)).toBe('aprobar_lo_propio');
    expect(await existencia()).toBe('100.0000');
  });

  it('otra persona lo aprueba: crea el documento al costo del método, mueve la existencia y publica el evento', async () => {
    const respuesta = await aprobarAjuste(aprobador, ajusteId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'aprobado', requiereFactura: true });
    expect(respuesta.cuerpo.lineas[0]).toMatchObject({ costoTotal: '20.00', requiereFactura: true });
    expect(await existencia()).toBe('90.0000');
    const documento = (await propietario().get(`/api/inventarios/documentos/${respuesta.cuerpo.documentoId}`)).cuerpo;
    expect(documento).toMatchObject({ clase: 'ajuste', numero: 1, ajusteId, costoTotal: '20.00' });
    expect(aprobados.find((evento) => evento.ajusteId === ajusteId)).toMatchObject({
      empresaId: e.cuenta.empresaId,
      numeroDeAjuste: 1,
      renglones: [{ causa: 'sin_causa_exceptuada', requiereFactura: true, costoCentavos: 2000 }],
    });
    const [auditado] = await auditoria('autorizar', ajusteId);
    expect(auditado!.anterior.estado).toBe('por_aprobar');
  });

  it('no se aprueba dos veces', async () => {
    const respuesta = await aprobarAjuste(aprobador, ajusteId);

    expect(codigo(respuesta)).toBe('ajuste_no_por_aprobar');
    expect(await existencia()).toBe('90.0000');
  });

  it('se anula con motivo: devuelve la existencia, anula el documento y deja la auditoría', async () => {
    const respuesta = await anularAjuste(aprobador, ajusteId, 'Se contó mal');

    expect(respuesta.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se contó mal' });
    expect(await existencia()).toBe('100.0000');
    const documento = (await propietario().get(`/api/inventarios/documentos/${respuesta.cuerpo.documentoId}`)).cuerpo;
    expect(documento.estado).toBe('anulado');
    const [auditado] = await auditoria('anular', ajusteId);
    expect(auditado).toMatchObject({ motivo: 'Se contó mal', anterior: { estado: 'aprobado' } });
    expect(codigo(await anularAjuste(aprobador, ajusteId))).toBe('ajuste_no_aprobado');
  });
});

describe('rechazar', () => {
  it('lo rechaza con su motivo, sin mover nada, y ya no se aprueba', async () => {
    const registrado = (await ajusteDe('-5')).cuerpo;

    const rechazado = await rechazarAjuste(aprobador, registrado.id, 'Ya estaba contado');

    expect(rechazado.cuerpo).toMatchObject({ estado: 'rechazado', motivoDeRechazo: 'Ya estaba contado' });
    expect(await existencia()).toBe('100.0000');
    expect(codigo(await aprobarAjuste(aprobador, registrado.id))).toBe('ajuste_no_por_aprobar');
    expect(codigo(await anularAjuste(aprobador, registrado.id))).toBe('ajuste_no_aprobado');
    expect((await auditoria('descartar', registrado.id))[0]!.motivo).toBe('Ya estaba contado');
  });

  it('exige el motivo', async () => {
    const registrado = (await ajusteDe('-5')).cuerpo;

    expect((await rechazarAjuste(aprobador, registrado.id, '  ')).estado).toBe(400);
  });
});

describe('el IVA del faltante según el régimen de la empresa (V-3)', () => {
  it('con un régimen sin débito no exige factura', async () => {
    await fijarRegimenDeIva(e, 'pequeno_contribuyente');
    const registrado = (await ajusteDe('-1')).cuerpo;

    const aprobado = await aprobarAjuste(aprobador, registrado.id);

    expect(aprobado.cuerpo).toMatchObject({ estado: 'aprobado', requiereFactura: false });
    await fijarRegimenDeIva(e, 'general');
    await anularAjuste(aprobador, registrado.id);
  });

  it('un faltante exceptuado sin soporte avisa al registrar y, al aprobar, que lleva factura', async () => {
    const registrado = await ajusteDe('-1', { causa: 'robo_o_hurto' });
    const aprobado = await aprobarAjuste(aprobador, registrado.cuerpo.id);

    expect(registrado.cuerpo.avisos).toEqual([expect.stringContaining('Para quedar «con soporte»')]);
    expect(aprobado.cuerpo.avisos).toEqual([expect.stringContaining('completar el soporte después no quita la marca')]);
    await anularAjuste(aprobador, registrado.cuerpo.id);
  });
});

describe('sobrantes (V-5)', () => {
  it('entran al promedio vigente y el evento lleva el destino del sobrante de la empresa', async () => {
    const registrado = (await ajusteDe('10')).cuerpo;

    const aprobado = await aprobarAjuste(aprobador, registrado.id);

    expect(aprobado.cuerpo.lineas[0]).toMatchObject({ costoTotal: '20.00', requiereFactura: false });
    expect(await existencia()).toBe('110.0000');
    expect(aprobados.find((evento) => evento.ajusteId === registrado.id)!.renglones[0]).toMatchObject({
      causa: 'sobrante',
      destinoDelSobrante: 'otros_ingresos',
    });
    await anularAjuste(aprobador, registrado.id);
  });

  it('con referencia no guarda el costo escrito, que al aprobar se ignoraría (3C4)', async () => {
    const referencia = await propietario().get(
      `/api/inventarios/ajustes/costo-de-referencia?articuloId=${e.articuloId}&fecha=2026-03-05`,
    );
    const registrado = (await ajusteDe('1.05', { costoTotal: '0.50' })).cuerpo;

    expect(referencia.cuerpo).toEqual({ hayReferencia: true });
    expect(registrado.lineas[0].costoTotal).toBeNull();
    await rechazarAjuste(aprobador, registrado.id, 'Solo era la prueba');
  });

  it('una línea con la causa que no corresponde a su signo se rechaza', async () => {
    const respuesta = await ajusteDe('10', { causa: 'robo_o_hurto' });

    expect(respuesta.estado).toBe(400);
    expect(codigo(respuesta)).toBe('ajuste_invalido');
  });
});

describe('la aprobación apagada', () => {
  it('registrar aprueba en el mismo paso, y quien registra necesita también el permiso de aprobar', async () => {
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.requiere_aprobacion', valor: false });

    const aprobado = await ajusteDe('-2');
    const sinPermiso = await registrarAjuste(soloRegistra, {
      bodegaId: e.bodegaId,
      fecha: '2026-03-05',
      lineas: [{ articuloId: e.articuloId, cantidad: '-1' }],
    });

    expect(aprobado.cuerpo.estado).toBe('aprobado');
    expect(await existencia()).toBe('98.0000');
    expect(sinPermiso.estado).toBe(403);
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.requiere_aprobacion', valor: null });
    await anularAjuste(aprobador, aprobado.cuerpo.id);
  });

  it('un faltante de causa exceptuada queda por aprobar hasta tener su soporte', async () => {
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.requiere_aprobacion', valor: false });

    const robo = await ajusteDe('-1', { causa: 'robo_o_hurto' });
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.requiere_aprobacion', valor: null });

    expect(robo.estado).toBe(201);
    expect(robo.cuerpo.estado).toBe('por_aprobar');
    expect(await existencia()).toBe('100.0000');
  });

  it('apagarla sin motivo se rechaza; los cambios quedan en la auditoría permanente', async () => {
    const sinMotivo = await entorno.soporte.put('/api/configuracion/inventarios.ajustes.requiere_aprobacion', {
      nivel: 'empresa',
      valor: false,
    });
    const auditados = await comoPropietario(
      `select a.motivo from core.auditoria a join core.recursos_de_auditoria_permanente p using (recurso)
        where a.recurso = 'inventarios.configuracion' and a.empresa_id = $1`,
      [e.cuenta.empresaId],
    );

    expect(codigo(sinMotivo)).toBe('motivo_de_configuracion_requerido');
    expect(auditados.length).toBeGreaterThan(0);
  });

  it('con aprobar_lo_propio activo quien registró puede aprobar', async () => {
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.aprobar_lo_propio', valor: true });
    const registrado = (await ajusteDe('-1')).cuerpo;

    expect((await aprobarAjuste(propietario(), registrado.id)).cuerpo.estado).toBe('aprobado');
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.aprobar_lo_propio', valor: null });
    await anularAjuste(aprobador, registrado.id);
  });
});
