import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { empresaConCuentas, type EmpresaConCuentas } from './soporte/escenario-de-partidas-api.js';

const entorno = usarEntornoApi();
const RUTA_FOLIOS = '/api/contabilidad/folios';
let empresa: EmpresaConCuentas;

const propietario = () => empresa.cuenta.propietario;
const folios = async (libro: string) => (await propietario().get(`${RUTA_FOLIOS}/${libro}`)).cuerpo;
const habilitar = (libro: string, cuerpo: Record<string, unknown>) =>
  propietario().put(`${RUTA_FOLIOS}/${libro}`, cuerpo);

beforeAll(async () => {
  empresa = await empresaConCuentas(entorno, 'habilitaciondefolios');
});

describe('habilitación de folios', () => {
  it('sin habilitación registrada no hay rango que revisar y el siguiente folio es el 1', async () => {
    expect(await folios('diario')).toMatchObject({
      ultimoFolio: 0,
      siguienteFolio: 1,
      habilitacion: null,
      foliosRestantes: null,
      aviso: null,
    });
  });

  it('registra la resolución y el rango, y el siguiente folio es el primero habilitado', async () => {
    const respuesta = await habilitar('mayor', {
      habilitacion: { resolucion: 'SAT-2026-0042', folioDesde: 11, folioHasta: 20 },
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({
      libro: 'mayor',
      ultimoFolio: 10,
      siguienteFolio: 11,
      foliosRestantes: 10,
      aviso: expect.stringContaining('Quedan 10 folios'),
    });
    expect((await folios('mayor')).habilitacion).toMatchObject({ resolucion: 'SAT-2026-0042' });
  });

  it('cambiar la habilitación deja la anterior en la auditoría permanente', async () => {
    await habilitar('mayor', { habilitacion: { resolucion: 'SAT-2026-0099', folioDesde: 11, folioHasta: 500 } });

    const auditoria = await consultar<{ accion: string; anterior: { habilitacion: { resolucion: string } } }>(
      `select accion, anterior from core.auditoria where recurso = 'contabilidad.folios'`,
    );
    expect(auditoria).toHaveLength(1);
    expect(auditoria[0]).toMatchObject({ accion: 'corregir' });
    expect(auditoria[0]!.anterior.habilitacion.resolucion).toBe('SAT-2026-0042');
    const permanente = await consultar(
      `select 1 from core.recursos_de_auditoria_permanente where recurso in ('contabilidad.folios', 'contabilidad.impresiones')`,
    );
    expect(permanente).toHaveLength(2);
  });

  it('quitar la habilitación deja el último folio y ya no se revisa el rango', async () => {
    const respuesta = await habilitar('mayor', { habilitacion: null });

    expect(respuesta.cuerpo).toMatchObject({ ultimoFolio: 10, habilitacion: null, foliosRestantes: null });
  });

  it('rechaza un rango al revés y un último folio fuera de la habilitación', async () => {
    const alReves = await habilitar('mayor', { habilitacion: { resolucion: 'x', folioDesde: 9, folioHasta: 3 } });
    const fuera = await habilitar('mayor', {
      habilitacion: { resolucion: 'x', folioDesde: 1, folioHasta: 3 },
      ultimoFolio: 9,
    });

    expect(alReves.cuerpo.error.codigo).toBe('habilitacion_invalida');
    expect(fuera.cuerpo.error.codigo).toBe('habilitacion_invalida');
  });
});
