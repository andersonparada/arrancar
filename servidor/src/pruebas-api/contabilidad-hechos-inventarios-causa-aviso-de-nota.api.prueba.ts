/**
 * El aviso de la nota de crédito sin marca al descartar su factura con «Ya está en los saldos iniciales» (INV-5d, A-3 y
 * prueba 44): sale solo con la clave encendida y cuando la nota sigue ahí. Con la base real y Contabilidad activa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  anularDocumento,
  configurarClave,
  descartar,
  devolver,
  documentoDeLaLinea,
} from './soporte/escenario-de-causa-del-descarte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { notaMarcada } from './soporte/escenario-de-notas-de-la-causa.js';
import { comprarAntesDelInicio } from './soporte/escenario-de-puente-de-inventarios.js';
import { registrarDocumento, registrarNotaDeCredito } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
const CONTADA = 'saldos_iniciales';
const AVISO = 'sin marca de inventario';
let h: EscenarioDeHechosDeInventarios;

/** Los avisos de descartar con esa causa una factura que ya tiene su nota; la línea queda devuelta. */
async function avisosAlDescartar(lineaId: string, causa = CONTADA): Promise<string> {
  const { avisos } = await descartar(h, lineaId, causa);
  await devolver(h, lineaId);
  return avisos.join(' ');
}

/** Anterior al inicio, para poder elegir cualquiera de las dos causas. */
async function facturaConNotaSinMarca() {
  const { lineaId } = await comprarAntesDelInicio(h.e);
  const nota = await registrarNotaDeCredito(h.e, await documentoDeLaLinea(lineaId), '56.00');
  return { lineaId, notaId: nota.documentoId };
}

const avisar = (valor: boolean) =>
  configurarClave(entorno, h.e.cuenta.empresaId, {
    clave: 'inventarios.recepciones.avisar_nota_sin_marca',
    nivel: 'empresa',
    valor,
  });

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'causaavisonota');
});

describe('nota de crédito sin marca', () => {
  it('avisa con la clave encendida y no con la clave apagada', async () => {
    const { lineaId } = await facturaConNotaSinMarca();

    expect(await avisosAlDescartar(lineaId)).toContain(AVISO);
    await avisar(false);
    expect(await avisosAlDescartar(lineaId)).not.toContain(AVISO);
    await avisar(true);
  });

  it('no avisa con «Es un gasto» ni si la nota se anuló', async () => {
    const { lineaId, notaId } = await facturaConNotaSinMarca();

    expect(await avisosAlDescartar(lineaId, 'gasto')).not.toContain(AVISO);
    await anularDocumento(h.propietario, notaId);
    expect(await avisosAlDescartar(lineaId)).not.toContain(AVISO);
  });

  it('no avisa de la nota que ya se descartó marcada', async () => {
    const factura = await registrarDocumento(h.e);
    const nota = await notaMarcada(h.e, factura.documentoId);
    await descartar(h, factura.lineaIds[0]!, CONTADA);
    await descartar(h, nota.lineaIds[0]!, CONTADA);
    await devolver(h, factura.lineaIds[0]!);

    expect((await descartar(h, factura.lineaIds[0]!, CONTADA)).avisos.join(' ')).not.toContain(AVISO);
  });
});
