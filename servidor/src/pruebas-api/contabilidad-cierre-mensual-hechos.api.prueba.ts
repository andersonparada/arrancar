import { beforeAll, describe, expect, it } from 'vitest';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import {
  ORIGEN_DE_DOCUMENTOS,
  RUTA_DE_PARTIDAS,
  enlazarRol,
  prepararEscenarioDeHechos,
  type EscenarioDeHechos,
} from './soporte/escenario-de-hechos-api.js';
import { cerrarMes, deMes, revisar } from './soporte/escenario-de-cierre-mensual.js';

const entorno = usarEntornoApi();
const ENERO = '2026-01-15';
let escenario: EscenarioDeHechos;
let documentos: DocumentosPorPagarDePrueba;

const propietario = () => escenario.cuenta.propietario;
const partidasDe = async (documentoId: string) =>
  (await propietario().get(`${RUTA_DE_PARTIDAS}?origenModulo=${ORIGEN_DE_DOCUMENTOS}&origenDocumentoId=${documentoId}`))
    .cuerpo.elementos;

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'cierrehechos');
  documentos = new DocumentosPorPagarDePrueba(escenario, ENERO);
});

describe('revisar reprocesa antes de armar la lista', () => {
  it('un hecho con error pide motivo; al enlazar lo que faltaba, revisar lo contabiliza solo', async () => {
    const [enlaceDelIva] = await consultar<{ id: string }>(
      `select id from contabilidad.enlaces where empresa_id = $1 and rol = 'iva_credito_fiscal'`,
      [escenario.cuenta.empresaId],
    );
    await propietario().delete(`/api/contabilidad/enlaces/${enlaceDelIva!.id}`);
    const id = await documentos.registrar({ fechaRecepcion: ENERO });
    expect(await partidasDe(id)).toHaveLength(0);

    const conError = await revisar(propietario(), 1);

    expect(conError.exigeMotivo).toBe(true);
    expect(conError.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'hechos_sin_partida', nivel: 'pide_motivo' }),
    );
    const sinMotivo = await cerrarMes(propietario(), 1);
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_cierre_requerido');

    await enlazarRol(escenario, { rol: 'iva_credito_fiscal', llave: null, cuentaId: escenario.cuentas.iva });
    const resuelta = await revisar(propietario(), 1);

    expect(resuelta.reproceso).toMatchObject({ contabilizados: 1, conError: 0 });
    expect(resuelta.exigeMotivo).toBe(false);
    expect(await partidasDe(id)).toHaveLength(1);
  });

  it('la huella cambia si algo cambia entre revisar y cerrar', async () => {
    const antes = await revisar(propietario(), 1);
    await documentos.registrar({ fechaRecepcion: ENERO });

    const intento = await propietario().post(`${deMes(1)}/cerrar`, { huella: antes.huella });

    expect(intento.cuerpo.error.codigo).toBe('revision_cambio');
    expect((await cerrarMes(propietario(), 1)).estado).toBe(200);
  });
});

describe('regenerar un período', () => {
  it('anula las partidas automáticas del mes y las vuelve a armar con los enlaces de hoy', async () => {
    const id = await documentos.registrar({ fechaEmision: '2026-02-10', fechaRecepcion: '2026-02-10' });
    const [original] = await partidasDe(id);
    const nueva = await propietario().post('/api/contabilidad/cuentas', {
      codigo: '2.2',
      nombre: 'Gasto nuevo',
      esDeDetalle: true,
      naturaleza: 'deudora',
      tipo: 'resultados',
      rubro: 'gastos_de_administracion',
      claseDeFlujo: 'operacion',
    });
    expect(nueva.estado, JSON.stringify(nueva.cuerpo)).toBe(201);
    await enlazarRol(escenario, { rol: 'gasto_por_concepto', llave: escenario.conceptoId, cuentaId: nueva.cuerpo.id });

    const regenerada = await propietario().post(`${deMes(2)}/regenerar`, {});

    expect(regenerada.estado, JSON.stringify(regenerada.cuerpo)).toBe(200);
    expect(regenerada.cuerpo).toMatchObject({ ejercicio: 2026, mes: 2, anuladas: 1 });
    expect(regenerada.cuerpo.reproceso.contabilizados).toBeGreaterThanOrEqual(1);
    const partidas = await partidasDe(id);
    const vigentes = partidas.filter((p: { estado: string }) => p.estado === 'contabilizada');
    const anuladas = partidas.filter((p: { estado: string }) => p.estado === 'anulada');
    expect([vigentes.length, anuladas.length]).toEqual([1, 1]);
    expect(anuladas[0].id).toBe(original.id);
    const ficha = (await propietario().get(`${RUTA_DE_PARTIDAS}/${vigentes[0].id}`)).cuerpo;
    expect(ficha.lineas.map((l: { cuentaCodigo: string }) => l.cuentaCodigo)).toContain('2.2');
    const auditoria = await consultar<{ accion: string; motivo: string }>(
      `select accion, motivo from core.auditoria where recurso = 'contabilidad.partidas' and registro_id = $1`,
      [original.id],
    );
    expect(auditoria).toContainEqual({ accion: 'anular', motivo: 'Regeneración del período 2026-02' });
  });

  it('un mes cerrado no se regenera, y uno que no existe tampoco', async () => {
    const cerrado = await propietario().post(`${deMes(1)}/regenerar`, {});
    const inexistente = await propietario().post(`${deMes(9)}/regenerar`, {});

    expect(cerrado.cuerpo.error.codigo).toBe('periodo_contable_cerrado');
    expect(inexistente.estado).toBe(404);
  });
});

describe('un hecho con error de un mes ya cerrado', () => {
  it('sigue pidiendo motivo en el mes que se revisa después', async () => {
    const [enlaceDelIva] = await consultar<{ id: string }>(
      `select id from contabilidad.enlaces where empresa_id = $1 and rol = 'iva_credito_fiscal'`,
      [escenario.cuenta.empresaId],
    );
    await propietario().delete(`/api/contabilidad/enlaces/${enlaceDelIva!.id}`);
    await documentos.registrar({ fechaRecepcion: ENERO });

    const revision = await revisar(propietario(), 3);

    expect(revision.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'hechos_sin_partida', nivel: 'pide_motivo' }),
    );
  });
});
