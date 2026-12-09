/**
 * Lo registrado antes de iniciar la contabilidad (caso b): lo anterior al inicio lo recoge la apertura de los módulos y
 * no se vuelve a contabilizar al reprocesar; solo lo registrado después de armar las aperturas va con fecha = inicio.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  cargarSaldosIniciales,
  crearCuentasDeApertura,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
  RUTA_DE_INICIO,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-api.js';
import { ORIGEN_DE_DOCUMENTOS, RUTA_DE_HECHOS, RUTA_DE_PARTIDAS } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let e: EmpresaDeApertura;
let documentos: DocumentosPorPagarDePrueba;

const partidasDe = async (documentoId: string) =>
  (await e.propietario.get(`${RUTA_DE_PARTIDAS}?origenModulo=${ORIGEN_DE_DOCUMENTOS}&origenDocumentoId=${documentoId}`))
    .cuerpo.elementos;

async function cuenta(codigo: string, nombre: string, resultados: boolean): Promise<string> {
  const respuesta = await e.propietario.post('/api/contabilidad/cuentas', {
    codigo,
    nombre,
    esDeDetalle: true,
    naturaleza: 'deudora',
    tipo: resultados ? 'resultados' : 'balance',
    rubro: resultados ? 'gastos_de_administracion' : 'efectivo',
    claseDeFlujo: resultados ? 'operacion' : 'efectivo',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

async function enlazarGastoEIva(): Promise<void> {
  const enlaces = [
    { rol: 'gasto_por_concepto', llave: e.escenario.conceptoId, cuentaId: await cuenta('1.6', 'Gasto', false) },
    { rol: 'iva_credito_fiscal', llave: null, cuentaId: await cuenta('1.7', 'IVA crédito fiscal', false) },
  ];
  for (const { rol, ...cuerpo } of enlaces) {
    expect((await e.propietario.put(`/api/contabilidad/enlaces/${rol}`, cuerpo)).estado).toBe(200);
  }
}

beforeAll(async () => {
  e = await empresaConModulosDeApertura(entorno, 'hechosantesinicio');
  await cargarSaldosIniciales(e);
  const cierre = await e.propietario.post(`/api/empresas/${e.empresaId}/carga-inicial/cerrar`, { motivo: 'Prueba' });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  documentos = new DocumentosPorPagarDePrueba(e.escenario, '2026-03-10');
});

describe('una factura registrada antes de iniciar la contabilidad', () => {
  it('no se contabiliza otra vez al reprocesar después de armar las aperturas', async () => {
    const id = await documentos.registrar();
    expect((await iniciarContabilidadDeApertura(e, { caso: 'posterior', fecha: '2026-07-01' })).estado).toBe(200);
    await crearCuentasDeApertura(e);
    await enlazarGastoEIva();
    const armadas = await e.propietario.post(`${RUTA_DE_INICIO}/aperturas`, null);
    expect(armadas.estado, JSON.stringify(armadas.cuerpo)).toBe(200);

    const reproceso = await e.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});

    expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBe(200);
    expect(reproceso.cuerpo).toMatchObject({ contabilizados: 0 });
    // Lo único con error es un movimiento de Bancos al que la empresa aún no le enlazó el concepto; la factura no.
    const conError = (await e.propietario.get(`${RUTA_DE_HECHOS}?estado=con_error`)).cuerpo.elementos;
    expect(conError.map((hecho: { nombre: string }) => hecho.nombre)).not.toContain(
      'libro-de-compras.documento_registrado',
    );
    expect(reproceso.cuerpo.anterioresAlInicio).toBeGreaterThanOrEqual(1);
    expect(await partidasDe(id)).toEqual([]);
  });

  it('una registrada después de armar las aperturas sí va con la fecha de inicio', async () => {
    const id = await documentos.registrar({ fechaEmision: '2026-03-12' });

    const [partida] = await partidasDe(id);

    expect(partida).toBeDefined();
    expect((await e.propietario.get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo.fecha).toBe('2026-07-01');
  });
});
