/** QA-21-D: el aviso del año anterior sale solo cuando no hay Contabilidad que diga si el mes está abierto. */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { documentoDePrueba, HOY, prepararEscenario, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
const DICIEMBRE_PASADO = `${Number(HOY.slice(0, 4)) - 1}-12-15`;

const avisosDelAnio = async (usuario: string, modulos: string[]) => {
  const conElDestino = ['terceros', 'libro-de-compras', 'bancos', 'cuentas-por-pagar'];
  const escenario = await prepararEscenario(entorno, usuario, [...conElDestino, ...modulos]);
  const documento = documentoDePrueba(escenario, { fechaEmision: DICIEMBRE_PASADO });
  const creado = await escenario.cuenta.propietario.post(RUTA_DOCUMENTOS, documento);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return (creado.cuerpo.avisos as string[]).filter((aviso) => aviso.includes('año que puede estar cerrado'));
};

describe('el aviso del año de una factura de diciembre', () => {
  it('sin Contabilidad se queda', async () => {
    expect(await avisosDelAnio('avisoaniosin', [])).toHaveLength(1);
  });

  it('con Contabilidad y el mes abierto no sale', async () => {
    expect(await avisosDelAnio('avisoaniocon', ['contabilidad'])).toEqual([]);
  });
});
