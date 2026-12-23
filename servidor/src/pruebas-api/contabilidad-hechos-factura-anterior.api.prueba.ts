/** E-2: la nota de crédito de una factura del sistema anterior, de un año anterior al del inicio contable, va a otros ingresos. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { documentoDePrueba, haceDias, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  enlazarRol,
  prepararEscenarioDeHechos,
  RUTA_DE_PARTIDAS,
  ORIGEN_DE_DOCUMENTOS,
  type EscenarioDeHechos,
} from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeHechos;
const propietario = () => escenario.cuenta.propietario;

async function crearCuenta(cuerpo: Record<string, unknown>): Promise<string> {
  const respuesta = await propietario().post('/api/contabilidad/cuentas', cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'hechosfacant');
  await crearCuenta({
    codigo: '3',
    nombre: 'Ingresos',
    esDeDetalle: false,
    naturaleza: 'acreedora',
    tipo: 'resultados',
  });
  const otrosIngresos = await crearCuenta({
    codigo: '3.1',
    nombre: 'Otros ingresos',
    esDeDetalle: true,
    naturaleza: 'acreedora',
    tipo: 'resultados',
    rubro: 'otros_ingresos',
    claseDeFlujo: 'operacion',
  });
  await enlazarRol(escenario, { rol: 'otros_ingresos', llave: null, cuentaId: otrosIngresos });
});

describe('nota de crédito sobre una factura de un año anterior al del inicio contable', () => {
  it('rebaja otros ingresos y no el gasto, aunque el año de la factura no esté cerrado', async () => {
    const registrada = await propietario().post(
      RUTA_DOCUMENTOS,
      documentoDePrueba(escenario, {
        tipoDte: 'NCRE',
        serie: 'N',
        numero: 'FA1',
        fechaEmision: haceDias(3),
        fechaRecepcion: haceDias(3),
        facturaAnterior: {
          tipo: 'factura',
          serie: 'B',
          numero: 'FA900',
          fechaEmision: '2025-11-15',
          total: '1120.00',
          iva: '120.00',
          motivoSinCredito: null,
        },
        lineas: [{ conceptoId: escenario.conceptoId, total: '560.00' }],
      }),
    );
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    const id = registrada.cuerpo.documento.id as string;

    const lista = await propietario().get(
      `${RUTA_DE_PARTIDAS}?origenModulo=${ORIGEN_DE_DOCUMENTOS}&origenDocumentoId=${id}`,
    );
    const [partida] = lista.cuerpo.elementos;
    const ficha = (await propietario().get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo;

    const codigos = ficha.lineas.map((l: { cuentaCodigo: string }) => l.cuentaCodigo);
    expect(codigos).toContain('3.1');
    expect(codigos).not.toContain('2.1');
  });
});
