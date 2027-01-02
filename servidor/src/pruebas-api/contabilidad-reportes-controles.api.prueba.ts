import { beforeAll, describe, expect, it } from 'vitest';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { ORIGEN_DE_DOCUMENTOS, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import {
  RUTA_DE_REPORTES,
  prepararEscenarioDeReportes,
  type EscenarioDeReportes,
} from './soporte/escenario-de-reportes.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeReportes;

const propietario = () => escenario.cuenta.propietario;
const pedir = async (ruta: string, consulta = '') => {
  const respuesta = await propietario().get(`${RUTA_DE_REPORTES}/${ruta}?${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

beforeAll(async () => {
  escenario = await prepararEscenarioDeReportes(entorno, 'reportescontroles');
});

describe('Partidas por origen', () => {
  it('dice qué partida hizo cada documento', async () => {
    const reporte = await pedir('partidas-por-origen', `modulo=${ORIGEN_DE_DOCUMENTOS}`);

    expect(reporte.total).toBe(1);
    expect(reporte.elementos[0]).toMatchObject({
      modulo: ORIGEN_DE_DOCUMENTOS,
      documentoId: escenario.documentoId,
      numero: 1,
      tipo: 'automatica',
      estado: 'contabilizada',
      total: '1120.00',
      esReversa: false,
    });
  });

  it('filtra por documento y por fechas', async () => {
    expect((await pedir('partidas-por-origen', `documentoId=${escenario.documentoId}`)).total).toBe(1);
    expect((await pedir('partidas-por-origen', 'desde=2026-02-01')).total).toBe(0);
    expect((await pedir('partidas-por-origen', 'modulo=bancos.movimientos')).total).toBe(0);
  });
});

describe('Cuadraturas', () => {
  it('compara los auxiliares de Cuentas por pagar con el mayor y muestra la diferencia de la partida manual', async () => {
    const reporte = await pedir('cuadraturas', 'corte=2026-01-31');

    expect(reporte.cuadra).toBe(false);
    expect(reporte.diferencias).toHaveLength(1);
    expect(reporte.diferencias[0]).toMatchObject({
      cuenta: '1.1 Proveedores',
      auxiliares: '-1120.00',
      mayor: '-1020.00',
      diferencia: '100.00',
    });
    expect(reporte.sinEnlace).toEqual([]);
  });
});

describe('Hechos sin partida', () => {
  const quitarEnlaceDeProveedores = async () => {
    const [enlace] = await consultar<{ id: string }>(
      `select id from contabilidad.enlaces where empresa_id = $1 and rol = 'proveedores'`,
      [escenario.cuenta.empresaId],
    );
    expect((await propietario().delete(`/api/contabilidad/enlaces/${enlace!.id}`)).estado).toBe(204);
  };

  it('sin fallas la lista está vacía', async () => {
    expect(await pedir('hechos-sin-partida')).toMatchObject({ elementos: [], total: 0, esperanLaApertura: 0 });
  });

  it('muestra con su motivo el hecho que no lleva partida, y no el que no lo tiene', async () => {
    await escenario.documentos.registrar();
    const marcar = (motivo: string | null) =>
      consultar(
        `update contabilidad.hechos set estado = 'sin_partida', error_detalle = $2 where empresa_id = $1
         and nombre = 'libro-de-compras.documento_registrado'`,
        [escenario.cuenta.empresaId, motivo],
      );

    await marcar('La compra ya está anulada.');
    const conMotivo = await pedir('hechos-sin-partida');
    await marcar(null);

    expect(conMotivo.elementos.length).toBeGreaterThan(0);
    expect(conMotivo.elementos[0]).toMatchObject({ estado: 'sin_partida', errorDetalle: 'La compra ya está anulada.' });
    expect((await pedir('hechos-sin-partida')).total).toBe(0);
  });

  it('muestra el hecho con error y el evento que nunca llegó a hecho; el reproceso los resuelve', async () => {
    await quitarEnlaceDeProveedores();
    await escenario.documentos.registrar();

    const conError = await pedir('hechos-sin-partida');
    expect(conError.total).toBe(1);
    expect(conError.elementos[0]).toMatchObject({
      origen: 'hecho',
      estado: 'con_error',
      errorCodigo: 'falta_enlace',
      nombre: 'libro-de-compras.documento_registrado',
    });
    // Enlaces contables cuenta con esto los movimientos que esperan una cuenta.
    expect((await pedir('hechos-sin-partida', 'codigo=falta_enlace&limite=1')).total).toBe(1);

    await consultar('delete from contabilidad.hechos where empresa_id = $1 and evento_id = $2', [
      escenario.cuenta.empresaId,
      conError.elementos[0].eventoId,
    ]);
    const sinHecho = await pedir('hechos-sin-partida');
    expect(sinHecho.elementos).toEqual([
      expect.objectContaining({ origen: 'evento', estado: 'sin_procesar', eventoId: conError.elementos[0].eventoId }),
    ]);
    expect((await pedir('hechos-sin-partida', 'desde=2999-01-01')).total).toBe(0);
    // Las 23:23 del 25 en Guatemala son ya el 26 en UTC: la fecha que se muestra y se filtra es la de Guatemala.
    await consultar('update core.registro_de_eventos set ocurrido_en = $2 where id = $1', [
      conError.elementos[0].eventoId,
      '2026-12-26T05:23:00Z',
    ]);
    const deNoche = await pedir('hechos-sin-partida', 'desde=2026-12-25&hasta=2026-12-25');
    expect(deNoche.elementos).toEqual([expect.objectContaining({ fecha: '2026-12-25' })]);
    expect((await pedir('hechos-sin-partida', 'codigo=falta_enlace')).total).toBe(0);

    await propietario().put('/api/contabilidad/enlaces/proveedores', {
      llave: null,
      cuentaId: escenario.cuentas.proveedores,
    });
    expect((await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {})).cuerpo).toMatchObject({ conError: 0 });
    expect((await pedir('hechos-sin-partida')).total).toBe(0);
  });
});

describe('permisos', () => {
  it('todos los reportes piden contabilidad.reportes.ver', async () => {
    const sinPermiso = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Sin',
      apellidos: 'Reportes',
      permisos: ['contabilidad.partidas.ver'],
    });
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Lector',
      apellidos: 'Reportes',
      permisos: ['contabilidad.reportes.ver'],
    });

    for (const ruta of [
      'diario?desde=2026-01-01&hasta=2026-01-31',
      'hechos-sin-partida',
      'cuadraturas?corte=2026-01-31',
    ]) {
      expect((await sinPermiso.get(`${RUTA_DE_REPORTES}/${ruta}`)).estado, ruta).toBe(403);
      expect((await lector.get(`${RUTA_DE_REPORTES}/${ruta}`)).estado, ruta).toBe(200);
    }
  });
});
