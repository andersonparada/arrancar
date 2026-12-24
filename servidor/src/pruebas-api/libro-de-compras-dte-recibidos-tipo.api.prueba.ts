import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  configurarEmpresa,
  consultar,
  instalarDestinoFalso,
  nitValido,
  prepararEscenario,
  registrarProveedor,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';
import {
  operadorDeLaBandeja,
  RUTA_DTE,
  sembrarFila,
  sembrarLote,
  type CambiosDeLaFila,
} from './soporte/escenario-de-bandeja.js';

const entorno = usarEntornoApi();
const NIT_DEL_PROVEEDOR = nitValido('4400002');
let escenario: EscenarioDeDocumentos;
let sembrar: (cambios: CambiosDeLaFila) => Promise<string>;

const propietario = (): ClienteApi => escenario.cuenta.propietario;

beforeAll(async () => {
  instalarDestinoFalso();
  escenario = await prepararEscenario(entorno, 'bandejaconcepto');
  await configurarEmpresa(escenario.cuenta, {
    regimenIva: 'general',
    regimenIsr: 'utilidades',
    agenteDeRetencionIva: 'ninguno',
    esAgenteDeRetencionIsr: false,
  });
  const operador = await operadorDeLaBandeja(escenario);
  const loteId = await sembrarLote(operador);
  await registrarProveedor(escenario.cuenta, 'Arrendadora del Sur, S.A.', { nit: NIT_DEL_PROVEEDOR });
  sembrar = (cambios) => sembrarFila(operador, loteId, { nitEmisor: NIT_DEL_PROVEEDOR, ...cambios });
});

afterAll(() => vi.restoreAllMocks());

describe('el tipo de la línea sale del concepto (la SAT no lo dice)', () => {
  let alquiler: string;

  beforeAll(async () => {
    const concepto = await propietario().post('/api/libro-de-compras/conceptos-de-gasto', {
      nombre: 'Alquiler de local',
      tipoPorOmision: 'servicio',
    });
    expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
    alquiler = concepto.cuerpo.id;
  });

  it('«Abrir en el formulario» trae el tipo del concepto y lo avisa', async () => {
    const id = await sembrar({ conceptoId: alquiler });

    const respuesta = await propietario().get(`${RUTA_DTE}/${id}/solicitud`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.solicitud.lineas[0]).toMatchObject({ conceptoId: alquiler, tipo: 'servicio' });
    expect(respuesta.cuerpo.avisos.join(' ')).toContain('se usó «servicio», el de «Alquiler de local»');
  });

  it('«Confirmar» en lote registra la línea con el tipo del concepto', async () => {
    const id = await sembrar({ conceptoId: alquiler, destino: 'cuentas-por-pagar' });

    const respuesta = await propietario().post(`${RUTA_DTE}/confirmar`, { ids: [id] });

    const { documentoId } = respuesta.cuerpo.resultados[0];
    const lineas = await consultar<{ tipo: string }>(
      'select tipo from libro_de_compras.lineas_de_documento where documento_id = $1',
      [documentoId],
    );
    expect(lineas, JSON.stringify(respuesta.cuerpo)).toEqual([{ tipo: 'servicio' }]);
  });
});
