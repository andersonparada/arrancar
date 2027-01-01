/** QA-21-D: el aviso del año anterior sale salvo que Contabilidad lleve ese mes y diga que está abierto. */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  documentoDePrueba,
  HOY,
  prepararEscenario,
  RUTA_DOCUMENTOS,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
const ANIO = Number(HOY.slice(0, 4));
const DICIEMBRE_PASADO = `${ANIO - 1}-12-15`;

/** Fija la misma fecha de inicio a la empresa y a su contabilidad. */
async function iniciarContabilidad({ cuenta }: EscenarioDeDocumentos, fecha: string) {
  const carga = await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: fecha,
  });
  expect(carga.estado, JSON.stringify(carga.cuerpo)).toBe(200);
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    ...{ fecha, caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
}

const avisosDelAnio = async (usuario: string, modulos: string[], inicio?: string) => {
  const conElDestino = ['terceros', 'libro-de-compras', 'bancos', 'cuentas-por-pagar'];
  const escenario = await prepararEscenario(entorno, usuario, [...conElDestino, ...modulos]);
  if (inicio) await iniciarContabilidad(escenario, inicio);
  const documento = documentoDePrueba(escenario, { fechaEmision: DICIEMBRE_PASADO });
  const creado = await escenario.cuenta.propietario.post(RUTA_DOCUMENTOS, documento);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return (creado.cuerpo.avisos as string[]).filter((aviso) => aviso.includes('año que puede estar cerrado'));
};

describe('el aviso del año de una factura de diciembre', () => {
  it('sin Contabilidad se queda', async () => {
    expect(await avisosDelAnio('avisoaniosin', [])).toHaveLength(1);
  });

  it('con Contabilidad que lleva ese mes abierto no sale', async () => {
    const inicio = `${ANIO - 1}-01-01`;

    expect(await avisosDelAnio('avisoaniocon', ['contabilidad'], inicio)).toEqual([]);
  });

  it('con el mes anterior al inicio de la contabilidad se queda', async () => {
    expect(await avisosDelAnio('avisoanioantes', ['contabilidad'], `${ANIO}-01-01`)).toHaveLength(1);
  });

  it('con Contabilidad sin fecha de inicio se queda', async () => {
    expect(await avisosDelAnio('avisoaniosinini', ['contabilidad'])).toHaveLength(1);
  });
});
